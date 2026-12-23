import { lazy, Suspense, useState } from 'react';
import { Badge, Button, Modal } from '@/components';
import type { StoreScope } from '@/modules/session/tenantApi';
import type { TableSeat } from '@/utils/data/tables/inventory/tablesInventory';
import type {
  BookingPlayerSeat,
  Option,
  TableAvailability,
  TableSlotBooking,
} from '../api/bookingsApi';
import type { SeatedPlayer } from './SeatedPlayerDialog';

const SeatedPlayerDialog = lazy(() => import('./SeatedPlayerDialog'));

export function SeatedPlayers({
  seats,
  scope,
  format,
  skillLevel,
  formats,
  levels,
}: {
  seats: ((
    TableSeat | TableAvailability['seats'][number] | BookingPlayerSeat
  ) & {
    bookingStatus?: TableSlotBooking['status'];
  })[];
  scope: StoreScope;
  format?: string | null;
  skillLevel?: string | null;
  formats: Option[];
  levels: Option[];
}) {
  const [editingSeat, setEditingSeat] = useState<SeatedPlayer>();
  const seatGroups = new Map<string | null, typeof seats>();
  for (const seat of seats) {
    const partyId = seat.bookingParty?.id ?? null;
    const partySeats = seatGroups.get(partyId);
    if (partySeats) partySeats.push(seat);
    else seatGroups.set(partyId, [seat]);
  }

  return (
    <>
      <div className="space-y-2">
        {Array.from(seatGroups, ([partyId, seats]) => {
          const party = seats[0].bookingParty;
          return (
            <div
              key={partyId ?? 'other'}
              className="overflow-hidden rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-surface)]"
            >
              {party && (
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-[var(--border-default)] bg-[var(--bg-muted)] px-3 py-2">
                  <span className="font-semibold text-[var(--text-primary)]">
                    {party.bookerName}
                    <span className="font-normal text-[var(--text-secondary)]">
                      {' · '}
                      {seats.length} {seats.length === 1 ? 'seat' : 'seats'}
                    </span>
                  </span>
                  {party.ref && (
                    <span className="typo-mono text-[var(--text-secondary)]">
                      #{party.ref}
                    </span>
                  )}
                </div>
              )}
              <div className="divide-y divide-[var(--border-default)]">
                {seats.map((seat) => {
                  const seatWind =
                    'position' in seat ? seat.position : seat.wind;
                  const seatSkill =
                    ('playerSkillLevelName' in seat
                      ? seat.playerSkillLevelName
                      : seat.playerSkill) ?? skillLevel;
                  const { bookingId, seatId, playerName, playerPhone } = seat;
                  return (
                    <div
                      key={'id' in seat ? seat.id : seatWind}
                      className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-2 text-[var(--text-primary)]"
                    >
                      <span className="font-medium">
                        <span className="capitalize">{seatWind}</span> ·{' '}
                        {seat.playerName ??
                          (seat.status === 'held'
                            ? 'Held'
                            : seat.status === 'blocked'
                              ? 'Blocked'
                              : seat.status === 'released'
                                ? 'Released'
                                : 'Booked')}
                      </span>
                      <span className="typo-caption text-[var(--text-secondary)]">
                        {format ?? '—'} • {seatSkill ?? '—'}
                      </span>
                      {seat.bookingStatus && (
                        <Badge tone="success">
                          {seat.bookingStatus === 'checked-in'
                            ? 'Checked in'
                            : 'Booked'}
                        </Badge>
                      )}
                      {seat.isOriginalBooker && (
                        <span className="typo-caption">Original booker</span>
                      )}
                      {!seat.isOriginalBooker &&
                        bookingId &&
                        seatId &&
                        playerName && (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            aria-label={`Edit ${playerName}, ${seatWind} seat`}
                            onClick={() =>
                              setEditingSeat({
                                bookingId,
                                seatId,
                                playerName,
                                playerPhone,
                                position: seatWind,
                              })
                            }
                          >
                            Edit player
                          </Button>
                        )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      {editingSeat && (
        <Suspense
          fallback={
            <Modal
              open
              trapFocus
              title="Edit player"
              onClose={() => setEditingSeat(undefined)}
            >
              <p role="status" className="typo-caption">
                Loading player editor…
              </p>
            </Modal>
          }
        >
          <SeatedPlayerDialog
            scope={scope}
            player={editingSeat}
            formats={formats}
            levels={levels}
            onClose={() => setEditingSeat(undefined)}
          />
        </Suspense>
      )}
    </>
  );
}
