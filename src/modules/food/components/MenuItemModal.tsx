import { TaxRuleField } from '@/modules/taxes/TaxRuleField';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Button, Dropdown, FormField, Input, Modal } from '@/components';
import type { FoodMenuItem } from '@/utils/data/food/foodData';
import type { FoodCategoryRecord, FoodMenuInput } from '../api/foodApi';

const DIETARY_TAGS = [
  { value: 'VEGETARIAN', label: 'Vegetarian' },
  { value: 'CONTAINS_EGG', label: 'Contains egg' },
  { value: 'MEAT_POULTRY', label: 'Meat / poultry' },
  { value: 'JAIN_FRIENDLY', label: 'Jain-friendly' },
];

interface MenuItemModalProps {
  open: boolean;
  editingItem: FoodMenuItem | null;
  onClose: () => void;
  categories: FoodCategoryRecord[];
  busy: boolean;
  onSave: (payload: FoodMenuInput) => Promise<void>;
}

export function MenuItemModal({
  open,
  editingItem,
  onClose,
  onSave,
  categories,
  busy,
}: MenuItemModalProps) {
  const categoryOptions = categories.filter(
    (c) => c.isActive || c.id === editingItem?.categoryId,
  );
  const [name, setName] = useState(editingItem?.name ?? '');
  const [description, setDescription] = useState(
    editingItem?.description ?? '',
  );
  const [amount, setAmount] = useState(
    editingItem ? String(editingItem.amountInr) : '',
  );
  const [category, setCategory] = useState(editingItem?.categoryId ?? '');
  const selectedCategory = category || categoryOptions[0]?.id || '';
  const [isAvailable, setIsAvailable] = useState(
    editingItem?.isAvailable ?? true,
  );
  const [dietaryTags, setDietaryTags] = useState<string[]>(
  editingItem?.dietaryTags ?? [],
);

const toggleDietaryTag = (tag: string) => {
  setDietaryTags((current) =>
    current.includes(tag)
      ? current.filter((item) => item !== tag)
      : [...current, tag],
  );
};

  const [taxRuleId, setTaxRuleId] = useState(editingItem?.taxRuleId ?? null);

  const handleSubmit = () => {
    const trimmedName = name.trim();
    const numericAmount = Number(amount);
    if (!trimmedName) {
      toast.error('Item name is required');
      return;
    }
    const amountMinorUnits = Math.round(numericAmount * 100);
    if (
      !amount ||
      numericAmount < 0 ||
      !Number.isSafeInteger(amountMinorUnits) ||
      !/^\d+(\.\d{0,2})?$/.test(amount)
    ) {
      toast.error('Enter a valid amount (₹)');
      return;
    }
    if (!categoryOptions.some(({ id }) => id === selectedCategory)) {
      toast.error('Select a category');
      return;
    }
    void onSave({
      name: trimmedName,
      description: description.trim() || null,
      amountMinorUnits,
      categoryId: selectedCategory,
      isAvailable,
      taxRuleId: taxRuleId === (editingItem?.taxRuleId ?? null) ? undefined : taxRuleId,
      dietaryTags,
    });
  };

  return (
    <Modal
      open={open}
      onClose={busy ? () => undefined : onClose}
      title={editingItem ? 'Edit Menu Item' : 'Add Menu Item'}
      subtitle="Configure food or beverage item details and pricing."
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4">
        <FormField label="Item Name" required>
          <Input
            type="text"
            placeholder="e.g. Jasmine Green Tea Pot"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
          />
        </FormField>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="Category" required>
            <Dropdown
              fullWidth
              value={selectedCategory}
              onChange={setCategory}
              options={categoryOptions.map((c) => ({
                label: c.name,
                value: c.id,
              }))}
            />
          </FormField>

          <FormField label="Amount (₹)" required>
            <Input
              type="number"
              min={0}
              step={0.01}
              placeholder="e.g. 180"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </FormField>
        </div>

        <FormField label="Description">
          <Input
            type="text"
            placeholder="Short description for staff..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={200}
          />
        </FormField>

        <TaxRuleField
          target="food"
          value={taxRuleId}
          onChange={setTaxRuleId}
          disabled={busy}
          categoryTaxId={categoryOptions.find(({ id }) => id === selectedCategory)?.taxRuleId}
          prices={[{ label: 'Menu price', amount: amount === '' ? null : Number(amount) }]}
        />

        <FormField label="Dietary Classification">
          <div className="grid grid-cols-2 gap-2">
            {DIETARY_TAGS.map((tag) => {
              const selected = dietaryTags.includes(tag.value);

              return (
                <label
                  key={tag.value}
                  className={`flex cursor-pointer items-center gap-2 rounded-[var(--radius-md)] border px-3 py-2.5 text-sm transition-colors ${
                    selected
                      ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                      : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() => toggleDietaryTag(tag.value)}
                    className="accent-[var(--color-primary)]"
                  />
                  <span>{tag.label}</span>
                </label>
              );
            })}
          </div>
          <p className="typo-caption mt-1">
            Select all classifications that apply to this item.
          </p>
        </FormField>

        <div className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-muted)]/35 px-3.5 py-2.5">
          <div>
            <p className="text-xs font-medium text-[var(--text-primary)]">
              Available on Menu
            </p>
            <p className="typo-caption">
              {isAvailable
                ? 'Active — can be ordered'
                : 'Hidden / Out of Stock'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isAvailable}
            onClick={() => setIsAvailable((prev) => !prev)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
              isAvailable
                ? 'bg-[var(--color-primary)]'
                : 'bg-[var(--border-default)]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                isAvailable ? 'translate-x-6' : 'translate-x-1'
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
          <Button
            type="button"
            disabled={busy || !categoryOptions.length}
            onClick={handleSubmit}
          >
            {editingItem ? 'Save Changes' : 'Add Item'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
