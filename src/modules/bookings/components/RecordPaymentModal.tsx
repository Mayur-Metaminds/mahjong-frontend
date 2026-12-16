import { Badge, Button, Modal } from '@/components';
import { PaymentSettlement } from '@/components/payments/PaymentSettlement';
import { PaymentTimeline } from '@/components/payments/PaymentTimeline';
import type { PaymentInput } from '@/components/payments/paymentTypes';
import type { BookingRecord } from '@/utils/data/bookings/list/bookingsData';

interface RecordPaymentModalProps {
  booking: BookingRecord | null;
  busy?: boolean;
  onClose: () => void;
  onConfirm: (input: PaymentInput & { bookingId: string }) => Promise<boolean>;
}

export function RecordPaymentModal({
  booking,
  busy,
  onClose,
  onConfirm,
}: RecordPaymentModalProps) {
  if (!booking) return null;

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

        <PaymentTimeline payments={booking.payments} />
        {canRecord && (
          <PaymentSettlement
            target="bookings"
            id={booking.id}
            remainingAmountMinorUnits={
              booking.remainingAmountMinorUnits ??
              Math.round(booking.amountInr * 100)
            }
            payments={booking.payments}
            busy={busy}
            onRecord={async (data) => {
              if (await onConfirm({ ...data, bookingId: booking.id }))
                onClose();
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
