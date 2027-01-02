import { formatTime } from '@/lib/formatTime';
import { Badge, Button, Modal } from '@/components';
import { useTenantAccess } from '@/modules/access/hooks/useTenantAccess';
import type {
  ParlorTable,
  TimeSlot,
} from '@/utils/data/tables/inventory/tablesInventory';
import { bookingsApi, type CustomTime } from '../api/bookingsApi';
import { SeatHoldMessage } from './SeatHoldMessage';
import { SeatedPlayers } from './SeatedPlayers';
import { UtensilsCrossed } from 'lucide-react';
import { useState } from 'react';
import { TableBillPicker } from '@/modules/bills/TableBillPicker';

export interface TableBookingSelection {
  table: ParlorTable;
  date: string;
  slotId: string;
  customTime?: CustomTime;
}

export function TableBookingDetailsModal({
  selection,
  slot,
  onClose,
  onOpenBooking,
  onOpenFoodOrder,
}: {
  selection: TableBookingSelection;
  slot?: TimeSlot;
  onClose: () => void;
  onOpenBooking?: () => void;
  onOpenFoodOrder?: (table: ParlorTable) => void;
}) {
  const { table, date, slotId, customTime } = selection;
  const [showBills, setShowBills] = useState(false);
  const access = useTenantAccess();
  const scope = { ...access.scope, storeId: access.storeId ?? '' };
  const canRead = !!scope.storeId && access.allows('read', 'Booking', 'store');
  const query = bookingsApi.useTableSlotBookingsQuery(
    { ...scope, date, ...(customTime ?? { slotId }), tableId: table.id },
    {
      skip: !canRead,
      pollingInterval: 10_000,
      refetchOnMountOrArgChange: true,
    },
  );
  const players = query.currentData?.bookings ?? [];
  const activeBookings = players.filter(({ status }) => status === 'confirmed' || status === 'checked-in');
  const seatedPlayers = players.flatMap((booking) =>
    booking.status === 'held'
      ? []
      : (booking.seats ?? [])
          .filter((seat) => seat.bookingParty)
          .map((seat) => ({ ...seat, bookingStatus: booking.status })),
  );
  const summaries = players.filter(
    (booking) =>
      booking.status === 'held' ||
      !booking.seats?.some((seat) => seat.bookingParty),
  );
  const canAddCustomer =
    seatedPlayers.some(({ seatId }) => seatId) &&
    access.allows('create', 'CustomerProfile', 'store');
  const formats =
    bookingsApi.useOptionsQuery(
      { ...scope, name: 'game-formats' },
      {
        skip: !canAddCustomer || !access.allows('read', 'GameFormat', 'store'),
      },
    ).currentData?.items ?? [];
  const levels =
    bookingsApi.useOptionsQuery(
      { ...scope, name: 'skill-levels' },
      {
        skip: !canAddCustomer || !access.allows('read', 'SkillLevel', 'store'),
      },
    ).currentData?.items ?? [];
  const seatCount = players.reduce(
    (total, player) => total + player.seatCount,
    0,
  );

  if (showBills && canRead && activeBookings.length)
    return (
      <TableBillPicker tableName={table.name} bookings={activeBookings} scope={scope} onClose={() => setShowBills(false)} />
    );

  return (
    <Modal
      open
      title={table.name}
      subtitle="Table and player details"
      onClose={onClose}
      headerAction={canRead && activeBookings.length > 0 && (
        <Button size="sm" variant="secondary" onClick={() => setShowBills(true)}>View Bill</Button>
      )}
      footer={
        !customTime && (onOpenFoodOrder || onOpenBooking) ? (
          <div className="flex w-full flex-wrap justify-end gap-3">
            {onOpenFoodOrder && (
              <Button variant="primary" onClick={() => onOpenFoodOrder(table)}>
                <UtensilsCrossed />
                Food Order
              </Button>
            )}
            {onOpenBooking && access.allows('create', 'Booking', 'store') && (
              <Button variant="secondary" onClick={onOpenBooking}>
                Open Booking Form
              </Button>
            )}
          </div>
        ) : undefined
      }
    >
      <div className="space-y-5">
        <dl className="grid grid-cols-2 gap-3 rounded-[var(--radius-md)] border border-[var(--border-default)] p-3.5">
          <div>
            <dt className="typo-caption">Format</dt>
            <dd className="font-medium">{table.format}</dd>
          </div>
          <div>
            <dt className="typo-caption">Difficulty</dt>
            <dd className="font-medium">{table.skillLevel ?? '—'}</dd>
          </div>
          <div>
            <dt className="typo-caption">Date</dt>
            <dd className="font-medium">{date}</dd>
          </div>
          <div>
            <dt className="typo-caption">
              {customTime ? 'Custom slot' : (slot?.label ?? 'Time slot')}
            </dt>
            <dd className="font-medium">
              {customTime
                ? `${formatTime(customTime.customStartTime)}–${formatTime(customTime.customEndTime)}`
                : slot
                  ? `${slot.label} (${formatTime(slot.start)}–${formatTime(slot.end)})`
                  : '—'}
            </dd>
          </div>
        </dl>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="typo-label">Player bookings</h3>
            {query.currentData && (
              <Badge tone="primary">
                {seatCount} {seatCount === 1 ? 'seat' : 'seats'} reserved
              </Badge>
            )}
          </div>

          {!canRead ? (
            <p className="typo-caption">
              Booking access is required to view player names.
            </p>
          ) : query.isError ? (
            <div
              className="flex items-center justify-between gap-3"
              role="alert"
            >
              <p className="typo-caption">Could not load player bookings.</p>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void query.refetch()}
              >
                Retry
              </Button>
            </div>
          ) : query.isLoading || !query.currentData ? (
            <p className="typo-caption" role="status">
              Loading player bookings…
            </p>
          ) : players.length === 0 ? (
            <p className="typo-caption">
              No current reservations for this slot.
            </p>
          ) : (
            <>
              {seatedPlayers.length > 0 && (
                <SeatedPlayers
                  seats={seatedPlayers}
                  scope={scope}
                  format={table.format}
                  skillLevel={table.skillLevel}
                  formats={formats}
                  levels={levels}
                />
              )}
              {summaries.length > 0 && (
                <ul className="divide-y divide-[var(--border-default)] rounded-[var(--radius-md)] border border-[var(--border-default)]">
                  {summaries.map((player) =>
                    player.status === 'held' ? (
                      <li
                        key={player.bookingId}
                        className="bg-[var(--color-warning-soft)] px-3.5 py-2.5 text-sm"
                      >
                        <SeatHoldMessage
                          playerName={player.playerName}
                          seatCount={player.seatCount}
                        />
                      </li>
                    ) : (
                      <li
                        key={player.bookingId}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                      >
                        <div>
                          <p className="font-medium">{player.playerName}</p>
                          <p className="typo-caption">
                            {player.ref && <>{player.ref} · </>}
                            {player.seatCount}{' '}
                            {player.seatCount === 1 ? 'seat' : 'seats'}
                            {player.seatPositions.length > 0 && (
                              <span className="capitalize">
                                {' '}
                                · {player.seatPositions.join(', ')}
                              </span>
                            )}
                          </p>
                        </div>
                        <Badge tone="success">
                          {player.status === 'checked-in'
                            ? 'Checked in'
                            : 'Booked'}
                        </Badge>
                      </li>
                    ),
                  )}
                </ul>
              )}
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
