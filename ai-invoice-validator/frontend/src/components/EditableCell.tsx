import React, { useState, useEffect } from 'react';
import { Edit2, Check, X } from 'lucide-react';

// Interface for EditableCell component props
interface EditableCellProps {
  value: string | number;
  onSave: (newValue: string | number) => void;
  type?: 'text' | 'number';
}

// Component for editing a cell in a table
const EditableCell: React.FC<EditableCellProps> = ({
  value,
  onSave,
  type = 'text',
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(value);
  const [error, setError] = useState('');

  useEffect(() => {
    setEditValue(value);
  }, [value]);

  const handleSave = () => {
    if (type === 'number' && (String(editValue).trim() === '' || !Number.isFinite(Number(editValue)) || Number(editValue) < 0 || Number(editValue) > 1e12)) {
      setError('Enter a valid non-negative number');
      return;
    }
    setError('');
    onSave(type === 'number' ? Number(editValue) : String(editValue).trim());
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditValue(value);
    setError('');
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <div>
      <div className="flex items-center space-x-2">
        <input
          type={type}
          value={typeof editValue === 'number' && !Number.isFinite(editValue) ? '' : editValue}
          step={type === 'number' ? 'any' : undefined}
          aria-label="Edit cell value"
          onKeyDown={(e) => { if (e.key === 'Enter') handleSave(); if (e.key === 'Escape') handleCancel(); }}
          onChange={(e) => setEditValue(e.target.value)}
          className="w-full px-2 py-1 border rounded-md text-sm"
          autoFocus
        />
        <button
          aria-label="Save cell"
          onClick={handleSave}
          className="p-1 text-green-600 hover:text-green-800"
        >
          <Check className="w-4 h-4" />
        </button>
        <button
          aria-label="Cancel edit"
          onClick={handleCancel}
          className="p-1 text-red-600 hover:text-red-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      {error && <p className="text-xs text-red-700" role="alert">{error}</p>}
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between group">
      <span>{typeof value === 'number' && !Number.isFinite(value) ? 'Missing / invalid' : value || (value === 0 ? 0 : '—')}</span>
      <button
        aria-label="Edit cell"
        onClick={() => setIsEditing(true)}
        className="opacity-60 group-hover:opacity-100 focus:opacity-100 p-1 text-gray-400 hover:text-gray-600"
      >
        <Edit2 className="w-4 h-4" />
      </button>
    </div>
  );
};

export default EditableCell;
