import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { Eye } from "lucide-react";
import { useStorePath } from "@/modules/session/storePath";
import {
  Badge,
  Button,
  DataTable,
  Dropdown,
  PageHeader,
  Tabs,
  type DataTableColumn,
} from "@/components";
import { useConfirmation } from "@/lib/confirmation";
import { formatPrice } from "@/lib/formatPrice";
import type { OrganizationScope } from "@/modules/session/tenantApi";
import {
  membershipApi,
  type Membership,
  type MembershipPlan,
  type MembershipStatus,
} from "../api/membershipApi";
import { AssignMembershipModal } from "./memberships/AssignMembershipModal";
import {
  MembershipActionsModal,
  type MembershipActionType,
} from "./memberships/MembershipActionsModal";
import { MembershipAuditDrawer } from "./memberships/MembershipAuditHistory";
import {
  formatMembershipDate,
  STACKING_MODE_LABELS,
  STATUS_META,
} from "./memberships/membershipHelpers";
import { MembershipPlanModal } from "./memberships/MembershipPlanModal";

export function Memberships({
  scope,
  storeId,
  create,
  edit,
}: {
  scope: OrganizationScope;
  storeId?: string;
  create: boolean;
  edit: boolean;
}) {
  const confirm = useConfirmation();
  const navigate = useNavigate();
  const path = useStorePath();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const tab: "plans" | "subscriptions" =
    tabParam === "subscriptions" ? "subscriptions" : "plans";
  const setTab = (next: "plans" | "subscriptions") => {
    setSearchParams(
      next === "plans" ? {} : { tab: "subscriptions" },
      { replace: true },
    );
  };
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<MembershipStatus | "">("");
  const [planFilter, setPlanFilter] = useState("");

  const [planModal, setPlanModal] = useState<MembershipPlan | "new" | null>(
    null,
  );
  const [assignOpen, setAssignOpen] = useState(false);
  const [actionModal, setActionModal] = useState<{
    action: MembershipActionType;
    membership: Membership;
  } | null>(null);
  const [auditTarget, setAuditTarget] = useState<Membership | null>(null);

  const plans = membershipApi.usePlansQuery(
    { ...scope, page },
    { skip: tab !== "plans" },
  );
  const allPlans = membershipApi.usePlansQuery({
    ...scope,
    page: 1,
    limit: 100,
  });
  const memberships = membershipApi.useMembershipsQuery(
    {
      ...scope,
      page,
      status: statusFilter,
      planId: planFilter || undefined,
    },
    { skip: tab !== "subscriptions" },
  );

  const [changePlan, planState] = membershipApi.usePlanChangeMutation();

  const planById = useMemo(
    () => new Map((allPlans.currentData?.items ?? []).map((p) => [p.id, p])),
    [allPlans.currentData],
  );

  const feedback = (error: { message?: string }) =>
    toast.error(error.message ?? "Membership request failed");

  const planColumns: DataTableColumn<MembershipPlan>[] = [
    {
      key: "name",
      header: "Plan",
      render: (row) => (
        <div>
          <p className="font-medium text-[var(--text-primary)]">{row.name}</p>
          {row.description && (
            <p className="typo-caption line-clamp-1">{row.description}</p>
          )}
        </div>
      ),
    },
    {
      key: "price",
      header: "Price (tax included)",
      render: (row) => formatPrice(row.priceMinorUnits ?? 0),
    },
    {
      key: "discount",
      header: "Discount",
      render: (row) => `${row.discountBps / 100}%`,
    },
    {
      key: "validity",
      header: "Validity & Usage",
      render: (row) => (
        <span className="text-xs text-[var(--text-secondary)]">
          {row.durationDays ?? 30} days ·{" "}
          {row.hasUsageLimit && row.usageLimitCount != null
            ? `${row.usageLimitCount} visits`
            : "Unlimited"}
        </span>
      ),
    },
    {
      key: "stacking",
      header: "Stacking",
      render: (row) => (
        <span className="text-xs text-[var(--text-secondary)]">
          {STACKING_MODE_LABELS[row.discountStackingMode ?? "no_stack"] ??
            row.discountStackingMode}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <Badge tone={row.isActive ? "success" : "neutral"}>
          {row.isActive ? "Active" : "Inactive"}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (row) =>
        edit && (
          <div className="flex gap-2">
            <Button size="sm" onClick={() => setPlanModal(row)}>
              Edit
            </Button>
            {row.isActive && (
              <Button
                size="sm"
                variant="secondary"
                disabled={planState.isLoading}
                onClick={async () => {
                  if (
                    await confirm({
                      title: "Retire membership plan",
                      message: `Retire "${row.name}"?`,
                      confirmLabel: "Retire plan",
                      danger: true,
                    })
                  ) {
                    void changePlan({ scope, id: row.id, retire: true })
                      .unwrap()
                      .then(() => toast.success("Plan retired"))
                      .catch(feedback);
                  }
                }}
              >
                Retire
              </Button>
            )}
          </div>
        ),
    },
  ];

  const subscriptionColumns: DataTableColumn<Membership>[] = [
    {
      key: "membershipRef",
      header: "MID",
      render: (row) => (
        <span className="font-mono text-xs">{row.membershipRef ?? "—"}</span>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      render: (row) => (
        <div>
          <p className="font-medium text-[var(--text-primary)]">
            {row.customerName ?? "—"}
          </p>
          {row.customerPhone && (
            <p className="typo-caption">{row.customerPhone}</p>
          )}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => {
        const meta = STATUS_META[row.status] ?? {
          label: row.status,
          tone: "neutral" as const,
        };
        return <Badge tone={meta.tone}>{meta.label}</Badge>;
      },
    },
    {
      key: "createdAt",
      header: "Created",
      render: (row) => (
        <span className="text-xs text-[var(--text-secondary)]">
          {formatMembershipDate(row.createdAt)}
        </span>
      ),
    },
    {
      key: "plan",
      header: "Membership",
      render: (row) => (
        <span className="font-medium text-[var(--text-primary)]">
          {row.planName ?? planById.get(row.planId)?.name ?? "—"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => navigate(path(`customers/memberships/${row.id}`))}
          >
            <Eye className="h-3.5 w-3.5" />
            View
          </Button>
          {edit &&
            (row.status === "pending_activation" ||
              row.status === "active" ||
              row.status === "paused") && (
              <Button
                size="sm"
                variant="danger"
                onClick={() =>
                  setActionModal({ action: "cancel", membership: row })
                }
              >
                Cancel
              </Button>
            )}
        </div>
      ),
    },
  ];

  const current = tab === "plans" ? plans : memberships;
  const total = current.currentData?.meta.totalPages ?? 0;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Memberships"
        subtitle="Manage membership plans, member subscriptions, renewals, and refunds."
        actions={
          create && (
            <div className="flex gap-2">
              {tab === "plans" ? (
                <Button onClick={() => setPlanModal("new")}>Create plan</Button>
              ) : (
                <Button onClick={() => setAssignOpen(true)}>
                  Assign membership
                </Button>
              )}
            </div>
          )
        }
      />

      <Tabs
        value={tab}
        onChange={(next) => {
          setTab(next);
          setPage(1);
        }}
        options={[
          { id: "plans", label: "Plans" },
          { id: "subscriptions", label: "Member Subscriptions" },
        ]}
      />

      {tab === "subscriptions" && (
        <div className="flex flex-wrap items-center gap-3">
          <Dropdown
            ariaLabel="Filter by status"
            value={statusFilter}
            onChange={(value) => {
              setStatusFilter(value as MembershipStatus | "");
              setPage(1);
            }}
            options={[
              { value: "", label: "All statuses" },
              ...Object.entries(STATUS_META).map(([value, { label }]) => ({
                value,
                label,
              })),
            ]}
          />

          <Dropdown
            ariaLabel="Filter by plan"
            value={planFilter}
            onChange={(value) => {
              setPlanFilter(value);
              setPage(1);
            }}
            options={[
              { value: "", label: "All plans" },
              ...(allPlans.currentData?.items ?? []).map(({ id, name }) => ({
                value: id,
                label: name,
              })),
            ]}
          />
        </div>
      )}

      {current.isError ? (
        <Button onClick={() => void current.refetch()}>
          Retry memberships
        </Button>
      ) : current.isFetching && !current.currentData ? (
        <p role="status">Loading memberships…</p>
      ) : tab === "plans" ? (
        <DataTable
          columns={planColumns}
          data={plans.currentData?.items ?? []}
          rowKey={(row) => row.id}
          pageSize={20}
          emptyTitle="No membership plans yet"
          emptyDescription="Create your first membership plan to get started."
        />
      ) : (
        <DataTable
          columns={subscriptionColumns}
          data={memberships.currentData?.items ?? []}
          rowKey={(row) => row.id}
          pageSize={20}
          emptyTitle="No member subscriptions found"
          emptyDescription="Assign a membership plan to a customer or adjust your filters."
        />
      )}

      {total > 1 && (
        <div className="flex gap-2">
          <Button disabled={page === 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <Button disabled={page >= total} onClick={() => setPage(page + 1)}>
            Next
          </Button>
        </div>
      )}

      {planModal && (
        <MembershipPlanModal
          key={planModal === "new" ? "new" : planModal.id}
          open={Boolean(planModal)}
          plan={planModal === "new" ? null : planModal}
          scope={scope}
          onClose={() => setPlanModal(null)}
        />
      )}

      {assignOpen && (
        <AssignMembershipModal
          open={assignOpen}
          scope={scope}
          storeId={storeId}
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
          plans={allPlans.currentData?.items ?? []}
          onClose={() => setActionModal(null)}
        />
      )}

      <MembershipAuditDrawer
        open={Boolean(auditTarget)}
        onClose={() => setAuditTarget(null)}
        scope={scope}
        membershipId={auditTarget?.id ?? null}
        subtitle={
          auditTarget
            ? `${auditTarget.planName ?? planById.get(auditTarget.planId)?.name ?? auditTarget.planId}${auditTarget.customerName ? ` · ${auditTarget.customerName}` : ""}`
            : undefined
        }
      />
    </div>
  );
}
