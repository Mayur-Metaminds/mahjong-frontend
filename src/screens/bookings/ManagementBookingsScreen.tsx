import { formatTime } from '@/lib/formatTime';
import { Users } from 'lucide-react';
import { useStoreFeatures } from '@/modules/session/useStoreFeatures';
import { useStorePath } from '@/modules/session/storePath';
import { SeeBillLink } from '@/modules/bills/SeeBillLink';
import { getTableHoldLabel, shouldShowTableBookings } from '@/utils/data/tables/inventory/tablesInventory';
import { TableBookingDetailsModal } from '@/modules/bookings/components/TableBookingDetailsModal';
import { useTenantAccess } from '@/modules/access/hooks/useTenantAccess';
import { TableActions } from '@/modules/tables/components/TableActions';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Copy, Edit2, Plus, UserPlus, UtensilsCrossed, Check, Download } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  DataTable,
  DateTimeButton,
  Dropdown,
  PageHeader,
  Tabs,
  type DataTableColumn,
} from '@/components';
import {
  BookingFlowModal,
  RecordPaymentModal,
  useBookings,
} from '@/modules/bookings';
import { useCustomDaySlots } from '@/modules/bookings/hooks/useCustomDaySlots';
import { quickFloorSearch, readQuickFloorSearch } from '@/modules/bookings/quickFloor';
import { FoodOrderPosModal } from '@/modules/food';
import FoodOrdersScreen from '@/screens/food/FoodOrdersScreen';
import { useTablesMap } from '@/modules/tables';
import type { BookingRecord } from '@/utils/data/bookings/list/bookingsData';
import type { ParlorTable } from '@/utils/data/tables/inventory/tablesInventory';
import { Select } from '@/modules/tables/components/ui/Select';

export default function ManagementBookingsScreen() {
  const navigate = useNavigate();
  const path = useStorePath();
  const access = useTenantAccess();
  const [paymentTarget, setPaymentTarget] = useState<BookingRecord | null>(
    null,
  );
  const foodEnabled = useStoreFeatures().enabled('food_pos_enabled');
  const canReadFood = foodEnabled && access.allows('read', 'FoodOrder', 'store');
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab');
  const activeTab =
    tab === 'all' ||
    tab === 'open' ||
    tab === 'waitlist' ||
    (tab === 'food' && canReadFood)
      ? tab
      : 'tables';
  const [foodOrderOpen, setFoodOrderOpen] = useState(false);
  //
  const [foodOrderTable, setFoodOrderTable] =
  useState<ParlorTable | null>(null);
  const [groupBookingOpen, setGroupBookingOpen] = useState(false);

  // const {
  //   records,
  //   formats,
  //   levels,
  //   pagination,
  //   openTables,
  //   waitlist,
  //   filterFormat,
  //   filterSkill,
  //   modalOpen,
  //   openModal,
  //   openModalForTable,
  //   tableDetails,
  //   closeTableDetails,
  //   showBookingForm,
  //   closeModal,
  //   setFormat,
  //   setSkill,
  //   preferredBooking,
  //   reserveOpenSeat,
  //   recordPayment,
  //   busy,
  //   joinWaitlist,
  // } = useBookings({ view: activeTab === 'open' ? 'table' : undefined,
  //    fromDate: selectedDate,
  // toDate: selectedDate,
  //  });

  // console.log('BOOKING RECORDS:', records);

  const { date: chosenFloorDate, slotId: floorSlotChoice, customTime: floorCustomSlot, tableId: focusedTableId } =
    readQuickFloorSearch(searchParams);
  const workspace = useTablesMap(
    chosenFloorDate,
    floorSlotChoice,
    true,
    floorCustomSlot,
  );
  const floorDate = workspace.date;
  const floorSlotId = workspace.selectedSlotId;
  const [showAllCustomTables, setShowAllCustomTables] = useState(false);
  const exactBookings = new Map(workspace.availability.map(({ id, session }) => [id, session?.bookingId]));
  const floorTables = workspace.switching
    ? []
    : floorCustomSlot && !showAllCustomTables
      ? workspace.visibleTables.filter((table) => table.id === focusedTableId || exactBookings.get(table.id) || getTableHoldLabel(table))
      : workspace.visibleTables;
  useEffect(() => {
    if (focusedTableId) document.getElementById('quick-floor')?.scrollIntoView({ block: 'start' });
  }, [focusedTableId]);
  const { slots } = workspace;
  const savedCustomSlots = useCustomDaySlots(floorDate);
  const floorCustomKey = floorCustomSlot
    ? `${floorCustomSlot.customStartTime}-${floorCustomSlot.customEndTime}`
    : undefined;
  const floorCustomSlots = floorCustomSlot && floorCustomKey && !savedCustomSlots.some(({ key }) => key === floorCustomKey)
    ? [...savedCustomSlots, { ...floorCustomSlot, key: floorCustomKey }]
    : savedCustomSlots;
  const [chosenDate, setSelectedDate] = useState<string>();
  // const [tableSlotChoice, setTableSlotId] = useState('');
  const [tableSlotChoice, setTableSlotId] = useState('all');
  const available = useTablesMap(chosenDate, tableSlotChoice);

  const [tableTypeFilter, setTableTypeFilter] = useState<
    'All' | 'Normal' | 'VIP'
  >('All');

  const selectedDate = available.date;

   const {
    records,
    formats,
    levels,
    pagination,
    openTables,
    waitlist,
    filterFormat,
    filterSkill,
    modalOpen,
    openModal,
    openModalForTable,
    tableDetails,
    closeTableDetails,
    showBookingForm,
    closeModal,
    setFormat,
    setSkill,
    preferredBooking,
    reserveOpenSeat,
    recordPayment,
    busy,
    exportBookingsCsv,
    joinWaitlist,
  } = useBookings({ view: activeTab === 'open' ? 'table' : undefined,
     fromDate: selectedDate,
    toDate: selectedDate,
    slotId: tableSlotChoice === 'all' ? undefined : tableSlotChoice,
    tableType: tableTypeFilter === 'All' ? undefined : tableTypeFilter,


   });
  const tableSlotId =
    tableSlotChoice === 'all' ? 'all' : available.selectedSlotId;
  const availableSectionTables = available.visibleTables;
  // const [tableTypeFilter, setTableTypeFilter] = useState<
  //   'All' | 'Normal' | 'VIP'
  // >('All');
  const [openCloseFilter, setOpenCloseFilter] = useState<
    'All' | 'Free' | 'Open' | 'Private'
  >('All');

  const columns: DataTableColumn<(typeof records)[number]>[] = [
    {
      key: 'ref',
      header: 'Ref',
      sticky: 'left',
      sortValue: (r) => r.ref,
      render: (r) => <span className="typo-mono font-medium">{r.ref}</span>,
    },
    {
      key: 'host',
      header: 'Player / Host',
      sortValue: (r) => r.hostName,
      render: (r) => {
        return (
          <div>
            <p className="font-medium">{r.hostName}</p>
            <p className="typo-caption">
              {r.group ? 'Group Booking' : r.flow === 'private' ? 'Private Table' : 'Open Table'} •{' '}
              {r.tableName}
            </p>
          </div>
        );
      },
    },
    {
      key: 'format',
      header: 'Format & Skill',
      render: (r) => (
        <div className="flex flex-wrap gap-1.5">
          <Badge tone="accent">{r.format}</Badge>
          <Badge tone="neutral">{r.skill}</Badge>
        </div>
      ),
    },
    {
  key: 'slot',
  header: 'Time Slot',
  render: (r) => {
    const rowSlot = slots.find((s) => s.label === r.slotLabel);

    return (
      <div className="flex flex-col gap-0.5">
        <span className="text-xs font-medium">{r.slotLabel}</span>
        {rowSlot && (
          <span className="typo-caption">
            {formatTime(rowSlot.start)} – {formatTime(rowSlot.end)}
          </span>
        )}
      </div>
    );
  },
},
    {
      key: 'seats',
      header: 'Seats',
      render: (r) => (
        <Badge tone="success">
          {r.seatsBooked}
        </Badge>
      ),
    },
    {
      key: 'payment',
      header: 'Payment',
      render: (r) => (
        <Badge
          tone={
            r.paymentStatus === 'Successful' || r.paymentStatus === 'Refunded'
              ? 'success'
              : r.paymentStatus === 'Pending' ||
                  r.paymentStatus === 'Partially paid' ||
                  r.paymentStatus === 'Refund pending'
                ? 'warning'
                : 'danger'
          }
        >
          {r.paymentAmountLabel} • {r.paymentStatus}
        </Badge>
      ),
    },
    {
  key: 'slotDate',
  header: 'Booking Date',
  render: (booking) => (
    <span className="whitespace-nowrap text-xs font-medium">
      {booking.slotDate
        ? new Intl.DateTimeFormat('en-IN', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            timeZone: 'UTC',
          }).format(new Date(`${booking.slotDate}T00:00:00`))
          .replace(/\//g, '-')

        : '—'}
    </span>
  ),
},
    {
      key: 'actions',
      header: 'Actions',
      sticky: 'right',
      render: (r) => (
        <div
          className="flex items-center gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            size="sm"
            variant="secondary"
            onClick={() => navigate(path(`management/bookings/${r.id}`))}
          >
            <Edit2 className="h-3.5 w-3.5" />
            Edit
          </Button>
          {r.status !== 'Held' && r.status !== 'Waitlisted' && <SeeBillLink bookingId={r.id} />}
          {r.whatsappInviteUrl && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                navigator.clipboard?.writeText(r.whatsappInviteUrl ?? '');
                toast.success('WhatsApp invite link copied!');
              }}
            >
              <Copy className="h-3.5 w-3.5" />
              Invite Link
            </Button>
          )}
        </div>
      ),
    },
  ];


  return (
    <div className="space-y-6">
      <PageHeader
        title="Table Bookings & Matchmaking"
        subtitle="Book private tables, host open tables, join existing seats, or manage waitlists."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {foodEnabled && (
              <Button variant="secondary" onClick={() => setFoodOrderOpen(true)}>
                <UtensilsCrossed className="h-4 w-4" />
                Food Order
              </Button>
            )}
            <Button onClick={openModal}>
              <Plus className="h-4 w-4" />
              New Booking
            </Button>
            <Button type="button" variant="secondary" onClick={() => setGroupBookingOpen(true)}>
              <Users className="h-4 w-4" aria-hidden="true" />
              Group Booking
            </Button>
          </div>
        }
      />

      {/* Staff Quick Floor View — Date + Slot + All 10 Tables at Once */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-row gap-5">
            <h2 id="quick-floor" className="typo-h3 scroll-mt-4">Quick Floor View</h2>
             <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
    <div className="flex items-center gap-1.5">
      <span className="h-3 w-3 rounded-sm bg-[var(--color-success)]" />
      <span>Available</span>
    </div>

    <div className="flex items-center gap-1.5">
      <span className="h-3 w-3 rounded-sm bg-[var(--color-danger-bg)]" />
      <span>Booked</span>
    </div>

    {/* <div className="flex items-center gap-1.5">
      <span className="h-3 w-3 rounded-sm bg-[var(--color-warning)]" />
      <span>Held</span>
    </div>

    <div className="flex items-center gap-1.5">
      <span className="h-3 w-3 rounded-sm bg-[var(--text-muted)]" />
      <span>Blocked</span>
    </div> */}

    <div className="flex items-center gap-1.5">
      <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[var(--bg-surface)] text-[var(--color-success)] shadow-sm ring-1 ring-[var(--color-success)]/40">
        <Check size={9} strokeWidth={3} />
      </span>
      <span>Payment Successful</span>
    </div>
    {/* <div className="flex items-center gap-1.5">
      <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[var(--bg-surface)] text-amber-500 shadow-sm ring-1 ring-amber-500/50">
        <Check size={9} strokeWidth={3} />
      </span>
      <span>Membership</span>
    </div> */}
  </div>
  </div>
            <p className="typo-caption">
              Filter by date and time slot — click any table to allot or
              block.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <DateTimeButton
              mode="date"
              size="sm"
              color="primary"
              value={floorDate}
              onChange={(nextDate) => {
                setSearchParams(quickFloorSearch(searchParams, { date: nextDate }), { replace: true });
              }}
            />
            {slots.map((slot) => (
              <button
                key={slot.id}
                type="button"
                onClick={() => {
                  setSearchParams(quickFloorSearch(searchParams, { date: floorDate, slotId: slot.id }), { replace: true });
                }}
                className={`cursor-pointer rounded-[var(--radius-md)] border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  !floorCustomKey && floorSlotId === slot.id
                    ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                    : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {slot.label} ({formatTime(slot.start)}–{formatTime(slot.end)})
              </button>
            ))}
            {floorCustomSlots.map((slot) => (
              <button
                key={slot.key}
                type="button"
                onClick={() => {
                  setShowAllCustomTables(false);
                  const { customStartTime, customEndTime } = slot;
                  setSearchParams(quickFloorSearch(searchParams, {
                    date: floorDate,
                    customTime: { customStartTime, customEndTime },
                  }), { replace: true });
                }}
                className={`cursor-pointer rounded-[var(--radius-md)] border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  floorCustomKey === slot.key
                    ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                    : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Custom ({formatTime(slot.customStartTime)}–{formatTime(slot.customEndTime)})
              </button>
            ))}
          </div>
        </div>

        {/* {floorCustomSlot && (
          <label className="flex items-center gap-2 text-sm">
            Show
            <select value={showAllCustomTables ? 'all' : 'booked'} onChange={(event) => setShowAllCustomTables(event.target.value === 'all')}>
              <option value="booked">Booked or held tables</option>
              <option value="all">All tables</option>
            </select>
          </label>
        )} */}
        {floorCustomSlot && (
  <label className="flex items-center gap-2 text-sm">
    Show
    <Select
      ariaLabel="Show tables"
      textSize='xs'
      value={showAllCustomTables ? 'all' : 'booked'}
      onChange={(value) => setShowAllCustomTables(value === 'all')}
      options={[
        { value: 'booked', label: 'Booked or held tables' },
        { value: 'all', label: 'All tables' },
      ]}
      className="w-auto max-w-[200px] !text-xs font-medium"
    />
  </label>
)}

        {workspace.error ? (
          <p role="alert" className="text-sm">
            {(workspace.availabilityError as { message?: string } | undefined)?.message ?? 'Could not load the floor.'}
          </p>
        ) : workspace.loading && !floorTables.length ? (
          <p role="status" className="typo-caption">Loading tables…</p>
        ) : !floorTables.length ? (
          <p className="typo-caption">No tables to show for this date and time.</p>
        ) : null}

        {(() => {
          const isVipTable = (t: (typeof floorTables)[number]) =>
            workspace.areas.some(
              (area) => area.id === t.areaId && area.isPrivateLounge,
            ) ||
            t.areaId === 'vip-suite' ||
            t.name.toLowerCase().includes('vip');
          const vipTables = floorTables.filter(isVipTable);
          const normalTables = floorTables.filter((t) => !isVipTable(t));

          const renderMiniFloorTable = (
            table: (typeof floorTables)[number],
            isVip: boolean,
          ) => {
            const holdLabel = getTableHoldLabel(table);
            const freeCount = table.seats.filter(
              (s) => s.status === 'free',
            ).length;
            const seatByWind = (wind: 'North' | 'South' | 'West' | 'East') =>
              table.seats.find((s) => s.wind === wind);
            const chairClass = (status?: string) =>
              status === 'free'
                ? 'border-[var(--color-success)] bg-[var(--color-success-soft)] text-[var(--color-success)]'
                : status === 'held'
                  ? 'border-[var(--color-warning)] bg-[var(--color-warning-soft)] text-[var(--color-warning)]'
                  : status === 'booked'
                    ? 'border-[var(--color-primary)] bg-[var(--color-danger-bg)] text-[var(--color-primary)]'
                    : 'border-[var(--border-strong)] bg-[var(--bg-muted)] text-[var(--text-muted)]';

            const north = seatByWind('North');
            const south = seatByWind('South');
            const west = seatByWind('West');
            const east = seatByWind('East');

            const renderSeat = (
  seat: (typeof table.seats)[number] | undefined,
  direction: 'North' | 'South' | 'West' | 'East',
) => {
  const hasPlayer = seat?.status === 'booked' && seat.playerName;

  const positionClass = {
    North: 'top-0 left-1/2 -translate-x-1/2',
    South: 'bottom-0 left-1/2 -translate-x-1/2',
    West: 'left-0 top-1/2 -translate-y-1/2',
    East: 'right-0 top-1/2 -translate-y-1/2',
  }[direction];

  return (
    <div
      title={
        hasPlayer
          ? `${seat.playerName} • ${seat.playerSkill ?? table.skillLevel ?? 'Skill not specified'}`
          : `${direction}: ${seat?.status ?? 'Unknown'}`
      }
      // className={`absolute ${positionClass} z-10 flex h-8 w-12 flex-col items-center justify-center rounded-[4px] border text-center ${chairClass(seat?.status)}`}
      className={`absolute ${positionClass} z-10 flex h-8 w-12 flex-col items-center justify-center rounded-[4px] border text-center transition-colors duration-400 ease-in-out ${chairClass(seat?.status)}`}
    >
      {hasPlayer ? (
        <>
          <span className="w-full truncate px-0.5 text-[8px] font-bold leading-tight">
            {seat.playerName}
          </span>
          <span className="w-full truncate px-0.5 text-[8px] leading-tight">
            {seat.playerSkill ?? table.skillLevel ?? '—'}
          </span>
        </>
      ) : (
        <span className="text-[9px] font-bold">
          {direction[0]}
        </span>
      )}

        {seat && (seat.paymentSuccessful || seat.membershipApplied) && (
          <span
            title={
              seat.membershipApplied
                ? 'Membership (₹0)'
                : 'Payment Successful'
            }
            className={`absolute -right-1.5 -top-1.5 z-20 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[var(--bg-surface)] shadow-sm ring-1 ${
              seat.membershipApplied
                ? 'text-amber-500 ring-amber-500/50'
                : 'text-[var(--color-success)] ring-[var(--color-success)]/40'
            }`}
          >
            <Check size={9} strokeWidth={3} />
          </span>
        )}
    </div>
  );
};

            return (
              <button
                key={table.id}
                type="button"
                onClick={() => {
                  if (table.tableHolds?.length) return workspace.toggleMaintenance(table.id);
                  if (!floorCustomSlot) return openModalForTable(table, floorDate, floorSlotId);
                  if (!workspace.switching && exactBookings.get(table.id) && workspace.canReadBooking) {
                    openModalForTable(table, floorDate, floorSlotId, floorCustomSlot);
                  }
                }}
                className={`group cursor-pointer rounded-[var(--radius-md)] border p-2.5 text-left transition-all duration-300 ${
                  holdLabel
                    ? 'border-[var(--color-warning)]/50 bg-[var(--color-warning-soft)]/55 hover:border-[var(--color-warning)]'
                    : isVip
                    ? 'border-[var(--color-accent)]/50 bg-[var(--color-accent-soft)]/30 hover:border-[var(--color-accent)]'
                    : 'border-[var(--border-default)] bg-[var(--bg-surface)] hover:border-[var(--color-primary)]'
                } ${table.id === focusedTableId ? 'ring-2 ring-[var(--color-primary)]' : ''}`}
              >
                {table.customBookingTime && <p className="typo-caption">Blocked by Custom Booking ({table.customBookingTime})</p>}
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                    {table.name}
                  </span>
                  <span
                    className={`text-[10px] font-medium ${
                      holdLabel
                        ? 'text-[var(--color-warning)]'
                        : table.bookingType === 'maintenance'
                        ? 'text-[var(--color-danger)]'
                        : isVip
                          ? 'text-[var(--color-accent)]'
                          : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {holdLabel ?? (table.bookingType === 'maintenance'
                      ? 'Maint'
                      : `${freeCount}/${table.seats.length}`)}
                  </span>
                </div>

                <p className="mt-0.5 truncate text-[10px] text-[var(--text-secondary)]">
                  {table.maintenanceReason ?? (table.bookingType === 'maintenance'
                    ? 'Maintenance'
                    : freeCount === 4
                      ? 'Open • Any Format'
                      : `${table.format} • ${table.skillLevel ?? 'Intermediate'}`)}
                </p>

                {/* Top-down 4-seat floor-plan visual (symmetrical 96x96 geometry) */}
                <div className="relative mx-auto mt-2 flex h-34 w-34 items-center justify-center">
                  {/* Top / North Chair */}
                  <div
                    title={`North: ${north?.playerName ?? north?.status ?? ''}`}
                      className="absolute top-2 "

                    // className={`absolute top-0.5 left-1/2 flex h-4 w-7 -translate-x-1/2 items-center justify-center rounded-t-[4px] rounded-b-[2px] border text-[9px] font-bold ${chairClass(north?.status)}`}
                  >
                    {/* N */}
                    {renderSeat(north, 'North')}
                  </div>
                  {/* Bottom / South Chair */}
                  <div
                    title={`South: ${south?.playerName ?? south?.status ?? ''}`}
                    className="absolute bottom-2"
                    // className={`absolute bottom-0.5 left-1/2 flex h-4 w-7 -translate-x-1/2 items-center justify-center rounded-b-[4px] rounded-t-[2px] border text-[9px] font-bold ${chairClass(south?.status)}`}
                  >
                    {/* S */}
                    {renderSeat(south, 'South')}

                  </div>
                  {/* Left / West Chair */}
                  <div
                    title={`West: ${west?.playerName ?? west?.status ?? ''}`}
                      className="absolute -left-2 top-1/2 -translate-y-1/2"

                    // className={`absolute left-0.5 top-1/2 flex h-7 w-4 -translate-y-1/2 items-center justify-center rounded-l-[4px] rounded-r-[2px] border text-[9px] font-bold ${chairClass(west?.status)}`}
                  >
                    {/* W */}
                    {renderSeat(west, 'West')}

                  </div>
                  {/* Right / East Chair */}
                  <div
                    title={`East: ${east?.playerName ?? east?.status ?? ''}`}
  className="absolute -right-2 top-1/2 -translate-y-1/2"
                    // className={`absolute right-0.5 top-1/2 flex h-7 w-4 -translate-y-1/2 items-center justify-center rounded-r-[4px] rounded-l-[2px] border text-[9px] font-bold ${chairClass(east?.status)}`}
                  >
                    {/* E */}
                    {renderSeat(east, 'East')}
                  </div>

                  {/* Center Table Shape (Rounded Square for Normal, Diamond for VIP) */}
                  <div
                    className={`flex items-center justify-center rounded-[var(--radius-sm)] border-2 text-[9px] font-bold transition-transform group-hover:scale-105 ${
                      isVip
                        ? 'h-9 w-9 rotate-45 border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                        : 'h-11 w-11 border-[var(--border-strong)] bg-[var(--bg-muted)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <span className={isVip ? '-rotate-45' : ''}>
                      {/* {isVip ? 'VIP' : table.name.replace('Table ', 'T')} */}
                      {table.sku}
                    </span>
                  </div>
                </div>
              </button>
            );
          };

          return (

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="space-y-2 lg:col-span-7">
                <p className="typo-label text-[var(--text-secondary)]">
                  {normalTables[0]?.areaName ?? 'Main Hall'} ({normalTables.length})
                </p>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {normalTables.map((t) => renderMiniFloorTable(t, false))}
                </div>
              </div>

              <div className="space-y-2 lg:col-span-5">
                <p className="typo-label text-[var(--color-accent)]">
                  {vipTables[0]?.areaName ?? 'VIP Suite'} ({vipTables.length} • Full Table Only)
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {vipTables.map((t) => renderMiniFloorTable(t, true))}
                </div>
              </div>
            </div>
          );
        })()}
      </Card>

      {/* Below Filter Bar (Isolated for Available Tables & Bookings) */}
      {activeTab !== 'food' && (
        <div className="flex flex-wrap items-center gap-2.5">
          <DateTimeButton
            mode="date"
            size="sm"
            value={selectedDate}
            onChange={setSelectedDate}
          />
          <Dropdown
            size="sm"
            value={tableSlotId}
            onChange={setTableSlotId}
            options={[
              { label: 'All Time Slots', value: 'all' },
              ...slots.map((s) => ({ label: s.label, value: s.id })),
            ]}
          />
          <Dropdown
            size="sm"
            value={tableTypeFilter}
            onChange={(v) => setTableTypeFilter(v as 'All' | 'Normal' | 'VIP')}
            options={[
              { label: 'All Table Types', value: 'All' },
              { label: 'Normal Tables', value: 'Normal' },
              { label: 'VIP Tables', value: 'VIP' },
            ]}
          />
          <Dropdown
            size="sm"
            value={openCloseFilter}
            onChange={(v) =>
              setOpenCloseFilter(v as 'All' | 'Free' | 'Open' | 'Private')
            }
            options={[
              { label: 'All Statuses', value: 'All' },
              { label: 'Free (4/4)', value: 'Free' },
              { label: 'Open (Joinable)', value: 'Open' },
              { label: 'Private / Closed', value: 'Private' },
            ]}
          />
          <Dropdown
            size="sm"
            color="primary"
            value={filterFormat}
            onChange={(v) => setFormat(v)}
            options={[
              { label: 'All Formats', value: 'All' },
              ...formats.map(({ name }) => ({ label: name, value: name })),
            ]}
          />
          <Dropdown
            size="sm"
            color="accent"
            value={filterSkill}
            onChange={(v) => setSkill(v)}
            options={[
              { label: 'All Skill Levels', value: 'All' },
              ...levels.map(({ name }) => ({ label: name, value: name })),
            ]}
          />
        </div>
      )}

      <Tabs
        value={activeTab}
        onChange={(value) => {
          const next = new URLSearchParams(searchParams);
          if (value === 'tables') next.delete('tab');
          else next.set('tab', value);
          setSearchParams(next, { replace: true });
        }}
        options={[
          {
            id: 'tables',
            label: 'Available Tables',
            badge: availableSectionTables.filter(
              (t) =>
                t.bookingType !== 'maintenance' &&
                t.seats.some((s) => s.status === 'free'),
            ).length,
          },
          { id: 'all', label: 'All Bookings', badge: records.length },
          {
            id: 'open',
            label: 'Join Open Tables',
            badge: openTables.length,
          },
          { id: 'waitlist', label: 'Waitlist', badge: waitlist.length },
          ...(canReadFood ? [{ id: 'food', label: 'Food Orders' }] : []),
        ]}
      />

      {activeTab === 'food' && canReadFood && <FoodOrdersScreen embedded />}

      {activeTab === 'tables' &&
        (() => {
          const prioritizedTables = [...availableSectionTables]
            .filter((t) => {
              const isVip =
                t.isVip ??
                (t.areaId === 'vip-suite' ||
                  t.name.toLowerCase().includes('vip'));
              const freeCount = t.seats.filter(
                (s) => s.status === 'free',
              ).length;
              if (tableTypeFilter === 'VIP' && !isVip) return false;
              if (tableTypeFilter === 'Normal' && isVip) return false;
              if (openCloseFilter === 'Free' && freeCount !== 4) return false;
              if (
                openCloseFilter === 'Open' &&
                !(t.bookingType === 'open' && freeCount > 0)
              ) {
                return false;
              }
              if (
                openCloseFilter === 'Private' &&
                t.bookingType !== 'private'
              ) {
                return false;
              }
              if (
                filterFormat !== 'All' &&
                freeCount < 4 &&
                t.format !== filterFormat
              ) {
                return false;
              }
              if (
                filterSkill !== 'All' &&
                freeCount < 4 &&
                (t.skillLevel ?? 'Intermediate') !== filterSkill
              ) {
                return false;
              }
              return true;
            })
            .sort((a, b) => {
              const aMaint = a.bookingType === 'maintenance' ? -1 : 0;
              const bMaint = b.bookingType === 'maintenance' ? -1 : 0;
              if (aMaint !== bMaint) return bMaint - aMaint;
              const aFree = a.seats.filter((s) => s.status === 'free').length;
              const bFree = b.seats.filter((s) => s.status === 'free').length;
              return bFree - aFree;
            });

          const tableRowColumns: DataTableColumn<
            (typeof prioritizedTables)[number]
          >[] = [
            {
              key: 'table',
              header: 'Seats & Table',
              sticky: 'left',
              sortValue: (t) => t.name,
              render: (t) => {
                const isVip =
                  t.isVip ??
                  (t.areaId === 'vip-suite' ||
                    t.name.toLowerCase().includes('vip'));
                const freeCount = t.seats.filter(
                  (s) => s.status === 'free',
                ).length;
                return (
                  <div className="flex items-center gap-3">
                    <div
                      className="flex items-center gap-1"
                      title="4 Seats (E, S, W, N)"
                    >
                      {t.seats.map((seat) => (
                        <span
                          key={seat.id}
                          title={`${seat.wind}: ${seat.playerName ?? seat.status}`}
                          className={`h-2.5 w-2.5 rounded-full ${
                            seat.status === 'free'
                              ? 'bg-[var(--color-success)]'
                              : seat.status === 'held'
                                ? 'bg-[var(--color-warning)]'
                                : seat.status === 'booked'
                                  ? 'bg-[var(--color-danger-bg)]'
                                  : 'bg-[var(--text-muted)]'
                          }`}
                        />
                      ))}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        {/* <span className="font-semibold">{t.name}</span> */}
                        <span className="font-semibold">{t.sku}</span>
                        {isVip && <Badge tone="accent">VIP</Badge>}
                      </div>
                      <p className="typo-caption">
                        {isVip ? 'VIP Suite' : 'Main Hall'} • {freeCount}/4 Free
                      </p>
                    </div>
                  </div>
                );
              },
            },
            {
              key: 'dateSlot',
              header: 'Date & Slot',
              render: (t) => {
                const rowSlot = slots.find((s) => s.id === t.slotId);
                return (
                  <div className="text-xs">
                    <p className="font-medium">{selectedDate}</p>
                    <p className="typo-caption">
                      {rowSlot ? `${rowSlot.start}–${rowSlot.end}` : t.slotId}
                    </p>
                  </div>
                );
              },
            },
            {
              key: 'gameDifficulty',
              header: 'Game Type & Difficulty',
              render: (t) => {
                const freeCount = t.seats.filter(
                  (s) => s.status === 'free',
                ).length;
                const isMaint = t.bookingType === 'maintenance';
                return isMaint ? (
                  <Badge tone="danger">Maintenance</Badge>
                ) : freeCount === 4 ? (
                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone="success">Any Format</Badge>
                    <Badge tone="neutral">Any Difficulty</Badge>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone="accent">{t.format}</Badge>
                    <Badge tone="neutral">
                      {t.skillLevel ?? 'Intermediate'}
                    </Badge>
                  </div>
                );
              },
            },
            {
              key: 'status',
              header: 'Open / Closed',
              render: (t) => {
                const freeCount = t.seats.filter(
                  (s) => s.status === 'free',
                ).length;
                const holdLabel = getTableHoldLabel(t);
                const isMaint = t.bookingType === 'maintenance';
                return holdLabel ? (
                  <Badge tone="warning">{holdLabel}</Badge>
                ) : t.customBookingTime ? (
                  <Badge tone="warning">Blocked by Custom Booking ({t.customBookingTime})</Badge>
                ) : isMaint ? (
                  <Badge tone="danger">Blocked</Badge>
                ) : freeCount === 4 ? (
                  <Badge tone="success">Free</Badge>
                ) : t.bookingType === 'open' ? (
                  <Badge tone="info">Open</Badge>
                ) : (
                  <Badge tone="primary">Private</Badge>
                );
              },
            },
            {
              key: 'action',
              header: 'Action',
              sticky: 'right',
              render: (t) => {
                const freeCount = t.seats.filter(
                  (s) => s.status === 'free',
                ).length;
                const isMaint = t.bookingType === 'maintenance';
                const showsDetails = shouldShowTableBookings(t);
                return (
                  <Button
                    size="sm"
                    variant={
                      freeCount > 0 && !isMaint && !showsDetails
                        ? 'primary'
                        : 'secondary'
                    }
                    onClick={() => t.tableHolds?.length ? available.toggleMaintenance(t.id) : openModalForTable(t, selectedDate, t.slotId)}
                  >
                    {t.tableHolds?.length
                      ? 'Manage hold'
                      : isMaint
                      ? 'Manage'
                      : showsDetails
                        ? 'View'
                        : freeCount === t.seats.length
                          ? 'Book'
                          : 'Join'}
                  </Button>
                );
              },
            },
          ];


          return (

              <DataTable
    columns={tableRowColumns}
    data={prioritizedTables}
    rowKey={(t) => `${t.id}:${t.slotId}`}
    rowClassName={(table) => getTableHoldLabel(table) ? '[&>td]:bg-[var(--color-warning-soft)]!' : ''}
    stickyHeader
    pageSize={10}
    searchPlaceholder="Search table name or format..."
    searchKeys={['name', 'areaName', 'format']}
    toolbarRight={
      <div className="flex flex-wrap items-center gap-4 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-[var(--color-success)]" />
          <span className="text-[var(--text-secondary)]">Available</span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-[var(--color-danger-bg)]" />
          <span className="text-[var(--text-secondary)]">Booked</span>
        </div>
      </div>
    }
  />
          );
        })()}

      {activeTab === 'all' && (
        <DataTable
          columns={columns}
          data={records}
          rowKey={(r) => r.id}
          stickyHeader
          highlightRow={(r) =>
            r.status !== 'Cancelled' &&
            ['Pending', 'Partially paid'].includes(r.paymentStatus)
          }
          rowClassName={(r) =>
            r.status === 'Held'
              ? '[&>td]:bg-[var(--color-warning-soft)]!'
              : r.status === 'Cancelled'
              ? 'bg-[var(--color-danger-soft)]/30 opacity-75'
              : ''
          }
          onRowClick={(r) => setPaymentTarget(r)}
          pageSize={10}
          serverPagination={pagination}
          searchPlaceholder="Search booking ref, host, or table..."
          searchKeys={['ref', 'hostName', 'tableName']}
            toolbarRight={
    // <Button size="sm" variant="secondary" className='' onClick={exportBookingsCsv}>
    //   Export CSV
    // </Button>
    <Button
                  size="sm"
                  variant="secondary"
                  onClick={exportBookingsCsv}
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </Button>
  }
        />
      )}

      {activeTab === 'open' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {openTables.map((game) => {
            const left = game.maxSeats - game.seatsBooked;
            return (
              <Card key={game.id} className="space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="typo-h3">
                      {game.format} • {game.tableName}
                    </h3>
                    <p className="typo-caption mt-0.5">
                      Hosted by {game.hostName} • {game.slotLabel}
                    </p>
                  </div>
                  <Badge tone="success">{left} seat(s) left</Badge>
                </div>
                <div className="flex items-center justify-between pt-2">
                  <Badge tone="neutral">{game.skill}</Badge>
                  <Button
                    size="sm"
                    disabled={left === 0}
                    onClick={() => reserveOpenSeat(game.id, 1)}
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Reserve 1 Seat
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {activeTab === 'waitlist' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                joinWaitlist({
                  playerName: 'Walk-in Waitlist',
                  slotLabel: 'Evening (16:00 – 19:00)',
                  format: 'Hong Kong',
                  skill: 'Intermediate',
                  seatsNeeded: 2,
                })
              }
            >
              + Add Waitlist Request
            </Button>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {waitlist.map((w) => (
              <Card key={w.id} className="flex items-center justify-between">
                <div>
                  <p className="font-medium">{w.playerName}</p>
                  <p className="typo-caption">
                    {w.format} • {w.skill} • {w.slotLabel}
                  </p>
                </div>
                <Badge tone="warning">{w.seatsNeeded} seats</Badge>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* {foodEnabled && (
        <FoodOrderPosModal
          open={foodOrderOpen}
          onClose={() => setFoodOrderOpen(false)}
          date={selectedDate}
    slotId={tableSlotId}
        />
      )} */}

      {foodEnabled && (
  <FoodOrderPosModal
    open={foodOrderOpen}
    onClose={() => {
      setFoodOrderOpen(false);
      setFoodOrderTable(null);
    }}
    date={selectedDate}
    slotId={tableSlotId}
    defaultTableId={foodOrderTable?.id}
  />
)}

      <RecordPaymentModal
        key={paymentTarget?.id}
        management
        booking={records.find(({ id }) => id === paymentTarget?.id) ?? null}
        busy={busy}
        onClose={() => setPaymentTarget(null)}
        onConfirm={(input) => recordPayment({ ...input, skipConfirm: true })}
      />

      {/* {tableDetails && (
        <TableBookingDetailsModal
          selection={tableDetails}
          slot={slots.find(({ id }) => id === tableDetails.slotId)}
          onClose={closeTableDetails}
          onOpenBooking={() => showBookingForm(tableDetails)}
        />
      )} */}

      {tableDetails && (
  <TableBookingDetailsModal
    selection={tableDetails}
    slot={slots.find(({ id }) => id === tableDetails.slotId)}
    onClose={closeTableDetails}
    onOpenBooking={() => showBookingForm(tableDetails)}
    onOpenFoodOrder={(table) => {
      setFoodOrderTable(table);
      setFoodOrderOpen(true);
      closeTableDetails();
    }}
  />
)}

      {groupBookingOpen && (
        <BookingFlowModal multiTable open onClose={() => setGroupBookingOpen(false)}
          initialDate={workspace.date} initialSlot={workspace.selectedSlotId} />
      )}

      {modalOpen && !groupBookingOpen && (
        <BookingFlowModal
          open
          onClose={closeModal}
          preferredTable={preferredBooking?.tableId}
          initialDate={preferredBooking?.date ?? workspace.date}
          initialSlot={preferredBooking?.slotId ?? workspace.selectedSlotId}
          initialFlow={preferredBooking?.flow}
          initialFormat={preferredBooking?.format}
          initialSkillLevel={preferredBooking?.skillLevel}
        />
      )}

      <TableActions workspace={workspace} />
      <TableActions workspace={available} />
    </div>
  );
}
