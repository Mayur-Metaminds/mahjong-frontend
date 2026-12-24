import { skipToken } from '@reduxjs/toolkit/query';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Badge,
  Button,
  Checkbox,
  DateTimeButton,
  Dropdown,
  FormField,
  Input,
  Modal,
} from '@/components';
import { formatPrice } from '@/lib/formatPrice';
import {
  formatBookingTime,
  formatStoreDateTime,
  formatTime,
} from '@/lib/formatTime';
import { useSubmissionKey } from '@/lib/http/submissionKey';
import type { StoreScope } from '@/modules/session/tenantApi';
import {
  bookingsApi,
  type Booking,
  type PendingShift,
  type ShiftCommand,
  type ShiftConflict,
  type ShiftInput,
  type Wind,
} from '../api/bookingsApi';

const winds: Wind[] = ['north', 'east', 'south', 'west'];
const timeLabel = (value: string, timeZone: string) =>
  new Date(value).toLocaleString(undefined, {
    timeZone,
    dateStyle: 'medium',
    timeStyle: 'short',
  });

function Conflicts({
  rows,
  timeZone,
}: {
  rows: ShiftConflict[];
  timeZone: string;
}) {
  return (
    <ul className="list-disc space-y-1 pl-5 text-sm">
      {rows.map((row) => (
        <li key={row.bookingId}>
          {[row.customerName, row.ref, row.orderRef, row.tableName]
            .filter(Boolean)
            .join(' · ')}
          {' · '}
          {timeLabel(row.startsAt, timeZone)} –{' '}
          {timeLabel(row.endsAt, timeZone)}
          {row.customerPhone && ` · ${row.customerPhone}`}
          {row.paymentStatus && ` · ${row.paymentStatus.replaceAll('_', ' ')}`}
        </li>
      ))}
    </ul>
  );
}

type ShiftProps = {
  scope: StoreScope;
  booking: Booking;
  timeZone: string;
  tableName: string;
  slot?: { label: string; startsAtTime: string; endsAtTime: string };
};

export function ShiftBookingAction(props: ShiftProps) {
  const { scope, booking } = props;
  const [open, setOpen] = useState(false);
  const hold = bookingsApi.useShiftHoldQuery({ scope, bookingId: booking.id });
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
        {hold.currentData ? 'Resume Shift' : 'Shift / Swap Table'}
      </Button>
      {open && (
        <ShiftBookingDialog
          key={hold.currentData?.id ?? 'new'}
          {...props}
          pending={hold.currentData ?? undefined}
          close={() => setOpen(false)}
        />
      )}
    </>
  );
}

function ShiftBookingDialog({
  scope,
  booking,
  timeZone,
  tableName,
  slot,
  pending,
  close,
}: ShiftProps & { pending?: PendingShift; close: () => void }) {
  const request = { scope, bookingId: booking.id };
  const tables = bookingsApi.useAllOptionsQuery({ ...scope, name: 'tables' });
  const source = tables.currentData?.find(({ id }) => id === booking.tableId);
  const currentStart = formatStoreDateTime(booking.startsAt, timeZone);
  const currentEnd = formatStoreDateTime(booking.endsAt, timeZone);
  const daySlots = bookingsApi.useTimeSlotsQuery(
    !slot && booking.slotTemplateId
      ? { ...scope, date: booking.slotDate ?? currentStart.slice(0, 10) }
      : skipToken,
  );
  const currentSlot =
    slot ??
    daySlots.currentData?.items.find(({ id }) => id === booking.slotTemplateId);
  const bookingDate = new Date(booking.startsAt).toLocaleDateString(undefined, {
    timeZone,
    dateStyle: 'medium',
  });
  const bookingTime =
    currentStart.slice(0, 10) === currentEnd.slice(0, 10)
      ? formatBookingTime(booking.startsAt, booking.endsAt, timeZone)
      : `${formatTime(currentStart.slice(11))} – ${timeLabel(booking.endsAt, timeZone)}`;
  const durationMs = Date.parse(booking.endsAt) - Date.parse(booking.startsAt);
  const minutes = Math.round(durationMs / 60_000);
  const hours = Math.floor(minutes / 60);
  const duration = [
    hours && `${hours} hr`,
    minutes % 60 && `${minutes % 60} min`,
  ]
    .filter(Boolean)
    .join(' ');
  const savedStart = pending?.startsAt
    ? formatStoreDateTime(pending.startsAt, timeZone)
    : '';
  const [targetTableId, setTarget] = useState(pending?.targetTableId ?? '');
  const [startsAt, setStartsAt] = useState(savedStart);
  const [seats, setSeats] = useState<Wind[] | undefined>(
    pending?.seatPositions,
  );
  const [tableHoldId, setTableHold] = useState(pending?.tableHoldId);
  const [applyTimeToGroup, setGroup] = useState(
    pending?.applyTimeToGroup ?? false,
  );
  const [holdVacatedTable, setHoldVacated] = useState(false);
  const [resolution, setResolution] = useState<ShiftCommand['mode']>('move');
  const [chain, setChain] = useState<Record<string, string>>({});
  const [overrideNote, setNote] = useState('');
  const [reviewed, setReviewed] = useState('');
  const [shift, saving] = bookingsApi.useShiftBookingMutation();
  const [changeHold, savingHold] = bookingsApi.useChangeShiftHoldMutation();
  const submission = useSubmissionKey();
  const busy = saving.isLoading || savingHold.isLoading;
  const data: ShiftInput = {
    targetTableId,
    startsAt:
      startsAt && startsAt === savedStart
        ? pending?.startsAt
        : startsAt || undefined,
    seatPositions: seats?.length ? seats : undefined,
    applyTimeToGroup: !!startsAt && applyTimeToGroup,
    tableHoldId,
  };
  const payload = JSON.stringify(data);
  const [debounced, setDebounced] = useState(payload);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(payload), 220);
    return () => window.clearTimeout(timer);
  }, [payload]);
  const preview = bookingsApi.usePreviewBookingShiftQuery(
    targetTableId && debounced === payload ? { ...request, data } : skipToken,
    { refetchOnMountOrArgChange: true },
  );
  const plan = preview.currentData;
  const preservesDuration =
    !!plan &&
    Date.parse(plan.targetEndsAt) - Date.parse(plan.targetStartsAt) ===
      durationMs;
  const mode = plan?.canShiftDirectly ? 'move' : resolution;
  const selectedSeats = seats ?? plan?.seatPositions ?? [];
  const neededSeats = booking.seatPositions.length;
  const chainChoices = plan?.freeTablesForConflicting ?? [];
  const chainMovements = chainChoices.map(({ bookingId }) => ({
    bookingId,
    targetTableId: chain[bookingId] ?? '',
  }));
  const overrideIds =
    plan?.overrideConflicts.map(({ bookingId }) => bookingId) ?? [];
  const reviewKey = JSON.stringify([payload, overrideIds]);
  const needsReason =
    mode === 'override' ||
    !!plan?.requiresOverrideReason ||
    (mode !== 'move' &&
      !!plan?.conflicts.some(({ status }) => status === 'checked-in'));
  const canHoldVacated =
    !!plan?.canHoldVacatedTable &&
    mode !== 'swap' &&
    !(
      mode === 'chain_move' &&
      chainMovements.some(
        ({ targetTableId }) => targetTableId === booking.tableId,
      )
    );
  const canConfirm =
    !!plan &&
    preservesDuration &&
    !plan.blockReason &&
    !preview.isFetching &&
    (!plan.canRemapSeats || selectedSeats.length === neededSeats) &&
    (!needsReason || overrideNote.trim().length >= 5) &&
    (plan.canShiftDirectly ||
      (mode === 'swap' && plan.swapEligible) ||
      (mode === 'chain_move' &&
        chainChoices.length > 0 &&
        chainChoices.every(({ bookingId, tables }) =>
          tables.some(({ id }) => id === chain[bookingId]),
        )) ||
      (mode === 'override' && plan.canOverride && reviewed === reviewKey));

  const changeTarget = (id: string) => {
    setTarget(id);
    setTableHold(undefined);
    setResolution('move');
    setChain({});
  };

  const changeStart = (value: string) => {
    const next = value === currentStart ? '' : value;
    if (next === startsAt) return;
    setStartsAt(next);
    setTableHold(undefined);
  };

  const submit = async () => {
    if (!canConfirm || !plan) return;
    const command: ShiftCommand = {
      ...data,
      mode,
      holdVacatedTable: canHoldVacated && holdVacatedTable,
      ...(needsReason && { overrideNote: overrideNote.trim() }),
      ...(mode === 'override' && { reviewedConflictIds: overrideIds }),
      ...(mode === 'chain_move' && { chainMovements }),
      ...(mode === 'swap' && { swapBookingId: plan.conflicts[0]?.bookingId }),
      ...(pending && { shiftHoldId: pending.id }),
    };
    try {
      const result = await shift({
        ...request,
        data: command,
        key: submission.for(command),
      }).unwrap();
      toast.success(
        result.tableHoldId
          ? 'Booking shifted and the original table is held'
          : 'Booking shifted',
      );
      close();
    } catch (error) {
      toast.error((error as { message?: string }).message ?? 'Shift failed');
      void preview.refetch();
    }
  };

  const hold = async (release: boolean) => {
    if (release && !pending) return;
    try {
      await changeHold(
        release && pending
          ? { ...request, holdId: pending.id }
          : { ...request, data },
      ).unwrap();
      toast.success(release ? 'Saved shift released' : 'Shift saved for later');
      close();
    } catch (error) {
      toast.error(
        (error as { message?: string }).message ?? 'Hold update failed',
      );
    }
  };

  return (
    <Modal
      open
      onClose={busy ? () => undefined : close}
      title="Shift / Swap Table"
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <section
          aria-label="Current booking"
          className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h3 className="typo-label">Current booking</h3>
            {booking.ref && (
              <span className="typo-caption break-all">{booking.ref}</span>
            )}
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <div>
              <dt className="typo-caption">Table</dt>
              <dd className="break-words font-medium">
                {source?.name ?? tableName}
              </dd>
            </div>
            <div>
              <dt className="typo-caption">Booking date</dt>
              <dd className="font-medium">{bookingDate}</dd>
            </div>
            <div>
              <dt className="typo-caption">Booking time</dt>
              <dd className="font-medium">{bookingTime}</dd>
              <dd className="typo-caption">Duration {duration}</dd>
            </div>
            <div>
              <dt className="typo-caption">Time slot</dt>
              <dd className="font-medium">
                {currentSlot?.label ??
                  (booking.slotTemplateId ? 'Standard slot' : 'Custom time')}
              </dd>
              {currentSlot && (
                <dd className="typo-caption">
                  {formatTime(currentSlot.startsAtTime)} –{' '}
                  {formatTime(currentSlot.endsAtTime)}
                </dd>
              )}
            </div>
          </dl>
        </section>
        <FormField label="Destination table" required>
          <Dropdown
            fullWidth
            searchable
            ariaLabel="Destination table"
            value={targetTableId}
            onChange={changeTarget}
            placeholder={
              tables.isFetching ? 'Loading tables…' : 'Select a table'
            }
            options={(tables.currentData ?? [])
              .filter(({ enabled }) => enabled !== false)
              .map(({ id, name, configurationId }) => ({
                value: id,
                label:
                  id === booking.tableId ? `${name} (current table)` : name,
                description:
                  id !== booking.tableId &&
                  source?.configurationId &&
                  source.configurationId !== configurationId
                    ? 'Different table type'
                    : undefined,
              }))}
            disabled={busy}
          />
        </FormField>
        <FormField
          label={`New start time (${timeZone})`}
          hint="The end time moves by the same amount to keep the booking duration."
        >
          <div className="flex flex-wrap items-center gap-2">
            <DateTimeButton
              mode="datetime"
              aria-label="New start time"
              value={startsAt || currentStart}
              onChange={changeStart}
              minuteStep={1}
              className="w-full sm:w-auto sm:flex-1"
              disabled={busy}
            />
            {startsAt && (
              <Button
                size="sm"
                type="button"
                variant="secondary"
                onClick={() => changeStart('')}
                disabled={busy}
              >
                Keep current time
              </Button>
            )}
          </div>
        </FormField>
        {!!startsAt && booking.bookingOrderId && (
          <Checkbox
            label="Shift the time for all tables in this order"
            checked={applyTimeToGroup}
            onChange={setGroup}
            disabled={busy}
          />
        )}
        {targetTableId &&
          ((!plan && !preview.isError) || preview.isFetching) && (
            <p role="status">Checking availability…</p>
          )}
        {preview.isError && (
          <p role="alert">
            {(preview.error as { message?: string }).message ??
              'Could not check availability.'}
          </p>
        )}
        {plan && (
          <>
            <p className="text-sm">
              <span className="font-medium">Destination booking time</span>{' '}
              {timeLabel(plan.targetStartsAt, timeZone)} –{' '}
              {timeLabel(plan.targetEndsAt, timeZone)}
            </p>
            {!preservesDuration && (
              <p role="alert" className="text-sm text-[var(--color-danger)]">
                The preview does not match the original {duration} booking
                duration. Refresh the booking and try the shift again.
              </p>
            )}
            {plan.canRemapSeats && (
              <fieldset className="space-y-1">
                <legend className="typo-label">
                  Seats ({selectedSeats.length}/{neededSeats})
                </legend>
                <div className="flex flex-wrap gap-3">
                  {winds
                    .filter(
                      (wind) =>
                        selectedSeats.includes(wind) ||
                        plan.availableSeatPositions.includes(wind) ||
                        plan.conflictingSeatPositions.includes(wind),
                    )
                    .map((wind) => (
                      <Checkbox
                        key={wind}
                        label={`${wind.charAt(0).toUpperCase()}${wind.slice(1)}${plan.conflictingSeatPositions.includes(wind) ? ' · Already booked' : ''}`}
                        checked={selectedSeats.includes(wind)}
                        disabled={
                          busy ||
                          (!selectedSeats.includes(wind) &&
                            (selectedSeats.length >= neededSeats ||
                              !plan.availableSeatPositions.includes(wind)))
                        }
                        onChange={(checked) =>
                          setSeats(
                            checked
                              ? [...selectedSeats, wind]
                              : selectedSeats.filter((seat) => seat !== wind),
                          )
                        }
                      />
                    ))}
                </div>
              </fieldset>
            )}
            {plan.tableHolds.map(({ id, startsAt, endsAt }) => (
              <section
                key={id}
                aria-label="Held destination table"
                className="space-y-2 rounded-[var(--radius-md)] border border-[var(--color-warning)]/40 bg-[var(--color-warning-soft)]/45 p-3"
              >
                <Badge tone="warning">Staff hold</Badge>
                <p className="text-sm">
                  {timeLabel(startsAt, timeZone)} –{' '}
                  {timeLabel(endsAt, timeZone)}
                </p>
                {tableHoldId === id ? (
                  <p className="text-sm">
                    Confirming the shift will use this hold.
                  </p>
                ) : (
                  <p className="text-sm">Use this held table for the shift?</p>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={busy}
                  onClick={() =>
                    setTableHold(tableHoldId === id ? undefined : id)
                  }
                >
                  {tableHoldId === id
                    ? 'Clear hold selection'
                    : 'Use this hold'}
                </Button>
              </section>
            ))}
            {tableHoldId &&
              !plan.tableHolds.some(({ id }) => id === tableHoldId) && (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => setTableHold(undefined)}
                >
                  Clear hold selection
                </Button>
              )}
            {plan.rateMayChange && (
              <p className="text-sm">
                {plan.priceDifferenceMinorUnits === null
                  ? 'Rates may differ for this table or time.'
                  : `Rate difference ${formatPrice(plan.priceDifferenceMinorUnits)}.`}{' '}
                The existing bill stays the same.
              </p>
            )}
            {plan.linkedOpenFoodOrderCount > 0 && (
              <p className="text-sm">
                Moving a booking also moves its linked open food orders.
              </p>
            )}
            {plan.blockReason && <p role="alert">{plan.blockReason}</p>}
            {plan.canShiftDirectly && (
              <p role="status" className="text-sm">
                The destination is available.
              </p>
            )}
            {plan.conflicts.length > 0 && (
              <fieldset className="space-y-2">
                <legend className="typo-label">Conflicting bookings</legend>
                <Conflicts rows={plan.conflicts} timeZone={timeZone} />
                {plan.swapEligible ? (
                  <label className="flex gap-2 text-sm">
                    <input
                      type="radio"
                      name="resolution"
                      checked={mode === 'swap'}
                      onChange={() => setResolution('swap')}
                    />
                    Swap tables
                  </label>
                ) : (
                  plan.swapBlockReason && (
                    <p className="typo-caption">{plan.swapBlockReason}</p>
                  )
                )}
                {chainChoices.length > 0 &&
                  chainChoices.every(({ tables }) => tables.length > 0) && (
                    <label className="flex gap-2 text-sm">
                      <input
                        type="radio"
                        name="resolution"
                        checked={mode === 'chain_move'}
                        onChange={() => setResolution('chain_move')}
                      />
                      Move conflicting bookings first
                    </label>
                  )}
                {mode === 'chain_move' &&
                  chainChoices.map(({ bookingId, tables }) => (
                    <FormField
                      key={bookingId}
                      label={`Destination for ${plan.conflicts.find((row) => row.bookingId === bookingId)?.ref ?? 'conflicting booking'}`}
                    >
                      <Dropdown
                        fullWidth
                        ariaLabel={`Destination for ${plan.conflicts.find((row) => row.bookingId === bookingId)?.ref ?? 'conflicting booking'}`}
                        value={chain[bookingId] ?? ''}
                        onChange={(id) =>
                          setChain({ ...chain, [bookingId]: id })
                        }
                        placeholder="Select a table"
                        options={tables.map(({ id, name }) => ({
                          value: id,
                          label: name,
                        }))}
                        disabled={busy}
                      />
                    </FormField>
                  ))}
                {plan.canOverride && (
                  <label className="flex gap-2 text-sm">
                    <input
                      type="radio"
                      name="resolution"
                      checked={mode === 'override'}
                      onChange={() => setResolution('override')}
                    />
                    Override and cancel conflicts
                  </label>
                )}
                {mode === 'override' && plan.canOverride && (
                  <>
                    <Conflicts
                      rows={plan.overrideConflicts}
                      timeZone={timeZone}
                    />
                    <Checkbox
                      checked={reviewed === reviewKey}
                      onChange={(checked) =>
                        setReviewed(checked ? reviewKey : '')
                      }
                      label="Cancel these bookings and mark any paid balances as Refund pending for manual processing."
                      disabled={busy}
                    />
                  </>
                )}
              </fieldset>
            )}
            {needsReason && (
              <FormField label="Override reason" required>
                <Input
                  aria-label="Override reason"
                  value={overrideNote}
                  minLength={5}
                  maxLength={400}
                  onChange={(event) => setNote(event.target.value)}
                  disabled={busy}
                />
              </FormField>
            )}
            {canHoldVacated && (
              <Checkbox
                checked={holdVacatedTable}
                onChange={setHoldVacated}
                label="Hold the vacated table for its original booking window"
                disabled={busy}
              />
            )}
          </>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={close}
          >
            Cancel
          </Button>
          {pending && (
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => void hold(true)}
            >
              Release Hold
            </Button>
          )}
          <Button
            type="button"
            variant="secondary"
            disabled={busy || !targetTableId}
            onClick={() => void hold(false)}
          >
            Hold for Later
          </Button>
          <Button type="submit" disabled={busy || !canConfirm}>
            {mode === 'override'
              ? 'Cancel conflicts and shift'
              : mode === 'swap'
                ? 'Confirm Swap'
                : tableHoldId
                  ? 'Confirm Shift and Use Hold'
                  : 'Confirm Shift'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
