import { Link } from 'react-router-dom';
import { useAppSelector } from '@/app/hooks';
import { Button, Card } from '@/components';

export default function NotFoundScreen() {
  const { tokens, portalRole } = useAppSelector((s) => s.session);
  const target = !tokens
    ? '/login'
    : portalRole === 'super_admin'
      ? '/super-admin/organizations'
      : '/';
  const label = !tokens ? 'Go to Sign in' : 'Back to Home';

  return (
    <Card className="max-w-md text-center">
      <p className="typo-mono text-[var(--color-primary)]">404</p>
      <h1 className="typo-h2 mt-1">Page not found</h1>
      <p className="typo-body mt-1">
        The page you requested does not exist or has been moved.
      </p>
      <div className="mt-4">
        <Link to={target}>
          <Button size="sm">{label}</Button>
        </Link>
      </div>
    </Card>
  );
}
