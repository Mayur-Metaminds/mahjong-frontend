import { useLocation, useNavigate } from 'react-router-dom';
import { Building2 } from 'lucide-react';
import { useAppSelector } from '@/app/hooks';
import { Button, Dropdown } from '@/components';
import { storePath } from './storePath';
import { tenantApi } from './tenantApi';

export function TenantSwitcher() {
  const navigate = useNavigate();
  const location = useLocation();
  const { authorizedStores, organizationId, storeId, sessionId } =
    useAppSelector((state) => state.session);
  const organizations = tenantApi.useOrganizationsQuery(sessionId ?? '', {
    skip: !sessionId,
  });
  const orgName = (id: string | null) =>
    organizations.currentData?.find((org) => org.id === id)?.name;
  const currentStore = authorizedStores.find(({ id }) => id === storeId);
  const showOrg =
    new Set(authorizedStores.map((store) => store.organizationId)).size > 1;

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <div
        aria-label="Organization"
        className="flex h-8 max-w-52 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-card)] px-2.5 text-xs font-medium text-[var(--text-primary)]"
      >
        <Building2 className="h-3.5 w-3.5 shrink-0 text-[var(--icon-accent)]" />
        <span className="truncate">
          {orgName(organizationId) ?? 'Organization'}
        </span>
      </div>
      {authorizedStores.length > 1 ? (
        <Dropdown
          ariaLabel="Store"
          size="sm"
          options={authorizedStores.map((store) => {
            const organization = showOrg
              ? orgName(store.organizationId)
              : undefined;
            return {
              label: organization
                ? `${store.name} · ${organization}`
                : store.name,
              value: store.id,
            };
          })}
          value={storeId ?? ''}
          placeholder="Select store"
          onChange={(id) => {
            const next = authorizedStores.find((store) => store.id === id);
            if (!next || next.id === storeId) return;
            const subpath = location.pathname.split('/').slice(2).join('/');
            navigate({
              pathname: storePath(next.slug, subpath),
              search: location.search,
            });
          }}
        />
      ) : currentStore ? (
        <span className="truncate text-xs font-medium">
          {currentStore.name}
        </span>
      ) : null}
      {organizations.isError && (
        <Button size="sm" onClick={() => void organizations.refetch()}>
          Retry organizations
        </Button>
      )}
    </div>
  );
}
