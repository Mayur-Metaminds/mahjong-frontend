import { Button } from '@/components';
import { formatPrice } from '@/lib/formatPrice';
import type { useGroupCheckout } from '../hooks/useGroupCheckout';

export function GroupBookingActions({
  group,
  lines,
  requestedSeats,
  total,
  busy,
  canLock,
  canCheckout,
  quoteStatus,
  retryQuote,
  onClose,
  onSubmit,
}: {
  group: ReturnType<typeof useGroupCheckout>;
  lines: {
    tableId: string;
    amount: number | null;
    seats: number;
    name: string;
  }[];
  requestedSeats: number;
  total?: number;
  busy: boolean;
  canLock: boolean;
  canCheckout: boolean;
  quoteStatus: 'idle' | 'error' | 'loading';
  retryQuote: () => void;
  onClose: () => void;
  onSubmit: (lockSeats: boolean) => void;
}) {
  return (
    <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-default)] p-3.5">
      {lines.map((line) => (
        <p key={line.tableId} className="typo-caption">
          {line.name} · {line.seats} seats
          {line.amount === null ? '' : ` · ${formatPrice(line.amount)}`}
        </p>
      ))}
      <p className="typo-label" role="status">
        {group.complete
          ? `Booking order #${group.order?.ref} confirmed`
          : total !== undefined
            ? `${requestedSeats} seats · ${formatPrice(total)} total`
            : quoteStatus === 'error'
              ? 'Could not load prices for the selected tables.'
              : quoteStatus === 'loading'
                ? 'Loading table prices…'
                : 'Select at least two tables to cover all requested seats.'}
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
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="secondary"
          onClick={onClose}
          disabled={busy}
        >
          {group.complete ? 'Close' : 'Cancel'}
        </Button>
        {group.lockComplete && (
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={() => void group.release()}
          >
            Release seats
          </Button>
        )}
        {!group.order && (
          <Button
            type="button"
            variant="secondary"
            disabled={busy || !canLock}
            onClick={() => onSubmit(true)}
          >
            Lock seats
          </Button>
        )}
        {!group.complete && (
          <Button
            type="button"
            disabled={busy || (!group.lockComplete && !canCheckout)}
            onClick={() => onSubmit(false)}
          >
            Confirm group booking
          </Button>
        )}
      </div>
    </div>
  );
}
