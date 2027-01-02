import { AuditHistory } from '@/components/data-display/AuditHistory';
import { CancelSeatsDialog } from '@/modules/bookings/components/CancelSeatsDialog';
import { ShiftBookingAction } from '@/modules/bookings/components/ShiftBookingDialog';
import { useConfirmation } from '@/lib/confirmation';
import { formatBookingTime } from '@/lib/formatTime';
import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CreditCard, RotateCcw, User, XCircle } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  FormField,
  Input,
  PageHeader,
  PageSkeleton,
} from '@/components';
import { TaxBreakdown } from '@/modules/taxes/TaxBreakdown';
import { PaymentSettlement } from '@/components/payments/PaymentSettlement';
import { PaymentTimeline } from '@/components/payments/PaymentTimeline';
import { useBookings } from '@/modules/bookings';
import { bookingQuickFloorSearch } from '@/modules/bookings/quickFloor';
import {
  BookingTableSessionDetails,
  BookingTablesBreakdown,
} from '@/modules/bookings/components/BookingTableSessionDetails';
import { formatPrice } from '@/lib/formatPrice';
import { useStorePath } from '@/modules/session/storePath';
import { SeeBillLink } from '@/modules/bills/SeeBillLink';

export default function BookingDetailScreen({ management = false }: { management?: boolean }) {
  const { bookingId = '' } = useParams<{ bookingId: string }>();
  return <BookingDetail key={bookingId} bookingId={bookingId} management={management} />;
}

function BookingDetail({ bookingId, management }: { bookingId: string; management: boolean }) {
  const confirm = useConfirmation();
  const bookingPath = management ? 'management/bookings' : 'bookings';
  const storePath = useStorePath();
  const navigate = useNavigate();
  const vm = useBookings({ bookingId });

  const [cancelSeatsOpen, setCancelSeatsOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [checkedNote, setCheckedNote] = useState<'cancel' | 'refund'>();
  const cancelNote = useRef<HTMLInputElement>(null);
  const refundNote = useRef<HTMLInputElement>(null);

  const record = vm.records.find((booking) => booking.id === bookingId);
  const raw = vm.rawBookings.find((booking) => booking.id === bookingId);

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
    ? `${slot.label} (${formatBookingTime(raw.startsAt, raw.endsAt, vm.timeZone)})`
    : record.slotLabel;

  const group = record.group;
  const customPrice = raw.group ?? raw;
  const discount = customPrice.discountAmountMinorUnits ?? 0;
  const billStatus = group?.status ?? raw.status;
  const isCancelled = billStatus === 'cancelled';
  const isCompleted = billStatus === 'completed' || billStatus === 'no-show';
  const isPaid = record.paymentStatus === 'Successful';
  const isPendingPayment = ['Pending', 'Partially paid'].includes(
    record.paymentStatus,
  );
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
  const payments = group?.payments ?? record.payments ?? raw.payments ?? [];
  const methods = [...new Set(payments.filter((row) => row.direction === 'payment' && row.status === 'successful').map(({ method }) => method))];
  const methodSummary = methods.join(' + ') || raw.paymentMethod || '';
  const total = group ? Number(group.amountMinorUnits) : (raw.amountMinorUnits ?? 0);
  const paid = group ? Number(group.paidAmountMinorUnits) : (raw.paidAmountMinorUnits ?? 0);
  const refunded = payments.filter((row) => row.direction === 'refund' && row.status === 'successful')
    .reduce((sum, row) => sum + row.amountMinorUnits, 0);
  const bookingStatus = group
    ? { held: 'Held', confirmed: 'Confirmed', 'checked-in': 'Checked in', completed: 'Completed', cancelled: 'Cancelled', 'no-show': 'No-show' }[group.status]
    : record.status;
  const tableNames = group?.bookings.map(({ tableName }) => tableName).join(', ') ?? record.tableName;
  const noteLabels: Record<string, string> = {
    'booking.cancel': 'Cancellation note',
    'bookingOrder.cancel': 'Order cancellation note',
    'booking.overrideCustomTime': 'Custom time cancellation note',
    'schedule.daySlotOverride': 'Day slot cancellation note',
    'payment.recordRefund': 'Refund note',
    'bookingOrder.refund': 'Order refund note',
    'booking.reassignTable': 'Table reassignment note',
    'booking.shift': 'Table shift note',
    'booking.swap': 'Table swap note',
    'booking.chainShift': 'Table shift note',
    'booking.overrideShift': 'Shift override note',
  };
  const remainingMinor = Math.max(0, total - paid);
  const taxTotals = group ? { ...group, totalAmountMinorUnits: group.amountMinorUnits } : raw;
  const floorSearch = vm.canReadTable && vm.timeZone && ['held', 'confirmed', 'checked-in'].includes(raw.status)
    ? bookingQuickFloorSearch(raw, vm.timeZone).toString()
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${group ? "Booking order" : "Booking"} #${record.ref}`}
        subtitle={`${tableNames} • ${raw.slotDate ?? raw.startsAt.slice(0, 10)} • ${slotDisplay}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={statusTone}>{bookingStatus}</Badge>
            <Badge tone={paymentTone}>
              {formatPrice(total)} •{' '}
              {record.paymentStatus}
            </Badge>
            {raw.status !== 'held' && <SeeBillLink bookingId={raw.id} />}
            {floorSearch && (
              <Link
                to={{ pathname: storePath('management/bookings'), search: floorSearch }}
                className="inline-flex h-8 items-center rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-xs font-medium hover:bg-[var(--bg-muted)]"
              >
                View on Quick Floor
              </Link>
            )}
            {vm.canShift && vm.timeZone && ['held', 'confirmed', 'checked-in'].includes(raw.status) && (
              <ShiftBookingAction
                key={raw.id}
                scope={vm.scope}
                booking={raw}
                timeZone={vm.timeZone}
                tableName={record.tableName}
                slot={slot}
              />
            )}
            <Button size="sm" variant="secondary" onClick={() => navigate(-1)}>
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </Button>
          </div>
        }
      />
      {vm.canShift && group && group.bookings.length > 1 && (
        <nav aria-label="Tables in this booking order" className="flex flex-wrap gap-3 text-sm">
          {group.bookings.map((line) => (
            <Link key={line.id} to={storePath(`${bookingPath}/${line.id}`)}
              aria-current={line.id === raw.id ? 'page' : undefined} className="underline">
              {line.tableName}
            </Link>
          ))}
        </nav>
      )}

      {isCancelled && (
        <Card className="border-[var(--color-danger)]/40 bg-[var(--color-danger-soft)]/30">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-[var(--color-danger)]">
              <XCircle className="h-4 w-4 shrink-0" />
              <span>
                {group ? 'This order was cancelled and its seats were released.' : 'This booking was cancelled and its seats were released.'}{' '}
                {isRefundPending && `${formatPrice(paid)} still needs to be refunded.`}
                {isRefunded && `${formatPrice(refunded)} refund recorded.`}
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

      {(raw.notes || !!raw.activityNotes?.length || customPrice.customPriceReason) && (
        <Card className="space-y-3">
          <h3 className="typo-h3">Notes</h3>
          {raw.notes && <div><p className="typo-label">Booking note</p><p className="whitespace-pre-wrap text-sm">{raw.notes}</p></div>}
          {customPrice.customPriceReason && (
            <div><p className="typo-label">Custom price reason</p><p className="whitespace-pre-wrap text-sm">{customPrice.customPriceReason}</p></div>
          )}
          {raw.activityNotes?.map(({ id, action, note, createdAt }) => (
            <div key={id}>
              <p className="typo-label">{noteLabels[action] ?? 'Booking activity'}</p>
              <p className="whitespace-pre-wrap text-sm">{note}</p>
              <time className="typo-caption" dateTime={createdAt}>{new Date(createdAt).toLocaleString('en-IN')}</time>
            </div>
          ))}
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
                  ? 'Private table'
                  : record.flow === 'open_host'
                    ? 'Host Table'
                    : 'Join Table'}
              </dd>
            </div>
          </dl>
        </Card>

        <BookingTableSessionDetails
          booking={raw}
          record={record}
          slotDisplay={slotDisplay}
        />
      </div>

      <BookingTablesBreakdown
        booking={raw}
        record={record}
        scope={vm.scope}
        formats={vm.formats}
        levels={vm.levels}
        bookingPath={bookingPath}
      />

      {vm.canCancel && (raw.bookingFlow === 'host' || raw.bookingFlow === 'join') &&
        ['held', 'confirmed', 'checked-in'].includes(raw.status) && raw.seatPositions.length > 1 && (
          <Button type="button" variant="secondary" onClick={() => setCancelSeatsOpen(true)}>
            Cancel Seats
          </Button>
        )}
      {cancelSeatsOpen && (
        <CancelSeatsDialog booking={raw} scope={vm.scope} canRefund={vm.canRefund} onClose={() => setCancelSeatsOpen(false)} />
      )}
      {!!raw.auditHistory?.length && (
        <Card><AuditHistory title="Booking History" entries={raw.auditHistory} timeZone={vm.timeZone} tables={vm.tables} /></Card>
      )}


      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-[var(--icon-accent)]" />
            <h3 className="typo-h3">
              {group ? 'Order payment & refunds' : 'Payment & Refund Status'}
            </h3>
          </div>
          <Badge tone={paymentTone}>{record.paymentStatus}</Badge>
        </div>

        <div
          className={`grid grid-cols-1 gap-3 text-xs ${methodSummary ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}
        >
          <div>
            <p className="typo-caption">
              Total amount
            </p>
            <p className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">
              {formatPrice(total)}
            </p>
          </div>
          <div>
            <p className="typo-caption">
              {isRefundPending ? 'Refund due' : isRefunded ? 'Refund recorded' : isCancelled ? 'Net paid' : 'Paid / remaining'}
            </p>
            <p className="mt-0.5 font-medium text-[var(--text-primary)]">
              {formatPrice(isRefundPending ? (isCancelled ? paid : Math.max(0, paid - total)) : isRefunded ? refunded : paid)}
              {!isCancelled && (remainingMinor > 0 ? ` • ${formatPrice(remainingMinor)} due` : ' • Settled')}
            </p>
          </div>
          {methodSummary && (
            <div>
              <p className="typo-caption">Payment methods</p>
              <p className="mt-0.5 font-medium text-[var(--text-primary)]">
                {methodSummary}
              </p>
            </div>
          )}
        </div>

        {group?.billingGstin && <p className="typo-caption">Billing GSTIN {group.billingGstin}</p>}
        {customPrice.isCustomPrice && (
          <p className="typo-caption">
            Custom price
          </p>
        )}
        {discount > 0 && (
          <p className="typo-caption">
            Discount {formatPrice(discount)}{customPrice.discountReason && ` · ${customPrice.discountReason}`}
          </p>
        )}
        <TaxBreakdown
          totals={{
            ...taxTotals,
            taxInclusive: true,
            discountAmountMinorUnits: discount,
            discountReason: customPrice.discountReason,
          }}
        />
        <PaymentTimeline heading={group ? 'Order payment history' : undefined} payments={payments} />
        {(billStatus === 'confirmed' || billStatus === 'checked-in') &&
          isPendingPayment && (
            <PaymentSettlement
              target={group ? "booking-orders" : "bookings"}
              id={group?.id ?? raw.id}
              remainingAmountMinorUnits={remainingMinor}
              payments={payments}
              busy={vm.busy}
              onRecord={(data) =>
                vm.recordPayment({
                  ...data,
                  bookingId: raw.id,
                  skipConfirm: true,
                })
              }
            />
          )}

        {isRefundPending && vm.canRefund && (
          <div className="space-y-3 border-t border-[var(--border-default)] pt-4">
            <p className="typo-label text-[var(--color-warning)]">
              Record the refund after returning the paid amount
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <FormField label="Refund note" required>
                  <Input
                    type="text"
                    ref={refundNote}
                    aria-label="Refund note"
                    aria-invalid={checkedNote === 'refund' && refundReason.trim().length < 5}
                    maxLength={400}
                    placeholder="e.g. Refunded via UPI to customer"
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                  />
                  {checkedNote === 'refund' && refundReason.trim().length < 5 && <p role="alert" className="typo-caption text-[var(--color-danger)]">Enter a refund note of at least 5 characters.</p>}
                </FormField>
              </div>
              <div className="flex items-end">
                <Button
                  disabled={vm.busy}
                  onClick={async () => {
                    if (refundReason.trim().length < 5) {
                      setCheckedNote('refund');
                      refundNote.current?.focus();
                      return;
                    }
                    if (await confirm({
                      title: 'Record refund',
                      message: `Confirm that ${formatPrice(isCancelled ? paid : Math.max(0, paid - total))} was returned to the customer.`,
                      confirmLabel: 'Record refund',
                    })) vm.recordRefund(raw.id, refundReason);
                  }}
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
      {vm.canCancel && !isCancelled && !isCompleted && billStatus !== 'checked-in' && (
        <Card className="space-y-3 border-[var(--color-danger)]/30">
          <h3 className="typo-h3 text-[var(--color-danger)]">
            {group ? "Cancel order and release its seats" : "Cancel booking and release seats"}
          </h3>
          <p className="typo-caption">
            Cancelling releases the table/seats immediately for other players.
            If already paid, the booking moves to Refund Pending so you can mark
            the refund below.
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <FormField label="Cancellation note" required={billStatus === 'confirmed'}>
                <Input
                  type="text"
                  ref={cancelNote}
                  aria-label="Cancellation note"
                  aria-invalid={checkedNote === 'cancel' && cancelReason.trim().length < 5}
                  maxLength={400}
                  placeholder="e.g. Customer requested cancellation"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                />
                {checkedNote === 'cancel' && cancelReason.trim().length < 5 && <p role="alert" className="typo-caption text-[var(--color-danger)]">Enter a cancellation note of at least 5 characters.</p>}
              </FormField>
            </div>
            <div className="flex items-end">
              <Button
                variant="danger"
                disabled={vm.busy}
                onClick={async () => {
                  if ((billStatus === 'confirmed' || cancelReason.trim()) && cancelReason.trim().length < 5) {
                    setCheckedNote('cancel');
                    cancelNote.current?.focus();
                    return;
                  }
                  if (
                    await confirm({
                      title: 'Cancel booking',
                      message: `Cancel booking #${record.ref} and release ${group?.bookedSeatCount ?? record.seatsBooked} seat(s)?`,
                      confirmLabel: 'Cancel booking',
                      danger: true,
                    })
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
