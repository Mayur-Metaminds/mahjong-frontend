import assert from 'node:assert/strict';
import test from 'node:test';
import type { TableAvailability } from '../src/modules/bookings/api/bookingsApi.ts';
import {
  allocateGroupPayments,
  allocateGroupSeats,
  groupTableOption,
} from '../src/modules/bookings/groupBooking.ts';

const winds = ['east', 'south', 'west', 'north'] as const;

function table(overrides: Partial<TableAvailability> = {}): TableAvailability {
  return {
    id: 'table-a',
    name: 'Table A',
    areaId: null,
    configurationId: 'normal',
    isShareable: true,
    status: 'available',
    session: null,
    seats: winds.map((position) => ({
      position,
      status: 'free',
      playerName: null,
      playerSkillLevelName: null,
      paymentStatus: null,
    })),
    ...overrides,
  };
}

const groupTableSeats = (...args: Parameters<typeof groupTableOption>) =>
  groupTableOption(...args)?.seats ?? [];

test('only empty or exactly matching open tables can supply group seats', () => {
  assert.deepEqual(
    groupTableSeats(table(), 'format', 'level', 3),
    winds.slice(0, 3),
  );
  assert.deepEqual(
    groupTableSeats(table({ status: 'blocked' }), 'format', 'level', 4),
    [],
  );
  assert.equal(
    groupTableOption(table({ isShareable: false }), 'format', 'level', 4)
      ?.bookingMode,
    'private',
  );
  const session = {
    bookingId: 'host',
    bookingMode: 'open' as const,
    gameFormatId: 'format',
    skillLevelId: 'level',
  };
  const occupied = table().seats.map((seat, i) => ({
    ...seat,
    status: i === 0 ? ('booked' as const) : ('free' as const),
  }));
  const hosted = table({ session, status: 'reserved', seats: occupied });
  assert.deepEqual(
    groupTableSeats(hosted, 'format', 'level', 4),
    winds.slice(1),
  );
  assert.deepEqual(groupTableSeats(hosted, 'format', 'other-level', 4), []);
  assert.deepEqual(groupTableSeats(hosted, 'other-format', 'level', 4), []);
  assert.deepEqual(
    groupTableSeats(
      table({ session: { ...session, bookingMode: 'private' } }),
      'format',
      'level',
      4,
    ),
    [],
  );
});

test('selected tables allocate exactly six or eight seats without extending the last table', () => {
  const selected = [
    { table: table(), seats: [...winds], bookingMode: 'host' as const },
    {
      table: table({ id: 'table-b' }),
      seats: [...winds],
      bookingMode: 'host' as const,
    },
  ];
  assert.deepEqual(
    allocateGroupSeats(selected, 6).map(({ seats }) => seats.length),
    [4, 2],
  );
  assert.deepEqual(
    allocateGroupSeats(selected, 8).map(({ seats }) => seats.length),
    [4, 4],
  );
});

test('six players can use a VIP table plus either a full VIP table or two normal seats', () => {
  const vip = groupTableOption(
    table({ isShareable: false }),
    'format',
    'level',
    4,
  );
  const otherVip = groupTableOption(
    table({ id: 'vip-b' }),
    'format',
    'level',
    4,
    true,
  );
  const normal = groupTableOption(
    table({ id: 'normal-a' }),
    'format',
    'level',
    4,
  );
  assert.ok(vip && otherVip && normal);
  assert.deepEqual(
    allocateGroupSeats([vip, otherVip], 6).map(
      ({ seats, bookingMode, table }) => [
        seats.length,
        bookingMode,
        table.seats.length,
      ],
    ),
    [
      [4, 'private', 4],
      [2, 'private', 4],
    ],
  );
  assert.deepEqual(
    allocateGroupSeats([vip, normal], 6).map(({ seats, bookingMode }) => [
      seats.length,
      bookingMode,
    ]),
    [
      [4, 'private'],
      [2, 'host'],
    ],
  );
  assert.equal(
    groupTableOption(
      table({ status: 'reserved', isShareable: false }),
      'format',
      'level',
      4,
    ),
    undefined,
  );
  assert.equal(
    groupTableOption(table({ status: 'blocked' }), 'format', 'level', 4, true),
    undefined,
  );
});

test('combined split payments cover each table exactly and retain references', () => {
  const parts = [
    {
      method: 'UPI' as const,
      amountMinorUnits: 13_000,
      paymentRef: 'test-reference',
    },
    { method: 'Cash' as const, amountMinorUnits: 17_000 },
  ];
  assert.deepEqual(
    allocateGroupPayments({ payments: parts }, [10_000, 20_000]),
    [
      { payments: [{ ...parts[0], amountMinorUnits: 10_000 }] },
      { payments: [{ ...parts[0], amountMinorUnits: 3_000 }, parts[1]] },
    ],
  );
  assert.equal(parts[0].amountMinorUnits, 13_000);
  assert.deepEqual(
    allocateGroupPayments({ paymentMethod: 'Card' }, [10_000, 0]),
    [{ paymentMethod: 'Card' }, { paymentMethod: 'Card' }],
  );
});
