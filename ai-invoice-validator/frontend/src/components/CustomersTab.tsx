import React from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { selectFlattenedCustomers, selectFlattenedInvoices } from '../store/selectors';
import { updateCustomer } from '../store/slices/customersSlice';
import { updateInvoicesByCustomer } from '../store/slices/invoicesSlice';
import DataTable from './DataTable';
import EditableCell from './EditableCell';
import { Customer } from '../types';
import { safeCustomerTotal, canAggregateCustomer } from '../utils/normalization';

// Component for displaying and managing customer data
const CustomersTab: React.FC = () => {
  const dispatch = useDispatch();

  // Get flattened customer data from Redux store
  const customers = useSelector(selectFlattenedCustomers);
  const invoices = useSelector(selectFlattenedInvoices);

  // Handle updates to customer data
  const handleUpdate = (customerId: string, field: string, value: any) => {
    const customer = customers.find((c) => c.id === customerId);
    if (!customer) return;

    // Update customer in store
    const updatedCustomer = { ...customer, [field]: value };
    dispatch(updateCustomer(updatedCustomer));

    // Update related invoices if customer name changes
    if (field === 'name') dispatch(updateInvoicesByCustomer({ customerId, updates: { customerName: String(value) } }));
  };

  // Column definitions for customer table
  const columns = [
    {
      key: 'name',
      header: 'Customer Name',
      render: (value: string, row: Customer) => (
        <EditableCell
          value={value || ''}
          onSave={(newValue) => handleUpdate(row.id, 'name', newValue)}
        />
      ),
    },
    {
      key: 'phoneNumber',
      header: 'Phone Number',
      render: (value: string, row: Customer) => (
        <EditableCell
          value={value || ''}
          onSave={(newValue) => handleUpdate(row.id, 'phoneNumber', newValue)}
        />
      ),
    },
    { key: 'currency', header: 'Currency', render: (value: string) => value || 'Unknown / mixed' },
    {
      key: 'totalPurchaseAmount',
      header: 'Reported / entered total',
      render: (_value: number, row: Customer) => (
        !canAggregateCustomer(row, invoices) ? <span>Withheld — check linked rows</span> : <EditableCell
          value={row.totalPurchaseAmount}
          onSave={(newValue) =>
            handleUpdate(row.id, 'totalPurchaseAmount', Number(newValue))
          }
          type="number"
        />
      ),
    },
    { key: 'verifiedTotal', header: 'Checked total', render: (_value: unknown, row: Customer) => { const total = safeCustomerTotal(row, invoices); return Number.isFinite(total) ? total : 'Withheld — review totals'; } },
    {
      key: 'email',
      header: 'Email',
      render: (value: string | undefined, row: Customer) => (
        <EditableCell
          value={value || ''}
          onSave={(newValue) => handleUpdate(row.id, 'email', newValue)}
        />
      ),
    },
    {
      key: 'address',
      header: 'Address',
      render: (value: string | undefined, row: Customer) => (
        <EditableCell
          value={value || ''}
          onSave={(newValue) => handleUpdate(row.id, 'address', newValue)}
        />
      ),
    },
  ];

  // Render loading state if no customers
  if (!customers || customers.length === 0) {
    return (
      <div className="p-4">
        <h2 className="text-xl font-semibold mb-4">Customers</h2>
        <p>No customers available</p>
      </div>
    );
  }

  // Render customer table
  return (
    <div className="p-4">
      <h2 className="text-xl font-semibold mb-4">Customers</h2>
      <DataTable data={customers} columns={columns} />
    </div>
  );
};

export default CustomersTab;
