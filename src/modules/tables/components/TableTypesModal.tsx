import { useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import { Button, Checkbox, Dropdown, FormField, Input, Modal } from '@/components';
import { useTenantAccess } from '@/modules/access/hooks/useTenantAccess';
import { setupApi, type TableCategory } from '../api/setupApi';

export function TableTypesModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const access = useTenantAccess();
  const [saveSetup, saving] = setupApi.useSaveSetupMutation();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<TableCategory>('normal');
  const [allowsSharing, setAllowsSharing] = useState(true);

  if (!access.storeId) return null;
  const scope = { ...access.scope, storeId: access.storeId };
  const canCreate = access.allows('create', 'TableConfiguration', 'organization');

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || !canCreate || saving.isLoading) return;
    const code = trimmed
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 32);
    try {
      await saveSetup({
        scope,
        resource: 'pricingTiers',
        data: {
          code: code || `TYPE_${Date.now()}`,
          name: trimmed,
          category,
          allowsSharing: category === 'private_room' ? false : allowsSharing,
          defaultMaxPlayers: 4,
          enabled: true,
        },
      }).unwrap();
      setName('');
      toast.success('Table type created');
      onClose();
    } catch (error) {
      toast.error(
        (error as { message?: string }).message ??
          'Could not create table type',
      );
    }
  };

  return (
    <Modal
      open={open}
      onClose={saving.isLoading ? () => undefined : onClose}
      title="Add Table Type"
      subtitle="Create a reusable table configuration for your organization."
      maxWidthClass="max-w-md"
    >
      <form
        className="space-y-4"
        onSubmit={(event) => void handleCreate(event)}
      >
        <FormField label="Name" required>
          <Input
            placeholder="e.g. Grand Salon"
            value={name}
            maxLength={120}
            onChange={(e) => setName(e.target.value)}
          />
        </FormField>

        <FormField label="Category">
          <Dropdown
            fullWidth
            value={category}
            onChange={(value) => {
              const next = value as TableCategory;
              setCategory(next);
              if (next === 'private_room') setAllowsSharing(false);
            }}
            options={[
              { label: 'Normal', value: 'normal' },
              { label: 'Premium', value: 'premium' },
              { label: 'Private Room', value: 'private_room' },
            ]}
          />
        </FormField>

        {category !== 'private_room' && (
          <Checkbox
            checked={allowsSharing}
            onChange={setAllowsSharing}
            label="Allow shared (per-seat) bookings"
          />
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="secondary"
            disabled={saving.isLoading}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={!name.trim() || saving.isLoading}
          >
            Add Table Type
          </Button>
        </div>
      </form>
    </Modal>
  );
}
