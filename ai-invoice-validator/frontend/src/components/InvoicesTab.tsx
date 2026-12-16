import React, { useCallback } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import DataTable from './DataTable';
import EditableCell from './EditableCell';
import { Invoice } from '../types';
import { normalizeName, normalizeCurrency, sumAmounts } from '../utils/normalization';
import { updateInvoice } from '../store/slices/invoicesSlice';
import { updateProduct } from '../store/slices/productsSlice';
import { updateCustomer } from '../store/slices/customersSlice';
import {
  selectFlattenedInvoices,
  selectFlattenedProducts,
  selectFlattenedCustomers,
} from '../store/selectors';

// Component for displaying and managing invoice data
const InvoicesTab: React.FC = () => {
  const dispatch = useDispatch();
  const invoices = useSelector(selectFlattenedInvoices);
  const products = useSelector(selectFlattenedProducts);
  const customers = useSelector(selectFlattenedCustomers);

  // Handle updates to invoice data
  const handleUpdate = useCallback(
    (invoiceId: string, field: string, value: any) => {

      const invoice = invoices.find((i) => i.id === invoiceId);
      if (!invoice) {
        console.error('Invoice not found:', invoiceId);
        return;
      }

      const updatedInvoice = { ...invoice, [field]: value };
      // Let a corrected name reconnect a previously unmatched record when unique.
      if (field === 'productName' && !products.some(p => p.id === invoice.productId)) {
        const matches = products.filter(p => normalizeName(p.name) && normalizeName(p.name) === normalizeName(value) && normalizeCurrency(p.currency) === normalizeCurrency(invoice.currency));
        if (matches.length === 1) updatedInvoice.productId = matches[0].id;
      }
      if (field === 'customerName' && !customers.some(c => c.id === invoice.customerId)) {
        const matches = customers.filter(c => normalizeName(c.name) && normalizeName(c.name) === normalizeName(value) && normalizeCurrency(c.currency) === normalizeCurrency(invoice.currency));
        if (matches.length === 1) updatedInvoice.customerId = matches[0].id;
      }
      dispatch(updateInvoice(updatedInvoice));

      // Update related products and customers based on field changes
      switch (field) {
        case 'quantity': {
          const product = products.find((p) => p.id === invoice.productId);

          if (product) {
            const updatedProduct = {
              ...product,
              quantity: invoices.filter(i => i.productId === product.id).reduce((sum,i) => sum + (i.id === invoiceId ? Number(value) : i.quantity), 0),
            };
            dispatch(updateProduct(updatedProduct));
          } else {
            console.error('Product not found for ID:', invoice.productId);
          }
          break;
        }
        case 'tax': {
          const product = products.find((p) => p.id === invoice.productId);

          if (product) {
            const updatedProduct = {
              ...product,
              tax: Number(value),
              priceWithTax: product.unitPrice * (1 + Number(value) / 100),
            };
            dispatch(updateProduct(updatedProduct));
            invoices.filter(i => i.productId === product.id && i.id !== invoiceId).forEach(i => dispatch(updateInvoice({ ...i, tax: Number(value) })));
          }
          break;
        }
        case 'totalAmount': {
          const customer = customers.find((c) => c.id === invoice.customerId);

          if (customer) {
            const customerInvoices = invoices.filter(
              (inv) => inv.customerId === customer.id
            );
            const currency = normalizeCurrency(customer.currency);
            const totalPurchaseAmount = currency && customerInvoices.every(inv => normalizeCurrency(inv.currency) === currency)
              ? sumAmounts(customerInvoices.map(inv => inv.id === invoiceId ? Number(value) : inv.totalAmount), currency) : NaN;

            const updatedCustomer = {
              ...customer,
              totalPurchaseAmount,
            };
            dispatch(updateCustomer(updatedCustomer));
          }
          break;
        }
        case 'productName': {
          const product = products.find((p) => p.id === invoice.productId);

          if (product) {
            dispatch(updateProduct({ ...product, name: value }));
            // Update all invoices with this product
            const relatedInvoices = invoices.filter(
              (inv) => inv.productId === product.id && inv.id !== invoiceId
            );

            relatedInvoices.forEach((inv) => {
              dispatch(updateInvoice({ ...inv, productName: value }));
            });
          }
          break;
        }
        case 'customerName': {
          const customer = customers.find((c) => c.id === invoice.customerId);

          if (customer) {
            dispatch(updateCustomer({ ...customer, name: value }));
            // Update all invoices with this customer
            const relatedInvoices = invoices.filter(
              (inv) => inv.customerId === customer.id && inv.id !== invoiceId
            );

            relatedInvoices.forEach((inv) => {
              dispatch(updateInvoice({ ...inv, customerName: value }));
            });
          }
          break;
        }
      }
    },
    [dispatch, products, customers, invoices]
  );

  const columns = React.useMemo(
    () => [
      {
        key: 'serialNumber',
        header: 'Serial Number',
        render: (value: string, row: Invoice) => (
          <EditableCell
            value={value}
            onSave={(newValue) =>
              handleUpdate(row.id, 'serialNumber', newValue)
            }
          />
        ),
      },
      {
        key: 'customerName',
        header: 'Customer Name',
        render: (value: string, row: Invoice) => (
          <EditableCell
            value={value}
            onSave={(newValue) =>
              handleUpdate(row.id, 'customerName', newValue)
            }
          />
        ),
      },
      {
        key: 'productName',
        header: 'Product Name',
        render: (value: string, row: Invoice) => (
          <EditableCell
            value={value}
            onSave={(newValue) => handleUpdate(row.id, 'productName', newValue)}
          />
        ),
      },
      {
        key: 'quantity',
        header: 'Quantity',
        render: (value: number, row: Invoice) => (
          <EditableCell
            value={value}
            onSave={(newValue) =>
              handleUpdate(row.id, 'quantity', Number(newValue))
            }
            type="number"
          />
        ),
      },
      {
        key: 'tax',
        header: 'Tax',
        render: (value: number, row: Invoice) => (
          <EditableCell
            value={value ?? 0}
            onSave={(newValue) => handleUpdate(row.id, 'tax', Number(newValue))}
            type="number"
          />
        ),
      },
      { key: 'currency', header: 'Currency', render: (value: string) => value || 'Unknown — correct source' },
      { key: 'netAmount', header: 'Net Amount (source)', render: (value: number | undefined, row: Invoice) => <EditableCell value={value ?? ''} onSave={v => handleUpdate(row.id, 'netAmount', Number(v))} type="number" /> },
      { key: 'taxAmount', header: 'VAT Amount (source)', render: (value: number | undefined, row: Invoice) => <EditableCell value={value ?? ''} onSave={v => handleUpdate(row.id, 'taxAmount', Number(v))} type="number" /> },
      {
        key: 'totalAmount',
        header: 'Total Amount',
        render: (value: number, row: Invoice) => (
          <EditableCell
            value={value ?? 0}
            onSave={(newValue) =>
              handleUpdate(row.id, 'totalAmount', Number(newValue))
            }
            type="number"
          />
        ),
      },
      {
        key: 'date',
        header: 'Date',
        render: (value: string, row: Invoice) => (
          <EditableCell
            value={value}
            onSave={(newValue) => handleUpdate(row.id, 'date', newValue)}
          />
        ),
      },
      { key: 'source', header: 'Source', render: (value: string, row: Invoice) => value ? `${value}${row.sourceRow ? ':' + row.sourceRow : ''}` : '—' },
    ],
    [handleUpdate]
  );

  if (!invoices || invoices.length === 0) {
    return (
      <div className="p-4">
        <h2 className="text-xl font-semibold mb-4">Invoices</h2>
        <p>No invoices available</p>
      </div>
    );
  }

  return (
    <div className="p-4">
      <h2 className="text-xl font-semibold mb-4">Invoices</h2>
      <DataTable data={invoices} columns={columns} />
    </div>
  );
};

export default React.memo(InvoicesTab);
