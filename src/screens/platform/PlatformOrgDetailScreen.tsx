import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Badge,
  Button,
  Card,
  DataTable,
  Modal,
  PageHeader,
  PageSkeleton,
  type DataTableColumn,
} from '@/components';
import { useAppSelector } from '@/app/hooks';
import { useOrganizations } from '@/modules/access';
import { OwnerAccessModal } from '@/modules/platform/OwnerAccessModal';
import { PlatformDataTable } from '@/modules/platform/PlatformDataTable';
import {
  platformApi,
  type OwnerAccessRecord,
  type StoreSummary,
} from '@/modules/platform/platformApi';

const storeColumns: DataTableColumn<StoreSummary>[] = [
  {
    key: 'name',
    header: 'Store',
    render: ({ name, slug, id }) => (
      <div>
        <Link to={`stores/${id}`} className="font-semibold underline">
          {name}
        </Link>
        <div className="flex flex-wrap items-center gap-x-3">
          <span className="typo-caption">{slug}</span>
          <Link
            to={`stores/${id}?tab=settings`}
            className="typo-label underline"
            aria-label={`Store settings for ${name}`}
          >
            Store settings
          </Link>
        </div>
      </div>
    ),
  },
  { key: 'timeZone', header: 'Time zone', accessor: 'timeZone' },
  {
    key: 'status',
    header: 'Status',
    render: ({ status }) => (
      <Badge tone={status === 'active' ? 'success' : 'neutral'}>{status}</Badge>
    ),
  },
  {
    key: 'flags',
    header: 'Enabled features',
    render: ({ featureFlags }) => (
      <div className="flex flex-wrap gap-1">
        {featureFlags
          .filter(({ enabled }) => enabled)
          .map(({ key, label }) => (
            <Badge key={key} tone="neutral">
              {label}
            </Badge>
          ))}
      </div>
    ),
  },
];
const accessColumns: DataTableColumn<OwnerAccessRecord>[] = [
  { key: 'email', header: 'Email', accessor: 'email' },
  { key: 'purpose', header: 'Purpose', accessor: 'purpose' },
  {
    key: 'status',
    header: 'Status',
    render: (row) =>
      row.cancelledAt
        ? 'Cancelled'
        : row.consumedAt
          ? 'Used'
          : Date.parse(row.expiresAt) <= Date.now()
            ? 'Expired'
            : 'Pending',
  },
  {
    key: 'expires',
    header: 'Expires',
    render: ({ expiresAt }) => new Date(expiresAt).toLocaleString(),
  },
];

export default function PlatformOrgDetailScreen() {
  const { orgId = '' } = useParams<'orgId'>();
  return <OrganizationDetail key={orgId} orgId={orgId} />;
}

function OrganizationDetail({ orgId }: { orgId: string }) {
  const [page, setPage] = useState(1);
  const [confirm, setConfirm] = useState(false);
  const canUpdate = useAppSelector((state) =>
    state.session.platformPermissions.includes('update:PlatformOperations'),
  );
  const org = platformApi.usePlatformOrganizationQuery(orgId);
  const stores = platformApi.usePlatformStoresQuery(
    { orgId, page },
    { skip: !org.currentData },
  );
  const [setStatus, saving] =
    platformApi.useSetPlatformOrganizationStatusMutation();
  const access = useOrganizations(false);
  const data = org.currentData;
  if (org.isError)
    return (
      <div role="alert" className="space-y-3">
        <p>Could not load the organization.</p>
        <Button onClick={() => void org.refetch()}>Retry</Button>
      </div>
    );
  if (!data) return <PageSkeleton />;
  const active = data.status === 'active';

  return (
    <div className="space-y-5">
      <Link
        to="/platform-portal/organizations"
        className="typo-label underline"
      >
        Organizations
      </Link>
      <PageHeader
        title={data.name}
        actions={
          <>
            <Badge tone={active ? 'success' : 'warning'}>
              {active ? 'Active' : 'Suspended'}
            </Badge>
            {canUpdate && (
              <Button
                type="button"
                variant={active ? 'danger' : 'secondary'}
                onClick={() => setConfirm(true)}
              >
                {active ? 'Suspend organization' : 'Reactivate organization'}
              </Button>
            )}
          </>
        }
      />
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="typo-h3">Owner access</h2>
            <p className="typo-body">
              {data.owner?.email ??
                (data.owner
                  ? 'Owner account has no email'
                  : 'No owner assigned')}
              {data.owner && !data.owner.enabled ? ' · Disabled' : ''}
            </p>
          </div>
          {active && access.canRecover && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => access.setModal('recover')}
            >
              Recover owner access
            </Button>
          )}
        </div>
        {data.ownerAccessLinks.length > 0 && (
          <DataTable
            columns={accessColumns}
            data={data.ownerAccessLinks}
            rowKey={({ id }) => id}
          />
        )}
        <Link
          to="/platform-portal/organizations?tab=invitations"
          className="typo-label underline"
        >
          Owner invitations
        </Link>
      </Card>
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="typo-h3">Stores ({data.storeCount} active)</h2>
          {active && (
            <Link className="typo-label underline" to="notifications">
              Organization notification defaults
            </Link>
          )}
        </div>
        <PlatformDataTable
          columns={storeColumns}
          query={stores}
          page={page}
          setPage={setPage}
          emptyTitle="No stores in this organization"
        />
      </section>
      <OwnerAccessModal vm={access} organizationId={orgId} />
      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title={active ? 'Suspend organization?' : 'Reactivate organization?'}
      >
        <div className="space-y-3">
          <p className="typo-body">
            {active
              ? 'Staff will lose access to this organization’s stores until it is reactivated.'
              : 'Staff with existing assignments will regain access to the organization’s stores.'}
          </p>
          <Button
            type="button"
            disabled={saving.isLoading}
            variant={active ? 'danger' : 'primary'}
            onClick={() => {
              void setStatus({ orgId, status: active ? 'archived' : 'active' })
                .unwrap()
                .then(() => {
                  setConfirm(false);
                  toast.success(
                    active
                      ? 'Organization suspended'
                      : 'Organization reactivated',
                  );
                })
                .catch((error: { message?: string }) =>
                  toast.error(
                    error.message ?? 'Could not change organization status',
                  ),
                );
            }}
          >
            {active ? 'Suspend' : 'Reactivate'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
