import { useId, useState } from "react";
import { Button, FormField, Input, Modal } from "@/components";
import type {
  ParlorTable,
  PlayingArea,
} from "@/utils/data/tables/inventory/tablesInventory";
import type { PricingPlan, TableConfiguration } from "../api/setupApi";
import { Select } from "./ui/Select";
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

export function CreateTableModal(props: CreateTableModalProps) {
  if (!props.open) return null;
  return <TableEditor key={props.editingTable?.id ?? "new"} {...props} />;
}

function TableEditor({
  areas,
  configurations,
  pricingPlans,
  editingTable,
  onClose,
  onCreateTable,
  onUpdateTable,
}: CreateTableModalProps) {
  const [name, setName] = useState(editingTable?.name ?? "");
  const [areaChoice, setAreaChoice] = useState(editingTable?.areaId ?? "");

  const areaId = areaChoice;

  const [saving, setSaving] = useState(false);
  const sharingToggleId = useId();
  const [sharing, setSharing] = useState(editingTable?.isShareable ?? true);
  const [planChoice, setPlanChoice] = useState(
    editingTable?.pricingPlanId ?? "",
  );
  const privateLounge = areas.some(
    (area) => area.id === areaId && area.isPrivateLounge,
  );
  const [tierChoice, setTierChoice] = useState(
    editingTable?.configurationId ?? "",
  );

  const configurationId = tierChoice;
  const options = configurations.filter(
    (config) => config.enabled || config.id === editingTable?.configurationId,
  );

  const config = options.find(({ id }) => id === configurationId);
  const canShare =
    !privateLounge && config?.category === "normal" && config.allowsSharing;
  const isShareable = Boolean(canShare && sharing);
  const compatible = pricingPlans.filter(
    (plan) =>
      (plan.isActive &&
        (!isShareable || plan.openSeatPriceMinorUnits !== null)) ||
      (editingTable?.pricingPlanId === plan.id &&
        editingTable.isShareable === isShareable),
  );
  const pricingPlanId = compatible.some(({ id }) => id === planChoice)
    ? planChoice
    : "";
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
            <Select
              ariaLabel="Playing Area"
              value={areaId}
              onChange={setAreaChoice}
              placeholder="Choose an area"
              options={areas.map((area) => ({
                value: area.id,
                label: area.name,
              }))}
            />
          </FormField>
          <FormField label="Table type" required>
            <Select
              ariaLabel="Table type"
              value={configurationId}
              onChange={setTierChoice}
              placeholder="Choose a table type"
              options={options.map((tier) => ({
                value: tier.id,
                label: `${tier.name}${tier.enabled ? "" : " (disabled)"}`,
              }))}
            />
          </FormField>
        </div>
        {canShare ? (
          <div className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2">
            <label htmlFor={sharingToggleId} className="typo-label">
              Allow shared bookings
            </label>
            <button
              id={sharingToggleId}
              type="button"
              role="switch"
              aria-checked={sharing}
              disabled={saving}
              onClick={() => setSharing((previous) => !previous)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:outline-none disabled:opacity-50 ${
                sharing
                  ? "border-[var(--color-primary)] bg-[var(--color-primary)]"
                  : "border-[var(--border-strong)] bg-[var(--bg-muted)]"
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-4 w-4 rounded-full transition-transform ${
                  sharing
                    ? "translate-x-[22px] bg-[var(--color-primary-foreground)]"
                    : "translate-x-[3px] bg-[var(--text-secondary)]"
                }`}
              />
            </button>
          </div>
        ) : (
          <p className="typo-caption">Whole-table bookings only.</p>
        )}
        <FormField label="Pricing plan">
          <Select
            ariaLabel="Pricing plan"
            value={pricingPlanId}
            onChange={setPlanChoice}
            placeholder="Choose a pricing plan"
            options={[
              {
                value: "",
                label: "Unpriced — not bookable",
              },
              ...compatible.map((plan) => ({
                value: plan.id,
                label: `${plan.name}${plan.isActive ? "" : " (inactive)"}`,
              })),
            ]}
          />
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
