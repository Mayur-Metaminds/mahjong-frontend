import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  isFutureScopeEnabled,
  isShowFeatureEnabled,
  PageHeader,
  PageSkeleton,
} from "@/components";
import { formatPrice } from "@/lib/formatPrice";
import { useTenantAccess } from "@/modules/access/hooks/useTenantAccess";
import {
  membershipApi,
  type Membership,
} from "@/modules/customers/api/membershipApi";
import {
  MembershipActionsModal,
  type MembershipActionType,
} from "@/modules/customers/components/memberships/MembershipActionsModal";
import { MembershipAuditHistory } from "@/modules/customers/components/memberships/MembershipAuditHistory";
import {
  formatMembershipDate,
  formatUsage,
  PAYMENT_STATUS_META,
  STATUS_META,
} from "@/modules/customers/components/memberships/membershipHelpers";
import { useStorePath } from "@/modules/session/storePath";

export default function MembershipDetailScreen() {
  const { membershipId = "" } = useParams();
  const navigate = useNavigate();
  const path = useStorePath();
  const access = useTenantAccess();
  const scope = access.scope;
  const canRead = access.allows("read", "Membership", "organization");
  const canEdit = access.allows("update", "Membership", "organization");

  const [actionModal, setActionModal] = useState<MembershipActionType | null>(
    null,
  );

  const membershipsQuery = membershipApi.useMembershipsQuery(
    { ...scope, page: 1, limit: 100 },
    { skip: !canRead, refetchOnFocus: true, refetchOnMountOrArgChange: true },
  );
  const plansQuery = membershipApi.usePlansQuery(
    { ...scope, page: 1, limit: 100 },
    { skip: !canRead },
  );

  const membership: Membership | undefined =
    membershipsQuery.currentData?.items.find((m) => m.id === membershipId);
  const plan = plansQuery.currentData?.items.find(
    (p) => p.id === membership?.planId,
  );
  const backUrl = path("customers/memberships?tab=subscriptions");

  if (!canRead) {
    return <p>Organization membership access is required.</p>;
  }

  if (membershipsQuery.isLoading && !membership) {
    return <PageSkeleton />;
  }

  if (!membership) {
    return (
      <div className="space-y-4">
        <PageHeader
          title="Membership not found"
          actions={
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => navigate(backUrl)}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Memberships
            </Button>
          }
        />
        <Card>This membership could not be found.</Card>
      </div>
    );
  }

  const statusMeta = STATUS_META[membership.status] ?? {
    label: membership.status,
    tone: "neutral" as const,
  };
  const paymentStatus = membership.paymentStatus ?? "pending";
  const paymentMeta = PAYMENT_STATUS_META[paymentStatus] ?? {
    label: paymentStatus,
    tone: "neutral" as const,
  };
  const hasBalance =
    paymentStatus === "pending" ||
    paymentStatus === "partially_paid" ||
    (membership.finalAmountMinorUnits ?? 0) >
      (membership.paidAmountMinorUnits ?? 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title={membership.membershipRef ?? "Membership"}
        subtitle={[
          membership.planName ?? plan?.name,
          membership.customerName,
          membership.customerPhone,
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => navigate(backUrl)}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Memberships
            </Button>
          </div>
        }
      />

      {/* Lifecycle Actions Bar */}
      {canEdit && (
        <Card className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
            <Badge tone={paymentMeta.tone}>{paymentMeta.label}</Badge>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {membership.status === "pending_activation" && (
              <Button
                size="sm"
                onClick={() => setActionModal("activate")}
              >
                Activate
              </Button>
            )}
            {isFutureScopeEnabled && membership.status === "active" && (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setActionModal("pause")}
                >
                  Pause
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setActionModal("upgrade")}
                >
                  Upgrade
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setActionModal("renew")}
                >
                  Renew
                </Button>
              </>
            )}
            {isFutureScopeEnabled && membership.status === "paused" && (
              <Button
                size="sm"
                onClick={() => setActionModal("resume")}
              >
                Resume
              </Button>
            )}
            {isFutureScopeEnabled && membership.status === "expired" && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setActionModal("renew")}
              >
                Renew
              </Button>
            )}
            {hasBalance &&
              (membership.status === "pending_activation" ||
                membership.status === "active" ||
                membership.status === "paused") && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setActionModal("payment")}
                >
                  Record Payment
                </Button>
              )}
            {(membership.status === "pending_activation" ||
              membership.status === "active" ||
              membership.status === "paused") && (
              <Button
                size="sm"
                variant="danger"
                onClick={() => setActionModal("cancel")}
              >
                Cancel & Refund
              </Button>
            )}
          </div>
        </Card>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Details & Validity */}
        <Card className="space-y-3">
          <h2 className="typo-h3">Membership Details</h2>
          <dl className="grid gap-x-5 gap-y-2.5 text-sm sm:grid-cols-2">
            <div>
              <dt className="typo-caption">Membership ID</dt>
              <dd className="font-mono font-medium">
                {membership.membershipRef ?? membership.id}
              </dd>
            </div>
            <div>
              <dt className="typo-caption">Member</dt>
              <dd>
                <Link
                  className="font-medium text-[var(--color-primary)] hover:underline"
                  to={path(`customers/${membership.customerProfileId}`)}
                >
                  {membership.customerName ?? membership.customerProfileId}
                </Link>
              </dd>
            </div>
            <div>
              <dt className="typo-caption">Plan</dt>
              <dd className="font-medium">
                {membership.planName ?? plan?.name ?? membership.planId} (
                {membership.discountBps / 100}% discount)
              </dd>
            </div>
            <div>
              <dt className="typo-caption">Usage</dt>
              <dd className="font-medium">{formatUsage(membership)}</dd>
            </div>
            <div>
              <dt className="typo-caption">Validity</dt>
              <dd>
                {membership.status === "pending_activation" &&
                !membership.startsAt
                  ? "Starts on first booking"
                  : `${formatMembershipDate(membership.startsAt)} – ${formatMembershipDate(membership.endsAt)}`}
              </dd>
            </div>
            {membership.pauseReason && (
              <div>
                <dt className="typo-caption">Pause reason</dt>
                <dd>{membership.pauseReason}</dd>
              </div>
            )}
            {membership.cancellationReason && (
              <div className="sm:col-span-2">
                <dt className="typo-caption">Cancellation reason</dt>
                <dd>{membership.cancellationReason}</dd>
              </div>
            )}
          </dl>
        </Card>

        {/* Pricing & Payment */}
        <Card className="space-y-3">
          <h2 className="typo-h3">Pricing & Payment</h2>
          <dl className="grid gap-x-5 gap-y-2.5 text-sm sm:grid-cols-2">
            <div>
              <dt className="typo-caption">Base Price</dt>
              <dd className="font-medium tabular-nums">
                {formatPrice(membership.basePriceMinorUnits ?? 0)}
              </dd>
            </div>
            {membership.customPriceMinorUnits != null && (
              <div>
                <dt className="typo-caption">Custom Price</dt>
                <dd className="font-medium tabular-nums">
                  {formatPrice(membership.customPriceMinorUnits)}
                  {membership.customPriceReason
                    ? ` (${membership.customPriceReason})`
                    : ""}
                </dd>
              </div>
            )}
            <div>
              <dt className="typo-caption">Discount</dt>
              <dd className="font-medium tabular-nums">
                {formatPrice(membership.discountMinorUnits ?? 0)}
              </dd>
            </div>
            <div>
              <dt className="typo-caption">Tax Included</dt>
              <dd className="font-medium tabular-nums">
                {formatPrice(membership.taxMinorUnits ?? 0)}
              </dd>
            </div>
            <div>
              <dt className="typo-caption">Final Total</dt>
              <dd className="font-semibold tabular-nums">
                {formatPrice(membership.finalAmountMinorUnits ?? 0)}
              </dd>
            </div>
            <div>
              <dt className="typo-caption">Paid Amount</dt>
              <dd className="font-semibold tabular-nums">
                {formatPrice(membership.paidAmountMinorUnits ?? 0)}
              </dd>
            </div>
            {(membership.refundedAmountMinorUnits ?? 0) > 0 && (
              <div>
                <dt className="typo-caption">Refunded</dt>
                <dd className="font-medium tabular-nums text-[var(--color-danger)]">
                  {formatPrice(membership.refundedAmountMinorUnits ?? 0)}
                </dd>
              </div>
            )}
          </dl>
        </Card>
      </div>

      {/* Audit History */}
      {isShowFeatureEnabled && (
        <Card className="space-y-3">
          <h2 className="typo-h3">Audit History</h2>
          <MembershipAuditHistory scope={scope} membershipId={membership.id} />
        </Card>
      )}

      {actionModal && (
        <MembershipActionsModal
          open
          onClose={() => setActionModal(null)}
          scope={scope}
          storeId={access.storeId ?? undefined}
          membership={membership}
          action={actionModal}
          plans={plansQuery.currentData?.items ?? []}
        />
      )}
    </div>
  );
}
