import { useStoreFeatures } from '@/modules/session/useStoreFeatures';
import { useStorePath } from '@/modules/session/storePath';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Edit2, Eye, Plus, Wallet } from 'lucide-react';
import {
  Badge,
  Button,
  DataTable,
  Dropdown,
  FormField,
  Input,
  Modal,
  PageHeader,
  PhoneInput,
  isValidTenDigitPhone,
  type DataTableColumn,
} from '@/components';
import { bookingsApi, type Option } from '@/modules/bookings/api/bookingsApi';
import { useTenantAccess } from '@/modules/access/hooks/useTenantAccess';
import {
  customersApi,
  type Customer,
} from '@/modules/customers/api/customersApi';
import { useSubmissionKey } from '@/lib/http/submissionKey';

function preferenceOptions(options: Option[], selected: string | null) {
  const current = options.find(({ id }) => id === selected);
  return [
    { label: 'Not set', value: '' },
    ...options
      .filter(({ isActive }) => isActive !== false)
      .map(({ id, name }) => ({ label: name, value: id })),
    ...(selected && (!current || current.isActive === false)
      ? [
          {
            label: current ? `${current.name} (inactive)` : 'Unavailable',
            value: selected,
          },
        ]
      : []),
  ];
}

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
    preferredFormatId: string | null;
    skillLevelId: string | null;
  }>();
  const [phoneInput, setPhoneInput] = useState('');
  const open = dialog?.scopeKey === scopeKey;
  const editing = open ? dialog.customer : undefined;
  const [create, creating] = customersApi.useCreateCustomerMutation();
  const [update, updating] = customersApi.useUpdateCustomerMutation();
  const busy = creating.isLoading || updating.isLoading;
  const key = useSubmissionKey();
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

  const formatsQuery = bookingsApi.useAllGameOptionsQuery(
    { ...scope, name: 'game-formats' },
    { skip: !access.storeId || !access.allows('read', 'GameFormat', 'store') },
  );
  const levelsQuery = bookingsApi.useAllGameOptionsQuery(
    { ...scope, name: 'skill-levels' },
    { skip: !access.storeId || !access.allows('read', 'SkillLevel', 'store') },
  );
  const formats = formatsQuery.currentData ?? [];
  const levels = levelsQuery.currentData ?? [];

  const saveCustomer = async (form: FormData) => {
    const displayName = String(form.get('displayName')).trim();
    const email = String(form.get('email')).trim();
    if (!open || !dialog || !displayName || busy) return;
    const { preferredFormatId, skillLevelId } = dialog;
    const preferences = {
      ...(preferredFormatId !== (editing?.preferredFormatId ?? null)
        ? { preferredFormatId }
        : {}),
      ...(skillLevelId !== (editing?.skillLevelId ?? null)
        ? { skillLevelId }
        : {}),
    };
    try {
      if (editing && canUpdate) {
        const data = {
          ...(displayName !== editing.displayName ? { displayName } : {}),
          ...((email || null) !== editing.email
            ? { email: email || null }
            : {}),
          ...preferences,
        };
        if (Object.keys(data).length > 0) {
          await update({ scope, id: editing.id, data }).unwrap();
        }
      } else if (!editing && canCreate) {
        const phone = phoneInput.trim();
        if (!isValidTenDigitPhone(phone)) {
          toast.error('Enter a valid country code and 10-digit phone number');
          return;
        }
        const data = {
          displayName,
          phone,
          ...(email ? { email } : {}),
          ...preferences,
        };
        await create({ scope, data, key: key.for({ scope, data }) }).unwrap();
        key.clear();
        setPaging({ scopeKey, page: 1 });
      } else {
        return;
      }
      toast.success('Customer saved');
      setDialog(undefined);
    } catch (error) {
      toast.error(
        (error as { message?: string }).message ?? 'Could not save customer',
      );
    }
  };

  const columns: DataTableColumn<Customer>[] = [
    {
      key: 'name',
      header: 'Customer',
      sortValue: (c) => c.displayName,
      render: (c) => (
        <div>
          <p className="font-medium">{c.displayName}</p>
          <p className="typo-caption">{c.phone}</p>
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
                  preferredFormatId: c.preferredFormatId ?? null,
                  skillLevelId: c.skillLevelId ?? null,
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
              onClick={() => {
                setPhoneInput('');
                setDialog({
                  scopeKey,
                  preferredFormatId: null,
                  skillLevelId: null,
                });
              }}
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

      <Modal
        open={open}
        onClose={() => setDialog(undefined)}
        title={editing ? 'Edit Customer' : 'Add Customer'}
      >
        <form
          key={editing?.id ?? 'new'}
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void saveCustomer(new FormData(event.currentTarget));
          }}
        >
          <FormField label="Customer Name" required>
            <Input
              name="displayName"
              defaultValue={editing?.displayName}
              required
              maxLength={120}
            />
          </FormField>
          <FormField label="Phone" required={!editing}>
            <PhoneInput
              value={editing ? editing.phone : phoneInput}
              onChange={setPhoneInput}
              disabled={!!editing}
            />
          </FormField>
          <FormField label="Email">
            <Input
              name="email"
              type="email"
              defaultValue={editing?.email ?? ''}
            />
          </FormField>
          {open && dialog && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="Preferred Game Format">
                <Dropdown
                  fullWidth
                  ariaLabel="Preferred Game Format"
                  value={dialog.preferredFormatId ?? ''}
                  onChange={(value) =>
                    setDialog({ ...dialog, preferredFormatId: value || null })
                  }
                  options={preferenceOptions(formats, dialog.preferredFormatId)}
                  disabled={!formatsQuery.currentData || busy}
                />
              </FormField>
              <FormField label="Difficulty Level">
                <Dropdown
                  fullWidth
                  ariaLabel="Difficulty Level"
                  value={dialog.skillLevelId ?? ''}
                  onChange={(value) =>
                    setDialog({ ...dialog, skillLevelId: value || null })
                  }
                  options={preferenceOptions(levels, dialog.skillLevelId)}
                  disabled={!levelsQuery.currentData || busy}
                />
              </FormField>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setDialog(undefined)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              Save Customer
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
