import { TaxBreakdown } from '@/modules/taxes/TaxBreakdown';
import { Link } from 'react-router-dom';
import { Badge, Button, Modal } from '@/components';
import { PaymentSettlement } from '@/components/payments/PaymentSettlement';
import { PaymentTimeline } from '@/components/payments/PaymentTimeline';
import { formatPrice } from '@/lib/formatPrice';
import type { PaymentInput } from '@/components/payments/paymentTypes';
import type { BookingRecord } from '@/utils/data/bookings/list/bookingsData';
import { useStorePath } from '@/modules/session/storePath';

interface RecordPaymentModalProps {
  booking: BookingRecord | null;
  management?: boolean;
  busy?: boolean;
  onClose: () => void;
  onConfirm: (input: PaymentInput & { bookingId: string }) => Promise<boolean>;
}

export function RecordPaymentModal({
  booking,
  management = false,
  busy,
  onClose,
  onConfirm,
}: RecordPaymentModalProps) {
  const path = useStorePath();
  const bookingPath = management ? 'management/bookings' : 'bookings';
  if (!booking) return null;
  const group = booking.group;
  const payments = group?.payments ?? booking.payments;
  const remaining = group ? Math.max(0, Number(group.amountMinorUnits) - Number(group.paidAmountMinorUnits)) : (booking.remainingAmountMinorUnits ?? Math.round(booking.amountInr * 100));

  const canRecord =
    (booking.status === 'Confirmed' || booking.status === 'Checked in') &&
    (booking.paymentStatus === 'Pending' ||
      booking.paymentStatus === 'Partially paid');

  const statusTone =
    booking.paymentStatus === 'Successful' ||
    booking.paymentStatus === 'Refunded'
      ? 'success'
      : booking.paymentStatus === 'Pending' ||
          booking.paymentStatus === 'Partially paid' ||
          booking.paymentStatus === 'Refund pending'
        ? 'warning'
        : 'danger';

  return (
    <Modal
      open
      onClose={onClose}
      title={`Payment Status — #${booking.ref}`}
      subtitle={`${booking.hostName} • ${booking.tableName} • ₹${booking.amountInr}`}
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-muted)]/40 px-3.5 py-2.5 text-xs">
          <div>
            <p className="typo-caption">Current Payment Status</p>
            <p className="mt-0.5 font-semibold text-[var(--text-primary)]">
              ₹{booking.amountInr}
              {booking.paymentMethod ? ` • ${booking.paymentMethod}` : ''}
              {booking.paymentRef ? ` (${booking.paymentRef})` : ''}
            </p>
          </div>
          <Badge tone={statusTone}>{booking.paymentStatus}</Badge>
        </div>

        <TaxBreakdown
          label={booking.group ? 'Group tax breakdown' : undefined}
          totals={booking.group
            ? { ...booking.group, taxInclusive: true, totalAmountMinorUnits: booking.group.amountMinorUnits }
            : { ...booking, taxInclusive: true }}
        />
        <PaymentTimeline
          heading={booking.group ? 'Group payment history' : undefined}
          payments={payments}
        />
        {booking.group && (
          <div className="space-y-1.5 rounded-[var(--radius-md)] border border-[var(--border-default)] p-3 text-xs">
            <p className="typo-caption">Table charges</p>
            <div className="space-y-1">
              {booking.group.bookings.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between text-[var(--text-primary)]"
                >
                  <Link className="underline" to={path(`${bookingPath}/${entry.id}`)}>
                    {entry.tableName} · #{entry.ref ?? entry.id.slice(0, 8)}
                  </Link>
                  <span className="typo-mono font-medium">
                    {formatPrice(entry.amountMinorUnits ?? 0)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
        {canRecord && (
          <PaymentSettlement
            target={group ? 'booking-orders' : 'bookings'}
            id={group?.id ?? booking.id}
            remainingAmountMinorUnits={remaining}
            payments={payments}
            busy={busy}
            onRecord={async (data) => {
              const recorded = await onConfirm({ ...data, bookingId: booking.id });
              if (recorded) onClose();
              return recorded;
            }}
          />
        )}
        <div className="flex justify-end pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
}
