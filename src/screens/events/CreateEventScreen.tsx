import { useStorePath } from '@/modules/session/storePath';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAppSelector } from '@/app/hooks';
import {
  Badge,
  Button,
  Card,
  DateTimeButton,
  Dropdown,
  FormField,
  FutureScopeBox,
  Input,
  PageHeader,
  isFutureScopeEnabled,
} from '@/components';
import { useEvents } from '@/modules/events';
import type { EventStatus, ParlorEvent } from '@/utils/data/events/list/eventsData';

export default function CreateEventScreen() {
  const navigate = useNavigate();
  const path = useStorePath();
  const { submitCreateEvent } = useEvents();
  const tables = useAppSelector((state) =>
    state.tables.tables.filter((t) => t.slotId === 'slot-2'),
  );

  const [title, setTitle] = useState('');
  const [category, setCategory] =
    useState<ParlorEvent['category']>('Workshop');
  const [eventDate, setEventDate] = useState('2026-12-20');
  const [eventTime, setEventTime] = useState('14:00');
  const [priceInr, setPriceInr] = useState(799);
  const [capacity, setCapacity] = useState(24);
  const [selectedTableNames, setSelectedTableNames] = useState<string[]>([]);
  const [description, setDescription] = useState('');

  const toggleTable = (name: string) => {
    setSelectedTableNames((prev) => {
      const next = prev.includes(name)
        ? prev.filter((n) => n !== name)
        : [...prev, name];
      if (next.length > 0) {
        setCapacity(next.length * 4);
      }
      return next;
    });
  };

  const handleSave = (status: EventStatus) => {
    if (!title.trim()) {
      toast.error('Event title is required');
      return;
    }
    submitCreateEvent({
      title: title.trim(),
      category,
      dateLabel: `${eventDate} • ${eventTime}`,
      priceInr,
      capacity,
      status,
      tableNames:
        selectedTableNames.length > 0 ? selectedTableNames : undefined,
    });
    navigate(path('events'));
  };

  if (!isFutureScopeEnabled) {
    return (
      <div className="flex min-h-[calc(100vh-8.5rem)] flex-col gap-6">
        <PageHeader
          title="Create Event"
          subtitle="Set up a new workshop, social meetup, or Mahjerie tournament."
        />
        <FutureScopeBox
          title="Create Event"
          description="Creating workshops, meetups, and tournaments will be available in a future release."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Create Event"
        subtitle="Set up a new workshop, social meetup, or Mahjerie tournament."
      />

      <Card className="max-w-3xl space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Event Title" required>
            <Input
              type="text"
              placeholder="e.g. Weekend Mahjerie Open"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </FormField>

          <FormField label="Category">
            <Dropdown
              fullWidth
              value={category}
              onChange={(v) => setCategory(v as ParlorEvent['category'])}
              options={[
                { label: 'Workshop', value: 'Workshop' },
                { label: 'Tournament', value: 'Tournament' },
                { label: 'Social', value: 'Social' },
              ]}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Event Date">
            <DateTimeButton
              mode="date"
              value={eventDate}
              onChange={setEventDate}
              className="w-full justify-between"
            />
          </FormField>

          <FormField label="Start Time">
            <DateTimeButton
              mode="time"
              value={eventTime}
              onChange={setEventTime}
              className="w-full justify-between"
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Ticket Price (₹)">
            <Input
              type="number"
              min={0}
              value={priceInr}
              onChange={(e) => setPriceInr(Number(e.target.value) || 0)}
            />
          </FormField>

          <FormField label="Seat Capacity">
            <Input
              type="number"
              min={1}
              value={capacity}
              onChange={(e) => setCapacity(Number(e.target.value) || 1)}
            />
          </FormField>
        </div>

        <FormField
          label={`Reserve Tables (${selectedTableNames.length} selected • ${selectedTableNames.length * 4} seats)`}
        >
          <div className="space-y-2.5">
            {/* Row 1: Normal Tables */}
            <div className="flex flex-wrap gap-2">
              {tables
                .filter(
                  (t) =>
                    t.areaId !== 'vip-suite' &&
                    !t.name.toLowerCase().includes('vip'),
                )
                .map((t) => {
                  const active = selectedTableNames.includes(t.name);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggleTable(t.name)}
                      className={`flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-md)] border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                          : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span>{t.name}</span>
                    </button>
                  );
                })}
            </div>

            {/* Row 2: VIP Tables */}
            <div className="flex flex-wrap gap-2">
              {tables
                .filter(
                  (t) =>
                    t.areaId === 'vip-suite' ||
                    t.name.toLowerCase().includes('vip'),
                )
                .map((t) => {
                  const active = selectedTableNames.includes(t.name);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggleTable(t.name)}
                      className={`flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-md)] border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                          : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span>{t.name}</span>
                      <Badge tone="accent">VIP</Badge>
                    </button>
                  );
                })}
            </div>
          </div>
        </FormField>

        <FormField label="Event Details / Description">
          <textarea
            rows={4}
            placeholder="Rules, prizes, refreshments, or format details..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 text-sm outline-none focus:border-[var(--color-primary)]"
          />
        </FormField>

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => navigate(path('events'))}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => handleSave('Draft')}
          >
            Save as Draft
          </Button>
          <Button type="button" onClick={() => handleSave('Published')}>
            Publish Event
          </Button>
        </div>
      </Card>
    </div>
  );
}
