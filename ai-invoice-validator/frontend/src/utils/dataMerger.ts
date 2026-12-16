import type { ProcessedData } from './normalization';
// A repeated identical internal ID is idempotent; conflicting payloads are unsafe.
// Distinct imports retain all rows so the validator can flag business duplicates.
// Records contain scalar values. Compare keys independently of property insertion order;
// preserve NaN vs null and missing vs explicit values instead of JSON coercion.
function sameRecord<T extends { id: string }>(a: T, b: T): boolean {
  const left = Object.keys(a) as (keyof T)[], right = Object.keys(b);
  return left.length === right.length && left.every(key => Object.prototype.hasOwnProperty.call(b,key) && Object.is(a[key], b[key]));
}
export const mergeDataSets = (dataSets: ProcessedData[]): ProcessedData => {
  const merge = <T extends { id: string }>(rows: T[]): T[] => {
    const result = new Map<string,T>();
    for (const row of rows) {
      const previous = result.get(row.id);
      if (previous && !sameRecord(previous,row)) throw new Error(`Conflicting internal record ID: ${row.id}`);
      if (!previous) result.set(row.id,row);
    }
    return [...result.values()];
  };
  return { products: merge(dataSets.flatMap(d => d.products)), customers: merge(dataSets.flatMap(d => d.customers)), invoices: merge(dataSets.flatMap(d => d.invoices)) };
};
