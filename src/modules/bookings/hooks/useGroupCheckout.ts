import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useSubmissionKey } from '@/lib/http/submissionKey';
import { formatPrice } from '@/lib/formatPrice';
import type { ApiError } from '@/lib/http/axiosClient';
import type { PaymentInput } from '@/components/payments/paymentTypes';
import type { StoreScope } from '@/modules/session/tenantApi';
import type { bookingsApi } from '../api/bookingsApi';
import { allocateGroupPayments, type GroupTable } from '../groupBooking';
import type { BookingFormHold, useBookingFormHold } from './useBookingFormHold';

type Payment = PaymentInput & { paymentMode: 'pay_now' | 'pay_later' };
type GroupHold = BookingFormHold & {
  bookingMode: GroupTable['bookingMode'];
  players: number;
};
type Confirmation = { hold: BookingFormHold; payment: Payment; key: string };
type Receipt = {
  id: string;
  ref: string;
};

export function useGroupCheckout(
  locks: ReturnType<typeof useBookingFormHold>,
  submitBooking: ReturnType<typeof bookingsApi.useChangeBookingMutation>[0],
) {
  const [locked, setLocked] = useState<GroupHold[]>([]);
  const [confirmations, setConfirmations] = useState<Confirmation[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const mounted = useRef(false);
  const key = useSubmissionKey();

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const lockComplete =
    locked.length > 0 &&
    locked.every(({ id }) => locks.holds.some((hold) => hold.id === id));
  const complete =
    confirmations.length > 0 && receipts.length === confirmations.length;

  async function lock(input: {
    scope: StoreScope;
    date: string;
    slotId: string;
    format: string;
    difficulty: string;
    tables: GroupTable[];
    notes?: string;
    customer: { customerProfileId: string } | { guestName: string };
  }) {
    const requestKey = key.for(input);
    const results = await Promise.allSettled(
      input.tables.map(async ({ table, seats, bookingMode }, index) => {
        const joinId =
          bookingMode === 'join' ? table.session?.bookingId : undefined;
        const booking = await submitBooking({
          scope: input.scope,
          id: joinId ?? undefined,
          action: joinId ? 'join' : undefined,
          key: `${requestKey}-lock-${index}`,
          data: {
            ...input.customer,
            ...(input.notes && { notes: input.notes }),
            ...(!joinId && {
              date: input.date,
              slotId: input.slotId,
              tableId: table.id,
              bookingFlow: bookingMode,
            }),
            groupCheckoutKey: requestKey,
            groupSeatCount: seats.length,
            gameFormatId: input.format,
            skillLevelId: input.difficulty,
            ...(bookingMode !== 'private' && { seatPositions: seats }),
            hold: true,
            formHold: true,
          },
        }).unwrap();
        if (!booking.formHoldToken || !booking.holdExpiresAt)
          throw new Error('The server did not return a renewable seat lock.');
        const hold: GroupHold = {
          bookingMode,
          players: seats.length,
          scope: input.scope,
          id: booking.id,
          token: booking.formHoldToken,
          expiresAt: booking.holdExpiresAt,
          tableName: table.name,
          playerName: booking.customerName,
          positions: booking.seatPositions,
          amountMinorUnits: booking.amountMinorUnits,
        };
        locks.start(hold);
        return hold;
      }),
    );
    if (!mounted.current) return [];
    const failure = results.find((result) => result.status === 'rejected');
    if (failure) {
      await locks.releaseSeats();
      throw new Error(
        (failure.reason as ApiError).message ||
          'Could not lock every table. Refresh availability and try again.',
      );
    }
    const entries = results.flatMap((result) =>
      result.status === 'fulfilled' ? [result.value] : [],
    );
    setLocked(entries);
    return entries;
  }

  async function submit({
    input,
    payment,
    quotedTotal,
  }: {
    input?: Parameters<typeof lock>[0];
    payment?: Payment;
    quotedTotal?: number;
  }) {
    if (running.current || complete) return;
    running.current = true;
    setBusy(true);
    setError('');
    let tableName = '';
    try {
      let pending = confirmations;
      if (!pending.length) {
        const batch = input ? await lock(input) : lockComplete ? locked : [];
        if (!batch.length) return;
        if (!payment) {
          toast.success('Seats locked across all selected tables');
          return;
        }
        const amounts = batch.map(
          ({ amountMinorUnits }) => amountMinorUnits ?? 0,
        );
        const total = amounts.reduce((sum, amount) => sum + amount, 0);
        if (total !== quotedTotal) {
          setError(
            `The locked total is now ${formatPrice(total)}. Review the payment before confirming.`,
          );
          return;
        }
        const { paymentMode, ...details } = payment;
        const payments = allocateGroupPayments(details, amounts);
        const requestKey = key.for({ ids: batch.map(({ id }) => id), payment });
        pending = batch.map((hold, index) => ({
          hold,
          payment: { paymentMode, ...payments[index] },
          key: `${requestKey}-confirm-${index}`,
        }));
        setConfirmations(pending);
      }
      const alreadyConfirmed = new Set(receipts.map(({ id }) => id));
      for (const entry of pending) {
        if (!mounted.current) break;
        const { hold, payment, key } = entry;
        if (alreadyConfirmed.has(hold.id)) continue;
        tableName = hold.tableName;
        const booking = await submitBooking({
          scope: hold.scope,
          id: hold.id,
          action: 'confirm',
          data: payment,
          key,
        }).unwrap();
        locks.clear(hold.id);
        setReceipts((current) => [
          ...current,
          {
            id: hold.id,
            ref: booking.ref ?? booking.id,
          },
        ]);
      }
    } catch (failure) {
      const message =
        (failure as ApiError).message ||
        'Could not complete the group booking.';
      if (mounted.current)
        setError(tableName ? `${tableName}: ${message}` : message);
    } finally {
      running.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  async function release() {
    const released = await locks.releaseSeats();
    if (released) {
      setLocked([]);
      key.clear();
    }
    return released;
  }

  return {
    submit,
    release,
    locked,
    lockComplete,
    busy,
    receipts,
    complete,
    error,
    started: confirmations.length > 0,
  };
}
