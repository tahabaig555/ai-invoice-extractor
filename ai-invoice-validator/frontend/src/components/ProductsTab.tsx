import React from 'react';
import { toast } from 'react-toastify';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../store';
import { updateProduct } from '../store/slices/productsSlice';
import { updateInvoicesByProduct } from '../store/slices/invoicesSlice';
import DataTable from './DataTable';
import EditableCell from './EditableCell';
import { Product } from '../types';

// Component for displaying and managing product data
const ProductsTab: React.FC = () => {
  const dispatch = useDispatch();
  const products = useSelector((state: RootState) => state.products.items);
  const invoices = useSelector((state: RootState) => state.invoices.items);
  const loading = useSelector((state: RootState) => state.products.loading);

  if (loading) {
    return <div className="p-4">Loading...</div>;
  }

  if (!products || products.length === 0) {
    return (
      <div className="p-4">
        <h2 className="text-xl font-semibold mb-4">Products</h2>
        <p>No products available. Please upload data first.</p>
      </div>
    );
  }

  // Handle updates to product data
  const handleUpdate = (productId: string, field: string, value: any) => {
    const product = products.find((p) => p.id === productId);
    if (!product) return;

    if (field === 'quantity' && invoices.filter(i => i.productId === productId).length > 1) {
      toast.warning('Edit quantities in the Invoices tab when a product has multiple invoice lines.');
      return;
    }
    const updatedProduct = { ...product, [field]: value };
    if (field === 'priceWithTax') {
      if (!Number.isFinite(product.tax) || product.tax < 0) { toast.warning('Set a valid tax rate first.'); return; }
      updatedProduct.unitPrice = Number(value) / (1 + product.tax / 100);
    }
    dispatch(updateProduct(updatedProduct));

    // Only update fields that actually exist on invoice records.
    if (field === 'name' || field === 'tax') {
      dispatch(updateInvoicesByProduct({ productId, updates: field === 'name' ? { productName: String(value) } : { tax: Number(value) } }));
    } else if (field === 'quantity') {
      const linked = invoices.filter(i => i.productId === productId);
      if (linked.length === 1) dispatch(updateInvoicesByProduct({ productId, updates: { quantity: Number(value) } }));
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Name',
      render: (value: string, row: Product) => (
        <EditableCell
          value={value}
          onSave={(newValue) => handleUpdate(row.id, 'name', newValue)}
        />
      ),
    },
    {
      key: 'quantity',
      header: 'Quantity',
      render: (value: number, row: Product) => (
        <EditableCell
          value={value ?? 0}
          onSave={(newValue) =>
            handleUpdate(row.id, 'quantity', Number(newValue))
          }
          type="number"
        />
      ),
    },
    { key: 'currency', header: 'Currency', render: (value: string) => value || 'Unknown' },
    {
      key: 'unitPrice',
      header: 'Unit Price',
      render: (value: number, row: Product) => (
        <EditableCell
          value={value ?? 0}
          onSave={(newValue) =>
            handleUpdate(row.id, 'unitPrice', Number(newValue))
          }
          type="number"
        />
      ),
    },
    {
      key: 'tax',
      header: 'Tax',
      render: (value: number, row: Product) => (
        <EditableCell
          value={value ?? 0}
          onSave={(newValue) => handleUpdate(row.id, 'tax', Number(newValue))}
          type="number"
        />
      ),
    },
    {
      key: 'priceWithTax',
      header: 'Price with Tax',
      render: (value: number, row: Product) => (
        <EditableCell value={value} onSave={(newValue) => handleUpdate(row.id, 'priceWithTax', Number(newValue))} type="number" />
      ),
    },
    {
      key: 'discount',
      header: 'Discount',
      render: (value: number, row: Product) => (
        <EditableCell
          value={value ?? 0}
          onSave={(newValue) =>
            handleUpdate(row.id, 'discount', Number(newValue))
          }
          type="number"
        />
      ),
    },
  ];

  return (
    <div className="p-4">
      <h2 className="text-xl font-semibold mb-4">Products</h2>
      <DataTable data={products} columns={columns} />
    </div>
  );
};

export default ProductsTab;
