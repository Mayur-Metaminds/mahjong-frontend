import { useConfirmation } from '@/lib/confirmation';
import { useState } from "react";
import toast from "react-hot-toast";
import {
  Button,
  DataTable,
  FormField,
  Input,
  Modal,
  PageHeader,
  Tabs,
  type DataTableColumn,
} from "@/components";
import { useSubmissionKey } from "@/lib/http/submissionKey";
import type { OrganizationScope } from "@/modules/session/tenantApi";
import {
  membershipApi,
  type Membership,
  type MembershipPlan,
} from "../api/membershipApi";

export function Memberships({
  scope,
  create,
  edit,
}: {
  scope: OrganizationScope;
  create: boolean;
  edit: boolean;
}) {
  const confirm = useConfirmation();
  const [tab, setTab] = useState("plans");
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState<MembershipPlan | "plan" | "assign" | null>(
    null,
  );
  const plans = membershipApi.usePlansQuery(
    { ...scope, page },
    { skip: tab !== "plans" },
  );
  const memberships = membershipApi.useMembershipsQuery(
    { ...scope, page },
    { skip: tab !== "assignments" },
  );
  const options = membershipApi.usePlansQuery(
    { ...scope, page: 1, limit: 100 },
    { skip: modal !== "assign" },
  );
  const [changePlan, planState] = membershipApi.usePlanChangeMutation();
  const [assign, assignState] = membershipApi.useAssignMembershipMutation();
  const [update, updateState] = membershipApi.useUpdateMembershipMutation();
  const submission = useSubmissionKey();
  const busy =
    planState.isLoading || assignState.isLoading || updateState.isLoading;
  const feedback = (error: { message?: string }) =>
    toast.error(error.message ?? "Membership request failed");
  const plan = typeof modal === "object" ? modal : null;
  const planColumns: DataTableColumn<MembershipPlan>[] = [
    { key: "name", header: "Plan", render: (row) => row.name },
    {
      key: "discount",
      header: "Discount",
      render: (row) => `${row.discountBps / 100}%`,
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (row.isActive ? "Active" : "Inactive"),
    },
    {
      key: "actions",
      header: "Actions",
      render: (row) =>
        edit && (
          <div className="flex gap-2">
            <Button size="sm" onClick={() => setModal(row)}>
              Edit
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={async () => {
                if (await confirm({
                  title: 'Retire membership plan',
                  message: `Retire "${row.name}"?`,
                  confirmLabel: 'Retire plan',
                  danger: true,
                }))
                  void changePlan({ scope, id: row.id, retire: true })
                    .unwrap()
                    .catch(feedback);
              }}
            >
              Retire
            </Button>
          </div>
        ),
    },
  ];
  const assignmentColumns: DataTableColumn<Membership>[] = [
    {
      key: "customer",
      header: "Customer ID",
      render: (row) => row.customerProfileId,
    },
    { key: "plan", header: "Plan ID", render: (row) => row.planId },
    {
      key: "window",
      header: "Membership period",
      render: (row) =>
        `${new Date(row.startsAt).toLocaleDateString()} – ${new Date(row.endsAt).toLocaleDateString()}`,
    },
    {
      key: "discount",
      header: "Discount",
      render: (row) => `${row.discountBps / 100}%`,
    },
    { key: "status", header: "Status", render: (row) => row.status },
    {
      key: "actions",
      header: "Actions",
      render: (row) =>
        edit &&
        (row.status === "active" || row.status === "paused") && (
          <select
            aria-label={`Set status for ${row.id}`}
            value=""
            disabled={busy}
            onChange={async (event) => {
              const status = event.target.value;
              if (
                status === "cancelled" &&
                !(await confirm({
                  title: 'Cancel membership',
                  message: 'Cancel this membership?',
                  confirmLabel: 'Cancel membership',
                  danger: true,
                }))
              )
                return;
              if (
                status === "active" ||
                status === "paused" ||
                status === "cancelled"
              )
                void update({ scope, id: row.id, status })
                  .unwrap()
                  .catch(feedback);
            }}
          >
            <option value="">Change status</option>
            {row.status === "active" ? (
              <option value="paused">Pause</option>
            ) : (
              <option value="active">Resume</option>
            )}
            <option value="cancelled">Cancel</option>
          </select>
        ),
    },
  ];
  const current = tab === "plans" ? plans : memberships;
  const total = current.currentData?.meta.totalPages ?? 0;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Memberships"
        actions={
          create && (
            <Button
              onClick={() => {
                submission.clear();
                setModal(tab === "plans" ? "plan" : "assign");
              }}
            >
              {tab === "plans" ? "Create plan" : "Assign membership"}
            </Button>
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
          { id: "assignments", label: "Assignments" },
        ]}
      />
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
        />
      ) : (
        <DataTable
          columns={assignmentColumns}
          data={memberships.currentData?.items ?? []}
          rowKey={(row) => row.id}
          pageSize={20}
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
      <Modal
        open={!!modal}
        onClose={() => setModal(null)}
        title={modal === "assign" ? "Assign membership" : "Membership plan"}
      >
        <form
          key={plan?.id ?? String(modal)}
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (!modal || busy) return;
            const form = new FormData(event.currentTarget);
            const value = (name: string) => String(form.get(name) ?? "").trim();
            let request: Promise<unknown>;
            if (modal === "assign") {
              const start = new Date(value("startsAt")),
                end = new Date(value("endsAt"));
              if (!(end > start)) {
                toast.error("End must be after start");
                return;
              }
              const data = {
                planId: value("planId"),
                customerProfileId: value("customer"),
                startsAt: start.toISOString(),
                endsAt: end.toISOString(),
              };
              request = assign({
                scope,
                data,
                key: submission.for(data),
              }).unwrap();
            } else {
              const data = {
                name: value("name"),
                description: value("description") || null,
                discountBps: Math.round(Number(value("discount")) * 100),
                ...(plan ? { isActive: form.has("active") } : {}),
              };
              request = changePlan({ scope, id: plan?.id, data }).unwrap();
            }
            void request
              .then(() => {
                setModal(null);
                toast.success("Membership saved");
              })
              .catch(feedback);
          }}
        >
          {modal === "assign" ? (
            <>
              <label className="block">
                Plan{" "}
                <select name="planId" required>
                  <option value="">Select plan</option>
                  {options.currentData?.items
                    .filter(({ isActive }) => isActive)
                    .map(({ id, name }) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                </select>
              </label>
              <FormField label="Customer profile ID" required>
                <Input name="customer" required />
              </FormField>
              <FormField label="Starts at (local time)" required>
                <Input type="datetime-local" name="startsAt" required />
              </FormField>
              <FormField label="Ends at (local time)" required>
                <Input type="datetime-local" name="endsAt" required />
              </FormField>
            </>
          ) : (
            <>
              <FormField label="Name" required>
                <Input
                  name="name"
                  maxLength={100}
                  defaultValue={plan?.name}
                  required
                />
              </FormField>
              <FormField label="Description">
                <Input
                  name="description"
                  maxLength={500}
                  defaultValue={plan?.description ?? ""}
                />
              </FormField>
              <FormField label="Discount (%)" required>
                <Input
                  name="discount"
                  type="number"
                  min={0}
                  max={100}
                  step=".01"
                  defaultValue={plan ? plan.discountBps / 100 : 0}
                  required
                />
              </FormField>
              {plan && (
                <label>
                  <input
                    type="checkbox"
                    name="active"
                    defaultChecked={plan.isActive}
                  />{" "}
                  Active
                </label>
              )}
            </>
          )}
          <Button type="submit" disabled={busy}>
            Save membership
          </Button>
        </form>
      </Modal>
    </div>
  );
}
