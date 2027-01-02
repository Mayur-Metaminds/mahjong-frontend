import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Button, FormField, Input, Modal } from "@/components";
import {
  PaymentPartsEditor,
  createDefaultPaymentParts,
  validateAndBuildPayments,
} from "@/components/payments/PaymentPartsEditor";
import { formatPrice } from "@/lib/formatPrice";
import { useSubmissionKey } from "@/lib/http/submissionKey";
import { taxesApi } from "@/modules/taxes/taxesApi";
import type { OrganizationScope } from "@/modules/session/tenantApi";
import { customersApi } from "../../api/customersApi";
import {
  membershipApi,
  type ActivationMode,
  type AssignMembershipInput,
  type MembershipDiscountType,
} from "../../api/membershipApi";
import {
  computeMembershipPricing,
  membershipTaxRule,
  rupeesToMinor,
} from "./membershipHelpers";

interface AssignMembershipModalProps {
  open: boolean;
  scope: OrganizationScope;
  storeId?: string;
  fixedCustomer?: {
    id: string;
    displayName: string;
    phone?: string;
  };
  onClose: () => void;
}

export function AssignMembershipModal({
  open,
  scope,
  storeId,
  fixedCustomer,
  onClose,
}: AssignMembershipModalProps) {
  const [planId, setPlanId] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerProfileId, setCustomerProfileId] = useState(
    fixedCustomer?.id ?? "",
  );
  const [customerFocused, setCustomerFocused] = useState(false);
  const [useCustomPrice, setUseCustomPrice] = useState(false);
  const [customPriceRupees, setCustomPriceRupees] = useState("");
  const [customPriceReason, setCustomPriceReason] = useState("");
  const [discountType, setDiscountType] =
    useState<MembershipDiscountType>("none");
  const [discountInput, setDiscountInput] = useState("");
  const [activationMode, setActivationMode] =
    useState<ActivationMode>("on_first_booking");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [paymentMode, setPaymentMode] = useState<"pay_now" | "pay_later">(
    "pay_now",
  );
  const [paymentParts, setPaymentParts] = useState(() =>
    createDefaultPaymentParts("UPI"),
  );
  const [partialPayment, setPartialPayment] = useState(false);
  const [notes, setNotes] = useState("");

  const plansQuery = membershipApi.usePlansQuery(
    { ...scope, page: 1, limit: 100 },
    { skip: !open },
  );
  const customersQuery = customersApi.useCustomersQuery(
    {
      ...scope,
      storeId: storeId ?? "",
      page: 1,
      search: customerSearch.trim() || undefined,
    },
    {
      skip:
        !open ||
        Boolean(fixedCustomer) ||
        !storeId ||
        Boolean(customerProfileId) ||
        customerSearch.trim().length < 2,
    },
  );

  const [assign, assignState] = membershipApi.useAssignMembershipMutation();
  const submission = useSubmissionKey();

  const activePlans = useMemo(
    () => (plansQuery.currentData?.items ?? []).filter((p) => p.isActive),
    [plansQuery.currentData],
  );
  const selectedPlan = useMemo(
    () => activePlans.find((p) => p.id === planId) ?? null,
    [activePlans, planId],
  );
  const taxRules = taxesApi.useTaxRulesQuery(
    { ...scope, storeId: storeId ?? selectedPlan?.storeId ?? undefined },
    { skip: !open },
  );
  const taxBps =
    membershipTaxRule(taxRules.currentData ?? [], selectedPlan?.taxRuleId)
      ?.rateBps ?? 0;

  const pricing = useMemo(
    () =>
      computeMembershipPricing({
        basePriceMinorUnits: selectedPlan?.priceMinorUnits ?? 0,
        useCustomPrice,
        customPriceRupees,
        discountType,
        discountInput,
        taxBps,
      }),
    [
      selectedPlan?.priceMinorUnits,
      useCustomPrice,
      customPriceRupees,
      discountType,
      discountInput,
      taxBps,
    ],
  );

  const totalPaymentMinorUnits =
    paymentMode === "pay_now"
      ? paymentParts.length === 1 && !partialPayment
        ? pricing.finalPriceMinorUnits
        : paymentParts.reduce(
            (sum, part) => sum + rupeesToMinor(part.amountStr),
            0,
          )
      : 0;

  const remainingMinorUnits = Math.max(
    0,
    pricing.finalPriceMinorUnits - totalPaymentMinorUnits,
  );

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (assignState.isLoading) return;

    const targetCustomerId = (fixedCustomer?.id ?? customerProfileId).trim();
    if (!targetCustomerId) {
      toast.error("Please select a customer");
      return;
    }
    if (!planId) {
      toast.error("Please select a membership plan");
      return;
    }
    if (useCustomPrice && !customPriceReason.trim()) {
      toast.error("Please enter a reason for custom pricing");
      return;
    }

    let startsAtIso: string | undefined;
    let endsAtIso: string | undefined;
    if (activationMode === "scheduled") {
      if (!startsAt) {
        toast.error("Please select a custom start date");
        return;
      }
      const start = new Date(startsAt);
      if (Number.isNaN(start.getTime())) {
        toast.error("Invalid start date");
        return;
      }
      startsAtIso = start.toISOString();
      if (endsAt) {
        const end = new Date(endsAt);
        if (Number.isNaN(end.getTime()) || !(end > start)) {
          toast.error("End date must be after start date");
          return;
        }
        endsAtIso = end.toISOString();
      }
    }

    const payment =
      paymentMode === "pay_now"
        ? validateAndBuildPayments(
            paymentParts,
            pricing.finalPriceMinorUnits,
            partialPayment,
          )
        : null;
    if (payment && !payment.ok) {
      toast.error(payment.error);
      return;
    }
    const validPayments = payment?.ok
      ? (payment.data.payments ??
        (pricing.finalPriceMinorUnits > 0 && payment.data.paymentMethod
          ? [
              {
                method: payment.data.paymentMethod,
                amountMinorUnits: pricing.finalPriceMinorUnits,
                paymentRef: payment.data.paymentRef,
              },
            ]
          : []))
      : [];

    const data: AssignMembershipInput = {
      customerProfileId: targetCustomerId,
      planId,
      activationMode,
      ...(startsAtIso ? { startsAt: startsAtIso } : {}),
      ...(endsAtIso ? { endsAt: endsAtIso } : {}),
      ...(useCustomPrice
        ? {
            customPriceMinorUnits: rupeesToMinor(customPriceRupees),
            customPriceReason: customPriceReason.trim(),
          }
        : {}),
      ...(discountType !== "none"
        ? {
            discountType,
            discountValue: pricing.discountValue,
          }
        : { discountType: "none" }),
      ...(storeId ? { storeId } : {}),
      ...(validPayments.length > 0 ? { payments: validPayments } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    };

    void assign({ scope, data, key: submission.for(data) })
      .unwrap()
      .then(() => {
        toast.success("Membership assigned");
        onClose();
      })
      .catch((error: { message?: string }) => {
        toast.error(error.message ?? "Could not assign membership");
      });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Assign Membership"
      subtitle="Configure pricing, activation timing, and payment collection."
      maxWidthClass="max-w-2xl"
    >
      <form className="space-y-4" onSubmit={handleSubmit}>
        {/* Customer */}
        {fixedCustomer ? (
          <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-muted)]/40 px-3 py-2 text-sm">
            <span className="typo-caption block">Member</span>
            <span className="font-medium text-[var(--text-primary)]">
              {fixedCustomer.displayName}
            </span>
            {fixedCustomer.phone && (
              <span className="ml-2 text-xs text-[var(--text-secondary)]">
                {fixedCustomer.phone}
              </span>
            )}
          </div>
        ) : (
          <div>
            <FormField label="Customer" required>
              {storeId ? (
                <div
                  className="relative"
                  onBlur={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                      setCustomerFocused(false);
                    }
                  }}
                >
                  <Input
                    value={customerSearch}
                    onChange={(e) => {
                      setCustomerSearch(e.target.value);
                      setCustomerProfileId("");
                      setCustomerFocused(true);
                    }}
                    onFocus={() => setCustomerFocused(true)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") setCustomerFocused(false);
                    }}
                    placeholder="Search by name or phone…"
                    maxLength={32}
                    autoComplete="off"
                    required
                  />
                  {customerFocused &&
                    !customerProfileId &&
                    customerSearch.trim().length >= 2 && (
                      <div
                        role="listbox"
                        aria-label="Matching customers"
                        className="absolute right-0 left-0 z-50 mt-1 max-h-56 overflow-y-auto rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] py-1 shadow-[var(--shadow-card)]"
                      >
                        {customersQuery.isFetching ? (
                          <div className="px-3 py-2 text-xs text-[var(--text-muted)]">
                            Searching customers…
                          </div>
                        ) : (customersQuery.currentData?.items.length ?? 0) ===
                          0 ? (
                          <div className="px-3 py-2 text-xs text-[var(--text-muted)]">
                            No matching customers
                          </div>
                        ) : (
                          customersQuery.currentData?.items.map((customer) => (
                            <button
                              key={customer.id}
                              type="button"
                              role="option"
                              aria-selected={false}
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => {
                                setCustomerProfileId(customer.id);
                                setCustomerSearch(customer.displayName);
                                setCustomerFocused(false);
                              }}
                              className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-[var(--bg-muted)]"
                            >
                              <span className="truncate font-medium text-[var(--text-primary)]">
                                {customer.displayName}
                              </span>
                              <span className="shrink-0 text-[var(--text-secondary)]">
                                {customer.phone}
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                </div>
              ) : (
                <Input
                  value={customerProfileId}
                  onChange={(e) => setCustomerProfileId(e.target.value)}
                  placeholder="Customer profile UUID"
                  required
                />
              )}
            </FormField>
          </div>
        )}

        {/* Plan */}
        <FormField label="Membership plan" required>
          <select
            className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
            value={planId}
            onChange={(e) => setPlanId(e.target.value)}
            required
          >
            <option value="">Select active plan</option>
            {activePlans.map((plan) => (
              <option key={plan.id} value={plan.id}>
                {plan.name} — {formatPrice(plan.priceMinorUnits ?? 0)} ·{" "}
                {plan.discountBps / 100}% off · {plan.durationDays ?? 30} days
              </option>
            ))}
          </select>
        </FormField>

        {/* Pricing & Discounts */}
        <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-default)] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="typo-label">Pricing &amp; Discounts</span>
            <div className="inline-flex rounded-[var(--radius-sm)] border border-[var(--border-default)] p-0.5 text-xs">
              <button
                type="button"
                className={`cursor-pointer rounded px-2.5 py-1 font-medium ${
                  !useCustomPrice
                    ? "bg-[var(--color-primary-soft)] text-[var(--color-primary)]"
                    : "text-[var(--text-secondary)]"
                }`}
                onClick={() => setUseCustomPrice(false)}
              >
                Default Plan Price
              </button>
              <button
                type="button"
                className={`cursor-pointer rounded px-2.5 py-1 font-medium ${
                  useCustomPrice
                    ? "bg-[var(--color-primary-soft)] text-[var(--color-primary)]"
                    : "text-[var(--text-secondary)]"
                }`}
                onClick={() => setUseCustomPrice(true)}
              >
                Custom Price
              </button>
            </div>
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
              <FormField label="Custom price reason" required>
                <Input
                  value={customPriceReason}
                  onChange={(e) => setCustomPriceReason(e.target.value)}
                  placeholder="e.g. Corporate / VIP negotiation"
                  required
                />
              </FormField>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <FormField label="Discount type">
              <select
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                value={discountType}
                onChange={(e) => {
                  setDiscountType(e.target.value as MembershipDiscountType);
                  setDiscountInput("");
                }}
              >
                <option value="none">No discount</option>
                <option value="flat">Flat (₹)</option>
                <option value="percent">Percentage (%)</option>
              </select>
            </FormField>

            {discountType !== "none" && (
              <FormField
                label={
                  discountType === "flat" ? "Discount (₹)" : "Discount (%)"
                }
              >
                <Input
                  type="number"
                  min={0}
                  max={discountType === "percent" ? 100 : undefined}
                  step="0.01"
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                  placeholder="0"
                />
              </FormField>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] bg-[var(--bg-muted)]/50 px-3 py-2 text-xs">
            <div className="space-x-3 text-[var(--text-secondary)]">
              <span>Base: {formatPrice(pricing.effectiveBaseMinorUnits)}</span>
              {pricing.discountAmountMinorUnits > 0 && (
                <span>
                  Discount: −{formatPrice(pricing.discountAmountMinorUnits)}
                </span>
              )}
              {pricing.taxMinorUnits > 0 && (
                <span>Tax included: {formatPrice(pricing.taxMinorUnits)}</span>
              )}
            </div>
            <div className="text-sm font-semibold text-[var(--text-primary)]">
              Final Total: {formatPrice(pricing.finalPriceMinorUnits)}
            </div>
          </div>
        </div>

        {/* Activation Mode */}
        <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-default)] p-3">
          <span className="typo-label block">Activation Timing</span>
          <div className="grid gap-2 sm:grid-cols-3">
            {(
              [
                {
                  id: "on_first_booking",
                  title: "Start on First Booking",
                  desc: "Recommended · Activates on first visit",
                },
                {
                  id: "immediate",
                  title: "Start Immediately",
                  desc: "Active right away from today",
                },
                {
                  id: "scheduled",
                  title: "Custom Start Date",
                  desc: "Pick exact start / end dates",
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setActivationMode(opt.id)}
                className={`cursor-pointer rounded-[var(--radius-md)] border p-2.5 text-left transition-colors ${
                  activationMode === opt.id
                    ? "border-[var(--color-primary)] bg-[var(--color-primary-soft)]/50"
                    : "border-[var(--border-default)] hover:bg-[var(--bg-muted)]/40"
                }`}
              >
                <span className="block text-xs font-semibold text-[var(--text-primary)]">
                  {opt.title}
                </span>
                <span className="block text-[11px] text-[var(--text-secondary)]">
                  {opt.desc}
                </span>
              </button>
            ))}
          </div>

          {activationMode === "scheduled" && (
            <div className="grid gap-3 pt-2 sm:grid-cols-2">
              <FormField label="Starts at" required>
                <Input
                  type="datetime-local"
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                  required
                />
              </FormField>
              <FormField label="Ends at (optional)">
                <Input
                  type="datetime-local"
                  value={endsAt}
                  onChange={(e) => setEndsAt(e.target.value)}
                />
              </FormField>
            </div>
          )}
        </div>

        {/* Payments */}
        <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-default)] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <FormField label="Payment Mode">
              <select
                className="h-9 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                value={paymentMode}
                onChange={(e) =>
                  setPaymentMode(e.target.value as "pay_now" | "pay_later")
                }
              >
                <option value="pay_now">Pay Now (Staff Verified)</option>
                <option value="pay_later">Pay Later</option>
              </select>
            </FormField>
          </div>

          {paymentMode === "pay_now" && (
            <div className="space-y-2">
              <PaymentPartsEditor
                totalInr={pricing.finalPriceMinorUnits / 100}
                parts={paymentParts}
                onChange={setPaymentParts}
                allowPartial={partialPayment}
                disabled={assignState.isLoading}
              />
              <label className="flex items-center gap-2 text-sm text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={partialPayment}
                  onChange={(e) => setPartialPayment(e.target.checked)}
                />
                Record a partial payment
              </label>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                <span>
                  Collecting now:{" "}
                  <strong className="text-[var(--text-primary)]">
                    {formatPrice(totalPaymentMinorUnits)}
                  </strong>
                </span>
                <span>
                  Remaining balance:{" "}
                  <strong className="text-[var(--text-primary)]">
                    {formatPrice(remainingMinorUnits)}
                  </strong>
                </span>
              </div>
            </div>
          )}
        </div>

        <FormField label="Notes (optional)">
          <Input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={500}
            placeholder="Internal notes for staff"
          />
        </FormField>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={assignState.isLoading}>
            {assignState.isLoading ? "Assigning…" : "Assign Membership"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
