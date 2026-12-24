import { formatTime } from '@/lib/formatTime';
import {
  TableBookingDetailsModal,
  type TableBookingSelection,
} from '@/modules/bookings/components/TableBookingDetailsModal';
import { TableActions } from '@/modules/tables/components/TableActions';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Badge, DateTimeButton, PageHeader, Tabs } from '@/components';
import { BookingFlowModal } from '@/modules/bookings';
import { type CustomTime } from '@/modules/bookings/api/bookingsApi';
import { useCustomDaySlots } from '@/modules/bookings/hooks/useCustomDaySlots';
import { CinemaSeatMap, useTablesMap } from '@/modules/tables';
import {
  getTableHoldLabel,
  shouldShowTableBookings,
  type PlayingAreaId,
} from '@/utils/data/tables/inventory/tablesInventory';

export default function TablesMapScreen() {
  const [showAll, setShowAll] = useState(false);
  const [chosenDate, setSelectedDate] = useState<string>();
  const [selectedCustom, setSelectedCustom] = useState<CustomTime>();
  const [bookingTable, setBookingTable] = useState<TableBookingSelection>();
  const [tableDetails, setTableDetails] = useState<TableBookingSelection>();
  const workspace = useTablesMap(chosenDate, undefined, true, selectedCustom);
  const selectedDate = workspace.date;
  const customSlots = useCustomDaySlots(selectedDate);
  const selectedCustomKey = selectedCustom
    ? `${selectedCustom.customStartTime}-${selectedCustom.customEndTime}`
    : undefined;
  const {
    slots,
    areas,
    selectedSlotId,
    selectedArea,
    visibleTables: allTables,
    stats,
    setSlot,
    setArea,
  } = workspace;

  const exactBookings = new Map(workspace.availability.map(({ id, session }) => [id, session?.bookingId]));
  const visibleTables = selectedCustom && !showAll
    ? allTables.filter((table) => exactBookings.get(table.id) || getTableHoldLabel(table))
    : allTables;

  return (
    <div className="space-y-6">
      <PageHeader
        title="View Tables — Cinema Seat Map"
        subtitle="Inspect seat availability by time slot and reserve private or open seat positions."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="success">{stats.free} Free</Badge>
            <Badge tone="primary">{stats.booked} Booked</Badge>
            <Badge tone="warning">{stats.held} Held</Badge>
            <Badge tone="danger">{stats.blocked} Blocked</Badge>
          </div>
        }
      />

      {/* Date & Time Slot Selector */}
      <div className="flex flex-wrap items-center gap-2">
        <DateTimeButton
          mode="date"
          size="sm"
          color="primary"
          value={selectedDate}
          onChange={(nextDate) => {
            setSelectedDate(nextDate);
            setSelectedCustom(undefined);
          }}
        />
        {slots.map((slot) => (
          <button
            key={slot.id}
            type="button"
            title={slot.label}
            onClick={() => {
              setSelectedCustom(undefined);
              setSlot(slot.id);
            }}
            className={`cursor-pointer rounded-[var(--radius-md)] border px-3 py-1.5 text-xs font-medium transition-colors ${
              !selectedCustomKey && selectedSlotId === slot.id
                ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                : 'border-[var(--border-default)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {`${slot.label} (${formatTime(slot.start)} – ${formatTime(slot.end)})`}
          </button>
        ))}
        {customSlots.map((slot) => (
          <button
            key={slot.key}
            type="button"
            title="Custom Slot"
            onClick={() => {
              setShowAll(false);
              setSelectedCustom({
                customStartTime: slot.customStartTime,
                customEndTime: slot.customEndTime,
              });
            }}
            className={`cursor-pointer rounded-[var(--radius-md)] border px-3 py-1.5 text-xs font-medium transition-colors ${
              selectedCustomKey === slot.key
                ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                : 'border-[var(--border-default)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {`Custom (${formatTime(slot.customStartTime)} – ${formatTime(slot.customEndTime)})`}
          </button>
        ))}
      </div>

      {selectedCustom && (
        <label className="flex items-center gap-2 text-sm">
          Show
          <select value={showAll ? 'all' : 'booked'} onChange={(event) => setShowAll(event.target.value === 'all')}>
            <option value="booked">Booked or held tables</option>
            <option value="all">All tables</option>
          </select>
        </label>
      )}

      {/* Playing Area Tabs */}
      <Tabs
        value={selectedArea}
        onChange={(v) => setArea(v as PlayingAreaId | 'all')}
        options={[
          { id: 'all', label: 'All Areas', badge: visibleTables.length },
          ...areas.map((a) => ({ id: a.id, label: a.name })),
        ]}
      />

      <CinemaSeatMap
        slots={slots}
        tables={visibleTables}
        onSelectTable={(id) => {
          const table = visibleTables.find((t) => t.id === id);
          if (!table) return;
          if (table.tableHolds?.length) {
            workspace.toggleMaintenance(table.id);
            return;
          }
          if (selectedCustom) {
            if (!workspace.switching && exactBookings.get(id) && workspace.canReadBooking) {
              setTableDetails({ table, date: selectedDate, slotId: table.slotId, customTime: selectedCustom });
            }
            return;
          }
          if (table.bookingType === 'maintenance') {
            toast.error(`${table.name} is currently under maintenance`);
            return;
          }
          if (shouldShowTableBookings(table)) {
            setTableDetails({
              table,
              date: selectedDate,
              slotId: table.slotId,
            });
            return;
          }
          if (table.isBookable === false) {
            toast.error('Assign an active pricing plan in Manage Table before booking.');
            return;
          }
          setBookingTable({ table, date: selectedDate, slotId: table.slotId });
        }}
      />

      {tableDetails && (
        <TableBookingDetailsModal
          selection={tableDetails}
          slot={slots.find(({ id }) => id === tableDetails.slotId)}
          onClose={() => setTableDetails(undefined)}
          onOpenBooking={() => {
            setBookingTable(tableDetails);
            setTableDetails(undefined);
          }}
        />
      )}

      {bookingTable && (
        <BookingFlowModal
          open
          onClose={() => setBookingTable(undefined)}
          preferredTable={bookingTable.table.id}
          initialDate={bookingTable.date}
          initialSlot={bookingTable.slotId}
          initialFlow={
            bookingTable.table.bookingType === 'open'
              ? 'open_join'
              : bookingTable.table.isVip
                ? 'private'
                : 'open_host'
          }
          initialFormat={bookingTable.table.format}
          initialSkillLevel={bookingTable.table.skillLevel}
        />
      )}
      <TableActions workspace={workspace} />
    </div>
  );
}
