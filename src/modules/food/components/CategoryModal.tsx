import { TaxRuleField } from '@/modules/taxes/TaxRuleField';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Button, FormField, Input, Modal } from '@/components';
import type { FoodCategoryInput, FoodCategoryRecord } from '../api/foodApi';

interface CategoryModalProps {
  open: boolean;
  editingCategory: FoodCategoryRecord | null;
  nextSortOrder: number;
  onClose: () => void;
  busy: boolean;
  onSave: (payload: FoodCategoryInput) => Promise<void>;
}

export function CategoryModal({
  open,
  editingCategory,
  nextSortOrder,
  onClose,
  onSave,
  busy,
}: CategoryModalProps) {
  const [name, setName] = useState(editingCategory?.name ?? '');
  const [description, setDescription] = useState(
    editingCategory?.description ?? '',
  );
  const [sortOrder, setSortOrder] = useState(
    String(editingCategory?.sortOrder ?? nextSortOrder),
  );
  const [isActive, setIsActive] = useState(editingCategory?.isActive ?? true);

  const [taxRuleId, setTaxRuleId] = useState(editingCategory?.taxRuleId ?? null);

  const handleSubmit = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error('Category name is required');
      return;
    }
    const order = Number(sortOrder);
    if (!Number.isInteger(order) || order < 1 || order > 2_147_483_647) {
      toast.error('Enter a whole sort order greater than zero');
      return;
    }
    void onSave({
      name: trimmed,
      description: description.trim() || null,
      sortOrder: order,
      isActive,
      taxRuleId: taxRuleId === (editingCategory?.taxRuleId ?? null) ? undefined : taxRuleId,
    });
  };

  return (
    <Modal
      open={open}
      onClose={busy ? () => undefined : onClose}
      title={editingCategory ? 'Edit Food Category' : 'Create Food Category'}
      subtitle="Organize menu items into categories for quick POS filtering."
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <FormField label="Category Name" required>
              <Input
                type="text"
                placeholder="e.g. Mocktails"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
              />
            </FormField>
          </div>
          <FormField label="Sort Order">
            <Input
              type="number"
              min={1}
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
            />
          </FormField>
        </div>

        <FormField label="Description (Optional)">
          <Input
            type="text"
            placeholder="Short note about this category..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={160}
          />
        </FormField>

        <TaxRuleField
          target="food"
          value={taxRuleId}
          onChange={setTaxRuleId}
          disabled={busy}
        />

        <div className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-muted)]/35 px-3.5 py-2.5">
          <div>
            <p className="text-xs font-medium text-[var(--text-primary)]">
              Show on Ordering Menu
            </p>
            <p className="typo-caption">
              {isActive
                ? 'Active — visible on POS menu'
                : 'Hidden from ordering menu'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isActive}
            onClick={() => setIsActive((prev) => !prev)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
              isActive
                ? 'bg-[var(--color-primary)]'
                : 'bg-[var(--border-default)]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                isActive ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button type="button" disabled={busy} onClick={handleSubmit}>
            {editingCategory ? 'Save Category' : 'Create Category'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
