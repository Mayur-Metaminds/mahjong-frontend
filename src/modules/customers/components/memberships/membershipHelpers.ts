import type {
  DiscountStackingMode,
  Membership,
  MembershipDiscountType,
  MembershipPaymentStatus,
  MembershipStatus,
} from "../../api/membershipApi";
import type { TaxRule } from "@/modules/taxes/taxesApi";
import { taxDefault } from "@/modules/taxes/taxDefault";

export function membershipTaxRule(
  rules: TaxRule[],
  taxRuleId: string | null | undefined,
) {
  const applicable = rules.filter(
    (rule) =>
      rule.isActive &&
      (rule.appliesTo === "membership" || rule.appliesTo === "all"),
  );
  return (
    applicable.find((rule) => rule.id === taxRuleId) ??
    taxDefault(applicable, "membership")
  );
}

export type BadgeTone =
  "primary" | "accent" | "success" | "warning" | "danger" | "info" | "neutral";

export const STATUS_META: Record<
  MembershipStatus,
  { label: string; tone: BadgeTone }
> = {
  pending_activation: { label: "Pending Activation", tone: "info" },
  active: { label: "Active", tone: "success" },
  paused: { label: "Paused", tone: "warning" },
  expired: { label: "Expired", tone: "neutral" },
  upgraded: { label: "Upgraded", tone: "accent" },
  cancelled: { label: "Cancelled", tone: "danger" },
};

export const PAYMENT_STATUS_META: Record<
  MembershipPaymentStatus,
  { label: string; tone: BadgeTone }
> = {
  paid: { label: "Paid", tone: "success" },
  partially_paid: { label: "Partially Paid", tone: "warning" },
  pending: { label: "Unpaid", tone: "danger" },
  refunded: { label: "Refunded", tone: "neutral" },
  partially_refunded: { label: "Partially Refunded", tone: "info" },
};

export const STACKING_MODE_LABELS: Record<DiscountStackingMode, string> = {
  no_stack: "No stacking (membership only)",
  best_of: "Best of (higher discount wins)",
  stack: "Stack with other discounts",
};

export const PAYMENT_METHOD_OPTIONS = [
  { value: "Cash", label: "Cash" },
  { value: "UPI", label: "UPI" },
  { value: "Card", label: "Card" },
  { value: "NetBanking", label: "Net Banking" },
] as const;

const dateFmt = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
});

const dateTimeFmt = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
});

export function formatMembershipDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : dateFmt.format(d);
}

export function formatMembershipDateTime(
  iso: string | null | undefined,
): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : dateTimeFmt.format(d);
}

export function formatUsage(
  membership: Pick<
    Membership,
    "hasUsageLimit" | "usageLimitCount" | "usedCount"
  >,
): string {
  if (!membership.hasUsageLimit || membership.usageLimitCount == null) {
    return "Unlimited";
  }
  return `${membership.usedCount ?? 0} / ${membership.usageLimitCount}`;
}

export function rupeesToMinor(value: string | number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.round(n * 100);
}

export function minorToRupeesInput(minor: number | null | undefined): string {
  if (minor == null || !Number.isFinite(minor)) return "";
  return (minor / 100).toFixed(minor % 100 === 0 ? 0 : 2);
}

export function computeMembershipPricing(params: {
  basePriceMinorUnits: number;
  useCustomPrice: boolean;
  customPriceRupees: string;
  discountType: MembershipDiscountType;
  discountInput: string;
  taxBps: number;
}): {
  effectiveBaseMinorUnits: number;
  discountValue: number;
  discountAmountMinorUnits: number;
  taxMinorUnits: number;
  finalPriceMinorUnits: number;
} {
  const effectiveBaseMinorUnits = params.useCustomPrice
    ? rupeesToMinor(params.customPriceRupees)
    : Math.max(0, Math.round(params.basePriceMinorUnits || 0));

  let discountValue = 0;
  let discountAmountMinorUnits = 0;
  if (params.discountType === "flat") {
    discountValue = rupeesToMinor(params.discountInput);
    discountAmountMinorUnits = Math.min(effectiveBaseMinorUnits, discountValue);
  } else if (params.discountType === "percent") {
    const pct = Math.min(100, Math.max(0, Number(params.discountInput) || 0));
    discountValue = Math.round(pct * 100); // basis points
    discountAmountMinorUnits = Math.min(
      effectiveBaseMinorUnits,
      Math.round((effectiveBaseMinorUnits * discountValue) / 10000),
    );
  }

  const finalPriceMinorUnits = Math.max(
    0,
    effectiveBaseMinorUnits - discountAmountMinorUnits,
  );
  const taxMinorUnits = Math.round(
    (finalPriceMinorUnits * params.taxBps) / 10000,
  );

  return {
    effectiveBaseMinorUnits,
    discountValue,
    discountAmountMinorUnits,
    taxMinorUnits,
    finalPriceMinorUnits,
  };
}

export function getProjectedResumeEndsAt(
  membership: Membership,
): string | null {
  if (!membership.endsAt || !membership.pausedAt) return membership.endsAt;
  const endsMs = new Date(membership.endsAt).getTime();
  const pausedMs = new Date(membership.pausedAt).getTime();
  if (Number.isNaN(endsMs) || Number.isNaN(pausedMs)) return membership.endsAt;
  const elapsedMs = Math.max(0, Date.now() - pausedMs);
  return new Date(endsMs + elapsedMs).toISOString();
}
