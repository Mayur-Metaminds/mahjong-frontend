import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Building2 } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button, Dropdown, FormField, Input, Modal } from '@/components';
import { getSessionIdentity } from './sessionApi';
import { refreshAuthorizedStores } from './sessionSlice';
import { storePath } from './storePath';
import { can, tenantApi } from './tenantApi';

export function TenantSwitcher({ setup = false }: { setup?: boolean }) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const session = useAppSelector((state) => state.session);
  const [setupOrg, setSetupOrg] = useState('');
  const [createFor, setCreateFor] = useState<string | null>(null);
  const sessionId = session.sessionId ?? '';
  const organizations = tenantApi.useOrganizationsQuery(sessionId, { skip: !sessionId });
  const organizationId = setup
    ? setupOrg || organizations.currentData?.[0]?.id || ''
    : session.organizationId ?? '';
  const scope = { sessionId, organizationId };
  const permissions = tenantApi.usePermissionsQuery(scope, { skip: !sessionId || !organizationId });
  const [createStore, creating] = tenantApi.useCreateStoreMutation();
  const canCreate = can(permissions.currentData?.permissions ?? [], 'create', 'Store');
  const orgOptions = (organizations.currentData ?? []).map(({ id, name }) => ({ label: name, value: id }));
  const orgName = (id: string) => orgOptions.find(({ value }) => value === id)?.label;
  const active = setup ? undefined : session.authorizedStores.find(({ id }) => id === session.storeId);
  const showOrg = new Set(session.authorizedStores.map(({ organizationId: id }) => id)).size > 1;
  const stores = session.authorizedStores.map((store) => ({
    label: showOrg && orgName(store.organizationId) ? `${store.name} · ${orgName(store.organizationId)}` : store.name,
    value: store.id,
  }));

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      {setup ? (
        <Dropdown ariaLabel="Organization" size="sm" options={orgOptions} value={organizationId}
          placeholder="Select organization" disabled={!orgOptions.length} onChange={setSetupOrg} />
      ) : (
        <div aria-label="Organization" className="flex h-8 max-w-52 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-card)] px-2.5 text-xs font-medium text-[var(--text-primary)]">
          <Building2 className="h-3.5 w-3.5 shrink-0 text-[var(--icon-accent)]" />
          <span className="truncate">{orgName(organizationId) ?? 'Organization'}</span>
        </div>
      )}
      <Dropdown ariaLabel="Store" size="sm" options={stores} value={active?.id ?? ''}
        placeholder={stores.length ? 'Select store' : 'No accessible stores'} disabled={!stores.length}
        onChange={(id) => {
          const next = session.authorizedStores.find((store) => store.id === id);
          if (!next || next.id === active?.id) return;
          const subpath = active ? location.pathname.split('/').slice(2).join('/') : 'bookings';
          navigate({ pathname: storePath(next.slug, subpath), search: active ? location.search : '' });
        }}
      />
      {organizations.isError && <Button size="sm" onClick={() => void organizations.refetch()}>Retry organizations</Button>}
      {permissions.isError && setup && <Button size="sm" onClick={() => void permissions.refetch()}>Retry permissions</Button>}
      {canCreate && <Button size="sm" variant="secondary" onClick={() => setCreateFor(organizationId)}>Create store</Button>}
      <Modal open={!!createFor && createFor === organizationId && canCreate} title="Create store" onClose={() => setCreateFor(null)}>
        <form className="space-y-4" onSubmit={(event) => {
          event.preventDefault();
          const name = String(new FormData(event.currentTarget).get('name')).trim();
          if (!name || creating.isLoading || createFor !== organizationId) return;
          void createStore({ ...scope, name }).unwrap().then(async (store) => {
            setCreateFor(null);
            toast.success('Store created');
            try {
              const { authorizedStores } = await getSessionIdentity();
              dispatch(refreshAuthorizedStores({ sessionId, stores: authorizedStores }));
              if (authorizedStores.some(({ id }) => id === store.id)) navigate(storePath(store.slug, 'bookings'));
            } catch {
              toast.error('Could not refresh your accessible stores. Reload to try again.');
            }
          }).catch((error: { message?: string }) => toast.error(error.message ?? 'Store creation failed'));
        }}>
          <FormField label="Store name" required><Input aria-label="Store name" required name="name" maxLength={120} /></FormField>
          <Button type="submit" disabled={creating.isLoading}>Save store</Button>
        </form>
      </Modal>
    </div>
  );
}
