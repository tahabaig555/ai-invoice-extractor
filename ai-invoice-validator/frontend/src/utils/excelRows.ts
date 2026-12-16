import type { Invoice, Product, Customer } from '../types';
import { cleanText, newImportId, normalizeDate, normalizeName, parseFieldNumber, normalizeCurrency, sumAmounts, hasValue, type ProcessedData } from './normalization';

export type ExcelRow = Record<string, unknown>;
const headerKey = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');
function findValue(row: ExcelRow, possibleNames: string[]): unknown {
  const aliases = new Set(possibleNames.map(headerKey));
  const matches = Object.entries(row).filter(([key,value]) => aliases.has(headerKey(key)) && hasValue(value));
  const equivalent = (a: unknown, b: unknown) => a instanceof Date || b instanceof Date ? a instanceof Date && b instanceof Date && Object.is(+a,+b) : (typeof a === 'string' || typeof a === 'number') && (typeof b === 'string' || typeof b === 'number') ? cleanText(a) === cleanText(b) : Object.is(a,b);
  if (matches.length > 1 && matches.some(([,v]) => !equivalent(v,matches[0][1]))) {
    throw new Error(`Conflicting Excel columns for ${possibleNames[0]}`);
  }
  return matches[0]?.[1];
}
const text = (row: ExcelRow, names: string[]) => cleanText(findValue(row,names));


export function processExcelRows(rawData: ExcelRow[], prefix = newImportId(), decodeSerialDate?: (serial: number) => string, source?: string): ProcessedData {
  const products: Product[] = [], invoices: Invoice[] = [];
  const customersMap = new Map<string, Customer>();
  if (!rawData.length) throw new Error('The Excel sheet contains no data rows');
  // Fail clearly for spreadsheets with no recognizable invoice columns.
  const keys = Object.keys(rawData[0]).map(headerKey);
  if (new Set(keys).size !== keys.length) throw new Error('Duplicate or ambiguous Excel column headers');
  if (!['serialnumber','invoicenumber','billnumber','customername','partyname','clientname','customer','productname','itemname','description','product'].some(k => keys.includes(k))) throw new Error('No recognizable invoice columns in the first worksheet');
  rawData.forEach((row,index) => {
    const rowKeys = Object.keys(row).map(headerKey);
    if (new Set(rowKeys).size !== rowKeys.length) throw new Error('Duplicate or ambiguous Excel column headers');
    const currency = normalizeCurrency(findValue(row,['Currency','Currency Code','Invoice Currency']));
    const serialNumber = text(row,['Serial Number','Invoice Number','Bill Number']);
    const customerName = text(row,['Customer Name','Party Name','Client Name','Customer']);
    const companyName = text(row,['Company Name','Party Company Name','Organization','Business Name']);
    const fullCustomerName = [companyName, customerName].filter(Boolean).join(' - ');
    const productName = text(row,['Product Name','Item Name','Description','Product']);
    const quantity = parseFieldNumber(findValue(row,['Quantity','Qty','Count']),'quantity');
    const totalAmount = parseFieldNumber(findValue(row,['Total Amount','Total','Gross Amount']),'money',currency);
    const netRaw = findValue(row,['Net Amount','Taxable Amount','Taxable Value','Amount']);
    const net = parseFieldNumber(netRaw,'money',currency);
    const unitRaw = findValue(row,['Unit Price','Rate/Item','Rate','Price']);
    const explicitUnit = parseFieldNumber(unitRaw,'money',currency);
    const unitPrice = hasValue(unitRaw) ? explicitUnit : quantity > 0 ? net / quantity : NaN;
    const taxRaw = findValue(row,['Tax Amount','GST Amount','VAT Amount']);
    const taxAmount = parseFieldNumber(taxRaw,'money',currency);
    const rateRaw = findValue(row,['Tax Rate','Tax %','GST %','VAT %','Tax Percentage','Tax','GST','VAT']);
    const explicitTax = parseFieldNumber(rateRaw,'rate');
    const taxable = Number.isFinite(net) ? net : unitPrice * quantity;
    const tax = hasValue(rateRaw) ? explicitTax : Number.isFinite(taxAmount) && taxable > 0 ? taxAmount / taxable * 100 : NaN;
    const priceWithTax = unitPrice * (1 + tax / 100);
    const phoneNumber = text(row,['Phone','Phone Number','Contact']);
    const email = text(row,['Email','Email Address']);
    const address = text(row,['Address','Customer Address']);
    // Keep unknown customers separate, and avoid merging people with different contact details.
    const customerKey = fullCustomerName && currency ? JSON.stringify([normalizeName(fullCustomerName), phoneNumber, email.toLowerCase(), currency]) : `unknown-${index}`;
    let customer = customersMap.get(customerKey);
    if (!customer) {
      customer = { id: `${prefix}-customer-${index}`, name: fullCustomerName, companyName, phoneNumber, email, address, currency, totalPurchaseAmount: currency ? sumAmounts([totalAmount],currency) : NaN };
      customersMap.set(customerKey,customer);
    } else { customer.totalPurchaseAmount = sumAmounts([customer.totalPurchaseAmount,totalAmount],currency); }
    // Each product row retains the actual sale price and quantity; no overwritten line items.
    const product: Product = { id: `${prefix}-product-${index}`, name: productName, quantity, unitPrice, tax, priceWithTax, currency };
    products.push(product);
    const rawDate = findValue(row,['Date','Invoice Date']);
    let date = normalizeDate(rawDate);
    if (typeof rawDate === 'number' && decodeSerialDate) date = normalizeDate(decodeSerialDate(rawDate));
    invoices.push({ id: `${prefix}-invoice-${index}`, serialNumber, customerId: customer.id, customerName: fullCustomerName, productId: product.id, productName, quantity, tax, totalAmount, date, currency, netAmount: hasValue(netRaw) ? net : undefined, taxAmount: hasValue(taxRaw) ? taxAmount : undefined, source, sourceRow: typeof row.__rowNum__ === 'number' ? row.__rowNum__ + 1 : index + 2 });
  });
  return { products, customers: Array.from(customersMap.values()), invoices };
}

