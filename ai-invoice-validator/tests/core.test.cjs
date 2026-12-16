// Dependency-light regression checks. Run from the root after npm ci in backend.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
let ts;
try { ts = require('../backend/node_modules/typescript'); } catch { ts = require('typescript'); }
// Compile TypeScript for tests without running the web app or calling Gemini.
require.extensions['.ts'] = (module, file) => {
  const compiled = ts.transpileModule(fs.readFileSync(file, 'utf8'), { fileName: file, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } });
  module._compile(compiled.outputText, file);
};
const root = path.join(__dirname, '..');
const { parseInvoiceResponse } = require('../backend/src/helpers/responseParser.ts');
const { parseNumber, normalizeDate, normalizeExtractedData, validateData } = require('../frontend/src/utils/normalization.ts');
const { processExcelRows } = require('../frontend/src/utils/excelRows.ts');
const { mergeDataSets } = require('../frontend/src/utils/dataMerger.ts');
const validResponse = {
  ProductsTab: [{ name:'Pencil', currency:'USD', quantity: 2, unitPrice: 10, tax: 5, priceWithTax: 10.5 }],
  CustomersTab: [{ name:'Example', currency:'USD', phoneNumber:'01234', totalPurchaseAmount:21 }],
  InvoicesTab: [{ serialNumber:'A-1', currency:'USD', productName:' pencil ', customerName:'EXAMPLE', quantity:2, tax:5, totalAmount:21, date:'2024-11-12' }],
};
const row = { 'Currency':'USD', 'Invoice Number':'A-1', 'Customer Name':'Example', 'Phone Number':'01234', 'Product Name':'Pencil', 'Qty':2, 'Net Amount':20, 'Tax Amount':1, 'Total Amount':21, 'Invoice Date':'12/11/2024' };

test('plain and fenced JSON are accepted', () => {
  assert.deepEqual(parseInvoiceResponse(JSON.stringify(validResponse)), validResponse);
  assert.deepEqual(parseInvoiceResponse('```json\n'+JSON.stringify(validResponse)+'\n```'), validResponse);
});
test('malformed, empty, or missing response fields are rejected', () => {
  for (const invalid of ['{}', 'not json', 'null', '[]', '{"InvoicesTab":[],"ProductsTab":[],"CustomersTab":[]}', '{"InvoicesTab":[null],"ProductsTab":[],"CustomersTab":[]}']) assert.throws(() => parseInvoiceResponse(invalid));
});
test('numeric parsing preserves zero and identifies missing values', () => {
  assert.equal(parseNumber('₹2,000.50'), 2000.5);
  assert.equal(parseNumber('0'), 0);
  assert.ok(Number.isNaN(parseNumber('')));
  assert.ok(Number.isNaN(parseNumber('invalid')));
  assert.ok(Number.isNaN(parseNumber(null)));
  assert.ok(Number.isNaN(parseNumber(Infinity)));
});
test('date validation handles ISO and day/month/year', () => {
  assert.equal(normalizeDate('12/11/2024'), '2024-11-12');
  assert.equal(normalizeDate('2024-02-29'), '2024-02-29');
  assert.equal(normalizeDate('2025-02-29'), '');
  assert.equal(normalizeDate(''), '');
});
test('AI normalization creates correct foreign keys and no false optional-field errors', () => {
  const data = normalizeExtractedData(validResponse, 'doc1');
  assert.equal(data.invoices[0].productId, data.products[0].id);
  assert.equal(data.invoices[0].customerId, data.customers[0].id);
  assert.deepEqual(validateData(data), []);
});
test('invalid fields and broken foreign keys are reported', () => {
  const data = normalizeExtractedData(validResponse, 'doc2');
  data.invoices[0].productId = 'missing';
  data.invoices[0].quantity = NaN;
  data.customers[0].email = 'invalid';
  const errors = validateData(data);
  assert.ok(errors.some(e=>e.includes('unmatched product')));
  assert.ok(errors.some(e=>e.includes('invalid quantity')));
  assert.ok(errors.some(e=>e.includes('invalid email')));
});
test('Excel row calculation derives unit price and percentage tax from line amounts', () => {
  const data = processExcelRows([row], 'excel1');
  assert.equal(data.products[0].unitPrice, 10);
  assert.equal(data.products[0].tax, 5);
  assert.equal(data.products[0].priceWithTax, 10.5);
  assert.equal(data.invoices[0].date, '2024-11-12');
  assert.deepEqual(validateData(data), []);
});
test('repeat customers share IDs, repeat products keep independent line items', () => {
  const data = processExcelRows([row, {...row, 'Invoice Number':'A-2', 'Net Amount':40, 'Tax Amount':2, 'Total Amount':42}], 'excel2');
  assert.equal(data.customers.length, 1);
  assert.equal(data.customers[0].totalPurchaseAmount, 63);
  assert.equal(data.invoices[0].customerId, data.invoices[1].customerId);
  assert.notEqual(data.invoices[0].productId, data.invoices[1].productId);
  assert.equal(data.products[1].unitPrice, 20);
});
test('multi-file merge prevents ID collisions and retains distinct transactions', () => {
  const a = processExcelRows([row], 'a');
  const b = processExcelRows([row], 'b');
  const merged = mergeDataSets([a,b]);
  assert.equal(merged.invoices.length, 2);
  assert.equal(new Set(merged.products.map(p=>p.id)).size, 2);
  assert.ok(validateData(merged).some(e=>/duplicate/i.test(e)));
  assert.equal(validateData(merged).filter(e=>!/duplicate/i.test(e)).length,0);
  assert.equal(mergeDataSets([a,a]).invoices.length, 1);
});
test('zero quantity and missing dates are not silently replaced', () => {
  const data = processExcelRows([{...row, 'Qty':0, 'Invoice Date':'bad'}], 'bad');
  assert.equal(data.invoices[0].quantity, 0);
  assert.equal(data.invoices[0].date, '');
  assert.ok(validateData(data).some(e=>e.includes('invalid quantity')));
  assert.ok(validateData(data).some(e=>e.includes('invalid date')));
});
test('empty or unrelated Excel data is rejected', () => {
  assert.throws(()=>processExcelRows([]));
  assert.throws(()=>processExcelRows([{ irrelevant: 1 }]));
});
test('numeric Excel dates use injected workbook date decoder', () => {
  const data = processExcelRows([{...row, 'Invoice Date':45608}], 'dated', serial => {assert.equal(serial,45608);return '2024-11-12';});
  assert.equal(data.invoices[0].date, '2024-11-12');
});
test('all source files transpile and relative imports resolve', () => {
  const walk = p => fs.readdirSync(p,{withFileTypes:true}).flatMap(e => e.isDirectory()?walk(path.join(p,e.name)):[path.join(p,e.name)]);
  const files = [...walk(path.join(root,'backend/src')), ...walk(path.join(root,'frontend/src'))].filter(p=>/\.tsx?$/.test(p)&&!p.endsWith('.d.ts'));
  for (const file of files) {
    const content = fs.readFileSync(file,'utf8');
    const result = ts.transpileModule(content,{fileName:file, compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}, reportDiagnostics:true});
    assert.deepEqual(result.diagnostics, [], file);
    for (const match of content.matchAll(/(?:from\s+|import\s+)["'](\.[^"']+)["']/g)) {
      const p = path.resolve(path.dirname(file), match[1]);
      assert.ok([p,p+'.ts',p+'.tsx',p+'.js',path.join(p,'index.ts'),path.join(p,'index.tsx')].some(x=>fs.existsSync(x)&&fs.statSync(x).isFile()), `${file}: ${match[1]}`);
    }
  }
});
