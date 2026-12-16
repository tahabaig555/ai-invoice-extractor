import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { selectFlattenedInvoices, selectFlattenedProducts, selectFlattenedCustomers } from '../store/selectors';
import { validateData } from '../utils/normalization';

export default function ValidationSummary() {
  const invoices = useSelector(selectFlattenedInvoices);
  const products = useSelector(selectFlattenedProducts);
  const customers = useSelector(selectFlattenedCustomers);
  const errors = useMemo(() => validateData({ invoices, products, customers }), [invoices, products, customers]);
  if (!invoices.length && !products.length && !customers.length) return null;
  return <section className="mb-6 rounded-lg border border-gray-200 p-4" aria-label="Validation results">
    <div className="grid grid-cols-3 gap-3 text-sm mb-3">
      <div><strong className="text-lg">{invoices.length}</strong> invoice lines</div>
      <div><strong className="text-lg">{products.length}</strong> products</div>
      <div><strong className="text-lg">{customers.length}</strong> customers</div>
    </div>
    {errors.length ? <details className="text-sm text-amber-900" open><summary className="cursor-pointer font-medium">{errors.length} validation warnings — review extracted fields</summary><ul className="list-disc pl-5 mt-2 max-h-48 overflow-auto">{errors.map((error, i) => <li key={`${i}-${error}`}>{error}</li>)}</ul></details> : <p className="text-sm text-green-700">No validation warnings found. Always compare extracted data with the original invoice before posting.</p>}
  </section>;
}
