import { useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import {
  Badge,
  Button,
  Card,
  FormField,
  Input,
  Modal,
  PageHeader,
  Tabs,
} from '@/components';
import { useConfirmation } from '@/lib/confirmation';
import { formatPrice } from '@/lib/formatPrice';
import { useTenantAccess } from '@/modules/access/hooks/useTenantAccess';
import { TaxRuleField } from '@/modules/taxes/TaxRuleField';
import {
  setupApi,
  type PricingPlan,
  type SetupRow,
} from '@/modules/tables/api/setupApi';

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const selectClass =
  'h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm';
type RuleTab = 'weekdays' | 'specialDates';
type Editor =
  { kind: 'plan'; plan?: PricingPlan } | { kind: RuleTab; rule?: SetupRow };

export default function TablePricingScreen() {
  const access = useTenantAccess();
  const scope = { ...access.scope, storeId: access.storeId ?? '' };
  return (
    <PricingWorkspace
      key={`${scope.sessionId}:${scope.organizationId}:${scope.storeId}`}
      access={access}
      scope={scope}
    />
  );
}

function PricingWorkspace({
  access,
  scope,
}: {
  access: ReturnType<typeof useTenantAccess>;
  scope: ReturnType<typeof useTenantAccess>['scope'] & { storeId: string };
}) {
  const [tab, setTab] = useState<'plans' | RuleTab>('plans');
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState<Editor>();
  const canReadStore =
    !!scope.storeId && access.allows('read', 'PricingRule', 'store');
  const canReadOrg = access.allows('read', 'PricingRule', 'organization');
  const canEditOrg = access.allows('update', 'PricingRule', 'organization');
  const canCreateOrg = access.allows('create', 'PricingRule', 'organization');
  const canEditStore =
    canReadStore && access.allows('update', 'PricingRule', 'store');
  const canCreateStore =
    canReadStore && access.allows('create', 'PricingRule', 'store');
  const plans = setupApi.usePricingPlansQuery(
    canReadStore ? scope : { ...scope, storeId: '' },
    {
      skip: !access.enabled || (!canReadStore && !canReadOrg),
    },
  );
  const slots = setupApi.useSetupRowsQuery(
    { ...scope, resource: 'slots', page: 1 },
    {
      skip: !scope.storeId || !access.allows('read', 'TimeSlot', 'store'),
    },
  );
  const rules = setupApi.useSetupRowsQuery(
    { ...scope, resource: tab === 'plans' ? 'weekdays' : tab, page },
    {
      skip: !canReadStore || tab === 'plans',
    },
  );
  const [save, saving] = setupApi.useSaveSetupMutation();
  const [remove, deleting] = setupApi.useRemovePricingPlanMutation();
  const confirm = useConfirmation();
  const busy = saving.isLoading || deleting.isLoading;
  const failedQuery = plans.isError
    ? plans
    : tab !== 'plans' && rules.isError
      ? rules
      : null;
  const failure = failedQuery?.error;
  const status =
    failure && 'statusCode' in failure ? failure.statusCode : undefined;
  const loadError =
    status === 404
      ? 'Pricing plans require the updated backend and database migrations.'
      : status === 403
        ? 'Your account needs permission to view this pricing.'
        : status === 0
          ? 'The pricing server is unreachable. Try again when it is available.'
          : 'The pricing server returned an error. Try again.';
  const loading =
    access.loading || plans.isLoading || (tab !== 'plans' && rules.isLoading);
  const availablePlans = plans.currentData ?? [];
  const planNames = new Map(availablePlans.map(({ id, name }) => [id, name]));
  return (
    <div className="space-y-5">
      <PageHeader
        title="Table pricing"
        subtitle="Assign named pricing plans to tables. Use overrides for specific days or slots."
        actions={
          tab === 'plans' ? (
            <Button
              size="sm"
              disabled={
                !plans.currentData || (!canCreateOrg && !canCreateStore)
              }
              onClick={() => setEditor({ kind: 'plan' })}
            >
              Add pricing plan
            </Button>
          ) : (
            <Button
              size="sm"
              disabled={
                !rules.currentData || !canCreateStore || !availablePlans.length
              }
              onClick={() => setEditor({ kind: tab })}
            >
              Add override
            </Button>
          )
        }
      />
      <Tabs
        value={tab}
        onChange={(id) => {
          setTab(id as typeof tab);
          setPage(1);
        }}
        options={[
          { id: 'plans', label: 'Pricing plans' },
          { id: 'weekdays', label: 'Weekday & slot overrides' },
          { id: 'specialDates', label: 'Special dates' },
        ]}
      />
      {failedQuery && (
        <Card className="flex flex-wrap items-center justify-between gap-3">
          <div role="alert">
            <p className="font-medium">
              {plans.isError
                ? 'Could not load pricing plans'
                : 'Could not load pricing overrides'}
            </p>
            <p className="typo-caption">{loadError}</p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            disabled={failedQuery.isFetching}
            onClick={() => void failedQuery.refetch()}
          >
            Retry
          </Button>
        </Card>
      )}
      {loading && !failedQuery && <p role="status">Loading pricing…</p>}
      {!loading && !failedQuery && !canReadOrg && !canReadStore && (
        <p>Your account needs permission to view pricing.</p>
      )}
      {tab === 'plans' ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {availablePlans.map((plan) => (
            <Card key={plan.id} className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="typo-h3">{plan.name}</h3>
                  <p className="typo-caption">
                    {plan.storeId ? 'Store' : 'Organization'}
                  </p>
                </div>
                <Badge tone={plan.isActive ? 'success' : 'neutral'}>
                  {plan.isActive ? 'Active' : 'Inactive'}
                </Badge>
              </div>
              <p>
                {formatPrice(plan.privateTablePriceMinorUnits)} per table
                {plan.openSeatPriceMinorUnits !== null &&
                  ` · ${formatPrice(plan.openSeatPriceMinorUnits)} per seat`}
              </p>
              {(plan.storeId ? canEditStore : canEditOrg) && (
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => setEditor({ kind: 'plan', plan })}
                  >
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={busy}
                    onClick={async () => {
                      if (
                        !(await confirm({
                          title: 'Delete pricing plan',
                          confirmLabel: 'Delete',
                          message: `Delete “${plan.name}”?`,
                          danger: true,
                        }))
                      )
                        return;
                      try {
                        await remove({
                          scope,
                          id: plan.id,
                          organization: !plan.storeId,
                        }).unwrap();
                        toast.success('Pricing plan deleted');
                      } catch (error) {
                        toast.error(
                          (error as { message?: string }).message ??
                            'Could not delete pricing plan',
                        );
                      }
                    }}
                  >
                    Delete
                  </Button>
                </div>
              )}
            </Card>
          ))}
          {!plans.isFetching && plans.currentData?.length === 0 && (
            <p>No pricing plans configured.</p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {rules.currentData?.items.map((rule) => (
            <Card
              key={rule.id}
              className="flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <h3 className="typo-h3">{rule.name ?? rule.reason}</h3>
                <p className="typo-caption">
                  {planNames.get(rule.pricingPlanId ?? '') ?? 'Pricing plan'} ·{' '}
                  {rule.date ??
                    rule.daysOfWeek
                      ?.map((day) => weekdays[day - 1])
                      .join(', ')}{' '}
                  ·{' '}
                  {rule.slotTemplateId
                    ? (slots.currentData?.items.find(
                        ({ id }) => id === rule.slotTemplateId,
                      )?.label ?? 'Selected slot')
                    : 'All slots'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={rule.isActive ? 'success' : 'neutral'}>
                  {rule.isActive ? 'Active' : 'Inactive'}
                </Badge>
                {canEditStore && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setEditor({ kind: tab, rule })}
                  >
                    Edit
                  </Button>
                )}
              </div>
            </Card>
          ))}
          {rules.currentData?.items.length === 0 && (
            <p>No overrides configured.</p>
          )}
          {(rules.currentData?.meta.totalPages ?? 0) > 1 && (
            <div className="flex gap-2">
              <Button
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </Button>
              <Button
                size="sm"
                disabled={page >= (rules.currentData?.meta.totalPages ?? 0)}
                onClick={() => setPage(page + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </div>
      )}
      {editor && (
        <PricingEditor
          editor={editor}
          plans={availablePlans}
          slots={slots.currentData?.items ?? []}
          canCreateOrg={canCreateOrg}
          canCreateStore={canCreateStore}
          busy={busy}
          close={() => setEditor(undefined)}
          submit={async (data, organization) => {
            try {
              await save({
                scope,
                resource:
                  editor.kind === 'plan'
                    ? organization
                      ? 'pricing'
                      : 'storePricing'
                    : editor.kind,
                id: editor.kind === 'plan' ? editor.plan?.id : editor.rule?.id,
                data,
              }).unwrap();
              toast.success('Pricing saved');
              setEditor(undefined);
            } catch (error) {
              toast.error(
                (error as { message?: string }).message ??
                  'Could not save pricing',
              );
            }
          }}
        />
      )}
    </div>
  );
}

function PricingEditor({
  editor,
  plans,
  slots,
  canCreateOrg,
  canCreateStore,
  busy,
  close,
  submit,
}: {
  editor: Editor;
  plans: PricingPlan[];
  slots: SetupRow[];
  canCreateOrg: boolean;
  canCreateStore: boolean;
  busy: boolean;
  close: () => void;
  submit: (data: object, organization: boolean) => Promise<void>;
}) {
  const plan = editor.kind === 'plan' ? editor.plan : undefined;
  const rule = editor.kind === 'plan' ? undefined : editor.rule;
  const current = plan ?? rule;
  const [organization, setOrganization] = useState(
    plan ? !plan.storeId : !canCreateStore,
  );
  const [planId, setPlanId] = useState(
    rule?.pricingPlanId ?? plans[0]?.id ?? '',
  );
  const [taxId, setTaxId] = useState<string | null | undefined>();
  const [whole, setWhole] = useState(
    current?.privateTablePriceMinorUnits == null
      ? ''
      : String(current.privateTablePriceMinorUnits / 100),
  );
  const [seat, setSeat] = useState(
    current?.openSeatPriceMinorUnits == null
      ? ''
      : String(current.openSeatPriceMinorUnits / 100),
  );

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get('name')).trim();
    if (!name || busy) return;
    const values = {
      privateTablePriceMinorUnits: Math.round(Number(whole) * 100),
      openSeatPriceMinorUnits:
        seat === '' ? null : Math.round(Number(seat) * 100),
      taxRuleId: taxId,
      isActive: form.has('active'),
    };
    if (editor.kind === 'plan') {
      void submit({ ...values, name }, organization);
      return;
    }
    const occurrence =
      editor.kind === 'weekdays'
        ? { name, daysOfWeek: form.getAll('days').map(Number) }
        : { reason: name, date: form.get('date') };
    if ('daysOfWeek' in occurrence && !occurrence.daysOfWeek?.length) {
      toast.error('Choose at least one weekday');
      return;
    }
    void submit(
      {
        ...values,
        ...occurrence,
        pricingPlanId: form.get('plan'),
        slotTemplateId: form.get('slot') || null,
      },
      false,
    );
  }

  return (
    <Modal
      open
      title={editor.kind === 'plan' ? 'Pricing plan' : 'Pricing override'}
      onClose={busy ? () => undefined : close}
    >
      <form className="space-y-4" onSubmit={handleSubmit}>
        {editor.kind === 'plan' && !plan && canCreateOrg && canCreateStore && (
          <FormField label="Scope">
            <select
              className={selectClass}
              value={organization ? 'organization' : 'store'}
              aria-label="Scope"
              onChange={(event) => {
                setOrganization(event.target.value === 'organization');
                setTaxId(undefined);
              }}
            >
              <option value="store">Current store</option>
              <option value="organization">Organization</option>
            </select>
          </FormField>
        )}
        <FormField
          label={editor.kind === 'specialDates' ? 'Occasion' : 'Name'}
          required
        >
          <Input
            name="name"
            aria-label="Name"
            required
            maxLength={120}
            defaultValue={rule?.reason ?? current?.name}
          />
        </FormField>
        {editor.kind !== 'plan' && (
          <>
            <FormField label="Pricing plan" required>
              <select
                className={selectClass}
                aria-label="Pricing plan"
                name="plan"
                required
                value={planId}
                onChange={(event) => setPlanId(event.target.value)}
              >
                {plans.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Time slot">
              <select
                className={selectClass}
                aria-label="Time slot"
                name="slot"
                defaultValue={rule?.slotTemplateId ?? ''}
              >
                <option value="">All slots</option>
                {slots.map(({ id, label }) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </FormField>
            {editor.kind === 'specialDates' ? (
              <FormField label="Date" required>
                <Input
                  type="date"
                  name="date"
                  aria-label="Date"
                  required
                  defaultValue={rule?.date}
                />
              </FormField>
            ) : (
              <fieldset className="flex flex-wrap gap-3">
                <legend className="typo-label mb-2">Days</legend>
                {weekdays.map((day, idx) => (
                  <label key={day} className="flex items-center gap-1 text-sm">
                    <input
                      type="checkbox"
                      name="days"
                      value={idx + 1}
                      defaultChecked={
                        rule ? rule.daysOfWeek?.includes(idx + 1) : idx >= 5
                      }
                    />{' '}
                    {day}
                  </label>
                ))}
              </fieldset>
            )}
          </>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Whole-table price (₹)" required>
            <Input
              type="number"
              name="whole"
              aria-label="Whole-table price"
              step="0.01"
              min={0}
              required
              value={whole}
              onChange={(event) => setWhole(event.target.value)}
            />
          </FormField>
          <FormField
            label="Per-seat price (₹)"
            hint={
              editor.kind === 'plan'
                ? undefined
                : 'Blank uses the plan’s per-seat price.'
            }
          >
            <Input
              type="number"
              aria-label="Per-seat price"
              step="0.01"
              min={0}
              value={seat}
              onChange={(event) => setSeat(event.target.value)}
            />
          </FormField>
        </div>
        <TaxRuleField
          target="booking"
          organizationOnly={editor.kind === 'plan' && organization}
          value={taxId === undefined ? current?.taxRuleId : taxId}
          onChange={setTaxId}
          categoryTaxId={
            editor.kind === 'plan'
              ? undefined
              : plans.find(({ id }) => id === planId)?.taxRuleId
          }
          inheritLabel={
            editor.kind === 'plan' ? undefined : 'Inherit pricing plan tax'
          }
          prices={[
            {
              label: 'Whole table',
              amount: whole === '' ? null : Number(whole),
            },
            { label: 'Per seat', amount: seat === '' ? null : Number(seat) },
          ]}
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            name="active"
            type="checkbox"
            defaultChecked={current?.isActive ?? true}
          />{' '}
          Active
        </label>
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={close}
            disabled={busy}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
}
