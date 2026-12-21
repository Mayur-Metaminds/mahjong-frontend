import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import {
  Button,
  Card,
  FormField,
  Input,
  Modal,
  PageHeader,
  PageSkeleton,
  isFutureScopeEnabled,
} from '@/components';
import { TenantStoreStatus } from '@/modules/session/TenantStoreStatus';
import { getSessionIdentity } from '@/modules/session/sessionApi';
import { refreshAuthorizedStores } from '@/modules/session/sessionSlice';
import { storePath } from '@/modules/session/storePath';
import {
  can,
  tenantApi,
  type OrganizationScope,
} from '@/modules/session/tenantApi';

export function StoreSettings({
  scope,
  currentStoreId,
  subtitle,
}: {
  scope: OrganizationScope;
  currentStoreId?: string;
  subtitle?: string;
}) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [createOpen, setCreateOpen] = useState(false);
  const permissions = tenantApi.usePermissionsQuery(scope);
  const [createStore, creating] = tenantApi.useCreateStoreMutation();
  const grants = permissions.currentData?.permissions ?? [];
  const canCreate = can(grants, 'create', 'Store');
  const canManageStatus = can(grants, 'delete', 'Store');
  const isOrgAdmin = useAppSelector((state) =>
    state.session.roles.some(
      ({ role, scope: roleScope, organizationId }) =>
        roleScope === 'organization' &&
        organizationId === scope.organizationId &&
        (role === 'OrgOwner' || role === 'OrgAdmin'),
    ),
  );

  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = String(
      new FormData(event.currentTarget).get('name') ?? '',
    ).trim();
    if (!name || !canCreate || creating.isLoading) return;
    try {
      const store = await createStore({ ...scope, name }).unwrap();
      setCreateOpen(false);
      toast.success('Store created');
      try {
        const { authorizedStores } = await getSessionIdentity();
        dispatch(
          refreshAuthorizedStores({
            sessionId: scope.sessionId,
            stores: authorizedStores,
          }),
        );
        if (authorizedStores.some(({ id }) => id === store.id)) {
          navigate(storePath(store.slug, 'bookings'));
        }
      } catch {
        toast.error(
          'Could not refresh your accessible stores. Reload to try again.',
        );
      }
    } catch (error) {
      toast.error(
        (error as { message?: string }).message ?? 'Store creation failed',
      );
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Store settings"
        subtitle={subtitle}
        actions={
          isFutureScopeEnabled &&
          canCreate &&
          !permissions.isError && (
            <Button onClick={() => setCreateOpen(true)}>Create store</Button>
          )
        }
      />
      {permissions.isError ? (
        <Card className="space-y-2">
          <p role="alert">Could not check store management permissions.</p>
          <Button
            variant="secondary"
            onClick={() => void permissions.refetch()}
          >
            Retry
          </Button>
        </Card>
      ) : canManageStatus ? (
        <TenantStoreStatus scope={scope} currentStoreId={currentStoreId} />
      ) : permissions.isFetching ? (
        <PageSkeleton />
      ) : (
        <Card>
          {isOrgAdmin
            ? 'Store management permission is unavailable for your role in this organization.'
            : 'Your account does not have permission to archive or restore stores.'}
        </Card>
      )}
      <Modal
        open={isFutureScopeEnabled && createOpen && canCreate && !permissions.isError}
        trapFocus
        title="Create store"
        onClose={() => setCreateOpen(false)}
      >
        <form className="space-y-4" onSubmit={(event) => void create(event)}>
          <FormField label="Store name" required>
            <Input
              aria-label="Store name"
              required
              name="name"
              maxLength={120}
            />
          </FormField>
          <Button type="submit" disabled={creating.isLoading}>
            Save store
          </Button>
        </form>
      </Modal>
    </div>
  );
}
