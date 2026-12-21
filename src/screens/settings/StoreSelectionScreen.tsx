import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '@/app/hooks';
import { Button, Card, Dropdown } from '@/components';
import { useSignOut } from '@/modules/session/portalSession';
import { storePath } from '@/modules/session/storePath';
import { tenantApi } from '@/modules/session/tenantApi';
import { StoreSettings } from './StoreSettings';

export default function StoreSelectionScreen() {
  const { tokens, portalRole, authorizedStores, sessionId } = useAppSelector(
    (state) => state.session,
  );
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const signOut = useSignOut();
  const organizations = tenantApi.useOrganizationsQuery(sessionId ?? '', {
    skip: !sessionId || portalRole !== 'tenant',
  });
  if (!tokens) return <Navigate to="/login" replace />;
  if (portalRole === 'super_admin')
    return <Navigate to="/platform-portal" replace />;

  const availableOrgs = organizations.currentData ?? [];
  const selectedOrg =
    availableOrgs.find(({ id }) => id === params.get('organizationId')) ??
    availableOrgs[0];
  const inSettings =
    params.get('view') === 'settings' && !!selectedOrg && !!sessionId;
  const [onlyStore] = authorizedStores;
  const openStore = (id: string) => {
    const store = authorizedStores.find((option) => option.id === id);
    if (store) navigate(storePath(store.slug, 'bookings'));
  };

  return (
    <Card className="w-full max-w-xl space-y-4 p-6">
      {!inSettings && <h1 className="typo-h2">Choose a store</h1>}
      {availableOrgs.length > 1 && (
        <Dropdown
          ariaLabel="Organization"
          size="sm"
          options={availableOrgs.map(({ id, name }) => ({
            label: name,
            value: id,
          }))}
          value={selectedOrg?.id ?? ''}
          onChange={(organizationId) =>
            setParams(
              inSettings
                ? { view: 'settings', organizationId }
                : { organizationId },
            )
          }
        />
      )}
      {organizations.isError && (
        <Button size="sm" onClick={() => void organizations.refetch()}>
          Retry organizations
        </Button>
      )}
      {inSettings ? (
        <>
          <Link
            className="typo-label underline"
            to={`?organizationId=${encodeURIComponent(selectedOrg.id)}`}
          >
            Choose a store
          </Link>
          <StoreSettings
            key={selectedOrg.id}
            scope={{ sessionId, organizationId: selectedOrg.id }}
            subtitle={selectedOrg.name}
          />
        </>
      ) : (
        <>
          {authorizedStores.length > 1 ? (
            <Dropdown
              ariaLabel="Store"
              size="sm"
              options={authorizedStores.map(({ id, name, organizationId }) => {
                const organization =
                  availableOrgs.length > 1
                    ? availableOrgs.find((org) => org.id === organizationId)
                        ?.name
                    : undefined;
                return {
                  label: organization ? `${name} · ${organization}` : name,
                  value: id,
                };
              })}
              value=""
              placeholder="Select store"
              onChange={openStore}
            />
          ) : onlyStore ? (
            <Button type="button" onClick={() => openStore(onlyStore.id)}>
              Open {onlyStore.name}
            </Button>
          ) : (
            <p className="typo-body">
              No active stores are available to your account.
            </p>
          )}
          {selectedOrg && (
            <Link
              className="block typo-label underline"
              to={`?view=settings&organizationId=${encodeURIComponent(selectedOrg.id)}`}
            >
              Store settings
            </Link>
          )}
        </>
      )}
      <Button variant="ghost" type="button" onClick={signOut}>
        Sign out
      </Button>
    </Card>
  );
}
