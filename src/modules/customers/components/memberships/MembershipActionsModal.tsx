import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Button, FormField, Input, Modal } from "@/components";
import { formatPrice } from "@/lib/formatPrice";
import type { OrganizationScope } from "@/modules/session/tenantApi";
import { taxesApi } from "@/modules/taxes/taxesApi";
import {
  membershipApi,
  type ActivationMode,
  type Membership,
  type MembershipDiscountType,
  type MembershipPlan,
  type MembershipRefundType,
} from "../../api/membershipApi";
import {
  computeMembershipPricing,
  formatMembershipDateTime,
  getProjectedResumeEndsAt,
  membershipTaxRule,
  minorToRupeesInput,
  PAYMENT_METHOD_OPTIONS,
  rupeesToMinor,
} from "./membershipHelpers";

export type MembershipActionType =
  "activate" | "pause" | "resume" | "upgrade" | "renew" | "payment" | "cancel";

interface MembershipActionsModalProps {
  open: boolean;
  action: MembershipActionType | null;
  membership: Membership | null;
  scope: OrganizationScope;
  storeId?: string;
  plans?: MembershipPlan[];
  onClose: () => void;
}

const ACTION_TITLES: Record<MembershipActionType, string> = {
  activate: "Activate Membership Now",
  pause: "Pause / Freeze Membership",
  resume: "Resume Membership",
  upgrade: "Upgrade Membership Plan",
  renew: "Renew Membership",
  payment: "Record Membership Payment",
  cancel: "Cancel Membership & Refund",
};

export function MembershipActionsModal({
  open,
  action,
  membership,
  scope,
  storeId,
  plans = [],
  onClose,
}: MembershipActionsModalProps) {
  const [startsAt, setStartsAt] = useState("");
  const [reason, setReason] = useState("");

  // Upgrade / Renew pricing state
  const [newPlanId, setNewPlanId] = useState("");
  const [durationDays, setDurationDays] = useState("30");
  const [useCustomPrice, setUseCustomPrice] = useState(false);
  const [customPriceRupees, setCustomPriceRupees] = useState("");
  const [customPriceReason, setCustomPriceReason] = useState("");
  const [discountType, setDiscountType] =
    useState<MembershipDiscountType>("none");
  const [discountInput, setDiscountInput] = useState("");
  const [upgradeActivationMode, setUpgradeActivationMode] =
    useState<ActivationMode>("immediate");

  // Payment / Top-up state
  const remainingBalance = Math.max(
    0,
    (membership?.finalAmountMinorUnits ?? 0) -
      (membership?.paidAmountMinorUnits ?? 0),
  );
  const [paymentMethod, setPaymentMethod] = useState("UPI");
  const [paymentAmountRupees, setPaymentAmountRupees] = useState(
    action === "payment" && remainingBalance > 0
      ? minorToRupeesInput(remainingBalance)
      : "",
  );
  const [paymentReference, setPaymentReference] = useState("");

  // Cancel & Refund state
  const paidMinorUnits = membership?.paidAmountMinorUnits ?? 0;
  const [refundType, setRefundType] = useState<MembershipRefundType>("none");
  const [refundPct, setRefundPct] = useState("100");
  const [refundCustomRupees, setRefundCustomRupees] = useState("");
  const [refundMethod, setRefundMethod] = useState("UPI");

  const [activateMut, activateState] =
    membershipApi.useActivateMembershipMutation();
  const [pauseMut, pauseState] = membershipApi.usePauseMembershipMutation();
  const [resumeMut, resumeState] = membershipApi.useResumeMembershipMutation();
  const [upgradeMut, upgradeState] =
    membershipApi.useUpgradeMembershipMutation();
  const [renewMut, renewState] = membershipApi.useRenewMembershipMutation();
  const [cancelMut, cancelState] = membershipApi.useCancelMembershipMutation();
  const [paymentMut, paymentState] =
    membershipApi.useRecordMembershipPaymentMutation();

  const busy =
    activateState.isLoading ||
    pauseState.isLoading ||
    resumeState.isLoading ||
    upgradeState.isLoading ||
    renewState.isLoading ||
    cancelState.isLoading ||
    paymentState.isLoading;

  const currentPlan = useMemo(
    () => plans.find((p) => p.id === membership?.planId) ?? null,
    [plans, membership?.planId],
  );
  const upgradeablePlans = useMemo(
    () => plans.filter((p) => p.isActive && p.id !== membership?.planId),
    [plans, membership?.planId],
  );
  const selectedUpgradePlan = useMemo(
    () => upgradeablePlans.find((p) => p.id === newPlanId) ?? null,
    [upgradeablePlans, newPlanId],
  );
  const pricingPlan = action === "upgrade" ? selectedUpgradePlan : currentPlan;
  const taxRules = taxesApi.useTaxRulesQuery(
    { ...scope, storeId: storeId ?? pricingPlan?.storeId ?? undefined },
    { skip: !open || (action !== "upgrade" && action !== "renew") },
  );
  const taxBps =
    membershipTaxRule(taxRules.currentData ?? [], pricingPlan?.taxRuleId)
      ?.rateBps ?? 0;

  const baseForPricing =
    action === "upgrade"
      ? (selectedUpgradePlan?.priceMinorUnits ?? 0)
      : (currentPlan?.priceMinorUnits ?? membership?.basePriceMinorUnits ?? 0);

  const pricing = useMemo(
    () =>
      computeMembershipPricing({
        basePriceMinorUnits: baseForPricing,
        useCustomPrice,
        customPriceRupees,
        discountType,
        discountInput,
        taxBps,
      }),
    [
      baseForPricing,
      useCustomPrice,
      customPriceRupees,
      discountType,
      discountInput,
      taxBps,
    ],
  );

  const computedRefundMinorUnits = useMemo(() => {
    if (refundType === "none") return 0;
    if (refundType === "full") return paidMinorUnits;
    if (refundType === "percentage") {
      const pct = Math.min(100, Math.max(0, Number(refundPct) || 0));
      return Math.round((paidMinorUnits * Math.round(pct * 100)) / 10000);
    }
    return Math.min(paidMinorUnits, rupeesToMinor(refundCustomRupees));
  }, [refundType, paidMinorUnits, refundPct, refundCustomRupees]);

  if (!open || !action || !membership) return null;

  const projectedResumeEnd =
    action === "resume" ? getProjectedResumeEndsAt(membership) : null;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;

    const fail = (error: { message?: string }) =>
      toast.error(error.message ?? "Action failed");

    if (action === "activate") {
      const startsAtIso = startsAt
        ? new Date(startsAt).toISOString()
        : undefined;
      void activateMut({
        scope,
        membershipId: membership.id,
        data: startsAtIso ? { startsAt: startsAtIso } : {},
      })
        .unwrap()
        .then(() => {
          toast.success("Membership activated");
          onClose();
        })
        .catch(fail);
      return;
    }

    if (action === "pause") {
      void pauseMut({
        scope,
        membershipId: membership.id,
        data: reason.trim() ? { reason: reason.trim() } : {},
      })
        .unwrap()
        .then(() => {
          toast.success("Membership paused");
          onClose();
        })
        .catch(fail);
      return;
    }

    if (action === "resume") {
      void resumeMut({ scope, membershipId: membership.id })
        .unwrap()
        .then(() => {
          toast.success("Membership resumed");
          onClose();
        })
        .catch(fail);
      return;
    }

    if (action === "payment") {
      const amt = rupeesToMinor(paymentAmountRupees);
      if (amt <= 0) {
        toast.error("Enter a valid payment amount");
        return;
      }
      void paymentMut({
        scope,
        membershipId: membership.id,
        data: {
          paymentMethod,
          amountMinorUnits: amt,
          ...(paymentReference.trim()
            ? { paymentRef: paymentReference.trim() }
            : {}),
          ...(storeId ? { storeId } : {}),
        },
      })
        .unwrap()
        .then(() => {
          toast.success("Payment recorded");
          onClose();
        })
        .catch(fail);
      return;
    }

    if (action === "upgrade") {
      if (!newPlanId) {
        toast.error("Select a plan to upgrade to");
        return;
      }
      if (useCustomPrice && !customPriceReason.trim()) {
        toast.error("Provide a reason for custom / prorated pricing");
        return;
      }
      const payAmt = rupeesToMinor(paymentAmountRupees);
      void upgradeMut({
        scope,
        membershipId: membership.id,
        data: {
          newPlanId,
          activationMode: upgradeActivationMode,
          ...(upgradeActivationMode === "scheduled" && startsAt
            ? { startsAt: new Date(startsAt).toISOString() }
            : {}),
          ...(useCustomPrice
            ? {
                customPriceMinorUnits: rupeesToMinor(customPriceRupees),
                customPriceReason: customPriceReason.trim(),
              }
            : {}),
          ...(discountType !== "none"
            ? { discountType, discountValue: pricing.discountValue }
            : { discountType: "none" }),
          ...(payAmt > 0
            ? {
                payments: [
                  {
                    method: paymentMethod,
                    amountMinorUnits: payAmt,
                    ...(paymentReference.trim()
                      ? { paymentRef: paymentReference.trim() }
                      : {}),
                  },
                ],
              }
            : {}),
        },
      })
        .unwrap()
        .then(() => {
          toast.success("Membership upgraded");
          onClose();
        })
        .catch(fail);
      return;
    }

    if (action === "renew") {
      const parsedDays = Math.round(Number(durationDays));
      if (!Number.isFinite(parsedDays) || parsedDays < 1) {
        toast.error("Duration must be at least 1 day");
        return;
      }
      if (useCustomPrice && !customPriceReason.trim()) {
        toast.error("Provide a reason for custom pricing");
        return;
      }
      const payAmt = rupeesToMinor(paymentAmountRupees);
      void renewMut({
        scope,
        membershipId: membership.id,
        data: {
          durationDays: parsedDays,
          ...(useCustomPrice
            ? {
                customPriceMinorUnits: rupeesToMinor(customPriceRupees),
                customPriceReason: customPriceReason.trim(),
              }
            : {}),
          ...(discountType !== "none"
            ? { discountType, discountValue: pricing.discountValue }
            : { discountType: "none" }),
          ...(payAmt > 0
            ? {
                payments: [
                  {
                    method: paymentMethod,
                    amountMinorUnits: payAmt,
                    ...(paymentReference.trim()
                      ? { paymentRef: paymentReference.trim() }
                      : {}),
                  },
                ],
              }
            : {}),
        },
      })
        .unwrap()
        .then(() => {
          toast.success("Membership renewed");
          onClose();
        })
        .catch(fail);
      return;
    }

    if (action === "cancel") {
      const pct = Math.min(100, Math.max(0, Number(refundPct) || 0));
      void cancelMut({
        scope,
        membershipId: membership.id,
        data: {
          ...(reason.trim() ? { reason: reason.trim() } : {}),
          refundType,
          ...(refundType === "percentage"
            ? { refundPercentageBps: Math.round(pct * 100) }
            : {}),
          ...(refundType === "custom"
            ? { customRefundMinorUnits: computedRefundMinorUnits }
            : {}),
          ...(computedRefundMinorUnits > 0 ? { refundMethod } : {}),
        },
      })
        .unwrap()
        .then(() => {
          toast.success("Membership cancelled");
          onClose();
        })
        .catch(fail);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={ACTION_TITLES[action]}
      subtitle={
        membership.planName
          ? `${membership.planName}${membership.customerName ? ` · ${membership.customerName}` : ""}`
          : undefined
      }
      maxWidthClass={
        action === "upgrade" || action === "renew" ? "max-w-xl" : "max-w-lg"
      }
    >
      <form className="space-y-4" onSubmit={handleSubmit}>
        {action === "activate" && (
          <>
            <p className="text-sm text-[var(--text-secondary)]">
              This will activate the pending membership and start its validity
              window immediately (or at the custom start time below).
            </p>
            <FormField label="Start time (optional, defaults to now)">
              <Input
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
              />
            </FormField>
          </>
        )}

        {action === "pause" && (
          <>
            <p className="text-sm text-[var(--text-secondary)]">
              Pausing freezes member benefits. When resumed later, the
              membership expiry date will automatically extend by the paused
              duration.
            </p>
            <FormField label="Freeze / pause reason">
              <Input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Travelling out of town"
              />
            </FormField>
          </>
        )}

        {action === "resume" && (
          <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-muted)]/40 p-3 text-sm">
            <p>
              Paused since:{" "}
              <strong>{formatMembershipDateTime(membership.pausedAt)}</strong>
            </p>
            {membership.pauseReason && (
              <p className="text-xs text-[var(--text-secondary)]">
                Reason: {membership.pauseReason}
              </p>
            )}
            <p>
              Previous expiry:{" "}
              <strong>{formatMembershipDateTime(membership.endsAt)}</strong>
            </p>
            <p className="text-[var(--color-primary)]">
              Projected new expiry:{" "}
              <strong>{formatMembershipDateTime(projectedResumeEnd)}</strong>
            </p>
          </div>
        )}

        {action === "payment" && (
          <>
            <div className="grid grid-cols-3 gap-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-muted)]/40 p-3 text-xs">
              <div>
                <span className="typo-caption block">Final Price</span>
                <strong className="text-sm text-[var(--text-primary)]">
                  {formatPrice(membership.finalAmountMinorUnits ?? 0)}
                </strong>
              </div>
              <div>
                <span className="typo-caption block">Paid</span>
                <strong className="text-sm text-[var(--text-primary)]">
                  {formatPrice(membership.paidAmountMinorUnits ?? 0)}
                </strong>
              </div>
              <div>
                <span className="typo-caption block">Balance</span>
                <strong className="text-sm text-[var(--color-primary)]">
                  {formatPrice(remainingBalance)}
                </strong>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Payment method" required>
                <select
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                >
                  {PAYMENT_METHOD_OPTIONS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField label="Amount (₹)" required>
                <Input
                  type="number"
                  min={0.01}
                  step="0.01"
                  value={paymentAmountRupees}
                  onChange={(e) => setPaymentAmountRupees(e.target.value)}
                  required
                />
              </FormField>
            </div>
            <FormField label="Reference (optional)">
              <Input
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder="UTR / card auth / receipt #"
              />
            </FormField>
          </>
        )}

        {(action === "upgrade" || action === "renew") && (
          <>
            {action === "upgrade" ? (
              <FormField label="New membership plan" required>
                <select
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                  value={newPlanId}
                  onChange={(e) => {
                    setNewPlanId(e.target.value);
                    const p = upgradeablePlans.find(
                      (item) => item.id === e.target.value,
                    );
                    if (p && !useCustomPrice) {
                      setCustomPriceRupees(
                        minorToRupeesInput(p.priceMinorUnits),
                      );
                    }
                  }}
                  required
                >
                  <option value="">Select target plan</option>
                  {upgradeablePlans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {formatPrice(p.priceMinorUnits ?? 0)} ·{" "}
                      {p.discountBps / 100}% off
                    </option>
                  ))}
                </select>
              </FormField>
            ) : (
              <FormField label="Renewal duration (days)" required>
                <Input
                  type="number"
                  min={1}
                  max={3650}
                  value={durationDays}
                  onChange={(e) => setDurationDays(e.target.value)}
                  required
                />
              </FormField>
            )}

            <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-default)] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="typo-label">Pricing</span>
                <label className="flex cursor-pointer items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    checked={useCustomPrice}
                    onChange={(e) => setUseCustomPrice(e.target.checked)}
                  />
                  Use custom / prorated price
                </label>
              </div>
              {useCustomPrice && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <FormField label="Custom price (₹, tax included)" required>
                    <Input
                      type="number"
                      min={0}
                      step="0.01"
                      value={customPriceRupees}
                      onChange={(e) => setCustomPriceRupees(e.target.value)}
                      required
                    />
                  </FormField>
                  <FormField label="Reason" required>
                    <Input
                      value={customPriceReason}
                      onChange={(e) => setCustomPriceReason(e.target.value)}
                      placeholder="e.g. Prorated upgrade difference"
                      required
                    />
                  </FormField>
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-3">
                <FormField label="Discount">
                  <select
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--text-primary)]"
                    value={discountType}
                    onChange={(e) => {
                      setDiscountType(e.target.value as MembershipDiscountType);
                      setDiscountInput("");
                    }}
                  >
                    <option value="none">None</option>
                    <option value="flat">Flat (₹)</option>
                    <option value="percent">Percent (%)</option>
                  </select>
                </FormField>
                {discountType !== "none" && (
                  <FormField
                    label={
                      discountType === "flat" ? "Amount (₹)" : "Percent (%)"
                    }
                  >
                    <Input
                      type="number"
                      min={0}
                      max={discountType === "percent" ? 100 : undefined}
                      step="0.01"
                      value={discountInput}
                      onChange={(e) => setDiscountInput(e.target.value)}
                    />
                  </FormField>
                )}
              </div>
              <div className="flex items-center justify-between rounded bg-[var(--bg-muted)]/50 px-3 py-2 text-xs">
                <span className="text-[var(--text-secondary)]">
                  Final {action === "upgrade" ? "upgrade" : "renewal"} total
                  (tax included: {formatPrice(pricing.taxMinorUnits)})
                </span>
                <strong className="text-sm text-[var(--text-primary)]">
                  {formatPrice(pricing.finalPriceMinorUnits)}
                </strong>
              </div>
            </div>

            {action === "upgrade" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField label="Activation mode">
                  <select
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                    value={upgradeActivationMode}
                    onChange={(e) =>
                      setUpgradeActivationMode(e.target.value as ActivationMode)
                    }
                  >
                    <option value="immediate">Immediate</option>
                    <option value="on_first_booking">On first booking</option>
                    <option value="scheduled">Custom start date</option>
                  </select>
                </FormField>
                {upgradeActivationMode === "scheduled" && (
                  <FormField label="Starts at">
                    <Input
                      type="datetime-local"
                      value={startsAt}
                      onChange={(e) => setStartsAt(e.target.value)}
                    />
                  </FormField>
                )}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              <FormField label="Top-up payment method">
                <select
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--text-primary)]"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                >
                  {PAYMENT_METHOD_OPTIONS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField label="Collect now (₹, optional)">
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={paymentAmountRupees}
                  onChange={(e) => setPaymentAmountRupees(e.target.value)}
                  placeholder="0"
                />
              </FormField>
              <FormField label="Reference">
                <Input
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  placeholder="Optional"
                />
              </FormField>
            </div>
          </>
        )}

        {action === "cancel" && (
          <>
            <FormField label="Cancellation reason">
              <Input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Member requested cancellation"
              />
            </FormField>

            <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-default)] p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="typo-label">Refund Calculator</span>
                <span className="text-[var(--text-secondary)]">
                  Paid so far:{" "}
                  <strong className="text-[var(--text-primary)]">
                    {formatPrice(paidMinorUnits)}
                  </strong>
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(
                  [
                    { id: "none", label: "No Refund" },
                    { id: "full", label: "Full Refund" },
                    { id: "percentage", label: "Percentage %" },
                    { id: "custom", label: "Custom ₹" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRefundType(opt.id)}
                    className={`cursor-pointer rounded-[var(--radius-sm)] border px-2.5 py-1.5 text-xs font-medium ${
                      refundType === opt.id
                        ? "border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]"
                        : "border-[var(--border-default)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {refundType === "percentage" && (
                <FormField label="Refund percentage (%)">
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    value={refundPct}
                    onChange={(e) => setRefundPct(e.target.value)}
                  />
                </FormField>
              )}

              {refundType === "custom" && (
                <FormField label="Custom refund amount (₹)">
                  <Input
                    type="number"
                    min={0}
                    max={paidMinorUnits / 100}
                    step="0.01"
                    value={refundCustomRupees}
                    onChange={(e) => setRefundCustomRupees(e.target.value)}
                  />
                </FormField>
              )}

              {computedRefundMinorUnits > 0 && (
                <FormField label="Refund method">
                  <select
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                    value={refundMethod}
                    onChange={(e) => setRefundMethod(e.target.value)}
                  >
                    {PAYMENT_METHOD_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </FormField>
              )}

              <div className="flex items-center justify-between rounded bg-[var(--bg-muted)]/50 px-3 py-2 text-xs">
                <span className="text-[var(--text-secondary)]">
                  Refund amount
                </span>
                <strong className="text-sm text-[var(--color-danger)]">
                  {formatPrice(computedRefundMinorUnits)}
                </strong>
              </div>
            </div>
          </>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button
            type="submit"
            variant={action === "cancel" ? "danger" : "primary"}
            disabled={busy}
          >
            {busy
              ? "Processing…"
              : action === "activate"
                ? "Activate Now"
                : action === "pause"
                  ? "Pause Membership"
                  : action === "resume"
                    ? "Resume Membership"
                    : action === "upgrade"
                      ? "Confirm Upgrade"
                      : action === "renew"
                        ? "Confirm Renewal"
                        : action === "payment"
                          ? "Record Payment"
                          : "Cancel Membership"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
