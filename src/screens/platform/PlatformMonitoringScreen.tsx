import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  PageSkeleton,
  type DataTableColumn,
} from '@/components';
import { PlatformDataTable } from '@/modules/platform/PlatformDataTable';
import {
  platformApi,
  type PlatformAuditEntry,
  type WebhookEvent,
} from '@/modules/platform/platformApi';

const webhookColumns: DataTableColumn<WebhookEvent>[] = [
  {
    key: 'event',
    header: 'Event',
    render: (row) => (
      <div>
        <p className="font-medium">{row.eventType}</p>
        <p className="typo-caption break-all">{row.eventId}</p>
      </div>
    ),
  },
  { key: 'provider', header: 'Provider', accessor: 'provider' },
  {
    key: 'signature',
    header: 'Signature',
    render: (row) => (
      <Badge tone={row.signatureValid ? 'success' : 'danger'}>
        {row.signatureValid ? 'Verified' : 'Invalid'}
      </Badge>
    ),
  },
  {
    key: 'processing',
    header: 'Processing',
    render: (row) => (
      <div>
        <Badge
          tone={
            row.processedAt
              ? 'success'
              : row.errorMessage
                ? 'danger'
                : 'warning'
          }
        >
          {row.processedAt
            ? 'Processed'
            : row.errorMessage
              ? 'Failed'
              : 'Pending'}
        </Badge>
        {row.errorMessage && (
          <p className="typo-caption mt-1">{row.errorMessage}</p>
        )}
      </div>
    ),
  },
  {
    key: 'received',
    header: 'Received',
    render: (row) => new Date(row.createdAt).toLocaleString(),
  },
];
const auditLabels: Record<string, string> = {
  'store.featureFlags.update': 'Updated store feature flags',
  'store.notifications.update': 'Updated store notifications',
  'store.notifications.reset': 'Restored organization notification defaults',
  'store.archive': 'Archived store',
  'store.restore': 'Restored store',
  'organization.notifications.update':
    'Updated organization notification defaults',
  'organization.suspend': 'Suspended organization',
  'organization.reactivate': 'Reactivated organization',
};
const auditColumns: DataTableColumn<PlatformAuditEntry>[] = [
  {
    key: 'action',
    header: 'Action',
    render: ({ action }) => auditLabels[action] ?? action,
  },
  {
    key: 'organization',
    header: 'Organization',
    render: ({ organizationId }) => (
      <Link
        className="break-all underline"
        to={`/platform-portal/organizations/${organizationId}`}
      >
        {organizationId}
      </Link>
    ),
  },
  {
    key: 'store',
    header: 'Store',
    render: ({ organizationId, storeId }) =>
      storeId ? (
        <Link
          className="break-all underline"
          to={`/platform-portal/organizations/${organizationId}/stores/${storeId}`}
        >
          {storeId}
        </Link>
      ) : (
        '—'
      ),
  },
  {
    key: 'actor',
    header: 'Actor',
    render: ({ actorId }) => <span className="break-all">{actorId}</span>,
  },
  {
    key: 'requestId',
    header: 'Request ID',
    render: ({ requestId }) => <span className="break-all">{requestId}</span>,
  },
  {
    key: 'createdAt',
    header: 'Recorded',
    render: ({ createdAt }) => new Date(createdAt).toLocaleString(),
  },
];

export function PlatformWebhooksScreen() {
  const [page, setPage] = useState(1);
  const query = platformApi.usePlatformWebhooksQuery(
    { page },
    { refetchOnFocus: true },
  );
  return (
    <div className="space-y-5">
      <PageHeader
        title="Payment webhooks"
        actions={
          <Button
            type="button"
            variant="secondary"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
          >
            Refresh
          </Button>
        }
      />
      <PlatformDataTable
        columns={webhookColumns}
        query={query}
        page={page}
        setPage={setPage}
        emptyTitle="No payment webhooks recorded"
      />
    </div>
  );
}

export function PlatformAuditScreen() {
  const [page, setPage] = useState(1);
  const query = platformApi.usePlatformAuditQuery(
    { page },
    { refetchOnFocus: true },
  );
  return (
    <div className="space-y-5">
      <PageHeader title="Platform audit log" />
      <PlatformDataTable
        columns={auditColumns}
        query={query}
        page={page}
        setPage={setPage}
        emptyTitle="No platform configuration changes recorded"
      />
    </div>
  );
}

export function PlatformNotificationLogsScreen() {
  const query = platformApi.usePlatformOverviewQuery(undefined, {
    refetchOnFocus: true,
  });
  return (
    <div className="space-y-5">
      <PageHeader title="Notification delivery" />
      {query.isError ? (
        <div role="alert" className="space-y-2">
          <p>Could not load notification monitoring.</p>
          <Button onClick={() => void query.refetch()}>Retry</Button>
        </div>
      ) : !query.currentData ? (
        <PageSkeleton />
      ) : (
        <Card className="space-y-2">
          <h2 className="typo-h3">Delivery logs unavailable</h2>
          <p className="typo-body">
            Delivery history and retries become available when the notification
            worker is connected.
          </p>
          <Link
            to="/platform-portal/organizations"
            className="typo-label underline"
          >
            Manage organization notification settings
          </Link>
        </Card>
      )}
    </div>
  );
}
