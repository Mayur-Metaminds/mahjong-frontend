import { Link } from 'react-router-dom';
import { Modal } from '@/components';
import { formatPrice } from '@/lib/formatPrice';
import { useStorePath } from '@/modules/session/storePath';
import type { BookingRecord } from '@/utils/data/bookings/list/bookingsData';

export function GroupBookingDetailsModal({
  booking,
  onClose,
}: {
  booking: BookingRecord | null;
  onClose: () => void;
}) {
  const path = useStorePath();
  if (!booking?.group) return null;

  return (
    <Modal
      open
      onClose={onClose}
      title="Group booking"
      subtitle={booking.group.ref}
    >
      <ul className="space-y-3">
        {booking.group.bookings.map((row) => (
          <li
            key={row.id}
            className="flex flex-wrap items-center justify-between gap-2"
          >
            <div>
              <p className="typo-label">
                {row.tableName} · {row.bookedSeatCount}{' '}
                {row.bookedSeatCount === 1 ? 'seat' : 'seats'}
              </p>
              <p className="typo-caption">
                {formatPrice(row.amountMinorUnits ?? 0)} · Table charge
              </p>
              {row.reservedSeatCount > row.bookedSeatCount && (
                <p className="typo-caption">Whole table reserved</p>
              )}
            </div>
            <Link
              to={path(`bookings/${row.id}`)}
              onClick={onClose}
              className="typo-label underline"
            >
              View booking
            </Link>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
