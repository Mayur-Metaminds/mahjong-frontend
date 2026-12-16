import { Link } from 'react-router-dom';
import { Button, Card, PageHeader, PageSkeleton } from '@/components';
import { platformApi } from '@/modules/platform/platformApi';

export default function PlatformOverviewScreen() {
  const overview = platformApi.usePlatformOverviewQuery(undefined, {
    refetchOnFocus: true,
  });
  const data = overview.currentData;
  const cards = data
    ? [
        {
          label: 'Active organizations',
          count: data.organizations,
          path: 'organizations?status=active',
        },
        {
          label: 'Suspended organizations',
          count: data.archivedOrganizations,
          path: 'organizations?status=archived',
        },
        {
          label: 'Active stores',
          count: data.stores,
          path: 'organizations?status=active',
        },
        {
          label: 'Failed payment webhooks',
          count: data.failedWebhooks,
          path: 'monitoring/webhooks',
        },
        {
          label: 'Failed notifications',
          count: data.failedNotificationJobs,
          path: 'monitoring/notifications',
        },
      ]
    : [];
  return (
    <div className="space-y-5">
      <PageHeader title="Platform overview" />
      {overview.isError ? (
        <div role="alert" className="space-y-2">
          <p>Could not load the overview.</p>
          <Button onClick={() => void overview.refetch()}>Retry</Button>
        </div>
      ) : !data ? (
        <PageSkeleton />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {cards.map(({ label, count, path }) => (
            <Link to={path} key={label}>
              <Card className="h-full space-y-2">
                <p className="typo-label">{label}</p>
                <p className="text-2xl font-semibold">
                  {count ?? 'Unavailable'}
                </p>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
