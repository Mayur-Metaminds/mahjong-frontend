import { useMemo, useState } from "react";
import { History, Plus } from "lucide-react";
import { Badge, Button, Card } from "@/components";
import { formatPrice } from "@/lib/formatPrice";
import type { OrganizationScope } from "@/modules/session/tenantApi";
import { membershipApi, type Membership } from "../../api/membershipApi";
import { AssignMembershipModal } from "./AssignMembershipModal";
import {
  MembershipActionsModal,
  type MembershipActionType,
} from "./MembershipActionsModal";
import { MembershipAuditHistory } from "./MembershipAuditHistory";
import {
  formatMembershipDate,
  formatUsage,
  PAYMENT_STATUS_META,
  STATUS_META,
} from "./membershipHelpers";

interface CustomerMembershipSectionProps {
  scope: OrganizationScope;
  storeId?: string;
  customer: {
    id: string;
    displayName: string;
    phone?: string;
  };
  canCreate: boolean;
  canEdit: boolean;
}

export function CustomerMembershipSection({
  scope,
  storeId,
  customer,
  canCreate,
  canEdit,
}: CustomerMembershipSectionProps) {
  const [assignOpen, setAssignOpen] = useState(false);
  const [actionModal, setActionModal] = useState<{
    action: MembershipActionType;
    membership: Membership;
  } | null>(null);
  const [auditMembershipId, setAuditMembershipId] = useState<string | null>(
    null,
  );

  const membershipsQuery = membershipApi.useMembershipsQuery({
    ...scope,
    page: 1,
    limit: 50,
    customerProfileId: customer.id,
  });
  const plansQuery = membershipApi.usePlansQuery({
    ...scope,
    page: 1,
    limit: 100,
  });

  const planById = useMemo(
    () => new Map((plansQuery.currentData?.items ?? []).map((p) => [p.id, p])),
    [plansQuery.currentData],
  );

  const items = membershipsQuery.currentData?.items ?? [];
  const primary = useMemo(
    () =>
      items.find(
        (m) =>
          m.status === "active" ||
          m.status === "pending_activation" ||
          m.status === "paused",
      ) ?? null,
    [items],
  );
  const pastMemberships = useMemo(
    () => items.filter((m) => m.id !== primary?.id),
    [items, primary?.id],
  );

  const activeAuditId =
    auditMembershipId ?? primary?.id ?? items[0]?.id ?? null;

  if (membershipsQuery.isError) {
    return (
      <div className="space-y-2">
        <p className="typo-caption" role="alert">
          Could not load customer memberships.
        </p>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => void membershipsQuery.refetch()}
        >
          Retry
        </Button>
      </div>
    );
  }

  if (membershipsQuery.isFetching && !membershipsQuery.currentData) {
    return (
      <p className="typo-caption" role="status">
        Loading membership details…
      </p>
    );
  }

  const renderPlanName = (m: Membership) =>
    m.planName ?? planById.get(m.planId)?.name ?? m.planId;

  const renderPaymentBadge = (m: Membership) => {
    const status = m.paymentStatus ?? "pending";
    const meta = PAYMENT_STATUS_META[status] ?? {
      label: status,
      tone: "neutral" as const,
    };
    return <Badge tone={meta.tone}>{meta.label}</Badge>;
  };

  return (
    <div className="space-y-5">
      {primary ? (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="typo-h3">{renderPlanName(primary)}</h3>
                <Badge tone={STATUS_META[primary.status]?.tone ?? "neutral"}>
                  {STATUS_META[primary.status]?.label ?? primary.status}
                </Badge>
                {renderPaymentBadge(primary)}
              </div>
              <p className="typo-caption">
                Member discount: {primary.discountBps / 100}% ·{" "}
                {primary.status === "pending_activation" && !primary.startsAt
                  ? "Starts on first booking / visit"
                  : `${formatMembershipDate(primary.startsAt)} – ${formatMembershipDate(primary.endsAt)}`}
              </p>
            </div>

            {canEdit && (
              <div className="flex flex-wrap gap-2">
                {primary.status === "pending_activation" && (
                  <Button
                    size="sm"
                    onClick={() =>
                      setActionModal({
                        action: "activate",
                        membership: primary,
                      })
                    }
                  >
                    Activate Now
                  </Button>
                )}
                {primary.status === "active" && (
                  <>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        setActionModal({ action: "pause", membership: primary })
                      }
                    >
                      Pause
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        setActionModal({
                          action: "upgrade",
                          membership: primary,
                        })
                      }
                    >
                      Upgrade
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        setActionModal({ action: "renew", membership: primary })
                      }
                    >
                      Renew
                    </Button>
                  </>
                )}
                {primary.status === "paused" && (
                  <Button
                    size="sm"
                    onClick={() =>
                      setActionModal({ action: "resume", membership: primary })
                    }
                  >
                    Resume
                  </Button>
                )}
                {(primary.paymentStatus === "pending" ||
                  primary.paymentStatus === "partially_paid" ||
                  (primary.finalAmountMinorUnits ?? 0) >
                    (primary.paidAmountMinorUnits ?? 0)) && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      setActionModal({ action: "payment", membership: primary })
                    }
                  >
                    Record Payment
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() =>
                    setActionModal({ action: "cancel", membership: primary })
                  }
                >
                  Cancel / Refund
                </Button>
              </div>
            )}
          </div>

          <div className="grid gap-3 border-t border-[var(--border-default)] pt-3 sm:grid-cols-4">
            <div>
              <span className="typo-caption block">Usage</span>
              <span className="text-sm font-medium text-[var(--text-primary)]">
                {formatUsage(primary)}
              </span>
            </div>
            <div>
              <span className="typo-caption block">
                Final Price (tax included)
              </span>
              <span className="text-sm font-medium text-[var(--text-primary)]">
                {formatPrice(primary.finalAmountMinorUnits ?? 0)}
              </span>
              {(primary.taxMinorUnits ?? 0) > 0 && (
                <span className="typo-caption block">
                  Includes {formatPrice(primary.taxMinorUnits ?? 0)} tax
                </span>
              )}
            </div>
            <div>
              <span className="typo-caption block">Amount Paid</span>
              <span className="text-sm font-medium text-[var(--text-primary)]">
                {formatPrice(primary.paidAmountMinorUnits ?? 0)}
              </span>
            </div>
            <div>
              <span className="typo-caption block">Balance Due</span>
              <span className="text-sm font-medium text-[var(--text-primary)]">
                {formatPrice(
                  Math.max(
                    0,
                    (primary.finalAmountMinorUnits ?? 0) -
                      (primary.paidAmountMinorUnits ?? 0),
                  ),
                )}
              </span>
            </div>
          </div>

          {primary.customPriceReason && (
            <p className="text-xs text-[var(--text-secondary)]">
              Custom pricing note: {primary.customPriceReason}
            </p>
          )}
          {primary.pauseReason && primary.status === "paused" && (
            <p className="text-xs text-[var(--text-secondary)]">
              Pause reason: {primary.pauseReason}
            </p>
          )}
        </Card>
      ) : (
        <Card className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="typo-h3">No Active Membership</h3>
            <p className="typo-caption">
              Assign a membership plan to unlock member discounts and perks.
            </p>
          </div>
          {canCreate && (
            <Button size="sm" onClick={() => setAssignOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Assign Membership
            </Button>
          )}
        </Card>
      )}

      {pastMemberships.length > 0 && (
        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="typo-label">Previous Memberships</h4>
            {!primary && canCreate && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setAssignOpen(true)}
              >
                Assign New
              </Button>
            )}
          </div>
          <div className="divide-y divide-[var(--border-default)]">
            {pastMemberships.map((m) => (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-[var(--text-primary)]">
                      {renderPlanName(m)}
                    </span>
                    <Badge tone={STATUS_META[m.status]?.tone ?? "neutral"}>
                      {STATUS_META[m.status]?.label ?? m.status}
                    </Badge>
                    {renderPaymentBadge(m)}
                  </div>
                  <p className="typo-caption">
                    {formatMembershipDate(m.startsAt)} –{" "}
                    {formatMembershipDate(m.endsAt)} · Usage: {formatUsage(m)} ·{" "}
                    {formatPrice(m.finalAmountMinorUnits ?? 0)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {canEdit && m.status === "expired" && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        setActionModal({ action: "renew", membership: m })
                      }
                    >
                      Renew
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setAuditMembershipId(m.id)}
                  >
                    <History className="h-3.5 w-3.5" />
                    Audit
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {activeAuditId && (
        <Card className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="typo-label flex items-center gap-1.5">
              <History className="h-4 w-4" />
              Audit History
            </h4>
            {items.length > 1 && (
              <select
                className="h-8 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 text-xs text-[var(--text-primary)]"
                value={activeAuditId}
                onChange={(e) => setAuditMembershipId(e.target.value)}
              >
                {items.map((m) => (
                  <option key={m.id} value={m.id}>
                    {renderPlanName(m)} (
                    {STATUS_META[m.status]?.label ?? m.status})
                  </option>
                ))}
              </select>
            )}
          </div>
          <MembershipAuditHistory scope={scope} membershipId={activeAuditId} />
        </Card>
      )}

      {assignOpen && (
        <AssignMembershipModal
          open={assignOpen}
          scope={scope}
          storeId={storeId}
          fixedCustomer={customer}
          onClose={() => setAssignOpen(false)}
        />
      )}

      {actionModal && (
        <MembershipActionsModal
          key={`${actionModal.membership.id}:${actionModal.action}`}
          open={Boolean(actionModal)}
          action={actionModal.action}
          membership={actionModal.membership}
          scope={scope}
          storeId={storeId}
          plans={plansQuery.currentData?.items ?? []}
          onClose={() => setActionModal(null)}
        />
      )}
    </div>
  );
}
