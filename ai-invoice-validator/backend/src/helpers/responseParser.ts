// Accept raw JSON or a single Markdown JSON code fence.
export function parseInvoiceResponse(text: string): Record<string, unknown> {
  const clean = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const data: unknown = JSON.parse(clean);
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Expected an invoice data object');
  }
  const result = data as Record<string, unknown>;
  if (result.error || result.message) throw new Error('Extraction service reported an error');
  for (const key of ['InvoicesTab', 'ProductsTab', 'CustomersTab']) {
    if (!Array.isArray(result[key]) || !(result[key] as unknown[]).every(
      row => row !== null && typeof row === 'object' && !Array.isArray(row) && Object.keys(row).length > 0
    )) throw new Error(`Invalid or missing ${key}`);
  }
  if (!(result.InvoicesTab as unknown[]).length) throw new Error('No invoice records were found');
  for (const row of result.InvoicesTab as Record<string, unknown>[]) {
    if (!['serialNumber','customerName','productName'].some(key => typeof row[key] === 'string' && (row[key] as string).trim() !== '' || typeof row[key] === 'number' && Number.isFinite(row[key]))) throw new Error('Invoice row has no identifying information');
  }
  return result;
}
