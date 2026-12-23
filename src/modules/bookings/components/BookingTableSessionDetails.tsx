import { Link } from 'react-router-dom';
import { Badge, Card } from '@/components';
import { formatPrice } from '@/lib/formatPrice';
import { useStorePath } from '@/modules/session/storePath';
import type { StoreScope } from '@/modules/session/tenantApi';
import type { BookingRecord } from '@/utils/data/bookings/list/bookingsData';
import type { Booking, Option } from '../api/bookingsApi';
import { SeatedPlayers } from './SeatedPlayers';

export function BookingTableSessionDetails({
  booking,
  record,
  slotDisplay,
}: {
  booking: Booking;
  record: BookingRecord;
  slotDisplay: string;
}) {
  const group = record.group;
  const tableNames = group?.bookings
    .map(({ tableName }) => tableName)
    .join(', ');
  const seatCount = group?.bookedSeatCount ?? record.seatsBooked;

  return (
    <Card className="space-y-4">
      <h3 className="typo-h3">Table &amp; Session Details</h3>
      <dl className="grid grid-cols-2 gap-3 text-xs">
        <div>
          <dt className="typo-caption">{group ? 'Tables booked' : 'Table'}</dt>
          <dd className="mt-0.5 font-medium text-[var(--text-primary)]">
            {tableNames || record.tableName}
          </dd>
        </div>
        <div>
          <dt className="typo-caption">Date &amp; Time Slot</dt>
          <dd className="mt-0.5 font-medium text-[var(--text-primary)]">
            {booking.slotDate ?? booking.startsAt.slice(0, 10)} • {slotDisplay}
          </dd>
        </div>
        <div>
          <dt className="typo-caption">Format &amp; Difficulty</dt>
          <dd className="mt-1 flex flex-wrap gap-1.5">
            <Badge tone="accent">{record.format}</Badge>
            <Badge tone="neutral">{record.skill}</Badge>
          </dd>
        </div>
        <div>
          <dt className="typo-caption">Seats Booked</dt>
          <dd className="mt-0.5 font-medium text-[var(--text-primary)]">
            {seatCount} {seatCount === 1 ? 'seat' : 'seats'}
            {!group &&
              booking.seatPositions.length > 0 &&
              ` (${booking.seatPositions.join(', ').toUpperCase()})`}
          </dd>
        </div>
      </dl>
    </Card>
  );
}

export function BookingTablesBreakdown({
  booking,
  record,
  scope,
  formats,
  levels,
  bookingPath,
}: {
  booking: Booking;
  record: BookingRecord;
  scope: StoreScope;
  formats: Option[];
  levels: Option[];
  bookingPath: string;
}) {
  const path = useStorePath();
  const group = record.group;

  if (group) {
    return (
      <Card className="space-y-4 text-xs">
        <h3 className="typo-h3">Tables in this group booking</h3>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {group.bookings.map((entry) => (
            <section
              key={entry.id}
              className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-default)] p-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h5 className="font-semibold">
                    {entry.id === booking.id ? (
                      entry.tableName
                    ) : (
                      <Link
                        className="underline"
                        to={path(`${bookingPath}/${entry.id}`)}
                      >
                        {entry.tableName}
                      </Link>
                    )}
                  </h5>
                  {entry.ref && <p className="typo-caption">#{entry.ref}</p>}
                </div>
                <div className="text-right">
                  <p className="font-medium">
                    {formatPrice(entry.amountMinorUnits ?? 0)} table charge
                  </p>
                  <p className="typo-caption">
                    {entry.bookedSeatCount} booked
                    {entry.reservedSeatCount > entry.bookedSeatCount &&
                      ` · ${entry.reservedSeatCount} reserved`}
                    {' · '}
                    <span className="capitalize">
                      {entry.status.replace('-', ' ')}
                    </span>
                  </p>
                  {entry.seatPositions.length > 0 && (
                    <p className="typo-caption">
                      {entry.seatPositions.join(', ').toUpperCase()}
                    </p>
                  )}
                </div>
              </div>
              {entry.playerSeats?.length ? (
                <SeatedPlayers
                  seats={entry.playerSeats}
                  scope={scope}
                  format={
                    formats.find(({ id }) => id === entry.gameFormatId)?.name
                  }
                  skillLevel={
                    levels.find(({ id }) => id === entry.skillLevelId)?.name
                  }
                  formats={formats}
                  levels={levels}
                />
              ) : null}
            </section>
          ))}
        </div>
      </Card>
    );
  }

  if (!booking.playerSeats?.length) return null;

  return (
    <Card className="space-y-3 text-xs">
      <h3 className="typo-h3">Seated players</h3>
      <SeatedPlayers
        seats={booking.playerSeats}
        scope={scope}
        format={record.format}
        skillLevel={record.skill}
        formats={formats}
        levels={levels}
      />
    </Card>
  );
}
