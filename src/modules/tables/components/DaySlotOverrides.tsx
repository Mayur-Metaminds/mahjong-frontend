import { useRef, useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import { Button, FormField, Input, Modal } from '@/components';
import { formatTime } from '@/lib/formatTime';
import type { ApiError } from '@/lib/http/axiosClient';
import { useSubmissionKey } from '@/lib/http/submissionKey';
import { bookingsApi, type BookingConflict } from '@/modules/bookings/api/bookingsApi';
import type { StoreScope } from '@/modules/session/tenantApi';
import type { ManagedTimeSlot } from '../store/tablesSlice';

function DaySlotOverrides({ scope, slots, canReplace }: {
  scope: StoreScope;
  slots: ManagedTimeSlot[];
  canReplace: boolean;
}) {
  const [date, setDate] = useState('');
  const [disabledId, setDisabledId] = useState('');
  const [replace, setReplace] = useState(false);
  const [label, setLabel] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [buffer, setBuffer] = useState('30');
  const [error, setError] = useState<ApiError>();
  const [confirmed, setConfirmed] = useState(false);
  const noteInput = useRef<HTMLInputElement>(null);
  const [missingNote, setMissingNote] = useState(false);
  const [note, setNote] = useState('');
  const [save, saving] = bookingsApi.useCreateDaySlotOverrideMutation();
  const key = useSubmissionKey();
  const overrides = bookingsApi.useDaySlotOverridesQuery({ ...scope, date }, {
    skip: !date,
    refetchOnMountOrArgChange: true,
  });
  const conflict = error?.errorCode === 'CUSTOM_TIME_CONFLICT' ? error.details as BookingConflict : undefined;
  const valid = Boolean(date && (disabledId || replace) && (
    !replace || (label.trim() && start && end && buffer !== '' && Number.isInteger(Number(buffer)) && Number(buffer) >= 0)
  ));
  function resetReview() {
    setError(undefined);
    setConfirmed(false);
    setNote('');
    setMissingNote(false);
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!valid || saving.isLoading || (conflict && !confirmed)) return;
    if (conflict && note.trim().length < 5) {
      setMissingNote(true);
      noteInput.current?.focus();
      return;
    }
    const data = {
      date,
      disabledSlotTemplateId: disabledId || undefined,
      ...(replace && { replacement: { label: label.trim(), startsAtTime: start, endsAtTime: end, turnaroundMinutes: Number(buffer) } }),
      ...(conflict && confirmed && note.trim() && {
        overrideConflicts: true,
        overrideNote: note.trim(),
        reviewedConflictIds: conflict.bookings.map(({ bookingId }) => bookingId),
      }),
    };
    try {
      await save({ scope, data, key: key.for(data) }).unwrap();
      key.clear();
      resetReview();
      setDisabledId('');
      setReplace(false);
      toast.success(conflict
        ? 'Day slots updated. Any paid bookings cancelled by this change are now Refund Pending.'
        : 'Day slots updated');
    } catch (failure) {
      setConfirmed(false);
      setError(failure as ApiError);
    }
  }

  return (
    <form className="space-y-4" onSubmit={(event) => void submit(event)}>
      <fieldset className="space-y-3" disabled={saving.isLoading} onChange={resetReview}>
        <FormField label="Date" required>
          <Input aria-label="Date" type="date" value={date} onChange={(event) => {
            setDate(event.target.value);
            setDisabledId('');
          }} />
        </FormField>
        <FormField label="Standard slot to disable">
          <select aria-label="Standard slot to disable" value={disabledId} onChange={(event) => {
            setDisabledId(event.target.value);
            const slot = slots.find(({ id }) => id === event.target.value);
            if (slot) {
              setLabel(slot.label.slice(0, 60));
              setStart(slot.start);
              setEnd(slot.end);
              setBuffer(String(slot.turnaroundMins));
            }
          }}>
            <option value="">{replace ? 'Add a slot without closing a standard slot' : 'Select a standard slot'}</option>
            {slots.filter((slot) => slot.isActive &&
              !overrides.currentData?.some((row) => row.disabledSlotTemplateId === slot.id)
            ).map((slot) => (
              <option key={slot.id} value={slot.id}>{slot.label} · {formatTime(slot.start)}–{formatTime(slot.end)}</option>
            ))}
          </select>
        </FormField>
        {canReplace && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={replace} onChange={(event) => setReplace(event.target.checked)} />
            Add a store-wide slot for this date
          </label>
        )}
        {replace && (
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Slot name" required>
              <Input aria-label="Slot name" maxLength={60} value={label} onChange={(event) => setLabel(event.target.value)} />
            </FormField>
            <FormField label="Turnaround minutes">
              <Input aria-label="Turnaround minutes" type="number" min={0} max={1439} value={buffer} onChange={(event) => setBuffer(event.target.value)} />
            </FormField>
            <FormField label="Start time" required>
              <Input aria-label="Start time" type="time" value={start} onChange={(event) => setStart(event.target.value)} />
            </FormField>
            <FormField label="End time" required>
              <Input aria-label="End time" type="time" value={end} onChange={(event) => setEnd(event.target.value)} />
            </FormField>
          </div>
        )}
      </fieldset>
      {overrides.isError && <p role="alert">Could not load day slots.</p>}
      {!!overrides.currentData?.length && (
        <ul className="space-y-1 text-sm" aria-label="Changes for this date">
          {overrides.currentData.map(({ id, disabledLabel, replacement }) => (
            <li key={id}>
              {disabledLabel ? `${disabledLabel} closed` : ''}
              {disabledLabel && replacement ? ' · ' : ''}
              {replacement ? `${replacement.label} added (${formatTime(replacement.startsAtTime)}–${formatTime(replacement.endsAtTime)})` : ''}
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className="text-sm text-[var(--color-danger)]">{error.message}</p>}
      {conflict && (
        <div className="space-y-3 rounded-md bg-[var(--color-warning-soft)] p-3 text-sm">
          <ul className="space-y-1">
            {conflict.bookings.map((booking) => (
              <li key={booking.bookingId}>
                {booking.playerName ?? 'Customer'} · {booking.ref} · {booking.seats} seat(s) · {booking.paymentStatus?.replaceAll('_', ' ')}
                {booking.orderRef ? ` · Order ${booking.orderRef}` : ''}
              </li>
            ))}
          </ul>
          {conflict.canOverride && conflict.bookings.length > 0 && (
            <>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={confirmed} onChange={(event) => {
                  setConfirmed(event.target.checked);
                  if (event.target.checked && note.trim().length < 5) noteInput.current?.focus();
                }} />
                Cancel affected bookings and whole group orders. Move paid balances to Refund Pending.
              </label>
              <FormField label="Override note" required>
                <Input ref={noteInput} aria-label="Override note" aria-invalid={missingNote && note.trim().length < 5} value={note} maxLength={400} onChange={(event) => setNote(event.target.value)} />
                {missingNote && note.trim().length < 5 && (
                  <p role="alert" className="typo-caption text-[var(--color-danger)]">Enter a cancellation note of at least 5 characters.</p>
                )}
              </FormField>
            </>
          )}
        </div>
      )}
      <Button type="submit" disabled={!valid || saving.isLoading ||
        (!!conflict && (!conflict.canOverride || !confirmed))}>
        Save Day Slots
      </Button>
    </form>
  );
}

export function DaySlotsModal({ onClose, ...props }: Parameters<typeof DaySlotOverrides>[0] & { onClose: () => void }) {
  return (
    <Modal open onClose={onClose} title="Manage Day Slots">
      <DaySlotOverrides {...props} />
    </Modal>
  );
}
