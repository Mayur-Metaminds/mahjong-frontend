import { Clock, User } from 'lucide-react';
import { Badge, Button, Drawer } from '@/components';
import { formatPrice } from '@/lib/formatPrice';
import type { OrganizationScope } from '@/modules/session/tenantApi';
import {
  membershipApi,
  type MembershipAuditEntry,
} from '../../api/membershipApi';
import {
  formatMembershipDateTime,
  type BadgeTone,
} from './membershipHelpers';

const ACTION_META: Record<string, { label: string; tone: BadgeTone }> = {
  created: { label: 'Assigned / Created', tone: 'primary' },
  assigned: { label: 'Assigned', tone: 'primary' },
  price_changed: { label: 'Pricing Updated', tone: 'info' },
  discount_changed: { label: 'Discount Updated', tone: 'info' },
  activated: { label: 'Activated', tone: 'success' },
  paused: { label: 'Paused', tone: 'warning' },
  resumed: { label: 'Resumed', tone: 'success' },
  upgraded: { label: 'Upgraded', tone: 'accent' },
  renewed: { label: 'Renewed', tone: 'primary' },
  payment_recorded: { label: 'Payment Recorded', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
  refunded: { label: 'Refunded', tone: 'info' },
  expired: { label: 'Expired', tone: 'neutral' },
  usage_incremented: { label: 'Visit Used', tone: 'neutral' },
};

function formatAuditAction(action: string): { label: string; tone: BadgeTone } {
  const normalized = action.toLowerCase().replace(/[\s-]+/g, '_');
  if (ACTION_META[normalized]) return ACTION_META[normalized];
  return {
    label: action
      .replace(/[_-]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase()),
    tone: 'neutral',
  };
}

function formatValueEntry(key: string, val: unknown): string {
  if (val == null) return '—';
  if (
    typeof val === 'number' &&
    /(MinorUnits|Price|Amount|Tax|Refund|Paid)$/i.test(key)
  ) {
    return formatPrice(val);
  }
  if (typeof val === 'number' && /Bps$/i.test(key)) {
    return `${val / 100}%`;
  }
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

function AuditSummaryChips({
  record,
  prefix,
}: {
  record?: Record<string, unknown> | null;
  prefix?: string;
}) {
  if (!record || Object.keys(record).length === 0) return null;
  const entries = Object.entries(record).filter(([, v]) => v !== undefined);
  if (!entries.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5 pt-1">
      {entries.slice(0, 6).map(([key, val]) => (
        <span
          key={key}
          className="rounded bg-[var(--bg-muted)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]"
        >
          {prefix ? `${prefix} ` : ''}
          <span className="font-medium text-[var(--text-primary)]">{key}</span>:{' '}
          {formatValueEntry(key, val)}
        </span>
      ))}
    </div>
  );
}

export function MembershipAuditHistory({
  scope,
  membershipId,
}: {
  scope: OrganizationScope;
  membershipId: string;
}) {
  const audit = membershipApi.useMembershipAuditQuery(
    { ...scope, membershipId },
    { skip: !membershipId },
  );

  if (audit.isError) {
    return (
      <div className="space-y-2 py-4">
        <p className="typo-caption" role="alert">
          Could not load membership audit history.
        </p>
        <Button size="sm" variant="secondary" onClick={() => void audit.refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  if (audit.isFetching && !audit.currentData) {
    return (
      <p className="typo-caption py-4" role="status">
        Loading audit history…
      </p>
    );
  }

  const entries: MembershipAuditEntry[] = audit.currentData ?? [];

  if (!entries.length) {
    return (
      <p className="typo-caption py-4">
        No audit events recorded for this membership yet.
      </p>
    );
  }

  return (
    <ol className="relative space-y-4 border-l border-[var(--border-default)] pl-4">
      {entries.map((entry) => {
        const meta = formatAuditAction(entry.action);
        const actor =
          entry.actorName ||
          entry.actorEmail ||
          (entry.actorUserId ? `User ${entry.actorUserId.slice(0, 8)}` : 'System');

        return (
          <li key={entry.id} className="relative space-y-1">
            <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--bg-card)] bg-[var(--color-primary)]" />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge tone={meta.tone}>{meta.label}</Badge>
              <span className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                <Clock className="h-3 w-3" />
                {formatMembershipDateTime(entry.createdAt)}
              </span>
            </div>
            <p className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)]">
              <User className="h-3 w-3" />
              {actor}
            </p>
            {entry.reason && (
              <p className="text-xs text-[var(--text-primary)]">
                Reason: {entry.reason}
              </p>
            )}
            <AuditSummaryChips record={entry.newValue} />
            {!entry.newValue && <AuditSummaryChips record={entry.metadata} />}
          </li>
        );
      })}
    </ol>
  );
}

export function MembershipAuditDrawer({
  open,
  onClose,
  scope,
  membershipId,
  subtitle,
}: {
  open: boolean;
  onClose: () => void;
  scope: OrganizationScope;
  membershipId: string | null;
  subtitle?: string;
}) {
  return (
    <Drawer
      open={open && Boolean(membershipId)}
      onClose={onClose}
      title="Membership Audit History"
      subtitle={subtitle}
    >
      {membershipId && (
        <MembershipAuditHistory scope={scope} membershipId={membershipId} />
      )}
    </Drawer>
  );
}
