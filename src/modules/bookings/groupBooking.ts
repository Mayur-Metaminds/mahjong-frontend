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
  if (
    table.isBookable === false ||
    ['blocked', 'out-of-service'].includes(table.status)
  )
    return;
  const free = table.seats
    .filter(({ status }) => status === 'free')
    .map(({ position }) => position);
  const privateBooking = requiresPrivateBooking || !table.isShareable;
  if (!table.session) {
    const seatsNeeded = table.seats.length;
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
