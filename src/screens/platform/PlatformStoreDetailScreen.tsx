import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Badge,
  Button,
  Card,
  Dropdown,
  Input,
  Modal,
  PageHeader,
  PageSkeleton,
  Tabs,
  type DataTableColumn,
} from '@/components';
import { useAppSelector } from '@/app/hooks';
import { NotificationEditor } from '@/modules/platform/NotificationEditor';
import { PlatformDataTable } from '@/modules/platform/PlatformDataTable';
import {
  platformApi,
  type CustomerActivity,
  type Employee,
  type MembershipFilter,
  type StoreDetail,
} from '@/modules/platform/platformApi';

const employeeColumns: DataTableColumn<Employee>[] = [
  {
    key: 'employee',
    header: 'Employee',
    render: (row) => (
      <div>
        <p className="font-medium">
          {row.displayName ?? row.email ?? 'Pending invitation'}
        </p>
        {row.displayName !== row.email && (
          <p className="typo-caption">{row.email ?? row.mobileNumber}</p>
        )}
      </div>
    ),
  },
  {
    key: 'roles',
    header: 'Roles',
    render: ({ roles }) =>
      roles
        .map((role) =>
          role === 'OrgAdmin'
            ? 'Organization admin'
            : role === 'StoreManager'
              ? 'Store manager'
              : 'Store staff',
        )
        .join(', '),
  },
  {
    key: 'status',
    header: 'Status',
    render: (row) => (
      <Badge
        tone={
          row.status === 'active'
            ? 'success'
            : row.status === 'invited'
              ? 'warning'
              : 'neutral'
        }
      >
        {row.status === 'invited' ? 'Invited' : row.status}
      </Badge>
    ),
  },
  {
    key: 'expiry',
    header: 'Invitation expires',
    render: ({ expiresAt }) =>
      expiresAt ? new Date(expiresAt).toLocaleString() : '—',
  },
];
const customerColumns: DataTableColumn<CustomerActivity>[] = [
  {
    key: 'player',
    header: 'Customer',
    render: (row) => (
      <div>
        <p className="font-medium">{row.displayName}</p>
        <p className="typo-caption">
          {row.phone}
          {row.email ? ` · ${row.email}` : ''}
        </p>
      </div>
    ),
  },
  {
    key: 'membership',
    header: 'Membership',
    render: ({ membership }) =>
      membership ? (
        <Badge tone={membership.status === 'active' ? 'success' : 'warning'}>
          {membership.planName} · {membership.status}
        </Badge>
      ) : (
        '—'
      ),
  },
  {
    key: 'bookings',
    header: 'Bookings',
    accessor: 'bookingCount',
    align: 'right',
  },
  { key: 'visits', header: 'Visits', accessor: 'visitCount', align: 'right' },
  {
    key: 'orders',
    header: 'Food orders',
    accessor: 'foodOrderCount',
    align: 'right',
  },
];
type Section = 'employees' | 'customers' | 'features' | 'notifications' | 'settings';
const storeTabs: { id: Section; label: string }[] = [
  { id: 'employees', label: 'Employees' },
  { id: 'customers', label: 'Customers' },
  { id: 'features', label: 'Feature flags' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'settings', label: 'Settings' },
];

export default function PlatformStoreDetailScreen() {
  const { orgId = '', storeId = '' } = useParams<'orgId' | 'storeId'>();
  return (
    <StoreDetailView key={orgId + storeId} orgId={orgId} storeId={storeId} />
  );
}

function StoreDetailView({
  orgId,
  storeId,
}: {
  orgId: string;
  storeId: string;
}) {
  const [params, setParams] = useSearchParams();
  const selectedTab = params.get('tab');
  const tab = storeTabs.find(({ id }) => id === selectedTab)?.id ?? 'employees';
  const [employeePage, setEmployeePage] = useState(1);
  const [customerPage, setCustomerPage] = useState(1);
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  const [membership, setMembership] = useState<MembershipFilter | ''>('');
  const [confirmStatus, setConfirmStatus] = useState<StoreDetail['status']>();
  const ref = { orgId, storeId };
  const store = platformApi.usePlatformStoreQuery(ref);
  const org = platformApi.usePlatformOrganizationQuery(orgId);
  const [setStatus, savingStatus] =
    platformApi.useSetPlatformStoreStatusMutation();
  const employees = platformApi.usePlatformEmployeesQuery(
    { ...ref, page: employeePage },
    { skip: tab !== 'employees' || !store.currentData },
  );
  const customers = platformApi.usePlatformCustomersQuery(
    {
      ...ref,
      page: customerPage,
      search: search || undefined,
      membership: membership || undefined,
    },
    { skip: tab !== 'customers' || !store.currentData },
  );
  const canUpdate = useAppSelector((state) =>
    state.session.platformPermissions.includes('update:PlatformOperations'),
  );
  const data = store.currentData;
  if (store.isError)
    return (
      <div role="alert" className="space-y-2">
        <p>Could not load the store.</p>
        <Button onClick={() => void store.refetch()}>Retry</Button>
      </div>
    );
  if (!data) return <PageSkeleton />;
  const canChangeStatus = canUpdate && org.currentData?.status === 'active';
  const active = data.status === 'active';
  const archiving = confirmStatus === 'archived';
  const locked = !canChangeStatus || !active;

  const changeStatus = async () => {
    if (!confirmStatus || !canChangeStatus) return;
    try {
      await setStatus({ ...ref, status: confirmStatus }).unwrap();
      setConfirmStatus(undefined);
      toast.success(archiving ? 'Store archived' : 'Store restored');
    } catch (error) {
      toast.error(
        (error as { message?: string }).message ?? 'Could not change store status',
      );
    }
  };

  return (
    <div className="space-y-5">
      <Link
        to={`/platform-portal/organizations/${orgId}`}
        className="typo-label underline"
      >
        {org.currentData?.name ?? 'Organization'}
      </Link>
      <PageHeader
        title={data.name}
        subtitle={`${data.slug} · ${data.timeZone}`}
      />
      <Tabs<Section>
        value={tab}
        onChange={(section) => setParams({ tab: section }, { replace: true })}
        options={storeTabs}
      />
      {tab === 'employees' && (
        <PlatformDataTable
          columns={employeeColumns}
          query={employees}
          page={employeePage}
          setPage={setEmployeePage}
          emptyTitle="No employees or pending invitations"
        />
      )}
      {tab === 'customers' && (
        <div className="space-y-3">
          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              setSearch(draft.trim());
              setCustomerPage(1);
            }}
          >
            <Input
              fullWidth={false}
              aria-label="Search customers"
              placeholder="Name, phone, or email"
              value={draft}
              maxLength={120}
              onChange={(event) => {
                setDraft(event.target.value);
                if (!event.target.value) {
                  setSearch('');
                  setCustomerPage(1);
                }
              }}
            />
            <Button type="submit" variant="secondary">
              Search
            </Button>
            <Dropdown
              ariaLabel="Membership status"
              value={membership}
              options={[
                { label: 'All memberships', value: '' },
                { label: 'Active', value: 'active' },
                { label: 'Paused', value: 'paused' },
                { label: 'No current membership', value: 'none' },
              ]}
              onChange={(value) => {
                setMembership(value as MembershipFilter | '');
                setCustomerPage(1);
              }}
            />
          </form>
          <PlatformDataTable
            columns={customerColumns}
            query={customers}
            page={customerPage}
            setPage={setCustomerPage}
            emptyTitle="No customers found"
          />
        </div>
      )}
      {tab === 'features' && (
        <FlagsEditor orgId={orgId} store={data} disabled={locked} />
      )}
      {tab === 'notifications' && (
        <NotificationEditor
          config={data.notifications}
          orgId={orgId}
          storeId={storeId}
          disabled={locked}
          key={JSON.stringify(data.notifications)}
        />
      )}
      {tab === 'settings' && (
        <Card className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h2 className="typo-h3">Store status</h2>
              <Badge tone={active ? 'success' : 'neutral'}>
                {active ? 'Active' : 'Archived'}
              </Badge>
            </div>
            {canChangeStatus && (
              <Button
                variant={active ? 'danger' : 'primary'}
                disabled={savingStatus.isLoading || store.isFetching}
                onClick={() => setConfirmStatus(active ? 'archived' : 'active')}
              >
                {active ? 'Archive store' : 'Restore store'}
              </Button>
            )}
          </div>
          {canUpdate && org.currentData?.status === 'archived' && (
            <p className="typo-body">
              Reactivate the organization to change this store’s status.
            </p>
          )}
        </Card>
      )}
      <Modal
        open={confirmStatus !== undefined}
        onClose={() => setConfirmStatus(undefined)}
        title={archiving ? 'Archive store?' : 'Restore store?'}
      >
        <div className="space-y-4">
          <p className="typo-body">
            {archiving
              ? `Staff will lose access to ${data.name} until it is restored. Existing bookings and payments will be kept.`
              : `Staff with existing assignments will regain access to ${data.name}.`}
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              disabled={savingStatus.isLoading}
              onClick={() => setConfirmStatus(undefined)}
            >
              Cancel
            </Button>
            <Button
              variant={archiving ? 'danger' : 'primary'}
              disabled={!canChangeStatus || savingStatus.isLoading}
              onClick={() => void changeStatus()}
            >
              {archiving ? 'Archive store' : 'Restore store'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function FlagsEditor({
  orgId,
  store,
  disabled,
}: {
  orgId: string;
  store: StoreDetail;
  disabled: boolean;
}) {
  const [save, saving] = platformApi.useSetPlatformStoreFlagsMutation();
  const [error, setError] = useState('');
  const [changed, setChanged] = useState<Record<string, boolean>>({});
  const flags = store.featureFlags.flatMap(({ key, enabled }) =>
    changed[key] === undefined || changed[key] === enabled
      ? []
      : [{ key, enabled: changed[key] }],
  );

  return (
    <Card className="space-y-4">
      <h2 className="typo-h3">Store features</h2>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!flags.length || saving.isLoading || disabled) return;
          setError('');
          void save({ orgId, storeId: store.id, flags })
            .unwrap()
            .then(() => {
              toast.success('Store features saved');
            })
            .catch((failure: { message?: string }) =>
              setError(failure.message ?? 'Could not save store features'),
            );
        }}
      >
        <div className="grid gap-2 sm:grid-cols-2">
          {store.featureFlags.map(({ key, label, enabled, defaultEnabled }) => (
            <label
              key={key}
              className="flex cursor-pointer items-start gap-2 rounded-lg border border-[var(--border-default)] p-3"
            >
              <input
                type="checkbox"
                className="mt-1"
                checked={changed[key] ?? enabled}
                disabled={disabled || saving.isLoading}
                onChange={(event) => {
                  const value = event.target.checked;
                  setChanged((previous) => ({ ...previous, [key]: value }));
                }}
              />
              <span>
                <span className="typo-label block">{label}</span>
                <span className="typo-caption">
                  Default {defaultEnabled ? 'on' : 'off'}
                </span>
              </span>
            </label>
          ))}
        </div>
        {error && (
          <p role="alert" className="text-[var(--color-danger)]">
            {error}
          </p>
        )}
        <Button
          type="submit"
          disabled={disabled || saving.isLoading || !flags.length}
        >
          {saving.isLoading ? 'Saving…' : 'Save feature flags'}
        </Button>
      </form>
    </Card>
  );
}
