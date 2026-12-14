import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  RotateCcw,
  User,
  XCircle,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Dropdown,
  FormField,
  Input,
  PageHeader,
  PageSkeleton,
} from '@/components';
import { useBookings } from '@/modules/bookings';

export default function BookingDetailScreen() {
  const { bookingId } = useParams<{ bookingId: string }>();
  const navigate = useNavigate();
  const vm = useBookings({ bookingId });

  const [paymentMethod, setPaymentMethod] = useState<
    'UPI' | 'NetBanking' | 'Card' | 'Cash'
  >('UPI');
  const [paymentRef, setPaymentRef] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [refundReason, setRefundReason] = useState(
    'Refund issued at parlor counter',
  );

  const raw = vm.rawBookings.find((b) => b.id === bookingId);
  const record = vm.records.find((r) => r.id === bookingId);

  if (vm.isLoading) {
    return <PageSkeleton />;
  }

  if (!raw || !record) {
    return (
      <div className="space-y-4">
        <Button variant="secondary" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </Button>
        <Card className="p-6 text-center">
          <p className="typo-h3">Booking not found</p>
          <p className="typo-caption mt-1">
            Check the selected store and your booking permissions.
          </p>
        </Card>
      </div>
    );
  }

  const slot = vm.slots.find((s) => s.id === raw.slotTemplateId);
  const slotDisplay = slot
    ? `${slot.startsAtTime.slice(0, 5)} – ${slot.endsAtTime.slice(0, 5)}`
    : record.slotLabel;

  const isCancelled = raw.status === 'cancelled';
  const isCompleted = raw.status === 'completed' || raw.status === 'no-show';
  const isPaid = record.paymentStatus === 'Successful';
  const isPendingPayment = record.paymentStatus === 'Pending';
  const isRefundPending = record.paymentStatus === 'Refund pending';
  const isRefunded = record.paymentStatus === 'Refunded';

  const statusTone = isCancelled
    ? 'danger'
    : isPaid
      ? 'success'
      : isPendingPayment
        ? 'warning'
        : 'primary';

  const paymentTone =
    isPaid || isRefunded
      ? 'success'
      : isPendingPayment || isRefundPending
        ? 'warning'
        : 'danger';

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Booking #${record.ref}`}
        subtitle={`${record.tableName} • ${raw.slotDate ?? raw.startsAt.slice(0, 10)} • ${slotDisplay}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={statusTone}>{record.status}</Badge>
            <Badge tone={paymentTone}>
              ₹{record.amountInr} • {record.paymentStatus}
            </Badge>
            <Button size="sm" variant="secondary" onClick={() => navigate(-1)}>
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </Button>
          </div>
        }
      />

      {isCancelled && (
        <Card className="border-[var(--color-danger)]/40 bg-[var(--color-danger-soft)]/30">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-[var(--color-danger)]">
              <XCircle className="h-4 w-4 shrink-0" />
              <span>
                This booking is <strong>Cancelled</strong>. Its table and seats
                have been released back to inventory.
              </span>
            </div>
            <Badge
              tone={
                isRefunded ? 'success' : isRefundPending ? 'warning' : 'neutral'
              }
            >
              {isRefunded
                ? 'Refunded'
                : isRefundPending
                  ? 'Refund Pending'
                  : 'No Refund Needed'}
            </Badge>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Customer Details */}
        <Card className="space-y-4">
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-[var(--icon-accent)]" />
            <h3 className="typo-h3">Customer Details</h3>
          </div>
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <dt className="typo-caption">Player / Host Name</dt>
              <dd className="mt-0.5 font-medium text-[var(--text-primary)]">
                {raw.customerName}
              </dd>
            </div>
            <div>
              <dt className="typo-caption">Phone Number</dt>
              <dd className="mt-0.5 typo-mono font-medium text-[var(--text-primary)]">
                {raw.customerPhone ?? 'Walk-in (no phone)'}
              </dd>
            </div>
            <div>
              <dt className="typo-caption">Profile Status</dt>
              <dd className="mt-0.5 text-[var(--text-secondary)]">
                {raw.customerProfileId
                  ? 'Registered Customer'
                  : 'Walk-in Guest'}
              </dd>
            </div>
            <div>
              <dt className="typo-caption">Booking Flow</dt>
              <dd className="mt-0.5 text-[var(--text-secondary)]">
                {record.flow === 'private'
                  ? 'Private Table (All 4)'
                  : record.flow === 'open_host'
                    ? 'Host Table'
                    : 'Join Table'}
              </dd>
            </div>
          </dl>
        </Card>

        {/* Table & Game Info */}
        <Card className="space-y-4">
          <h3 className="typo-h3">Table &amp; Session Details</h3>
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <dt className="typo-caption">Table</dt>
              <dd className="mt-0.5 font-medium text-[var(--text-primary)]">
                {record.tableName}
              </dd>
            </div>
            <div>
              <dt className="typo-caption">Date &amp; 3-Hour Slot</dt>
              <dd className="mt-0.5 font-medium text-[var(--text-primary)]">
                {raw.slotDate ?? raw.startsAt.slice(0, 10)} • {slotDisplay}
              </dd>
            </div>
            <div>
              <dt className="typo-caption">Format &amp; Difficulty</dt>
              <dd className="mt-1 flex flex-wrap gap-1.5">
                <Badge tone="accent">{record.format}</Badge>
                <Badge tone="neutral">{record.skill}</Badge>
              </dd>
            </div>
            <div>
              <dt className="typo-caption">Seats Booked</dt>
              <dd className="mt-0.5 font-medium text-[var(--text-primary)]">
                {record.seatsBooked} seat(s) (
                {raw.seatPositions.map((w) => w.toUpperCase()).join(', ')})
              </dd>
            </div>
          </dl>
        </Card>
      </div>

      {/* Payment & Refund Section */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-[var(--icon-accent)]" />
            <h3 className="typo-h3">Payment &amp; Refund Status</h3>
          </div>
          <Badge tone={paymentTone}>{record.paymentStatus}</Badge>
        </div>

        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
          <div>
            <p className="typo-caption">Total Amount</p>
            <p className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">
              ₹{record.amountInr}
            </p>
          </div>
          <div>
            <p className="typo-caption">Payment Method</p>
            <p className="mt-0.5 font-medium text-[var(--text-primary)]">
              {raw.paymentMethod ?? '—'}
            </p>
          </div>
          <div>
            <p className="typo-caption">UTR / Reference</p>
            <p className="mt-0.5 typo-mono text-[var(--text-primary)]">
              {raw.paymentRef ?? '—'}
            </p>
          </div>
        </div>

        {!isCancelled && isPendingPayment && (
          <div className="space-y-3 border-t border-[var(--border-default)] pt-4">
            <p className="typo-label text-[var(--color-primary)]">
              Record Payment
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <FormField label="Payment Method">
                <Dropdown
                  fullWidth
                  value={paymentMethod}
                  onChange={(v) =>
                    setPaymentMethod(
                      v as 'UPI' | 'NetBanking' | 'Card' | 'Cash',
                    )
                  }
                  options={[
                    { label: 'UPI', value: 'UPI' },
                    { label: 'NetBanking', value: 'NetBanking' },
                    { label: 'Card', value: 'Card' },
                    { label: 'Cash', value: 'Cash' },
                  ]}
                />
              </FormField>
              <FormField label="UTR / Reference (Optional)">
                <Input
                  type="text"
                  placeholder="e.g. UTR123456"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                />
              </FormField>
              <div className="flex items-end">
                <Button
                  disabled={vm.busy}
                  onClick={() =>
                    vm.recordPayment({
                      bookingId: raw.id,
                      paymentMethod,
                      paymentRef: paymentRef.trim() || undefined,
                      skipConfirm: true,
                    })
                  }
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Mark as Paid
                </Button>
              </div>
            </div>
          </div>
        )}

        {isCancelled && isRefundPending && (
          <div className="space-y-3 border-t border-[var(--border-default)] pt-4">
            <p className="typo-label text-[var(--color-warning)]">
              Refund Required — Mark as Refunded
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <FormField label="Refund Note / Reason">
                  <Input
                    type="text"
                    placeholder="e.g. Refunded via UPI to customer"
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                  />
                </FormField>
              </div>
              <div className="flex items-end">
                <Button
                  disabled={vm.busy}
                  onClick={() => vm.recordRefund(raw.id, refundReason)}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Mark as Refunded
                </Button>
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Cancel Booking */}
      {!isCancelled && !isCompleted && (
        <Card className="space-y-3 border-[var(--color-danger)]/30">
          <h3 className="typo-h3 text-[var(--color-danger)]">
            Cancel Booking &amp; Release Seats
          </h3>
          <p className="typo-caption">
            Cancelling releases the table/seats immediately for other players.
            If already paid, the booking moves to Refund Pending so you can mark
            the refund below.
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <FormField label="Cancellation Reason (Optional)">
                <Input
                  type="text"
                  placeholder="e.g. Customer requested cancellation"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                />
              </FormField>
            </div>
            <div className="flex items-end">
              <Button
                variant="danger"
                disabled={vm.busy}
                onClick={() => {
                  if (
                    window.confirm(
                      `Cancel booking #${record.ref} and release ${record.seatsBooked} seat(s)?`,
                    )
                  ) {
                    vm.cancelBooking(raw.id, cancelReason);
                  }
                }}
              >
                <XCircle className="h-3.5 w-3.5" />
                Cancel Booking
              </Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
