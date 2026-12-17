import { useEffect } from 'react';
import { Navigate, Outlet, useLocation, useParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { restoreBrowserSession } from '@/app/store';
import { Button, Card, PageSkeleton } from '@/components';
import { activateStore } from './sessionSlice';
import { usePortalHome, useSignOut } from './portalSession';

export function SessionGate() {
  const { restoration } = useAppSelector((state) => state.session);
  const endSession = useSignOut();

  if (restoration === 'pending') return <PageSkeleton />;
  if (restoration === 'failed') {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <Card className="space-y-4">
          <p role="alert">Could not restore your session.</p>
          <div className="flex gap-2">
            <Button onClick={() => void restoreBrowserSession()}>Retry</Button>
            <Button variant="secondary" onClick={endSession}>
              Sign out
            </Button>
          </div>
        </Card>
      </div>
    );
  }
  return <Outlet />;
}

export function RootRedirect() {
  return <Navigate to={usePortalHome()} replace />;
}

export function GuestGuard() {
  const { tokens, portalRole, authorizedStores } = useAppSelector(
    (state) => state.session,
  );
  const location = useLocation();
  if (!tokens) return <Outlet />;
  const from = (location.state as { from?: unknown } | null)?.from;
  const path =
    typeof from === 'string' && /^\/(?![\\/])/.test(from) ? from : '/';
  const segment = path.split(/[/?#]/)[1];
  const allowed =
    portalRole === 'super_admin'
      ? segment === 'platform-portal'
      : authorizedStores.some(({ slug }) => slug === segment);
  return <Navigate to={allowed ? path : '/'} replace />;
}

export function RequireSuperAdmin() {
  const { tokens, portalRole } = useAppSelector((state) => state.session);
  const location = useLocation();
  if (!tokens)
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
  return portalRole === 'super_admin' ? (
    <Outlet />
  ) : (
    <Navigate to="/403" replace />
  );
}

export function RequireStoreMember() {
  const { storeSlug } = useParams<'storeSlug'>();
  const location = useLocation();
  const dispatch = useAppDispatch();
  const { tokens, authorizedStores, portalRole, organizationId, storeId } =
    useAppSelector((state) => state.session);
  const selected = authorizedStores.find((store) => store.slug === storeSlug);
  const scopeReady =
    selected &&
    organizationId === selected.organizationId &&
    storeId === selected.id;

  useEffect(() => {
    if (tokens && selected && portalRole === 'tenant' && !scopeReady)
      dispatch(activateStore(selected));
  }, [dispatch, tokens, selected, portalRole, scopeReady]);

  if (!tokens)
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
  if (portalRole === 'super_admin')
    return <Navigate to="/platform-portal" replace />;
  if (!selected) return <Navigate to="/403" replace />;
  return scopeReady ? <Outlet key={selected.id} /> : <PageSkeleton />;
}
