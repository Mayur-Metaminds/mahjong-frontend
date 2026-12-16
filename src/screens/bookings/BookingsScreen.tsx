import { Users } from 'lucide-react';
import { useStoreFeatures } from '@/modules/session/useStoreFeatures';
import { useStorePath } from '@/modules/session/storePath';
import { TableBookingDetailsModal } from '@/modules/bookings/components/TableBookingDetailsModal';
import { TableActions } from '@/modules/tables/components/TableActions';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Copy, Edit2, Plus, UserPlus, UtensilsCrossed } from 'lucide-react';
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
import { FoodOrderPosModal } from '@/modules/food';
import {
  CinemaSeatMap,
  CreateAreaModal,
  CreateTableModal,
  useTablesMap,
} from '@/modules/tables';
import type { BookingRecord } from '@/utils/data/bookings/list/bookingsData';
import { PageEntrance, SlideUpItem } from '@/components/animation/PageEntrance';

export default function BookingsScreen() {
  const navigate = useNavigate();
  const path = useStorePath();
  const [chosenDate, setSelectedDate] = useState<string>();
  const [paymentTarget, setPaymentTarget] = useState<BookingRecord | null>(
    null,
  );
  const [foodOrderOpen, setFoodOrderOpen] = useState(false);
  const [groupBookingOpen, setGroupBookingOpen] = useState(false);
  const foodEnabled = useStoreFeatures().enabled('food_pos_enabled');
  const workspace = useTablesMap(chosenDate);
  const selectedDate = workspace.date;
  const {
    slots,
    areas,
    selectedSlotId,
    visibleTables,
    createAreaOpen,
    createTableOpen,
    editingTable,
    openCreateArea,
    closeCreateArea,
    openCreateTable,
    openEditTable,
    closeCreateTable,
    setSlot,
    submitNewArea,
    submitNewTable,
    submitEditTable,
  } = workspace;

  const [datePreset, setDatePreset] = useState<
    'today' | 'from_today' | 'next_7' | 'custom'
  >('from_today');
  const [rangeFromDate, setRangeFromDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [rangeToDate, setRangeToDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [filterBySelectedSlot, setFilterBySelectedSlot] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'open' | 'waitlist'>(
    'all',
  );

  const end = new Date(`${workspace.date}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 6);
  const weekEnd = Number.isNaN(end.getTime())
    ? undefined
    : end.toISOString().slice(0, 10);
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
    joinWaitlist,
  } = useBookings({
    view: activeTab === 'open' ? 'table' : undefined,
    fromDate:
      datePreset === 'custom' ? rangeFromDate : workspace.date || undefined,
    toDate:
      datePreset === 'custom'
        ? rangeToDate
        : datePreset === 'today'
          ? workspace.date || undefined
          : datePreset === 'next_7'
            ? weekEnd
            : undefined,
    slotId: filterBySelectedSlot ? selectedSlotId || undefined : undefined,
  });

  const filteredBookingRecords = records;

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
        const count = r.seatsBooked;
        const seatLabel = `${count} ${count === 1 ? 'Seat' : 'Seats'}`;
        return (
          <div>
            <p className="font-medium">{r.hostName}</p>
            <p className="typo-caption">
              {r.group ? 'Group Booking' : r.flow === 'private' ? 'Private Table' : 'Open Table'} •{' '}
              {r.tableName} • {seatLabel}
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
      header: '3-Hour Slot',
      render: (r) => <span className="text-xs">{r.slotLabel}</span>,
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
            onClick={() => navigate(path(`bookings/${r.id}`))}
          >
            <Edit2 className="h-3.5 w-3.5" />
            Edit
          </Button>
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
        title="Table Overview & Bookings"
        subtitle="Manage physical tables in the bigger floor view and track booked players by date and time."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={openCreateArea}>
              <Plus className="h-3.5 w-3.5" />
              Create Area
            </Button>
            <Button variant="secondary" size="sm" onClick={openCreateTable}>
              <Plus className="h-3.5 w-3.5" />
              Add Table
            </Button>
            {foodEnabled && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setFoodOrderOpen(true)}
              >
                <UtensilsCrossed className="h-3.5 w-3.5" />
                Food Order
              </Button>
            )}
            <Button size="sm" onClick={openModal}>
              <Plus className="h-3.5 w-3.5" />
              New Booking
            </Button>
            <Button type="button" variant="secondary" onClick={() => setGroupBookingOpen(true)}>
              <Users className="h-4 w-4" aria-hidden="true" />
              Multi-Table / Group Booking
            </Button>
          </div>
        }
      />

      {/* Bigger Table View (Cinema Seat Map) + Table Management */}
      <PageEntrance>
        <SlideUpItem delay={0.5}>
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="typo-h3">
                  Floor Tables ({visibleTables.length})
                </h2>
                <p className="typo-caption">
                  Click any table to view/allot seats, or use the edit icon to
                  update table details.
                </p>
              </div>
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
                    onClick={() => setSlot(slot.id)}
                    className={`cursor-pointer rounded-[var(--radius-md)] border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      selectedSlotId === slot.id
                        ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                        : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {slot.start}–{slot.end}
                  </button>
                ))}
              </div>
            </div>

            <CinemaSeatMap
              slots={slots}
              tables={visibleTables}
              onSelectTable={(id) => {
                const table = visibleTables.find((t) => t.id === id);
                if (table)
                  openModalForTable(table, selectedDate, selectedSlotId);
              }}
              onEditTable={openEditTable}
            />
          </Card>
        </SlideUpItem>
      </PageEntrance>

      {/* Unified Tabs + Inline Filter Toolbar */}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={activeTab}
          onChange={(v) => setActiveTab(v as 'all' | 'open' | 'waitlist')}
          options={[
            {
              id: 'all',
              label: 'Booked Players',
              badge: filteredBookingRecords.length,
            },
            {
              id: 'open',
              label: 'Join Open Tables',
              badge: openTables.length,
            },
            { id: 'waitlist', label: 'Waitlist', badge: waitlist.length },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2">
          <Dropdown
            size="sm"
            value={datePreset}
            onChange={(v) =>
              setDatePreset(v as 'today' | 'from_today' | 'next_7' | 'custom')
            }
            options={[
              { label: 'Today (Current)', value: 'today' },
              { label: 'From Today Onward', value: 'from_today' },
              { label: 'Next 7 Days', value: 'next_7' },
              { label: 'Custom Date Range', value: 'custom' },
            ]}
          />
          {datePreset === 'custom' && (
            <div className="flex items-center gap-1.5">
              <DateTimeButton
                mode="date"
                size="sm"
                value={rangeFromDate}
                onChange={setRangeFromDate}
              />
              <span className="typo-caption">to</span>
              <DateTimeButton
                mode="date"
                size="sm"
                value={rangeToDate}
                onChange={setRangeToDate}
              />
            </div>
          )}
          <Dropdown
            size="sm"
            value={filterBySelectedSlot ? selectedSlotId : 'all'}
            onChange={(v) => {
              if (v === 'all') {
                setFilterBySelectedSlot(false);
              } else {
                setFilterBySelectedSlot(true);
                setSlot(v);
              }
            }}
            options={[
              { label: 'All Time Slots', value: 'all' },
              ...slots.map((s) => ({ label: s.label, value: s.id })),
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
              { label: 'All Difficulties', value: 'All' },
              ...levels.map(({ name }) => ({ label: name, value: name })),
            ]}
          />
        </div>
      </div>

      {activeTab === 'all' && (
        <DataTable
          columns={columns}
          data={filteredBookingRecords}
          rowKey={(r) => r.id}
          stickyHeader
          highlightRow={(r) =>
            r.status !== 'Cancelled' &&
            ['Pending', 'Partially paid'].includes(r.paymentStatus)
          }
          rowClassName={(r) =>
            r.status === 'Cancelled'
              ? 'bg-[var(--color-danger-soft)]/30 opacity-75'
              : ''
          }
          onRowClick={(r) => setPaymentTarget(r)}
          pageSize={10}
          serverPagination={pagination}
          searchPlaceholder="Search booking ref, host, or table..."
          searchKeys={['ref', 'hostName', 'tableName']}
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

      {tableDetails && (
        <TableBookingDetailsModal
          selection={tableDetails}
          slot={slots.find(({ id }) => id === tableDetails.slotId)}
          onClose={closeTableDetails}
          onOpenBooking={() => showBookingForm(tableDetails)}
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

      {foodEnabled && (
        <FoodOrderPosModal
          open={foodOrderOpen}
          onClose={() => setFoodOrderOpen(false)}
        />
      )}

      <RecordPaymentModal
        key={paymentTarget?.id}
        booking={records.find(({ id }) => id === paymentTarget?.id) ?? null}
        busy={busy}
        onClose={() => setPaymentTarget(null)}
        onConfirm={(input) => recordPayment({ ...input, skipConfirm: true })}
      />

      <CreateAreaModal
        open={createAreaOpen}
        onClose={closeCreateArea}
        onCreateArea={submitNewArea}
      />

      <CreateTableModal
        configurations={workspace.configurations}
        open={createTableOpen}
        areas={areas}
        editingTable={editingTable}
        onClose={closeCreateTable}
        onCreateTable={submitNewTable}
        onUpdateTable={submitEditTable}
      />
      <TableActions workspace={workspace} />
    </div>
  );
}
