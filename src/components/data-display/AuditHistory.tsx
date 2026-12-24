import { formatPrice } from '@/lib/formatPrice';

export interface AuditHistoryEntry {
  id: string;
  action: string;
  actorName: string | null;
  actorEmail: string | null;
  createdAt: string;
  beforeState: Record<string, unknown> | null;
  afterState: Record<string, unknown> | null;
  reason: string | null;
}

const actions: Record<string, string> = {
  'booking.host': 'Open table booked',
  'booking.join': 'Seats booked',
  'booking.private': 'Private table booked',
  'booking.hold': 'Seats held',
  'booking.confirmHold': 'Booking confirmed',
  'bookingOrder.confirm': 'Group booking confirmed',
  'bookingOrder.create': 'Group booking created',
  'booking.cancelSeats': 'Seats cancelled',
  'booking.cancel': 'Booking cancelled',
  'bookingOrder.cancel': 'Group booking cancelled',
  'booking.update_seat_player': 'Player updated',
  'booking.reassignTable': 'Table reassigned',
  'booking.shift': 'Table shifted',
  'booking.swap': 'Tables swapped',
  'booking.chainShift': 'Conflicting bookings moved',
  'booking.overrideShift': 'Shift with cancellation',
  'booking.check-in': 'Checked in',
  'booking.complete': 'Booking completed',
  'booking.no-show': 'Marked as no-show',
  'payment.providerCapture': 'Online payment confirmed',
  'payment.providerRefund': 'Online refund confirmed',
  'payment.record': 'Payment recorded',
  'payment.recordRefund': 'Refund recorded',
  'bookingOrder.payment': 'Order payment recorded',
  'bookingOrder.refund': 'Order refund recorded',
  'foodOrder.create': 'Order placed',
  'foodOrder.update': 'Order updated',
  'foodOrder.cancel': 'Order cancelled',
  'foodOrder.refund': 'Refund recorded',
  'foodOrder.payment': 'Payment recorded',
};

const shiftActions = new Set([
  'booking.reassignTable',
  'booking.shift',
  'booking.swap',
  'booking.chainShift',
  'booking.overrideShift',
]);

function ShiftSnapshot({
  label,
  state,
  timeZone,
  tables,
}: {
  label: string;
  state: Record<string, unknown> | null;
  timeZone?: string;
  tables?: { id: string; name: string }[];
}) {
  if (!state) return null;
  const { tableId, tableName, startsAt, endsAt, seatPositions, status } = state;
  const name =
    typeof tableName === 'string'
      ? tableName
      : tables?.find(({ id }) => id === tableId)?.name;
  const seats = Array.isArray(seatPositions)
    ? seatPositions
        .filter((position): position is string => typeof position === 'string')
        .join(', ')
    : '';
  const bookingTime = (value: string) =>
    new Date(value).toLocaleString('en-IN', {
      timeZone,
      dateStyle: 'medium',
      timeStyle: 'short',
    });

  return (
    <div className="space-y-1.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-2.5">
      <p className="typo-label">{label}</p>
      <dl className="space-y-1 text-sm">
        {(name || typeof tableId === 'string') && (
          <div>
            <dt className="typo-caption">{name ? 'Table' : 'Table ID'}</dt>
            <dd className="break-words font-medium">
              {name ?? String(tableId)}
            </dd>
          </div>
        )}
        {typeof startsAt === 'string' && typeof endsAt === 'string' && (
          <div>
            <dt className="typo-caption">Booking time</dt>
            <dd>
              <time dateTime={startsAt}>{bookingTime(startsAt)}</time> –{' '}
              <time dateTime={endsAt}>{bookingTime(endsAt)}</time>
            </dd>
          </div>
        )}
        {seats && (
          <div>
            <dt className="typo-caption">Seats</dt>
            <dd className="capitalize">{seats}</dd>
          </div>
        )}
        {typeof status === 'string' && (
          <div>
            <dt className="typo-caption">Status</dt>
            <dd className="capitalize">{status}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}

export function AuditHistory({
  entries,
  title,
  timeZone,
  tables,
}: {
  entries: AuditHistoryEntry[];
  title: string;
  timeZone?: string;
  tables?: { id: string; name: string }[];
}) {
  if (!entries.length) return null;
  return (
    <section className="space-y-3">
      <h3 className="typo-h3">{title}</h3>
      <ol className="divide-y divide-[var(--border-default)]">
        {entries.map((entry) => {
          const before = entry.beforeState;
          const after = entry.afterState;
          const reason = entry.reason ?? after?.reason;
          const oldTotal = before?.totalAmountMinorUnits;
          const total = after?.totalAmountMinorUnits ?? after?.amountMinorUnits;
          const discount = after?.discountAmountMinorUnits;
          const items = [before?.items, after?.items].map((list) =>
            Array.isArray(list)
              ? list
                  .map((item) => `${item.quantity} × ${item.itemName}`)
                  .join(', ')
              : '',
          );
          const payments = Array.isArray(after?.payments) ? after.payments : [];
          const isShift = shiftActions.has(entry.action);
          const affectedBookings =
            isShift && Array.isArray(after?.affectedBookingRefs)
              ? after.affectedBookingRefs.filter(
                  (ref): ref is string => typeof ref === 'string' && !!ref,
                )
              : [];
          return (
            <li key={entry.id} className="space-y-1 py-2.5">
              <div className="flex flex-wrap justify-between gap-2">
                <p className="font-medium">
                  {actions[entry.action] ?? entry.action}
                </p>
                <time className="typo-caption" dateTime={entry.createdAt}>
                  {isShift && 'Recorded '}
                  {new Date(entry.createdAt).toLocaleString('en-IN', {
                    timeZone,
                  })}
                </time>
              </div>
              <p className="typo-caption">
                {entry.actorName ??
                  entry.actorEmail ??
                  'Staff account unavailable'}
              </p>
              {isShift && (before || after) && (
                <div className="grid gap-2 pt-1 sm:grid-cols-2">
                  <ShiftSnapshot
                    label="Previous"
                    state={before}
                    timeZone={timeZone}
                    tables={tables}
                  />
                  <ShiftSnapshot
                    label="Updated"
                    state={after}
                    timeZone={timeZone}
                    tables={tables}
                  />
                </div>
              )}
              {affectedBookings.length > 0 && (
                <p className="typo-caption">
                  Cancelled bookings {affectedBookings.join(', ')}
                </p>
              )}
              {isShift && after?.usedTableHold === true && (
                <p className="typo-caption">Used the destination table hold</p>
              )}
              {isShift && after?.heldVacatedTable === true && (
                <p className="typo-caption">
                  Placed the previous table on hold
                </p>
              )}
              {Array.isArray(after?.seats) && (
                <p className="typo-caption capitalize">
                  {after.seats.join(', ')}
                </p>
              )}
              {typeof total === 'number' && (
                <p className="typo-caption">
                  {typeof oldTotal === 'number'
                    ? `${formatPrice(oldTotal)} → `
                    : 'Total '}
                  {formatPrice(total)}
                </p>
              )}
              {typeof discount === 'number' && discount > 0 && (
                <p className="typo-caption">
                  Discount {formatPrice(discount)}
                  {typeof after?.discountReason === 'string' &&
                    ` · ${after.discountReason}`}
                </p>
              )}
              {items[1] && (
                <p className="typo-caption">
                  {items[0] && items[0] !== items[1] ? `${items[0]} → ` : ''}
                  {items[1]}
                </p>
              )}
              {payments.map((payment, index) => (
                <p className="typo-caption" key={index}>
                  {payment.method} · {formatPrice(payment.amountMinorUnits)}
                  {payment.paymentRef && ` · ${payment.paymentRef}`}
                </p>
              ))}
              {typeof after?.refundAmountMinorUnits === 'number' &&
                after.refundAmountMinorUnits > 0 && (
                  <p className="typo-caption">
                    Excess to refund {formatPrice(after.refundAmountMinorUnits)}
                  </p>
                )}
              {typeof after?.playerName === 'string' && (
                <p className="typo-caption">{after.playerName}</p>
              )}
              {typeof reason === 'string' && !!reason && (
                <p className="typo-caption whitespace-pre-wrap">{reason}</p>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
