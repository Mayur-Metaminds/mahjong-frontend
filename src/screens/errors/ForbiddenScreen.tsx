import { Link } from 'react-router-dom';
import { Card } from '@/components';
import { usePortalHome } from '@/modules/session/portalSession';

export default function ForbiddenScreen() {
  const home = usePortalHome();
  return (
    <Card className="w-full max-w-lg space-y-3 p-6">
      <h1 className="typo-h2">Access denied</h1>
      <p className="typo-body">
        Your account does not have access to this portal or store.
      </p>
      <Link to={home} className="typo-label underline">
        Back to your portal
      </Link>
    </Card>
  );
}
