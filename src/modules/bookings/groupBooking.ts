import type { PaymentInput } from '@/components/payments/paymentTypes';
import type { TableAvailability, Wind } from './api/bookingsApi';

export interface GroupTable {
  table: TableAvailability;
  seats: Wind[];
  bookingMode: 'host' | 'join' | 'private';
}

export function groupTableOption(
  table: TableAvailability,
  formatId: string,
  difficultyId: string,
  capacity: number,
  requiresPrivateBooking = false,
): GroupTable | undefined {
  if (['blocked', 'out-of-service'].includes(table.status)) return;
  const free = table.seats
    .filter(({ status }) => status === 'free')
    .map(({ position }) => position);
  const privateBooking = requiresPrivateBooking || !table.isShareable;
  if (!table.session) {
    const seatsNeeded = privateBooking ? table.seats.length : 4;
    if (
      table.status !== 'available' ||
      !seatsNeeded ||
      free.length !== seatsNeeded ||
      capacity > free.length
    )
      return;
    return {
      table,
      seats: free.slice(0, capacity),
      bookingMode: privateBooking ? 'private' : 'host',
    };
  }
  if (
    !privateBooking &&
    free.length > 0 &&
    table.session.bookingMode === 'open' &&
    table.session.bookingId &&
    table.session.gameFormatId === formatId &&
    table.session.skillLevelId === difficultyId
  )
    return { table, seats: free, bookingMode: 'join' };
}

export function allocateGroupSeats(selected: GroupTable[], total: number) {
  let remaining = total;
  return selected.flatMap((entry) => {
    const { seats } = entry;
    const positions = seats.slice(0, remaining);
    remaining -= positions.length;
    return positions.length ? [{ ...entry, seats: positions }] : [];
  });
}

export function allocateGroupPayments(
  payment: PaymentInput,
  amounts: number[],
): PaymentInput[] {
  if (!payment.payments) return amounts.map(() => payment);

  const parts = payment.payments.map((part) => ({ ...part }));
  let index = 0;
  return amounts.map((amount) => {
    const payments: NonNullable<PaymentInput['payments']> = [];
    let remaining = amount;
    while (remaining > 0) {
      const part = parts[index];
      if (!part) throw new Error('Split payments must cover all table totals');
      const allocated = Math.min(remaining, part.amountMinorUnits);
      payments.push({ ...part, amountMinorUnits: allocated });
      remaining -= allocated;
      part.amountMinorUnits -= allocated;
      if (part.amountMinorUnits === 0) index += 1;
    }
    return payments.length ? { payments } : { paymentMethod: parts[0]?.method };
  });
}
