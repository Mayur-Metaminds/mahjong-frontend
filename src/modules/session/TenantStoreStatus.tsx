import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAppDispatch } from '@/app/hooks';
import { Badge, Button, Card, Modal } from '@/components';
import { getSessionIdentity } from './sessionApi';
import { refreshAuthorizedStores, removeAuthorizedStore } from './sessionSlice';
import {
  tenantApi,
  type ManagedStore,
  type OrganizationScope,
} from './tenantApi';

export function TenantStoreStatus({
  scope,
  currentStoreId,
}: {
  scope: OrganizationScope;
  currentStoreId?: string;
}) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [target, setTarget] = useState<ManagedStore>();
  const stores = tenantApi.useManagedStoresQuery({ ...scope, page });
  const [setStatus, saving] = tenantApi.useSetStoreStatusMutation();
  const archiving = target?.status === 'active';

  const changeStatus = async () => {
    if (!target || saving.isLoading) return;
    try {
      await setStatus({
        ...scope,
        storeId: target.id,
        status: archiving ? 'archived' : 'active',
      }).unwrap();
    } catch (error) {
      toast.error(
        (error as { message?: string }).message ??
          'Could not change store status',
      );
      return;
    }
    setTarget(undefined);
    toast.success(archiving ? 'Store archived' : 'Store restored');
    if (archiving) {
      if (currentStoreId === target.id) {
        navigate(
          `/select-store?organizationId=${encodeURIComponent(scope.organizationId)}`,
          { replace: true, flushSync: true },
        );
      }
      dispatch(
        removeAuthorizedStore({
          sessionId: scope.sessionId,
          storeId: target.id,
        }),
      );
    } else {
      try {
        const { authorizedStores: accessible } = await getSessionIdentity();
        dispatch(
          refreshAuthorizedStores({
            sessionId: scope.sessionId,
            stores: accessible,
          }),
        );
      } catch {
        toast.error('Could not refresh the store picker. Reload to try again.');
      }
    }
  };

  return (
    <Card className="w-full space-y-3">
      <h2 className="typo-h3">Store status</h2>
      {stores.isError && (
        <div role="alert" className="flex flex-wrap items-center gap-2">
          <p>Could not load stores.</p>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void stores.refetch()}
          >
            Retry
          </Button>
        </div>
      )}
      {!stores.currentData && stores.isFetching && (
        <p role="status">Loading stores…</p>
      )}
      {stores.currentData?.items.length === 0 && (
        <p>No stores in this organization.</p>
      )}
      {stores.currentData?.items.map((store) => (
        <div
          key={store.id}
          className="flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span>{store.name}</span>
            <Badge tone={store.status === 'active' ? 'success' : 'neutral'}>
              {store.status === 'active' ? 'Active' : 'Archived'}
            </Badge>
          </div>
          {!(store.status === 'active' && store.id === currentStoreId) && (
            <Button
              size="sm"
              variant={store.status === 'active' ? 'danger' : 'primary'}
              disabled={saving.isLoading || stores.isFetching}
              aria-label={`${store.status === 'active' ? 'Archive' : 'Restore'} ${store.name}`}
              onClick={() => setTarget(store)}
            >
              {store.status === 'active' ? 'Archive' : 'Restore'}
            </Button>
          )}
        </div>
      ))}
      {(stores.currentData?.meta.totalPages ?? 0) > 1 && (
        <div className="flex items-center justify-between gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </Button>
          <span>
            Page {page} of {stores.currentData?.meta.totalPages}
          </span>
          <Button
            size="sm"
            variant="secondary"
            disabled={page >= (stores.currentData?.meta.totalPages ?? 0)}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      )}
      <Modal
        open={!!target}
        trapFocus
        title={archiving ? 'Archive store?' : 'Restore store?'}
        onClose={() => setTarget(undefined)}
      >
        <div className="space-y-4">
          <p>
            {archiving
              ? `Staff will lose access to ${target?.name}. Its bookings and payments will be kept.`
              : `Staff with existing assignments will regain access to ${target?.name}.`}
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              disabled={saving.isLoading}
              onClick={() => setTarget(undefined)}
            >
              Cancel
            </Button>
            <Button
              variant={archiving ? 'danger' : 'primary'}
              disabled={saving.isLoading}
              onClick={() => void changeStatus()}
            >
              {archiving ? 'Archive store' : 'Restore store'}
            </Button>
          </div>
        </div>
      </Modal>
    </Card>
  );
}
