import { useState } from "react";
import toast from "react-hot-toast";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Button, FormField, Input, Modal } from "@/components";
import { TaxRuleField } from "@/modules/taxes/TaxRuleField";
import { tenantApi, type OrganizationScope } from "@/modules/session/tenantApi";
import {
  membershipApi,
  type DiscountStackingMode,
  type MembershipPlan,
  type MembershipPlanInput,
} from "../../api/membershipApi";
import {
  minorToRupeesInput,
  rupeesToMinor,
  STACKING_MODE_LABELS,
} from "./membershipHelpers";

interface MembershipPlanModalProps {
  open: boolean;
  plan: MembershipPlan | null;
  scope: OrganizationScope;
  onClose: () => void;
}

export function MembershipPlanModal({
  open,
  plan,
  scope,
  onClose,
}: MembershipPlanModalProps) {
  const [name, setName] = useState(plan?.name ?? "");
  const [description, setDescription] = useState(plan?.description ?? "");
  const [priceRupees, setPriceRupees] = useState(
    plan ? minorToRupeesInput(plan.priceMinorUnits) : "",
  );
  const [taxRuleId, setTaxRuleId] = useState<string | null>(
    plan?.taxRuleId ?? null,
  );
  const [discountPct, setDiscountPct] = useState(
    plan ? String(plan.discountBps / 100) : "0",
  );
  const [durationDays, setDurationDays] = useState(
    String(plan?.durationDays ?? 30),
  );
  const [hasUsageLimit, setHasUsageLimit] = useState(
    plan?.hasUsageLimit ?? false,
  );
  const [usageLimitCount, setUsageLimitCount] = useState(
    plan?.usageLimitCount != null ? String(plan.usageLimitCount) : "",
  );
  const [storeId, setStoreId] = useState(plan?.storeId ?? "");
  const [discountStackingMode, setDiscountStackingMode] =
    useState<DiscountStackingMode>(plan?.discountStackingMode ?? "no_stack");
  const [isActive, setIsActive] = useState(plan?.isActive ?? true);

  const hasNonDefaultAdvanced = Boolean(
    plan &&
    (plan.durationDays !== 30 ||
      plan.hasUsageLimit ||
      plan.storeId ||
      plan.discountStackingMode !== "no_stack"),
  );
  const [showAdvanced, setShowAdvanced] = useState(hasNonDefaultAdvanced);

  const storesQuery = tenantApi.useStoresQuery(scope, { skip: !open });
  const [savePlan, saveState] = membershipApi.usePlanChangeMutation();

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (saveState.isLoading) return;

    const trimmedName = name.trim();
    if (!trimmedName) {
      toast.error("Plan name is required");
      return;
    }
    const parsedDuration = Math.round(Number(durationDays));
    if (!Number.isFinite(parsedDuration) || parsedDuration < 1) {
      toast.error("Duration must be at least 1 day");
      return;
    }
    const parsedDiscount = Number(discountPct);
    if (
      !Number.isFinite(parsedDiscount) ||
      parsedDiscount < 0 ||
      parsedDiscount > 100
    ) {
      toast.error("Discount must be between 0% and 100%");
      return;
    }
    const parsedUsageLimit = hasUsageLimit
      ? Math.round(Number(usageLimitCount))
      : null;
    if (hasUsageLimit && (!parsedUsageLimit || parsedUsageLimit < 1)) {
      toast.error("Usage limit count must be at least 1");
      return;
    }

    const data: MembershipPlanInput = {
      name: trimmedName,
      description: description.trim() || null,
      priceMinorUnits: rupeesToMinor(priceRupees),
      taxRuleId,
      discountBps: Math.round(parsedDiscount * 100),
      durationDays: parsedDuration,
      hasUsageLimit,
      usageLimitCount: hasUsageLimit ? parsedUsageLimit : null,
      storeId: storeId || null,
      discountStackingMode,
      ...(plan ? { isActive } : {}),
    };

    void savePlan({ scope, id: plan?.id, data })
      .unwrap()
      .then(() => {
        toast.success(
          plan ? "Membership plan updated" : "Membership plan created",
        );
        onClose();
      })
      .catch((error: { message?: string }) => {
        toast.error(error.message ?? "Could not save membership plan");
      });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={plan ? "Edit Membership Plan" : "Create Membership Plan"}
      subtitle="Default plans are Monthly (30 days) with unlimited visits."
      maxWidthClass="max-w-xl"
    >
      <form className="space-y-4" onSubmit={handleSubmit}>
        <FormField label="Plan name" required>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
            placeholder="e.g. Gold Monthly"
            required
          />
        </FormField>

        <FormField label="Description">
          <Input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={500}
            placeholder="Optional summary of member perks"
          />
        </FormField>

        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Plan price (₹, tax included)" required>
            <Input
              type="number"
              min={0}
              step="0.01"
              value={priceRupees}
              onChange={(e) => setPriceRupees(e.target.value)}
              placeholder="e.g. 2500"
              required
            />
          </FormField>

          <FormField label="Member discount (%)" required>
            <Input
              type="number"
              min={0}
              max={100}
              step="0.01"
              value={discountPct}
              onChange={(e) => setDiscountPct(e.target.value)}
              required
            />
          </FormField>
        </div>

        <TaxRuleField
          target="membership"
          value={taxRuleId}
          onChange={setTaxRuleId}
          storeId={storeId || null}
          organizationOnly={!storeId}
          prices={[{ label: "Plan price", amount: Number(priceRupees) }]}
        />

        <div className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-muted)]/40 px-3 py-2 text-xs text-[var(--text-secondary)]">
          <span>
            Validity:{" "}
            <strong className="text-[var(--text-primary)]">
              {durationDays || 30} days
            </strong>
            {" · "}
            Usage:{" "}
            <strong className="text-[var(--text-primary)]">
              {hasUsageLimit && usageLimitCount
                ? `${usageLimitCount} visits`
                : "No Usage Limit"}
            </strong>
          </span>
          <button
            type="button"
            className="inline-flex cursor-pointer items-center gap-1 font-medium text-[var(--color-primary)] hover:underline"
            onClick={() => setShowAdvanced((v) => !v)}
          >
            Advanced options
            {showAdvanced ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {showAdvanced && (
          <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-default)] p-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Duration (days)" required>
                <Input
                  type="number"
                  min={1}
                  max={3650}
                  value={durationDays}
                  onChange={(e) => setDurationDays(e.target.value)}
                  required
                />
              </FormField>

              <FormField label="Discount stacking mode">
                <select
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                  value={discountStackingMode}
                  onChange={(e) =>
                    setDiscountStackingMode(
                      e.target.value as DiscountStackingMode,
                    )
                  }
                >
                  {(
                    Object.keys(STACKING_MODE_LABELS) as DiscountStackingMode[]
                  ).map((mode) => (
                    <option key={mode} value={mode}>
                      {STACKING_MODE_LABELS[mode]}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>

            <div className="space-y-2">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={hasUsageLimit}
                  onChange={(e) => setHasUsageLimit(e.target.checked)}
                />
                Limit number of visits / bookings
              </label>
              {hasUsageLimit && (
                <FormField label="Usage limit count" required>
                  <Input
                    type="number"
                    min={1}
                    max={10000}
                    value={usageLimitCount}
                    onChange={(e) => setUsageLimitCount(e.target.value)}
                    placeholder="e.g. 10"
                    required
                  />
                </FormField>
              )}
            </div>

            <FormField label="Store scope">
              <select
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                value={storeId}
                onChange={(e) => {
                  setStoreId(e.target.value);
                  setTaxRuleId(null);
                }}
              >
                <option value="">All stores (Organization-wide)</option>
                {(storesQuery.currentData ?? []).map((store) => (
                  <option key={store.id} value={store.id}>
                    {store.name}
                  </option>
                ))}
              </select>
            </FormField>
          </div>
        )}

        {plan && (
          <label className="flex cursor-pointer items-center gap-2 text-sm text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
            />
            Plan is active and available for new assignments
          </label>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saveState.isLoading}>
            {saveState.isLoading
              ? "Saving…"
              : plan
                ? "Save changes"
                : "Create plan"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
