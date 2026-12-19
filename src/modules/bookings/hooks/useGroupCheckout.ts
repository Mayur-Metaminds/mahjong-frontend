import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useSubmissionKey } from '@/lib/http/submissionKey';
import type { ApiError } from '@/lib/http/axiosClient';
import type { PaymentInput } from '@/components/payments/paymentTypes';
import type { StoreScope } from '@/modules/session/tenantApi';
import { bookingsApi, type BookingGroup, type BookingWindow, type CustomBookingTerms } from '../api/bookingsApi';
import type { GroupTable } from '../groupBooking';

type Payment = PaymentInput & { paymentMode: 'pay_now' | 'pay_later' };
type Selection = {
  scope: StoreScope;
  date: string;
  window: BookingWindow;
  customTerms?: CustomBookingTerms;
  format: string;
  difficulty: string;
  tables: GroupTable[];
  notes?: string;
  customer: { customerProfileId: string } | { guestName: string };
};

export function useGroupCheckout() {
  const [order, setOrder] = useState<BookingGroup>();
  const [selection, setSelection] = useState<Selection>();
  const [error, setError] = useState('');
  const [change, saving] = bookingsApi.useChangeBookingOrderMutation();
  const key = useSubmissionKey();

  useEffect(() => {
    if (order?.status !== 'held' || !order.holdExpiresAt) return;
    const expires = window.setTimeout(
      () => {
        setOrder(undefined);
        setError('The group hold expired. Select the seats again.');
      },
      Math.max(0, Date.parse(order.holdExpiresAt) - Date.now()),
    );
    return () => window.clearTimeout(expires);
  }, [order]);

  async function submit({
    input,
    payment,
    quotedTotal,
    billingGstin,
  }: {
    input?: Selection;
    payment?: Payment;
    quotedTotal?: number;
    billingGstin?: string;
  }) {
    const current = input ?? selection;
    if (!current || saving.isLoading || order?.status === 'confirmed') return;
    setError('');
    const billing = billingGstin ? { billingGstin } : {};
    const data =
      order?.status === 'held'
        ? { ...payment, ...billing, expectedTotalMinorUnits: quotedTotal }
        : {
            date: current.date,
            ...current.window,
            ...current.customTerms,
            gameFormatId: current.format,
            skillLevelId: current.difficulty,
            notes: current.notes,
            ...current.customer,
            ...payment,
            ...billing,
            hold: !payment,
            expectedTotalMinorUnits: payment ? quotedTotal : undefined,
            tables: current.tables.map(({ table, bookingMode, seats }) => ({
              tableId: table.id,
              bookingFlow: bookingMode,
              partySeats: seats.length,
              isPublicOpen: bookingMode === 'host',
              ...(bookingMode !== 'private' && { seatPositions: seats }),
            })),
          };
    try {
      const saved = await change({
        scope: current.scope,
        id: order?.id,
        action: order ? 'confirm' : undefined,
        data,
        key: key.for({ id: order?.id, data }),
      }).unwrap();
      key.clear();
      setSelection(current);
      setOrder(saved);
      toast.success(
        saved.status === 'held'
          ? 'Group seats locked'
          : current.customTerms?.overrideConflicts && !order
            ? 'Order confirmed. Any paid bookings cancelled by this change are now Refund Pending.'
            : `Booking order #${saved.ref} confirmed`,
      );
      return true;
    } catch (failure) {
      setError(
        (failure as ApiError).message ?? 'Could not save the booking order',
      );
      return false;
    }
  }

  async function release() {
    if (order?.status !== 'held' || !selection) return true;
    try {
      await change({
        scope: selection.scope,
        id: order.id,
        action: 'cancel',
        data: {},
        key: key.for({ cancel: order.id }),
      }).unwrap();
      key.clear();
      setOrder(undefined);
      return true;
    } catch (failure) {
      setError(
        (failure as ApiError).message ?? 'Could not release group seats',
      );
      return false;
    }
  }

  return {
    submit,
    release,
    order,
    lockComplete: order?.status === 'held',
    complete: order?.status === 'confirmed',
    busy: saving.isLoading,
    error,
  };
}
