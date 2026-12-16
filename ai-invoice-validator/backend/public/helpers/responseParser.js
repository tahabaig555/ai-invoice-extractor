"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseInvoiceResponse = parseInvoiceResponse;
// Accept raw JSON or a single Markdown JSON code fence.
function parseInvoiceResponse(text) {
    const clean = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    const data = JSON.parse(clean);
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
        throw new Error('Expected an invoice data object');
    }
    const result = data;
    if (result.error || result.message)
        throw new Error('Extraction service reported an error');
    for (const key of ['InvoicesTab', 'ProductsTab', 'CustomersTab']) {
        if (!Array.isArray(result[key]) || !result[key].every(row => row !== null && typeof row === 'object' && !Array.isArray(row) && Object.keys(row).length > 0))
            throw new Error(`Invalid or missing ${key}`);
    }
    if (!result.InvoicesTab.length)
        throw new Error('No invoice records were found');
    for (const row of result.InvoicesTab) {
        if (!['serialNumber', 'customerName', 'productName'].some(key => typeof row[key] === 'string' && row[key].trim() !== '' || typeof row[key] === 'number' && Number.isFinite(row[key])))
            throw new Error('Invoice row has no identifying information');
    }
    return result;
}
