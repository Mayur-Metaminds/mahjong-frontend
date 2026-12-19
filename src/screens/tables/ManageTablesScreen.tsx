import { formatTime } from '@/lib/formatTime';
import { TableActions } from '@/modules/tables/components/TableActions';
import { Edit2, Plus, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  DataTable,
  PageHeader,
  type DataTableColumn,
} from '@/components';
import {
  CreateAreaModal,
  CreateTableModal,
  useTablesMap,
} from '@/modules/tables';
import { type ParlorTable } from '@/utils/data/tables/inventory/tablesInventory';
import { PageEntrance, SlideUpItem } from '@/components/animation/PageEntrance';

export default function ManageTablesScreen() {
  const workspace = useTablesMap();
  const {
    slots,
    areas,
    selectedSlotId,
    selectedArea,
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
    setArea,
    submitNewArea,
    submitNewTable,
    submitEditTable,
    toggleMaintenance,
  } = workspace;

  const columns: DataTableColumn<ParlorTable>[] = [
    {
      key: 'name',
      header: 'Table',
      sortValue: (t) => t.name,
      render: (t) => <span className="font-medium">{t.name}</span>,
    },
    {
      key: 'area',
      header: 'Playing Area',
      sortValue: (t) => t.areaName,
      render: (t) => t.areaName,
    },
    {
      key: 'slot',
      header: 'Slot & Timing',
      render: (t) => {
        const slot = slots.find(({ id }) => id === t.slotId);
        return (
          <span className="text-xs text-[var(--text-secondary)]">
            {slot ? `${slot.label} (${formatTime(slot.start)} – ${formatTime(slot.end)})` : t.slotId}
          </span>
        );
      },
    },
    {
      key: 'format',
      header: 'Format',
      render: (t) => <Badge tone="accent">{t.format}</Badge>,
    },
    {
      key: 'capacity',
      header: 'Seats',
      render: (t) => {
        const free = t.seats.filter((s) => s.status === 'free').length;
        return (
          <Badge tone={free > 0 ? 'success' : 'neutral'}>
            {free}/{t.seats.length} Free
          </Badge>
        );
      },
    },
    {
      key: 'pricing',
      header: 'Pricing plan',
      render: (table) => {
        const plan = workspace.pricingPlans.find(({ id }) => id === table.pricingPlanId);
        return plan?.isActive ? plan.name : <Badge tone="warning">Unpriced</Badge>;
      },
    },
    {
      key: 'status',
      header: 'Inventory Status',
      render: (t) =>
        t.bookingType === 'maintenance' ? (
          <Badge tone="danger">Maintenance Blocked</Badge>
        ) : t.bookingType === 'private' ? (
          <Badge tone="primary">Private Booked</Badge>
        ) : t.bookingType === 'open' ? (
          <Badge tone="info">Open Game</Badge>
        ) : (
          <Badge tone="success">Available</Badge>
        ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (t) => {
        const isBlocked = t.bookingType === 'maintenance';
        return (
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => openEditTable(t)}
            >
              <Edit2 className="h-3.5 w-3.5" />
              Edit
            </Button>
            <Button
              size="sm"
              variant={isBlocked ? 'secondary' : 'danger'}
              onClick={() => toggleMaintenance(t.id)}
            >
              {isBlocked ? (
                <>
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Release
                </>
              ) : (
                <>
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Block
                </>
              )}
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manage Tables & Playing Areas"
        subtitle="Create playing areas, add physical tables, and control maintenance blocks."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={openCreateArea}>
              <Plus className="h-3.5 w-3.5" />
              Create Area
            </Button>
            <Button size="sm" onClick={openCreateTable}>
              <Plus className="h-3.5 w-3.5" />
              Create Table
            </Button>
          </div>
        }
      />

      {/* Time Slot Selector */}
      <div className="flex flex-wrap items-center gap-2">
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

      {/* Playing Areas Filter Cards */}
      <PageEntrance>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <SlideUpItem delay={0.5}>
        <Card
          className={`cursor-pointer transition-colors ${
            selectedArea === 'all' ? 'border-[var(--color-primary)]' : ''
          }`}
        >
          <div onClick={() => setArea('all')}>
            <p className="typo-caption">All Playing Areas</p>
            <p className="typo-h2 mt-0.5">{areas.length} Areas</p>
          </div>
        </Card>
        </SlideUpItem>
        {areas.map((area, index) => (
          <SlideUpItem key={area.id} delay={0.5 + index * 0.1}>
          <Card
            key={area.id}
            className={`cursor-pointer transition-colors ${
              selectedArea === area.id ? 'border-[var(--color-primary)]' : ''
            }`}
          >
            <div onClick={() => setArea(area.id)}>
              <p className="typo-caption">Playing Area</p>
              <p className="typo-h2 mt-0.5">{area.name}</p>
            </div>
          </Card>
          </SlideUpItem>
        ))}
      </div>
      </PageEntrance>

      <DataTable
        columns={columns}
        data={visibleTables}
        rowKey={(t) => t.id}
        searchPlaceholder="Search table or playing area..."
        searchFilter={(t, q) =>
          t.name.toLowerCase().includes(q) ||
          t.areaName.toLowerCase().includes(q)
        }
      />

      <CreateAreaModal
        open={createAreaOpen}
        onClose={closeCreateArea}
        onCreateArea={submitNewArea}
      />

      <CreateTableModal
        configurations={workspace.configurations}
        pricingPlans={workspace.pricingPlans}
        open={createTableOpen}
        areas={areas}
        defaultAreaId={selectedArea}
        editingTable={editingTable}
        onClose={closeCreateTable}
        onCreateTable={submitNewTable}
        onUpdateTable={submitEditTable}
      />
      <TableActions workspace={workspace} />
    </div>
  );
}
