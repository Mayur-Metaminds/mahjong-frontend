import { useState } from 'react';
import { Button, FormField, Input, Modal } from '@/components';
import type {
  ParlorTable,
  PlayingArea,
} from '@/utils/data/tables/inventory/tablesInventory';
import type { TableConfiguration } from '../api/setupApi';

interface TableForm {
  name: string;
  areaId: string;
  configurationId: string;
}

interface CreateTableModalProps {
  open: boolean;
  areas: PlayingArea[];
  configurations: TableConfiguration[];
  defaultAreaId?: string;
  editingTable?: ParlorTable | null;
  onClose: () => void;
  onCreateTable: (payload: TableForm) => Promise<unknown>;
  onUpdateTable?: (payload: TableForm & { id: string }) => Promise<unknown>;
}

const selectClass =
  'h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm outline-none focus:border-[var(--color-primary)]';

export function CreateTableModal(props: CreateTableModalProps) {
  if (!props.open) return null;
  return <TableEditor key={props.editingTable?.id ?? 'new'} {...props} />;
}

function TableEditor({
  areas,
  configurations,
  defaultAreaId,
  editingTable,
  onClose,
  onCreateTable,
  onUpdateTable,
}: CreateTableModalProps) {
  const [name, setName] = useState(editingTable?.name ?? '');
  const [areaChoice, setAreaChoice] = useState<string>();
  const areaId =
    areaChoice ??
    editingTable?.areaId ??
    areas.find(({ id }) => id === defaultAreaId)?.id ??
    areas[0]?.id ??
    '';
  const [tierChoice, setTierChoice] = useState(editingTable?.configurationId);
  const [saving, setSaving] = useState(false);
  const enabled = configurations.filter((config) => config.enabled);
  const privateLounge = areas.some(
    (area) => area.id === areaId && area.isPrivateLounge,
  );
  const defaultTier = privateLounge
    ? enabled.find(({ category }) => category === 'private_room')
    : (enabled.find(({ code }) => code === 'NORMAL') ??
      enabled.find(({ category }) => category === 'normal') ??
      enabled[0]);
  const configurationId = tierChoice ?? defaultTier?.id ?? '';
  const options = configurations.filter(
    (config) => config.enabled || config.id === editingTable?.configurationId,
  );

  return (
    <Modal
      open
      onClose={onClose}
      title={editingTable ? 'Edit Mahjerie Table' : 'Create Mahjerie Table'}
      subtitle="Assign a playing area and pricing tier to the table."
    >
      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          if (
            !name.trim() ||
            saving ||
            !options.some(({ id }) => id === configurationId)
          )
            return;
          setSaving(true);
          try {
            const values = { name: name.trim(), areaId, configurationId };
            if (editingTable && onUpdateTable)
              await onUpdateTable({ ...values, id: editingTable.id });
            else await onCreateTable(values);
          } finally {
            setSaving(false);
          }
        }}
      >
        <FormField label="Table Name" required>
          <Input
            aria-label="Table Name"
            placeholder="e.g. Table 07"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={120}
          />
        </FormField>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="Playing Area" required={!editingTable}>
            <select
              aria-label="Playing Area"
              value={areaId}
              onChange={(event) => setAreaChoice(event.target.value)}
              className={selectClass}
              required={!editingTable}
            >
              <option value="">Choose an area</option>
              {areas.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.name}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Pricing Tier" required>
            <select
              aria-label="Pricing Tier"
              value={configurationId}
              onChange={(event) => setTierChoice(event.target.value)}
              className={selectClass}
              required
            >
              <option value="">Choose a pricing tier</option>
              {options.map((tier) => (
                <option key={tier.id} value={tier.id}>
                  {tier.name}
                  {tier.enabled ? '' : ' (disabled)'}
                </option>
              ))}
            </select>
          </FormField>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={
              saving || !options.some(({ id }) => id === configurationId)
            }
          >
            {editingTable ? 'Save Changes' : 'Create Table'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
