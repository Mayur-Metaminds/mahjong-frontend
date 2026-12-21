import { useStorePath } from '@/modules/session/storePath';
import { Calendar, Plus, Ticket, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  Badge,
  Button,
  Card,
  Drawer,
  FutureScopeBox,
  PageHeader,
  isFutureScopeEnabled,
} from '@/components';
import { BookEventModal, useEvents } from '@/modules/events';
import { PageEntrance, SlideUpItem } from '@/components/animation/PageEntrance';

export default function EventsScreen() {
  const navigate = useNavigate();
  const path = useStorePath();
  const {
    events,
    publishedEvents,
    selectedEvent,
    setSelectedEvent,
    bookModalOpen,
    bookingEventId,
    openBookModal,
    closeBookModal,
    setStatus,
    submitBookEvent,
  } = useEvents();

  if (!isFutureScopeEnabled) {
    return (
      <div className="flex min-h-[calc(100vh-8.5rem)] flex-col gap-6">
        <PageHeader
          title="Events & Ticketing"
          subtitle="Browse, publish, cancel workshops & tournaments, or book event tickets."
        />
        <FutureScopeBox
          title="Events & Ticketing"
          description="Workshops, tournaments, and event ticketing will be available in a future release."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Events & Ticketing"
        subtitle="Browse, publish, cancel workshops & tournaments, or book event tickets."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => openBookModal()}
            >
              <Ticket className="h-4 w-4" />
              Book Event
            </Button>
            <Button size="sm" onClick={() => navigate(path('events/create'))}>
              <Plus className="h-4 w-4" />
              Create Event
            </Button>
          </div>
        }
      />

      <PageEntrance>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {events.map((ev, index) => (
          <SlideUpItem key={ev.id} delay={0.5 + index * 0.1}>
          <Card key={ev.id} className="flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <Badge tone="accent">{ev.category}</Badge>
                <Badge
                  tone={
                    ev.status === 'Published'
                      ? 'success'
                      : ev.status === 'Draft'
                        ? 'warning'
                        : 'danger'
                  }
                >
                  {ev.status}
                </Badge>
              </div>
              <h3 className="typo-h3">{ev.title}</h3>
              <p className="typo-caption flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" />
                {ev.dateLabel}
              </p>
              <div className="flex items-center justify-between pt-1 text-sm">
                <span className="font-semibold">₹{ev.priceInr} / ticket</span>
                <span className="typo-caption">
                  {ev.sold} / {ev.capacity} sold
                </span>
              </div>
              {ev.tableNames && ev.tableNames.length > 0 && (
                <p className="typo-caption">
                  Tables: {ev.tableNames.join(', ')}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-default)] pt-3">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setSelectedEvent(ev)}
              >
                <Users className="h-3.5 w-3.5" />
                Attendees ({ev.attendees.length})
              </Button>
              {ev.status === 'Published' && ev.sold < ev.capacity && (
                <Button size="sm" onClick={() => openBookModal(ev.id)}>
                  <Ticket className="h-3.5 w-3.5" />
                  Book
                </Button>
              )}
              {ev.status === 'Draft' && (
                <Button
                  size="sm"
                  onClick={() => setStatus(ev.id, 'Published')}
                >
                  Publish
                </Button>
              )}
              {ev.status !== 'Cancelled' && (
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => setStatus(ev.id, 'Cancelled')}
                >
                  Cancel
                </Button>
              )}
            </div>
          </Card>
          </SlideUpItem>
        ))}
      </div>
      </PageEntrance>

      <Drawer
        open={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        title={selectedEvent?.title ?? 'Attendees'}
        subtitle={selectedEvent?.dateLabel}
      >
        {selectedEvent && (
          <div className="space-y-3">
            {selectedEvent.attendees.length === 0 ? (
              <p className="typo-caption">No registered attendees yet.</p>
            ) : (
              selectedEvent.attendees.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--border-default)] p-3 text-sm"
                >
                  <div>
                    <p className="font-medium">{a.name}</p>
                    <p className="typo-caption">
                      {a.ticketRef} • {a.tickets} ticket(s)
                    </p>
                  </div>
                  <Badge tone={a.checkedIn ? 'success' : 'neutral'}>
                    {a.checkedIn ? 'Checked In' : 'Confirmed'}
                  </Badge>
                </div>
              ))
            )}
          </div>
        )}
      </Drawer>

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
