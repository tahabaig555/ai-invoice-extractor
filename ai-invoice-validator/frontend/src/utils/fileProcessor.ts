import * as XLSX from 'xlsx';
import urls from '../data';
import { mergeDataSets } from './dataMerger';
import { cleanText, normalizeDate, normalizeExtractedData, type ProcessedData } from './normalization';
import { processExcelRows, type ExcelRow } from './excelRows';
export { validateData } from './normalization';
export { processExcelRows } from './excelRows';

const processExcel = async (file: File): Promise<ProcessedData> => {
  const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet) throw new Error('The workbook contains no worksheets');
  const header = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: null, blankrows: false })[0] || [];
  const normalized = header.map(value => cleanText(value).toLowerCase().replace(/[^a-z0-9]/g,'' )).filter(Boolean);
  if (new Set(normalized).size !== normalized.length) throw new Error('Duplicate or ambiguous Excel column headers');
  return processExcelRows(XLSX.utils.sheet_to_json<ExcelRow>(sheet, { defval: null }), undefined, serial => {
    const parsed = XLSX.SSF.parse_date_code(serial, { date1904: !!workbook.Workbook?.WBProps?.date1904 });
    return parsed ? normalizeDate(`${parsed.y}-${String(parsed.m).padStart(2,'0')}-${String(parsed.d).padStart(2,'0')}`) : '';
  }, file.name);
};

async function requestExtraction(file: File, endpoint: string): Promise<ProcessedData> {
  const formData = new FormData();
  const extension = file.name.toLowerCase().split('.').pop() || '';
  const expectedTypes: Record<string, string> = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };
  formData.append('file', file.type && file.type !== 'application/octet-stream' ? file : new Blob([file], { type: expectedTypes[extension] || file.type }), file.name);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 75000);
  try {
    let response: Response;
    try { response = await fetch(endpoint, { method: 'POST', body: formData, signal: controller.signal }); }
    catch { throw new Error(controller.signal.aborted ? 'Extraction request timed out' : 'Failed to connect to the backend. Check that it is running.'); }
    let data: unknown;
    try { data = await response.json(); }
    catch { throw new Error(`Server returned an invalid response (${response.status})`); }
    if (!response.ok) {
      const message = data && typeof data === 'object' && 'message' in data ? cleanText(data.message) : '';
      throw new Error(message || `Server error (${response.status})`);
    }
    const normalized = normalizeExtractedData(data);
    normalized.invoices.forEach((invoice, index) => { invoice.source = file.name; invoice.sourceRow = index + 1; });
    return normalized;
  } finally { clearTimeout(timer); }
}
const processPDF = (file: File) => requestExtraction(file, urls.transcribePdf);
const processImage = (file: File) => requestExtraction(file, urls.transcribeImage);

export const processFile = async (files: FileList | File): Promise<ProcessedData> => {
  const fileArray = 'name' in files ? [files] : Array.from(files);
  const sets: ProcessedData[] = [];
  for (const file of fileArray) {
    const ext = file.name.toLowerCase().split('.').pop();
    if (!file.size) throw new Error(`${file.name}: file is empty`);
    if (file.size > 10 * 1024 * 1024) throw new Error(`${file.name}: maximum file size is 10 MB`);
    if (ext === 'xlsx' || ext === 'xls') sets.push(await processExcel(file));
    else if (ext === 'pdf') sets.push(await processPDF(file));
    else if (['png','jpg','jpeg','webp'].includes(ext || '')) {
      if (file.size > 4 * 1024 * 1024) throw new Error(`${file.name}: maximum image size is 4 MB`);
      sets.push(await processImage(file));
    } else throw new Error(`${file.name}: unsupported file type`);
  }
  if (!sets.length) throw new Error('Select at least one file');
  return mergeDataSets(sets);
};
export { processExcel };
