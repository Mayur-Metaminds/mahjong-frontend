import { Ticket } from 'lucide-react';
import {
  Badge,
  Button,
  DataTable,
  FutureScopeBox,
  PageHeader,
  isFutureScopeEnabled,
  type DataTableColumn,
} from '@/components';
import {
  BookEventModal,
  useEvents,
  type EventBookingRecord,
} from '@/modules/events';

export default function EventBookingsScreen() {
  const {
    bookings,
    publishedEvents,
    bookModalOpen,
    bookingEventId,
    openBookModal,
    closeBookModal,
    submitBookEvent,
  } = useEvents();

  if (!isFutureScopeEnabled) {
    return (
      <div className="flex min-h-[calc(100vh-8.5rem)] flex-col gap-6">
        <PageHeader
          title="Event Bookings"
          subtitle="View attendee registrations and event ticket bookings."
        />
        <FutureScopeBox
          title="Event Bookings"
          description="Event ticket registrations and attendee management will be available in a future release."
        />
      </div>
    );
  }

  const columns: DataTableColumn<EventBookingRecord>[] = [
    {
      key: 'ref',
      header: 'Ticket Ref',
      sticky: 'left',
      sortValue: (b) => b.ticketRef,
      render: (b) => <span className="typo-mono font-medium">{b.ticketRef}</span>,
    },
    {
      key: 'attendee',
      header: 'Attendee',
      sortValue: (b) => b.attendeeName,
      render: (b) => (
        <div>
          <p className="font-medium">{b.attendeeName}</p>
          {b.phone && <p className="typo-caption">{b.phone}</p>}
        </div>
      ),
    },
    {
      key: 'event',
      header: 'Event',
      sortValue: (b) => b.eventTitle,
      render: (b) => <div className="font-medium w-full !text-left">{b.eventTitle}</div>,
    },
    {
      key: 'tickets',
      header: 'Tickets',
      render: (b) => <Badge tone="accent">{b.tickets} Ticket(s)</Badge>,
    },
    {
      key: 'payment',
      header: 'Payment',
      render: (b) => (
        <Badge tone={b.paymentStatus === 'Successful' ? 'success' : 'warning'}>
          ₹{b.amountInr} • {b.paymentStatus}
        </Badge>
      ),
    },
    {
      key: 'bookedAt',
      header: 'Booked',
      render: (b) => <span className="typo-caption">{b.bookedAt}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Event Bookings"
        subtitle="View all event ticket registrations and book new event tickets."
        actions={
          <Button size="sm" onClick={() => openBookModal()}>
            <Ticket className="h-4 w-4" />
            Book Event
          </Button>
        }
      />

      <DataTable
        columns={columns}
        data={bookings}
        rowKey={(b) => b.id}
        stickyHeader
        pageSize={8}
        searchPlaceholder="Search ticket ref, attendee, or event..."
        searchKeys={['ticketRef', 'attendeeName', 'eventTitle']}
      />

      <BookEventModal
        open={bookModalOpen}
        events={publishedEvents}
        defaultEventId={bookingEventId}
        onClose={closeBookModal}
        onBook={submitBookEvent}
      />
    </div>
  );
}
