import { useState } from 'react';
import toast from 'react-hot-toast';
import { formatTime } from '@/lib/formatTime';
import { useTenantAccess } from '@/modules/access/hooks/useTenantAccess';
import {
  setupApi,
  type TableCategory,
  type TableConfiguration,
} from '@/modules/tables/api/setupApi';
import { TableActions } from '@/modules/tables/components/TableActions';
import { TableTypesModal } from '@/modules/tables/components/TableTypesModal';
import { Edit2, Plus, Power, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  DataTable,
  PageHeader,
  Tabs,
  type DataTableColumn,
  type TabOption,
} from '@/components';
import {
  CreateAreaModal,
  CreateTableModal,
  useTablesMap,
} from '@/modules/tables';
import { type ParlorTable } from '@/utils/data/tables/inventory/tablesInventory';
import { PageEntrance, SlideUpItem } from '@/components/animation/PageEntrance';

type ManageSection = 'tables' | 'areas' | 'table-types';

const categoryLabels: Record<TableCategory, string> = {
  normal: 'Normal',
  premium: 'Premium',
  private_room: 'Private Room',
};

export default function ManageTablesScreen() {
  const access = useTenantAccess();
  const [activeTab, setActiveTab] = useState<ManageSection>('tables');
  const [tableTypesOpen, setTableTypesOpen] = useState(false);
  const [saveSetup, savingSetup] = setupApi.useSaveSetupMutation();
  const canUpdateAreas = access.allows('update', 'PlayingArea', 'store');
  const canUpdateTables = access.allows('update', 'Table', 'store');
  const workspace = useTablesMap();
  const sectionTabs: TabOption<ManageSection>[] = [
    { id: 'tables', label: 'Tables', badge: workspace.visibleTables.length },
    { id: 'areas', label: 'Playing Areas', badge: workspace.areas.length },
    {
      id: 'table-types',
      label: 'Table Types',
      badge: workspace.configurations.length,
    },
  ];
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
      className: 'w-[270px] whitespace-nowrap',
      render: (t) => {
        const isBlocked = t.bookingType === 'maintenance';
        return (
          <div className="flex items-center gap-2 whitespace-nowrap">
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
            {canUpdateTables && (
              <Button
                size="sm"
                variant="secondary"
                disabled={savingSetup.isLoading}
                onClick={async () => {
                  try {
                    await saveSetup({
                      scope: workspace.scope,
                      resource: 'tables',
                      id: t.id,
                      data: { enabled: false },
                    }).unwrap();
                    toast.success(`${t.name} disabled`);
                  } catch (error) {
                    toast.error(
                      (error as { message?: string }).message ??
                        'Could not disable table',
                    );
                  }
                }}
              >
                <Power className="h-3.5 w-3.5" />
                Disable
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  const areaColumns: DataTableColumn<(typeof areas)[number]>[] = [
    {
      key: 'name',
      header: 'Playing Area',
      sortValue: (a) => a.name,
      render: (a) => <span className="font-medium">{a.name}</span>,
    },
    {
      key: 'type',
      header: 'Lounge Type',
      render: (a) => (
        <Badge tone={a.isPrivateLounge ? 'accent' : 'neutral'}>
          {a.isPrivateLounge ? 'Private Lounge' : 'Standard Hall'}
        </Badge>
      ),
    },
    {
      key: 'tables',
      header: 'Tables',
      render: (a) =>
        visibleTables.filter((table) => table.areaId === a.id).length,
    },
    {
      key: 'status',
      header: 'Status',
      render: (a) => (
        <Badge tone={a.isActive !== false ? 'success' : 'neutral'}>
          {a.isActive !== false ? 'Active' : 'Disabled'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (a) =>
        canUpdateAreas ? (
          <Button
            size="sm"
            variant={a.isActive !== false ? 'secondary' : 'primary'}
            disabled={savingSetup.isLoading}
            onClick={async () => {
              const nextEnabled = a.isActive === false;
              try {
                await saveSetup({
                  scope: workspace.scope,
                  resource: 'areas',
                  id: a.id,
                  data: { enabled: nextEnabled },
                }).unwrap();
                toast.success(
                  `${a.name} ${nextEnabled ? 'enabled' : 'disabled'}`,
                );
              } catch (error) {
                toast.error(
                  (error as { message?: string }).message ??
                    'Could not update playing area',
                );
              }
            }}
          >
            {a.isActive !== false ? 'Disable' : 'Enable'}
          </Button>
        ) : null,
    },
  ];

  const configColumns: DataTableColumn<TableConfiguration>[] = [
    {
      key: 'name',
      header: 'Table Type',
      sortValue: (c) => c.name,
      render: (c) => <span className="font-medium">{c.name}</span>,
    },
    {
      key: 'category',
      header: 'Category',
      render: (c) => categoryLabels[c.category],
    },
    {
      key: 'sharing',
      header: 'Booking Mode',
      render: (c) => (c.allowsSharing ? 'Shareable' : 'Whole-table only'),
    },
    {
      key: 'status',
      header: 'Status',
      render: (c) => (
        <Badge tone={c.enabled ? 'success' : 'neutral'}>
          {c.enabled ? 'Active' : 'Hidden'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (c) =>
        access.allows('update', 'TableConfiguration', 'organization') ? (
          <Button
            size="sm"
            variant={c.enabled ? 'secondary' : 'primary'}
            disabled={savingSetup.isLoading}
            onClick={async () => {
              try {
                await saveSetup({
                  scope: workspace.scope,
                  resource: 'pricingTiers',
                  id: c.id,
                  data: { enabled: !c.enabled },
                }).unwrap();
                toast.success(
                  `${c.name} ${c.enabled ? 'disabled' : 'enabled'}`,
                );
              } catch (error) {
                toast.error(
                  (error as { message?: string }).message ??
                    'Could not update table type',
                );
              }
            }}
          >
            {c.enabled ? 'Disable' : 'Enable'}
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manage Tables & Playing Areas"
        subtitle="Create and manage physical tables, playing areas, and table types."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {activeTab === 'table-types' && access.allows('create', 'TableConfiguration', 'organization') && (
              <Button size="sm" onClick={() => setTableTypesOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Add Table Type
              </Button>
            )}
            {activeTab === 'areas' && (
              <Button size="sm" onClick={openCreateArea}>
                <Plus className="h-3.5 w-3.5" />
                Create Area
              </Button>
            )}
            {activeTab === 'tables' && (
              <Button size="sm" onClick={openCreateTable}>
                <Plus className="h-3.5 w-3.5" />
                Create Table
              </Button>
            )}
          </div>
        }
      />

      <Tabs
        options={sectionTabs}
        value={activeTab}
        onChange={setActiveTab}
      />

      {activeTab === 'tables' && (
        <>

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
        </>
      )}

      {activeTab === 'areas' && (
        <DataTable
          columns={areaColumns}
          data={areas}
          rowKey={(a) => a.id}
          searchPlaceholder="Search playing areas..."
          searchFilter={(a, q) => a.name.toLowerCase().includes(q)}
        />
      )}

      {activeTab === 'table-types' && (
        <DataTable
          columns={configColumns}
          data={workspace.configurations}
          rowKey={(c) => c.id}
          searchPlaceholder="Search table types..."
          searchFilter={(c, q) =>
            c.name.toLowerCase().includes(q) ||
            c.code.toLowerCase().includes(q)
          }
        />
      )}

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

      <TableTypesModal
        open={tableTypesOpen}
        onClose={() => setTableTypesOpen(false)}
      />
    </div>
  );
}
