import { useState } from "react";
import { Button, FormField, Input, Modal } from "@/components";
import type {
  ParlorTable,
  PlayingArea,
} from "@/utils/data/tables/inventory/tablesInventory";
import type { PricingPlan, TableConfiguration } from "../api/setupApi";

interface TableForm {
  name: string;
  areaId: string;
  configurationId: string;
  pricingPlanId: string | null;
  isShareable: boolean;
}

interface CreateTableModalProps {
  open: boolean;
  areas: PlayingArea[];
  configurations: TableConfiguration[];
  pricingPlans: PricingPlan[];
  defaultAreaId?: string;
  editingTable?: ParlorTable | null;
  onClose: () => void;
  onCreateTable: (payload: TableForm) => Promise<unknown>;
  onUpdateTable?: (payload: TableForm & { id: string }) => Promise<unknown>;
}

const selectClass =
  "h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm outline-none focus:border-[var(--color-primary)]";

export function CreateTableModal(props: CreateTableModalProps) {
  if (!props.open) return null;
  return <TableEditor key={props.editingTable?.id ?? "new"} {...props} />;
}

function TableEditor({
  areas,
  configurations,
  pricingPlans,
  defaultAreaId,
  editingTable,
  onClose,
  onCreateTable,
  onUpdateTable,
}: CreateTableModalProps) {
  const [name, setName] = useState(editingTable?.name ?? "");
  const [areaChoice, setAreaChoice] = useState<string>();
  const areaId =
    areaChoice ??
    editingTable?.areaId ??
    areas.find(({ id }) => id === defaultAreaId)?.id ??
    areas[0]?.id ??
    "";
  const [tierChoice, setTierChoice] = useState(editingTable?.configurationId);
  const [saving, setSaving] = useState(false);
  const [sharing, setSharing] = useState(editingTable?.isShareable ?? true);
  const [planChoice, setPlanChoice] = useState(editingTable?.pricingPlanId ?? "");
  const enabled = configurations.filter((config) => config.enabled);
  const privateLounge = areas.some(
    (area) => area.id === areaId && area.isPrivateLounge,
  );
  const defaultTier = privateLounge
    ? enabled.find(({ category }) => category === "private_room")
    : (enabled.find(({ code }) => code === "NORMAL") ??
      enabled.find(({ category }) => category === "normal") ??
      enabled[0]);
  const configurationId = tierChoice ?? defaultTier?.id ?? "";
  const options = configurations.filter(
    (config) => config.enabled || config.id === editingTable?.configurationId,
  );

  const config = options.find(({ id }) => id === configurationId);
  const canShare = !privateLounge && config?.category === "normal" && config.allowsSharing;
  const isShareable = Boolean(canShare && sharing);
  const compatible = pricingPlans.filter((plan) =>
    (plan.isActive && (!isShareable || plan.openSeatPriceMinorUnits !== null)) ||
    (editingTable?.pricingPlanId === plan.id && editingTable.isShareable === isShareable),
  );
  const pricingPlanId = compatible.some(({ id }) => id === planChoice) ? planChoice : "";
  return (
    <Modal
      open
      onClose={onClose}
      title={editingTable ? "Edit Mahjerie Table" : "Create Mahjerie Table"}
      subtitle="Choose a table type and the pricing plan it uses."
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
            const values = {
              name: name.trim(),
              areaId,
              configurationId,
              pricingPlanId: pricingPlanId || null,
              isShareable,
            };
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
          <FormField label="Table type" required>
            <select
              aria-label="Table type"
              value={configurationId}
              onChange={(event) => setTierChoice(event.target.value)}
              className={selectClass}
              required
            >
              <option value="">Choose a table type</option>
              {options.map((tier) => (
                <option key={tier.id} value={tier.id}>
                  {tier.name}
                  {tier.enabled ? "" : " (disabled)"}
                </option>
              ))}
            </select>
          </FormField>
        </div>
        {canShare ? (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={sharing} onChange={(event) => setSharing(event.target.checked)} />
            Allow shared bookings
          </label>
        ) : <p className="typo-caption">Whole-table bookings only.</p>}
        <FormField label="Pricing plan">
          <select className={selectClass} aria-label="Pricing plan" value={pricingPlanId} onChange={(event) => setPlanChoice(event.target.value)}>
            <option value="">Unpriced — not bookable</option>
            {compatible.map((plan) => <option key={plan.id} value={plan.id}>{plan.name}{plan.isActive ? "" : " (inactive)"}</option>)}
          </select>
        </FormField>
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
            {editingTable ? "Save Changes" : "Create Table"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
