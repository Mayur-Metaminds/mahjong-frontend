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
import { CinemaSeatMap, useTablesMap } from '@/modules/tables';
import {
  shouldShowTableBookings,
  type PlayingAreaId,
} from '@/utils/data/tables/inventory/tablesInventory';

export default function TablesMapScreen() {
  const [chosenDate, setSelectedDate] = useState<string>();
  const [bookingTable, setBookingTable] = useState<TableBookingSelection>();
  const [tableDetails, setTableDetails] = useState<TableBookingSelection>();
  const workspace = useTablesMap(chosenDate);
  const selectedDate = workspace.date;
  const {
    slots,
    areas,
    selectedSlotId,
    selectedArea,
    visibleTables,
    stats,
    setSlot,
    setArea,
  } = workspace;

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
          onChange={setSelectedDate}
        />
        {slots.map((slot) => (
          <button
            key={slot.id}
            type="button"
            title={slot.label}
            onClick={() => setSlot(slot.id)}
            className={`cursor-pointer rounded-[var(--radius-md)] border px-3 py-1.5 text-xs font-medium transition-colors ${
              selectedSlotId === slot.id
                ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                : 'border-[var(--border-default)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {`${slot.label} (${formatTime(slot.start)} – ${formatTime(slot.end)})`}
          </button>
        ))}
      </div>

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
