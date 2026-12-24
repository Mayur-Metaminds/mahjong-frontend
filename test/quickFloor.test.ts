import assert from 'node:assert/strict';
import test from 'node:test';
import {
  bookingQuickFloorSearch,
  quickFloorSearch,
  readQuickFloorSearch,
} from '../src/modules/bookings/quickFloor.ts';

test('a standard booking opens the floor at its stored date, slot, and table', () => {
  const params = bookingQuickFloorSearch(
    {
      tableId: 'new-table',
      slotDate: '2026-12-24',
      slotTemplateId: 'morning',
      startsAt: '2026-12-24T05:30:00Z',
      endsAt: '2026-12-24T08:00:00Z',
    },
    'Asia/Kolkata',
  );

  assert.deepEqual(readQuickFloorSearch(params), {
    date: '2026-12-24',
    slotId: 'morning',
    customTime: undefined,
    tableId: 'new-table',
  });
});

test('a shifted custom booking opens at its scheduled window in the store timezone', () => {
  const params = bookingQuickFloorSearch(
    {
      tableId: 'new-table',
      slotDate: null,
      slotTemplateId: null,
      startsAt: '2026-12-23T20:30:00Z',
      endsAt: '2026-12-23T23:00:00Z',
    },
    'Asia/Kolkata',
  );

  assert.deepEqual(readQuickFloorSearch(params), {
    date: '2026-12-24',
    slotId: undefined,
    customTime: { customStartTime: '02:00', customEndTime: '04:30' },
    tableId: 'new-table',
  });
});

test('picking a different floor slot clears the booking highlight and custom window', () => {
  const previous = new URLSearchParams(
    'tab=all&floorStart=11:00&floorEnd=13:30&floorTable=old',
  );
  const next = quickFloorSearch(previous, {
    date: '2026-12-25',
    slotId: 'afternoon',
  });

  assert.equal(next.get('tab'), 'all');
  assert.deepEqual(readQuickFloorSearch(next), {
    date: '2026-12-25',
    slotId: 'afternoon',
    customTime: undefined,
    tableId: undefined,
  });
});
