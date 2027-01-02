import { useStoreFeatures } from '@/modules/session/useStoreFeatures';
import { useStorePath } from '@/modules/session/storePath';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Edit2, Eye, Plus, Wallet } from 'lucide-react';
import {
  Badge,
  Button,
  DataTable,
  PageHeader,
  type DataTableColumn,
} from '@/components';
import { bookingsApi } from '@/modules/bookings/api/bookingsApi';
import { useTenantAccess } from '@/modules/access/hooks/useTenantAccess';
import {
  customersApi,
  type Customer,
} from '@/modules/customers/api/customersApi';
import { CustomerProfileDialog } from '@/modules/customers/components/CustomerProfileDialog';

export default function CustomersScreen() {
  const navigate = useNavigate();
  const path = useStorePath();
  const access = useTenantAccess();
  const membershipsEnabled = useStoreFeatures().enabled('memberships_enabled') && access.allows('read', 'Membership', 'organization');
  const scope = { ...access.scope, storeId: access.storeId ?? '' };
  const scopeKey = `${scope.sessionId}:${scope.organizationId}:${scope.storeId}`;
  const [paging, setPaging] = useState({ scopeKey, page: 1 });
  const page = paging.scopeKey === scopeKey ? paging.page : 1;
  const [dialog, setDialog] = useState<{
    scopeKey: string;
    customer?: Customer;
  }>();
  const customers = customersApi.useCustomersQuery(
    { ...scope, page },
    {
      skip:
        !access.storeId || !access.allows('read', 'CustomerProfile', 'store'),
    },
  );
  const canCreate =
    !!access.storeId && access.allows('create', 'CustomerProfile', 'store');
  const canUpdate =
    !!access.storeId && access.allows('update', 'CustomerProfile', 'store');

  const formatsQuery = bookingsApi.useAllOptionsQuery(
    { ...scope, name: 'game-formats' },
    { skip: !access.storeId || !access.allows('read', 'GameFormat', 'store') },
  );
  const levelsQuery = bookingsApi.useAllOptionsQuery(
    { ...scope, name: 'skill-levels' },
    { skip: !access.storeId || !access.allows('read', 'SkillLevel', 'store') },
  );
  const formats = formatsQuery.currentData ?? [];
  const levels = levelsQuery.currentData ?? [];

  const columns: DataTableColumn<Customer>[] = [
    {
      key: 'name',
      header: 'Customer',
      sortValue: (c) => c.displayName,
      render: (c) => (
        <div>
          <p className="font-medium">{c.displayName}</p>
          <p className="typo-caption">
            {c.customerRef ? <span className="font-mono">{c.customerRef} · </span> : null}
            {c.phone}
          </p>
        </div>
      ),
    },
    {
      key: 'pref',
      header: 'Format & Skill',
      render: (c) => (
        <div className="flex flex-wrap gap-1.5">
          <Badge tone="accent">
            {formats.find(({ id }) => id === c.preferredFormatId)?.name ?? '—'}
          </Badge>
          <Badge tone="neutral">
            {levels.find(({ id }) => id === c.skillLevelId)?.name ?? '—'}
          </Badge>
        </div>
      ),
    },
    {
      key: 'wallet',
      header: 'Wallet Balance',
      render: () => <span className="typo-caption">—</span>,
    },
    {
      key: 'reason',
      header: 'Last Adjustment',
      render: () => <span className="typo-caption">—</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (c) => (
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => navigate(path(`customers/${c.id}`))}
          >
            <Eye className="h-3.5 w-3.5" />
            View
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled
            title="Wallet credits are unavailable"
          >
            <Wallet className="h-3.5 w-3.5" />
            Adjust Credits
          </Button>
          {canUpdate && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                setDialog({
                  scopeKey,
                  customer: c,
                })
              }
            >
              <Edit2 className="h-3.5 w-3.5" />
              Edit
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers & Wallet Credits"
        subtitle="Manage player profiles, credit validity, and staff-audited wallet adjustments."
        actions={<>
          {membershipsEnabled && <Button size="sm" variant="secondary" onClick={() => navigate(path('customers/memberships'))}>Memberships</Button>}
          {canCreate && (
            <Button
              size="sm"
              onClick={() => setDialog({ scopeKey })}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Customer
            </Button>
          )}
        </>}
      />

      <DataTable
        columns={columns}
        data={customers.currentData?.items ?? []}
        rowKey={(c) => c.id}
        serverPagination={
          customers.currentData && {
            page,
            totalPages: customers.currentData.meta.totalPages,
            totalItems: customers.currentData.meta.total,
            onPageChange: (page) => setPaging({ scopeKey, page }),
          }
        }
        searchPlaceholder="Search customer name or phone..."
        searchFilter={(c, q) =>
          c.displayName.toLowerCase().includes(q) || c.phone.includes(q)
        }
      />

      {customers.isError && <p role="alert">Could not load customers.</p>}

      {dialog?.scopeKey === scopeKey && (dialog.customer ? canUpdate : canCreate) && (
        <CustomerProfileDialog
          key={scopeKey}
          scope={scope}
          customer={dialog.customer}
          formats={formatsQuery.currentData}
          levels={levelsQuery.currentData}
          onClose={() => setDialog(undefined)}
          onSaved={() => {
            if (!dialog.customer) setPaging({ scopeKey, page: 1 });
            setDialog(undefined);
          }}
        />
      )}
    </div>
  );
}
