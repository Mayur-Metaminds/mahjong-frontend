import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Badge,
  Button,
  Dropdown,
  Input,
  PageHeader,
  Tabs,
  type DataTableColumn,
} from '@/components';
import { useOrganizations } from '@/modules/access';
import type { Invitation } from '@/modules/access/api/organizationsApi';
import { OwnerAccessModal } from '@/modules/platform/OwnerAccessModal';
import { PlatformDataTable } from '@/modules/platform/PlatformDataTable';
import {
  platformApi,
  type Organization,
  type OrganizationStatus,
} from '@/modules/platform/platformApi';

const statusTone = {
  pending: 'warning',
  accepted: 'success',
  cancelled: 'neutral',
  expired: 'danger',
} as const;
const orgColumns: DataTableColumn<Organization>[] = [
  {
    key: 'name',
    header: 'Organization',
    render: (row) => (
      <Link className="font-semibold underline" to={row.id}>
        {row.name}
      </Link>
    ),
  },
  {
    key: 'status',
    header: 'Status',
    render: ({ status }) => (
      <Badge tone={status === 'active' ? 'success' : 'warning'}>
        {status === 'active' ? 'Active' : 'Suspended'}
      </Badge>
    ),
  },
];

export default function SuperAdminOrganizationsScreen() {
  const [params, setParams] = useSearchParams();
  const tab =
    params.get('tab') === 'invitations' ? 'invitations' : 'organizations';
  const vm = useOrganizations(tab === 'invitations');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const status = params.get('status');
  const organizations = platformApi.usePlatformOrganizationsQuery(
    {
      page,
      search: search || undefined,
      status:
        status === 'active' || status === 'archived'
          ? (status as OrganizationStatus)
          : undefined,
    },
    { skip: tab !== 'organizations', refetchOnMountOrArgChange: true },
  );

  const invitationColumns: DataTableColumn<Invitation>[] = [
    { key: 'name', header: 'Organization', accessor: 'name' },
    { key: 'ownerEmail', header: 'Owner email', accessor: 'ownerEmail' },
    {
      key: 'status',
      header: 'Status',
      render: ({ status }) => <Badge tone={statusTone[status]}>{status}</Badge>,
    },
    {
      key: 'expiresAt',
      header: 'Expires',
      render: ({ expiresAt }) => new Date(expiresAt).toLocaleString(),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex gap-2">
          {['pending', 'expired'].includes(row.status) && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={vm.busy}
              onClick={() => void vm.changeInvitation(row.id, 'resend')}
            >
              Resend
            </Button>
          )}
          {row.status === 'pending' && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={vm.busy}
              onClick={() => void vm.changeInvitation(row.id, 'cancel')}
            >
              Cancel
            </Button>
          )}
        </div>
      ),
    },
  ];

  function changeFilter(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setPage(1);
    setParams(next, { replace: true });
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Organizations"
        actions={
          <>
            {vm.canRecover && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => vm.setModal('recover')}
              >
                Recover owner access
              </Button>
            )}
            {vm.canInvite && (
              <Button type="button" onClick={() => vm.setModal('invite')}>
                Invite owner
              </Button>
            )}
          </>
        }
      />
      <Tabs
        value={tab}
        onChange={(value) =>
          changeFilter('tab', value === 'invitations' ? value : '')
        }
        options={[
          { id: 'organizations', label: 'Organizations' },
          { id: 'invitations', label: 'Owner invitations' },
        ]}
      />
      {tab === 'organizations' ? (
        <>
          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              setSearch(draft.trim());
              setPage(1);
            }}
          >
            <Input
              fullWidth={false}
              aria-label="Search organizations"
              placeholder="Search by organization name"
              value={draft}
              maxLength={120}
              onChange={(event) => {
                setDraft(event.target.value);
                if (!event.target.value) {
                  setSearch('');
                  setPage(1);
                }
              }}
            />
            <Button type="submit" variant="secondary">
              Search
            </Button>
            <Dropdown
              ariaLabel="Organization status"
              options={[
                { label: 'All statuses', value: '' },
                { label: 'Active', value: 'active' },
                { label: 'Suspended', value: 'archived' },
              ]}
              value={status ?? ''}
              onChange={(value) => changeFilter('status', value)}
            />
          </form>
          <PlatformDataTable
            columns={orgColumns}
            query={organizations}
            page={page}
            setPage={setPage}
            emptyTitle="No organizations found"
          />
        </>
      ) : (
        <PlatformDataTable
          columns={invitationColumns}
          query={vm.query}
          page={vm.page}
          setPage={vm.setPage}
          emptyTitle="No owner invitations"
        />
      )}
      <OwnerAccessModal vm={vm} />
    </div>
  );
}
