import { formatStoreDateTime } from '../../lib/formatTime.ts';
import type { Booking, CustomTime } from './api/bookingsApi.ts';

type FloorSelection = {
  date?: string;
  slotId?: string;
  customTime?: CustomTime;
  tableId?: string;
};

const clock = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export function readQuickFloorSearch(params: URLSearchParams): FloorSelection {
  const date = params.get('floorDate') ?? '';
  const start = params.get('floorStart') ?? '';
  const end = params.get('floorEnd') ?? '';
  const customTime =
    clock.test(start) && clock.test(end)
      ? { customStartTime: start, customEndTime: end }
      : undefined;
  return {
    date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined,
    slotId: customTime ? undefined : (params.get('floorSlot') ?? undefined),
    customTime,
    tableId: params.get('floorTable') ?? undefined,
  };
}

export function quickFloorSearch(
  params: URLSearchParams,
  selection: FloorSelection,
) {
  const next = new URLSearchParams(params);
  for (const [key, value] of Object.entries({
    floorDate: selection.date,
    floorSlot: selection.customTime ? undefined : selection.slotId,
    floorStart: selection.customTime?.customStartTime,
    floorEnd: selection.customTime?.customEndTime,
    floorTable: selection.tableId,
  })) {
    if (value) next.set(key, value);
    else next.delete(key);
  }
  return next;
}

export function bookingQuickFloorSearch(
  booking: Pick<
    Booking,
    'tableId' | 'slotDate' | 'slotTemplateId' | 'startsAt' | 'endsAt'
  >,
  timeZone: string,
) {
  const start = formatStoreDateTime(booking.startsAt, timeZone);
  return quickFloorSearch(new URLSearchParams(), {
    date: booking.slotDate ?? start.slice(0, 10),
    tableId: booking.tableId,
    slotId: booking.slotTemplateId ?? undefined,
    customTime: booking.slotTemplateId
      ? undefined
      : {
          customStartTime: start.slice(11),
          customEndTime: formatStoreDateTime(booking.endsAt, timeZone).slice(
            11,
          ),
        },
  });
}
