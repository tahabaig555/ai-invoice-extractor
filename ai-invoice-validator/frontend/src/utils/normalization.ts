import type { Customer, Invoice, Product } from '../types';

export interface ProcessedData { products: Product[]; customers: Customer[]; invoices: Invoice[] }
export const cleanText = (value: unknown): string => typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value)) ? String(value).trim() : '';
export const normalizeName = (value: unknown) => cleanText(value).replace(/\s+/g, ' ').toLowerCase();
export const hasValue = (value: unknown) => value !== null && value !== undefined && value !== '';
// Explicit US-style grouping only. Reject malformed or ambiguous comma decimals.
export function parseNumber(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;
  const text = cleanText(value).replace(/^([₹$€£])\s*/, '').replace(/\s*%$/, '');
  if (!/^[+-]?(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?|\.\d+)$/.test(text)) return NaN;
  const result = Number(text.replace(/,/g, ''));
  return Number.isFinite(result) ? result : NaN;
}
// Field-specific parsing prevents a percentage being treated as money or a currency symbol as quantity.
export function parseFieldNumber(value: unknown, kind: 'money' | 'rate' | 'quantity', currency?: string): number {
  if (typeof value === 'number') return parseNumber(value);
  const text = cleanText(value);
  const symbol = /^[₹$€£]/.exec(text)?.[0];
  if (symbol) {
    // Dollar and pound signs are ambiguous internationally; require an explicit matching code.
    const codes: Record<string, string[]> = {'₹':['INR'], '$':['USD','CAD','AUD','NZD','SGD','HKD','MXN','BND','BSD','BBD','BMD','FJD','JMD','KYD','LRD','NAD','SBD','TTD','XCD'], '€':['EUR'], '£':['GBP','EGP','FKP','GIP','SHP','SDG','SSP','LBP','SYP']};
    if (kind !== 'money' || !codes[symbol].includes(normalizeCurrency(currency))) return NaN;
  }
  if (text.includes('%') && kind !== 'rate') return NaN;
  return parseNumber(value);
}
const currencyList = (Intl as unknown as {supportedValuesOf?: (key: string) => string[]}).supportedValuesOf?.('currency');
const knownCurrencies = new Set(currencyList ?? ["AED","AFN","ALL","AMD","ANG","AOA","ARS","AUD","AWG","AZN","BAM","BBD","BDT","BGN","BHD","BIF","BMD","BND","BOB","BRL","BSD","BTN","BWP","BYN","BZD","CAD","CDF","CHF","CLP","CNY","COP","CRC","CUC","CUP","CVE","CZK","DJF","DKK","DOP","DZD","EGP","ERN","ETB","EUR","FJD","FKP","GBP","GEL","GHS","GIP","GMD","GNF","GTQ","GYD","HKD","HNL","HRK","HTG","HUF","IDR","ILS","INR","IQD","IRR","ISK","JMD","JOD","JPY","KES","KGS","KHR","KMF","KPW","KRW","KWD","KYD","KZT","LAK","LBP","LKR","LRD","LSL","LYD","MAD","MDL","MGA","MKD","MMK","MNT","MOP","MRU","MUR","MVR","MWK","MXN","MYR","MZN","NAD","NGN","NIO","NOK","NPR","NZD","OMR","PAB","PEN","PGK","PHP","PKR","PLN","PYG","QAR","RON","RSD","RUB","RWF","SAR","SBD","SCR","SDG","SEK","SGD","SHP","SLE","SLL","SOS","SRD","SSP","STN","SVC","SYP","SZL","THB","TJS","TMT","TND","TOP","TRY","TTD","TWD","TZS","UAH","UGX","USD","UYU","UZS","VES","VND","VUV","WST","XAF","XCD","XCG","XDR","XOF","XPF","XSU","YER","ZAR","ZMW","ZWG","ZWL"]);
export function normalizeCurrency(value: unknown): string {
  const code = cleanText(value).toUpperCase();
  return /^[A-Z]{3}$/.test(code) && code !== 'XXX' && knownCurrencies.has(code) ? code : '';
}
export function minorUnit(currency?: string): number {
  try { return 10 ** -(new Intl.NumberFormat('en', {style:'currency',currency: normalizeCurrency(currency) || 'USD'}).resolvedOptions().maximumFractionDigits ?? 2); }
  catch { return 0.01; }
}
const invalid = (n: number) => !Number.isFinite(n) || n < 0 || n > 1e12;
const differs = (a: number, b: number, tolerance: number) => Math.abs(a - b) > tolerance + 1e-8;
export function sumAmounts(values: number[], currency?: string): number {
  if (!normalizeCurrency(currency) || values.some(invalid)) return NaN;
  const digits = Math.round(-Math.log10(minorUnit(currency)));
  // Convert the decimal representation into integer minor units, using half-up rounding.
  // This avoids binary floating-point rounding surprises (for example 1.005 USD).
  const toMinor = (n: number): bigint => {
    const [mantissa, exponent = '0'] = n.toString().split('e');
    const [whole, fraction = ''] = mantissa.split('.');
    const coefficient = BigInt(whole + fraction);
    const shift = Number(exponent) - fraction.length + digits;
    if (shift >= 0) return coefficient * 10n ** BigInt(shift);
    const divisor = 10n ** BigInt(-shift);
    return (coefficient + divisor / 2n) / divisor;
  };
  const total = values.reduce((sum,n) => sum + toMinor(n), 0n);
  const result = Number(total) / 10 ** digits;
  return invalid(result) ? NaN : result;
}
function calendarDate(y: number, m: number, d: number): string {
  if (y < 1000 || y > 9999) return '';
  const date = new Date(Date.UTC(y,m-1,d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m-1 && date.getUTCDate() === d ? date.toISOString().slice(0,10) : '';
}
const months = ['january','february','march','april','may','june','july','august','september','october','november','december'];
export function normalizeDate(value: unknown): string {
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? calendarDate(value.getUTCFullYear(), value.getUTCMonth()+1, value.getUTCDate()) : '';
  const text = cleanText(value);
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)?)?$/.exec(text);
  if (iso) return calendarDate(Number(iso[1]),Number(iso[2]),Number(iso[3]));
  const dmy = /^(\d{1,2})([/\.\-])(\d{1,2})\2(\d{4})$/.exec(text);
  if (dmy) return calendarDate(Number(dmy[4]),Number(dmy[3]),Number(dmy[1]));
  const named = /^(\d{1,2})[ -]([a-z]+)[ ,\-]+(\d{4})$/i.exec(text);
  const reverse = /^([a-z]+) (\d{1,2}),? (\d{4})$/i.exec(text);
  if (named || reverse) {
    const month = (named ? named[2] : reverse![1]).toLowerCase();
    const m = months.findIndex(x => x === month || x.slice(0,3) === month) + 1;
    return m ? calendarDate(Number((named || reverse)![3]),m,Number(named ? named[1] : reverse![2])) : '';
  }
  return '';
}
let counter = 0;
export function newImportId() {
  return globalThis.crypto?.randomUUID?.() || `import-${Date.now()}-${++counter}-${Math.random().toString(36).slice(2)}`;
}
function append<K,T>(map: Map<K,T[]>, key: K, item: T) { const bucket = map.get(key); if (bucket) bucket.push(item); else map.set(key,[item]); }

export function validateData(data: ProcessedData): string[] {
  const errors: string[] = [];
  const products = new Map(data.products.map(p => [p.id,p]));
  const customers = new Map(data.customers.map(c => [c.id,c]));
  const byCustomer = new Map<string,Invoice[]>(), byProduct = new Map<string,Invoice[]>();
  const signatures = new Map<string,string>();
  for (const [label, rows] of [['Product', data.products], ['Customer', data.customers], ['Invoice', data.invoices]] as const) {
    if (new Set(rows.map(row => row.id)).size !== rows.length) errors.push(`${label}: duplicate record IDs`);
  }
  data.invoices.forEach(i => {
    const label = `Invoice ${i.serialNumber || i.id}${i.source ? ` (${i.source}${i.sourceRow ? ':' + i.sourceRow : ''})` : ''}`;
    const p = products.get(i.productId), c = customers.get(i.customerId);
    const currency = normalizeCurrency(i.currency), tol = minorUnit(currency);
    append(byCustomer,i.customerId,i); append(byProduct,i.productId,i);
    if (!cleanText(i.serialNumber)) errors.push(`${label}: missing serial number`);
    if (!currency) errors.push(`${label}: missing or invalid currency; amounts cannot be safely aggregated`);
    if (!cleanText(i.customerName) || !c || normalizeName(i.customerName) !== normalizeName(c.name)) errors.push(`${label}: missing or unmatched customer`);
    if (!cleanText(i.productName) || !p || normalizeName(i.productName) !== normalizeName(p.name)) errors.push(`${label}: missing or unmatched product`);
    if (p && currency !== normalizeCurrency(p.currency)) errors.push(`${label}: product currency mismatch`);
    if (c && currency !== normalizeCurrency(c.currency)) errors.push(`${label}: customer currency mismatch`);
    if (invalid(i.quantity) || i.quantity === 0) errors.push(`${label}: invalid quantity`);
    if (invalid(i.tax) || i.tax > 100) errors.push(`${label}: invalid tax percentage`);
    if (invalid(i.totalAmount)) errors.push(`${label}: invalid total amount`);
    if (!normalizeDate(i.date)) errors.push(`${label}: missing or invalid date`);
    if (i.netAmount !== undefined && invalid(i.netAmount)) errors.push(`${label}: invalid net amount`);
    if (i.taxAmount !== undefined && invalid(i.taxAmount)) errors.push(`${label}: invalid VAT amount`);
    if (p && !invalid(p.tax) && !invalid(i.tax) && differs(p.tax,i.tax,1e-6)) errors.push(`${label}: invoice and product tax rates differ`);
    const expectedNet = p && !invalid(p.unitPrice) && !invalid(i.quantity) ? p.unitPrice * i.quantity : NaN;
    const net = i.netAmount !== undefined ? i.netAmount : expectedNet;
    if (!invalid(expectedNet) && !invalid(net) && differs(net,expectedNet,tol)) errors.push(`${label}: net amount differs from quantity × unit price (check discounts/charges)`);
    const expectedTax = !invalid(net) && !invalid(i.tax) && i.tax <= 100 ? net * i.tax / 100 : NaN;
    const vat = i.taxAmount !== undefined ? i.taxAmount : expectedTax;
    if (!invalid(expectedTax) && !invalid(vat) && differs(vat,expectedTax,tol)) errors.push(`${label}: VAT amount does not match net amount × tax rate`);
    if (!invalid(net) && !invalid(vat) && !invalid(i.totalAmount) && differs(i.totalAmount,net+vat,tol)) errors.push(`${label}: gross amount differs from net + VAT (check discounts/charges)`);
    if (cleanText(i.serialNumber) && cleanText(i.productName) && cleanText(i.customerName)) {
      const key = JSON.stringify([normalizeName(i.serialNumber), normalizeName(i.customerName), normalizeName(i.productName), normalizeDate(i.date), currency, i.quantity, i.tax, i.totalAmount, p?.unitPrice]);
      const first = signatures.get(key);
      if (first) errors.push(`${label}: potential duplicate invoice line (also ${first}); review before posting`);
      else signatures.set(key,label);
    }
  });
  data.products.forEach(p => {
    const label = `Product ${p.name || p.id}`, linked = byProduct.get(p.id) || [];
    if (!cleanText(p.name)) errors.push(`${label}: missing name`);
    if (invalid(p.quantity)) errors.push(`${label}: invalid quantity`);
    if (invalid(p.unitPrice)) errors.push(`${label}: invalid unit price`);
    if (invalid(p.tax) || p.tax > 100) errors.push(`${label}: invalid tax percentage`);
    if (invalid(p.priceWithTax)) errors.push(`${label}: invalid price with tax`);
    else if (!invalid(p.unitPrice) && !invalid(p.tax) && differs(p.priceWithTax,p.unitPrice * (1 + p.tax / 100),minorUnit(p.currency))) errors.push(`${label}: price with tax does not match unit price and tax`);
    if (!linked.length) errors.push(`${label}: no linked invoice lines`);
    else if (linked.every(i=>!invalid(i.quantity)) && !invalid(p.quantity) && differs(p.quantity,linked.reduce((s,i)=>s+i.quantity,0),1e-6)) errors.push(`${label}: quantity differs from linked invoice quantities`);
  });
  data.customers.forEach(c => {
    const label = `Customer ${c.name || c.id}`, linked = byCustomer.get(c.id) || [];
    if (!cleanText(c.name)) errors.push(`${label}: missing name`);
    if (!cleanText(c.phoneNumber) || c.phoneNumber === 'N/A') errors.push(`${label}: missing phone number`);
    if (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) errors.push(`${label}: invalid email address`);
    if (!linked.length) errors.push(`${label}: no linked invoice lines`);
    const currency = normalizeCurrency(c.currency);
    if (!currency || linked.some(i => normalizeCurrency(i.currency) !== currency)) errors.push(`${label}: mixed or unknown currency; customer total withheld`);
    else {
      const expected = sumAmounts(linked.map(i=>i.totalAmount),currency);
      if (invalid(expected)) errors.push(`${label}: invalid linked invoice totals; customer total cannot be verified`);
      if (invalid(c.totalPurchaseAmount)) errors.push(`${label}: invalid total purchase amount`);
      else if (!invalid(expected) && differs(c.totalPurchaseAmount,expected,minorUnit(currency))) errors.push(`${label}: total purchase amount differs from linked invoice totals`);
    }
  });
  return errors;
}
// Display a customer total only when every linked row uses the same known currency.
export function canAggregateCustomer(c: Customer, invoices: Invoice[]): boolean {
  const linked = invoices.filter(i=>i.customerId === c.id);
  const currency = normalizeCurrency(c.currency);
  return !!currency && linked.length > 0 && linked.every(i=>normalizeCurrency(i.currency) === currency && !invalid(i.totalAmount)) && Number.isFinite(sumAmounts(linked.map(i=>i.totalAmount),currency));
}
export function safeCustomerTotal(c: Customer, invoices: Invoice[]): number {
  if (!canAggregateCustomer(c,invoices) || invalid(c.totalPurchaseAmount)) return NaN;
  const expected = sumAmounts(invoices.filter(i=>i.customerId === c.id).map(i=>i.totalAmount), c.currency);
  return differs(c.totalPurchaseAmount, expected, minorUnit(c.currency)) ? NaN : c.totalPurchaseAmount;
}

type RawRow = Record<string, unknown>;
function rows(value: unknown, label: string): RawRow[] {
  const values = Array.isArray(value) ? value : null;
  if (!values || !values.every(row => row && typeof row === 'object' && !Array.isArray(row) && Object.keys(row).length)) throw new Error(`Invalid ${label} returned by extraction service`);
  return values as RawRow[];
}
const optionalNumber = (value: unknown, currency: string) => hasValue(value) ? parseFieldNumber(value,'money',currency) : undefined;
export function normalizeExtractedData(value: unknown, prefix = newImportId()): ProcessedData {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid extraction response');
  const data = value as RawRow;
  if (data.message || data.error) throw new Error(cleanText(data.message || data.error) || 'Extraction failed');
  const rawProducts = rows(data.ProductsTab, 'products'), rawCustomers = rows(data.CustomersTab, 'customers');
  const products: Product[] = rawProducts.map((p, i) => {
    const currency = normalizeCurrency(p.currency);
    const unitPrice = parseFieldNumber(p.unitPrice,'money',currency), tax = parseFieldNumber(p.tax,'rate');
    return { id: `${prefix}-product-${i}`, name: cleanText(p.name || p.productName), quantity: parseFieldNumber(p.quantity,'quantity'), unitPrice, tax, currency: normalizeCurrency(p.currency), priceWithTax: hasValue(p.priceWithTax) ? parseFieldNumber(p.priceWithTax,'money',currency) : unitPrice * (1 + tax / 100), ...(hasValue(p.discount) ? { discount: parseFieldNumber(p.discount,'money',currency) } : {}) };
  });
  const customers: Customer[] = rawCustomers.map((c,i) => ({ id: `${prefix}-customer-${i}`, name: cleanText(c.name || c.customerName), companyName: cleanText(c.companyName), phoneNumber: cleanText(c.phoneNumber), currency: normalizeCurrency(c.currency), totalPurchaseAmount: parseFieldNumber(c.totalPurchaseAmount,'money',normalizeCurrency(c.currency)), email: cleanText(c.email), address: cleanText(c.address) }));
  const invoiceRows = rows(data.InvoicesTab, 'invoices');
  if (!invoiceRows.length) throw new Error('No invoice records found');
  const invoices: Invoice[] = invoiceRows.map((r,i) => {
    const productName = cleanText(r.productName), customerName = cleanText(r.customerName), currency = normalizeCurrency(r.currency);
    if (!cleanText(r.serialNumber) && !productName && !customerName) throw new Error('Invoice row has no identifying information');
    const productMatches = products.filter(p => normalizeName(p.name) && normalizeName(p.name) === normalizeName(productName) && (!p.currency || !currency || p.currency === currency));
    const customerMatches = customers.filter(c => normalizeName(c.name) && normalizeName(c.name) === normalizeName(customerName) && (!c.currency || !currency || c.currency === currency));
    const p = productMatches.length === 1 ? productMatches[0] : undefined;
    const c = customerMatches.length === 1 ? customerMatches[0] : undefined;
    return { id: `${prefix}-invoice-${i}`, serialNumber: cleanText(r.serialNumber), customerName, productName, customerId: c?.id || '', productId: p?.id || '', quantity: parseFieldNumber(r.quantity,'quantity'), tax: parseFieldNumber(r.tax,'rate'), totalAmount: parseFieldNumber(r.totalAmount,'money',currency), netAmount: optionalNumber(r.netAmount,currency), taxAmount: optionalNumber(r.taxAmount,currency), currency, date: normalizeDate(r.date) };
  });
  // Infer a missing entity currency only from unanimous, known linked invoice currencies.
  for (const [entities, raw] of [[products,rawProducts],[customers,rawCustomers]] as const) {
    entities.forEach((entity,index) => {
      const linked = invoices.filter(i=>i.productId === entity.id || i.customerId === entity.id);
      const codes = new Set(linked.map(i=>normalizeCurrency(i.currency)));
      if (!hasValue(raw[index].currency) && !entity.currency && codes.size === 1 && !codes.has('')) entity.currency = [...codes][0];
    });
  }
  for (const c of customers) {
    if (!canAggregateCustomer(c,invoices)) { c.reportedPurchaseAmount = c.totalPurchaseAmount; c.totalPurchaseAmount = NaN; }
  }
  return { products, customers, invoices };
}
