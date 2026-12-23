import { useState } from 'react';
import toast from 'react-hot-toast';
import { Button, Checkbox, FormField, Input, Modal } from '@/components';
import { formatPrice } from '@/lib/formatPrice';
import { useSubmissionKey } from '@/lib/http/submissionKey';
import type { StoreScope } from '@/modules/session/tenantApi';
import { bookingsApi, type Booking, type Wind } from '../api/bookingsApi';

export function CancelSeatsDialog({ booking, scope, canRefund, onClose }: {
  booking: Booking;
  scope: StoreScope;
  canRefund: boolean;
  onClose: () => void;
}) {
  const [seatPositions, setSeats] = useState<Wind[]>([]);
  const [reason, setReason] = useState('');
  const [refundExcess, setRefund] = useState(canRefund);
  const key = useSubmissionKey();
  const valid = seatPositions.length > 0 && seatPositions.length < booking.seatPositions.length;
  const quote = bookingsApi.useSeatCancellationQuoteQuery(
    { scope, id: booking.id, data: { seatPositions } },
    { skip: !valid },
  );
  const change = quote.currentData;
  const [cancel, saving] = bookingsApi.useCancelBookingSeatsMutation();
  const close = () => { if (!saving.isLoading) onClose(); };
  const save = async () => {
    if (saving.isLoading || !change || quote.isFetching || quote.isError) return;
    const data = {
      seatPositions, reason: reason.trim() || undefined, refundExcess,
      expectedNewTotalMinorUnits: change.newTotalMinorUnits,
      expectedExcessMinorUnits: change.excessMinorUnits,
    };
    try {
      await cancel({ scope, id: booking.id, data, key: key.for(data) }).unwrap();
      key.clear();
      toast.success('Seats cancelled');
      onClose();
    } catch (error) {
      toast.error((error as { message?: string }).message ?? 'Could not cancel seats');
      void quote.refetch();
    }
  };

  return (
    <Modal open trapFocus title="Cancel seats" onClose={close}>
      <div className="space-y-3">
        <div className="grid gap-2">
          {booking.seatPositions.map((position) => (
            <Checkbox
              key={position}
              label={<span className="capitalize">{position} · {booking.seatPlayers.find((seat) => seat.position === position)?.playerName ?? 'Player'}</span>}
              checked={seatPositions.includes(position)}
              disabled={saving.isLoading}
              onChange={(checked) => setSeats((current) => checked ? [...current, position] : current.filter((seat) => seat !== position))}
            />
          ))}
        </div>
        {!valid && <p className="typo-caption">Choose seats to release. Use Cancel Booking to release them all.</p>}
        {quote.isFetching && <p className="typo-caption" role="status">Calculating the new total…</p>}
        {quote.isError && <p className="typo-caption" role="alert">{(quote.error as { message?: string }).message ?? 'Could not calculate the new total.'}</p>}
        {change && !quote.isError && (
          <div className="space-y-1">
            <p>New total {formatPrice(change.newTotalMinorUnits)}</p>
            <p>Balance due {formatPrice(change.remainingMinorUnits)}</p>
            {change.excessMinorUnits > 0 && (
              <Checkbox label={`Refund ${formatPrice(change.excessMinorUnits)} in excess payments`}
                checked={refundExcess} disabled={!canRefund || saving.isLoading} onChange={setRefund}
              />
            )}
            {change.excessMinorUnits > 0 && refundExcess && canRefund && (
              <p className="typo-caption">Manual refunds are recorded at confirmation. Online refunds stay pending until the provider confirms them.</p>
            )}
          </div>
        )}
        <FormField label="Reason">
          <Input aria-label="Reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={200} />
        </FormField>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" disabled={saving.isLoading} onClick={close}>Back</Button>
          <Button type="button" disabled={!valid || !change || quote.isFetching || quote.isError || saving.isLoading} onClick={() => void save()}>
            Confirm cancellation
          </Button>
        </div>
      </div>
    </Modal>
  );
}
