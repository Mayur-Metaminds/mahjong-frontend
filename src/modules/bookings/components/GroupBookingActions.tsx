import { Button } from '@/components';
import { formatPrice } from '@/lib/formatPrice';
import type { useGroupCheckout } from '../hooks/useGroupCheckout';
import type { BookingFormHold } from '../hooks/useBookingFormHold';

export function GroupBookingActions({
  group,
  holds,
  requestedSeats,
  total,
  busy,
  canLock,
  canManageHolds,
  quoteStatus,
  retryQuote,
  onClose,
  onSubmit,
}: {
  group: ReturnType<typeof useGroupCheckout>;
  holds: BookingFormHold[];
  requestedSeats: number;
  total?: number;
  busy: boolean;
  canLock: boolean;
  canManageHolds: boolean;
  quoteStatus: 'idle' | 'error' | 'loading';
  retryQuote: () => void;
  onClose: () => void;
  onSubmit: (lockSeats: boolean) => void;
}) {
  const active = new Set(holds.map(({ id }) => id));

  return (
    <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-default)] p-3.5">
      {(holds.length || group.started ? group.locked : []).map((entry) => {
        const receipt = group.receipts.find(({ id }) => id === entry.id);
        return (
          <p key={entry.id} className="typo-caption">
            {entry.tableName} ·{' '}
            {entry.bookingMode === 'private'
              ? `${entry.players} assigned · ${entry.positions.length} seats reserved in full`
              : `${entry.positions.length} seats`}{' '}
            · {formatPrice(entry.amountMinorUnits ?? 0)} ·{' '}
            {receipt
              ? `Booking ${receipt.ref}`
              : active.has(entry.id)
                ? 'Locked'
                : 'Lock ended'}
          </p>
        );
      })}
      <p className="typo-label" role="status">
        {group.complete
          ? `${group.receipts.length} table booking(s) confirmed`
          : total !== undefined
            ? `${requestedSeats} seats · ${formatPrice(total)} total`
            : quoteStatus === 'error'
              ? 'Could not load prices for the selected tables.'
              : quoteStatus === 'loading'
                ? 'Loading table prices…'
                : 'Select enough tables to cover all requested seats.'}
      </p>
      {quoteStatus === 'error' && (
        <Button type="button" variant="secondary" onClick={retryQuote}>
          Retry prices
        </Button>
      )}
      {group.error && (
        <p className="typo-caption text-[var(--color-danger)]" role="alert">
          {group.error}
        </p>
      )}
      {!canManageHolds && (
        <p className="typo-caption">
          Group checkout requires permission to lock and confirm seats.
        </p>
      )}
      {group.started && !group.complete && (
        <p className="typo-caption">
          Confirmed tables and their payments remain booked. Retry confirmation
          for the remaining tables.
        </p>
      )}
      {!group.lockComplete && !group.started && holds.length > 0 && (
        <p className="typo-caption">
          Release the remaining locks before selecting tables again.
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="secondary"
          onClick={onClose}
          disabled={busy}
        >
          {group.started ? 'Close' : 'Cancel'}
        </Button>
        {!group.started &&
          (holds.length > 0 ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => void group.release()}
              disabled={busy}
            >
              Release Seats
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              onClick={() => onSubmit(true)}
              disabled={busy || !canLock}
            >
              Lock Seats
            </Button>
          ))}
        {!group.complete && (
          <Button
            type="button"
            onClick={() => onSubmit(false)}
            disabled={
              busy ||
              (!group.started &&
                !group.lockComplete &&
                (!canLock || !!holds.length))
            }
          >
            {group.started ? 'Retry remaining tables' : 'Confirm Group Booking'}
          </Button>
        )}
      </div>
    </div>
  );
}
