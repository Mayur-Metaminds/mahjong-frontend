import { baseApi, type Page } from "@/lib/http/baseApi";
import {
  organizationHeaders,
  type OrganizationScope,
} from "@/modules/session/tenantApi";

export type DiscountStackingMode = "no_stack" | "stack" | "best_of";

export type MembershipStatus =
  | "pending_activation"
  | "active"
  | "paused"
  | "expired"
  | "upgraded"
  | "cancelled";

export type ActivationMode = "on_first_booking" | "immediate" | "scheduled";

export type MembershipDiscountType = "none" | "flat" | "percent";

export type MembershipPaymentStatus =
  "pending" | "partially_paid" | "paid" | "refunded" | "partially_refunded";

export type MembershipRefundType = "none" | "full" | "percentage" | "custom";

export interface MembershipPaymentInput {
  method: string;
  amountMinorUnits: number;
  paymentRef?: string;
}

export interface MembershipPlan {
  id: string;
  name: string;
  description: string | null;
  discountBps: number;
  priceMinorUnits: number;
  bookingDiscountBps: number;
  discountedSeatsPerBooking: number;
  benefitRules: Record<string, unknown>;
  taxRuleId: string | null;
  durationDays: number;
  hasUsageLimit: boolean;
  usageLimitCount: number | null;
  storeId: string | null;
  discountStackingMode: DiscountStackingMode;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface MembershipPlanInput {
  name?: string;
  description?: string | null;
  discountBps?: number;
  priceMinorUnits?: number;
  taxRuleId?: string | null;
  durationDays?: number;
  hasUsageLimit?: boolean;
  usageLimitCount?: number | null;
  storeId?: string | null;
  discountStackingMode?: DiscountStackingMode;
  isActive?: boolean;
}

export interface Membership {
  id: string;
  membershipRef?: string | null;
  planId: string;
  planName?: string | null;
  customerProfileId: string;
  customerName?: string | null;
  customerPhone?: string | null;
  storeId?: string | null;
  startsAt: string | null;
  endsAt: string | null;
  activationMode?: ActivationMode;
  activatedAt?: string | null;
  discountBps: number;
  status: MembershipStatus;
  basePriceMinorUnits?: number;
  customPriceMinorUnits?: number | null;
  customPriceReason?: string | null;
  discountType?: MembershipDiscountType;
  discountValue?: number;
  discountMinorUnits?: number;
  taxMinorUnits?: number;
  finalAmountMinorUnits?: number;
  paidAmountMinorUnits?: number;
  paymentStatus?: MembershipPaymentStatus;
  hasUsageLimit?: boolean;
  usageLimitCount?: number | null;
  usedCount?: number;
  pausedAt?: string | null;
  pauseReason?: string | null;
  totalPausedSeconds?: number;
  cancelledAt?: string | null;
  cancellationReason?: string | null;
  refundType?: MembershipRefundType | null;
  refundPercentageBps?: number | null;
  refundedAmountMinorUnits?: number;
  upgradedFromMembershipId?: string | null;
  notes?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface AssignMembershipInput {
  customerProfileId: string;
  planId: string;
  activationMode?: ActivationMode;
  startsAt?: string;
  endsAt?: string;
  customPriceMinorUnits?: number;
  customPriceReason?: string;
  discountType?: MembershipDiscountType;
  discountValue?: number;
  storeId?: string;
  payments?: MembershipPaymentInput[];
  notes?: string;
}

export interface ActivateMembershipInput {
  startsAt?: string;
}

export interface PauseMembershipInput {
  reason?: string;
}

export interface UpgradeMembershipInput {
  newPlanId: string;
  customPriceMinorUnits?: number;
  customPriceReason?: string;
  discountType?: MembershipDiscountType;
  discountValue?: number;
  payments?: MembershipPaymentInput[];
  activationMode?: ActivationMode;
  startsAt?: string;
}

export interface RenewMembershipInput {
  durationDays?: number;
  customPriceMinorUnits?: number;
  customPriceReason?: string;
  discountType?: MembershipDiscountType;
  discountValue?: number;
  payments?: MembershipPaymentInput[];
}

export interface CancelMembershipInput {
  reason?: string;
  refundType?: MembershipRefundType;
  refundPercentageBps?: number;
  customRefundMinorUnits?: number;
  refundMethod?: string;
}

export interface RecordMembershipPaymentInput {
  paymentMethod: string;
  amountMinorUnits: number;
  paymentRef?: string;
  storeId?: string;
}

export interface MembershipAuditEntry {
  id: string;
  customerMembershipId?: string;
  action: string;
  actorUserId?: string | null;
  actorName?: string | null;
  actorEmail?: string | null;
  previousValue?: Record<string, unknown> | null;
  newValue?: Record<string, unknown> | null;
  reason?: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
}

const options = (scope: OrganizationScope) => ({
  headers: organizationHeaders(scope),
  tenantScope: "organization" as const,
});

const tags = (scope: OrganizationScope) => [
  { type: "Memberships" as const, id: scope.organizationId },
];

export const membershipApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    plans: build.query<
      Page<MembershipPlan>,
      OrganizationScope & { page: number; limit?: number }
    >({
      query: ({ page, limit, ...scope }) => ({
        ...options(scope),
        url: "/organization/membership-plans",
        params: { page, limit },
      }),
      providesTags: (_, __, scope) => tags(scope),
    }),

    memberships: build.query<
      Page<Membership>,
      OrganizationScope & {
        page: number;
        limit?: number;
        customerProfileId?: string;
        status?: MembershipStatus | "";
        planId?: string;
      }
    >({
      query: ({
        page,
        limit,
        customerProfileId,
        status,
        planId,
        ...scope
      }) => ({
        ...options(scope),
        url: "/organization/memberships",
        params: {
          page,
          ...(limit ? { limit } : {}),
          ...(customerProfileId ? { customerProfileId } : {}),
          ...(status ? { status } : {}),
          ...(planId ? { planId } : {}),
        },
      }),
      providesTags: (_, __, scope) => tags(scope),
    }),

    planChange: build.mutation<
      MembershipPlan | null,
      {
        scope: OrganizationScope;
        id?: string;
        data?: MembershipPlanInput;
        retire?: boolean;
      }
    >({
      query: ({ scope, id, data, retire }) => ({
        ...options(scope),
        url: `/organization/membership-plans${id ? `/${id}` : ""}`,
        method: retire ? "DELETE" : id ? "PATCH" : "POST",
        data,
      }),
      invalidatesTags: (_, __, { scope }) => tags(scope),
    }),

    assignMembership: build.mutation<
      Membership,
      { scope: OrganizationScope; data: AssignMembershipInput; key: string }
    >({
      query: ({ scope, data, key }) => ({
        ...options(scope),
        url: "/organization/memberships/assign",
        method: "POST",
        data,
        headers: { ...organizationHeaders(scope), "Idempotency-Key": key },
      }),
      invalidatesTags: (_, __, { scope }) => tags(scope),
    }),

    updateMembership: build.mutation<
      Membership,
      {
        scope: OrganizationScope;
        id: string;
        status: "active" | "paused" | "cancelled";
      }
    >({
      query: ({ scope, id, status }) => ({
        ...options(scope),
        url: `/organization/memberships/${id}`,
        method: "PATCH",
        data: { status },
      }),
      invalidatesTags: (_, __, { scope }) => tags(scope),
    }),

    activateMembership: build.mutation<
      Membership,
      {
        scope: OrganizationScope;
        membershipId: string;
        data?: ActivateMembershipInput;
      }
    >({
      query: ({ scope, membershipId, data }) => ({
        ...options(scope),
        url: `/organization/memberships/${membershipId}/activate`,
        method: "POST",
        data: data ?? {},
      }),
      invalidatesTags: (_, __, { scope }) => tags(scope),
    }),

    pauseMembership: build.mutation<
      Membership,
      {
        scope: OrganizationScope;
        membershipId: string;
        data?: PauseMembershipInput;
      }
    >({
      query: ({ scope, membershipId, data }) => ({
        ...options(scope),
        url: `/organization/memberships/${membershipId}/pause`,
        method: "POST",
        data: data ?? {},
      }),
      invalidatesTags: (_, __, { scope }) => tags(scope),
    }),

    resumeMembership: build.mutation<
      Membership,
      { scope: OrganizationScope; membershipId: string }
    >({
      query: ({ scope, membershipId }) => ({
        ...options(scope),
        url: `/organization/memberships/${membershipId}/resume`,
        method: "POST",
        data: {},
      }),
      invalidatesTags: (_, __, { scope }) => tags(scope),
    }),

    upgradeMembership: build.mutation<
      Membership,
      {
        scope: OrganizationScope;
        membershipId: string;
        data: UpgradeMembershipInput;
      }
    >({
      query: ({ scope, membershipId, data }) => ({
        ...options(scope),
        url: `/organization/memberships/${membershipId}/upgrade`,
        method: "POST",
        data,
      }),
      invalidatesTags: (_, __, { scope }) => tags(scope),
    }),

    renewMembership: build.mutation<
      Membership,
      {
        scope: OrganizationScope;
        membershipId: string;
        data: RenewMembershipInput;
      }
    >({
      query: ({ scope, membershipId, data }) => ({
        ...options(scope),
        url: `/organization/memberships/${membershipId}/renew`,
        method: "POST",
        data,
      }),
      invalidatesTags: (_, __, { scope }) => tags(scope),
    }),

    cancelMembership: build.mutation<
      Membership,
      {
        scope: OrganizationScope;
        membershipId: string;
        data: CancelMembershipInput;
      }
    >({
      query: ({ scope, membershipId, data }) => ({
        ...options(scope),
        url: `/organization/memberships/${membershipId}/cancel`,
        method: "POST",
        data,
      }),
      invalidatesTags: (_, __, { scope }) => tags(scope),
    }),

    recordMembershipPayment: build.mutation<
      Membership,
      {
        scope: OrganizationScope;
        membershipId: string;
        data: RecordMembershipPaymentInput;
      }
    >({
      query: ({ scope, membershipId, data }) => ({
        ...options(scope),
        url: `/organization/memberships/${membershipId}/payments`,
        method: "POST",
        data,
      }),
      invalidatesTags: (_, __, { scope }) => tags(scope),
    }),

    membershipAudit: build.query<
      MembershipAuditEntry[],
      OrganizationScope & { membershipId: string }
    >({
      query: ({ membershipId, ...scope }) => ({
        ...options(scope),
        url: `/organization/memberships/${membershipId}/audit`,
      }),
      transformResponse: (
        response: MembershipAuditEntry[] | { items: MembershipAuditEntry[] },
      ) => (Array.isArray(response) ? response : (response?.items ?? [])),
      providesTags: (_, __, scope) => tags(scope),
    }),
  }),
});
