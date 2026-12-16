import { Navigate } from 'react-router-dom';
import { useAppSelector } from '@/app/hooks';
import { Button, Card } from '@/components';
import { useSignOut } from '@/modules/session/portalSession';
import { TenantSwitcher } from '@/modules/session/TenantSwitcher';

export default function StoreSelectionScreen() {
  const { tokens, portalRole, authorizedStores } = useAppSelector(
    (state) => state.session,
  );
  const signOut = useSignOut();
  if (!tokens) return <Navigate to="/login" replace />;
  if (portalRole === 'super_admin')
    return <Navigate to="/platform-portal" replace />;
  return (
    <Card className="w-full max-w-xl space-y-4 p-6">
      <h1 className="typo-h2">Choose a store</h1>
      {!authorizedStores.length && (
        <p className="typo-body">
          Create a store if your role allows it, or ask an organization admin to
          assign you to one.
        </p>
      )}
      <TenantSwitcher setup />
      <Button variant="ghost" type="button" onClick={signOut}>
        Sign out
      </Button>
    </Card>
  );
}
