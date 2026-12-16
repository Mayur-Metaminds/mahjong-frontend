import { Link, useParams } from 'react-router-dom';
import { Button, PageHeader, PageSkeleton } from '@/components';
import { useAppSelector } from '@/app/hooks';
import { NotificationEditor } from '@/modules/platform/NotificationEditor';
import { platformApi } from '@/modules/platform/platformApi';

export default function PlatformOrgNotificationsScreen() {
  const { orgId = '' } = useParams<'orgId'>();
  const canUpdate = useAppSelector((state) =>
    state.session.platformPermissions.includes('update:PlatformOperations'),
  );
  const org = platformApi.usePlatformOrganizationQuery(orgId);
  const notification =
    platformApi.usePlatformOrganizationNotificationsQuery(orgId);
  return (
    <div className="space-y-5">
      <Link
        to={`/platform-portal/organizations/${orgId}`}
        className="typo-label underline"
      >
        {org.currentData?.name ?? 'Organization'}
      </Link>
      <PageHeader title="Notifications" />
      {notification.isError ? (
        <div role="alert" className="space-y-2">
          <p>Could not load organization notification defaults.</p>
          <Button onClick={() => void notification.refetch()}>Retry</Button>
        </div>
      ) : notification.currentData ? (
        <NotificationEditor
          orgId={orgId}
          config={notification.currentData}
          disabled={!canUpdate}
          key={orgId + JSON.stringify(notification.currentData)}
        />
      ) : (
        <PageSkeleton />
      )}
    </div>
  );
}
