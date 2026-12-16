import { Link, Outlet } from 'react-router-dom';
import { Button, Card, PageSkeleton } from '@/components';
import { useStorePath } from './storePath';
import { useStoreFeatures } from './useStoreFeatures';
import type { StoreFeatureKey } from './tenantApi';

export function RequireStoreFeature({ feature }: { feature: StoreFeatureKey }) {
  const path = useStorePath();
  const flags = useStoreFeatures();

  if (flags.isError) {
    return (
      <Card className="space-y-3 p-5">
        <p role="alert">Could not load the store’s feature settings.</p>
        <Button type="button" onClick={() => void flags.refetch()}>
          Retry
        </Button>
      </Card>
    );
  }
  if (!flags.currentData) return <PageSkeleton />;
  if (flags.enabled(feature)) return <Outlet />;
  const label =
    flags.currentData.flags.find((entry) => entry.key === feature)?.label ??
    'This feature';
  return (
    <Card className="space-y-3 p-5">
      <h1 className="typo-h2">{label} is disabled for this store</h1>
      <Link to={path('bookings')} className="typo-label underline">
        Back to bookings
      </Link>
    </Card>
  );
}
