import { DaySlotsModal } from '@/modules/tables/components/DaySlotOverrides';
import { formatTime } from '@/lib/formatTime';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Clock, Edit2, Plus } from 'lucide-react';
import {
  Badge,
  Button,
  DataTable,
  DateTimeButton,
  FormField,
  Modal,
  PageHeader,
  type DataTableColumn,
} from '@/components';
import { useTenantAccess } from '@/modules/access/hooks/useTenantAccess';
import { setupApi } from '@/modules/tables/api/setupApi';
import type { ManagedTimeSlot } from '@/modules/tables/store/tablesSlice';

export default function TimeSlotsScreen() {
  const access = useTenantAccess();
  const scope = { ...access.scope, storeId: access.storeId ?? '' };
  const query = setupApi.useSetupRowsQuery(
    { ...scope, resource: 'slots', page: 1 },
    {
      skip: !scope.storeId || !access.allows('read', 'TimeSlot', 'store'),
    },
  );
  const [save, saving] = setupApi.useSaveSetupMutation();
  const canCreate = access.allows('create', 'TimeSlot', 'store');
  const canEdit = access.allows('update', 'TimeSlot', 'store');
  const slots: ManagedTimeSlot[] = (query.currentData?.items ?? []).map(
    (row) => ({
      id: row.id,
      label: row.label ?? '',
      start: row.startsAtTime?.slice(0, 5) ?? '',
      end: row.endsAtTime?.slice(0, 5) ?? '',
      turnaroundMins: row.turnaroundMinutes ?? 0,
      isActive: row.isActive ?? false,
    }),
  );

  const [daySlotsOpen, setDaySlotsOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editing, setEditing] = useState<ManagedTimeSlot | null>(null);
  const [label, setLabel] = useState('');
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('12:00');
  const [turnaroundMins, setTurnaroundMins] = useState('30');

  const openCreate = () => {
    setEditing(null);
    setModalMode('create');
    setLabel('');
    setStart('10:00');
    setEnd('13:00');
    setTurnaroundMins('30');
  };

  const openEdit = (slot: ManagedTimeSlot) => {
    setEditing(slot);
    setModalMode('edit');
    setLabel(slot.label);
    setStart(slot.start);
    setEnd(slot.end);
    setTurnaroundMins(String(slot.turnaroundMins));
  };

  const persistSlot = async (data: object, id?: string) => {
    if (!scope.storeId || saving.isLoading || (id ? !canEdit : !canCreate))
      return false;
    try {
      await save({ scope, resource: 'slots', id, data }).unwrap();
      toast.success(id ? 'Time slot updated' : 'Time slot added');
      return true;
    } catch (error) {
      toast.error(
        (error as { message?: string }).message ?? 'Could not save time slot',
      );
      return false;
    }
  };

  const handleSave = async () => {
    if (!label.trim()) {
      toast.error('Slot name is required');
      return;
    }
    if (
      await persistSlot(
        {
          label: label.trim(),
          startsAtTime: start,
          endsAtTime: end,
          turnaroundMinutes: Number(turnaroundMins),
        },
        editing?.id,
      )
    ) {
      setModalMode(null);
      setEditing(null);
    }
  };

  const columns: DataTableColumn<ManagedTimeSlot>[] = [
    {
      key: 'label',
      header: 'Slot Name',
      render: (s) => <span className="font-medium">{s.label}</span>,
    },
    {
      key: 'timing',
      header: 'Timing',
      render: (s) => (
        <span className="typo-mono inline-flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5 text-[var(--icon-accent)]" />
          {formatTime(s.start)} – {formatTime(s.end)}
        </span>
      ),
    },
    {
      key: 'turnaround',
      header: 'Turnaround Buffer',
      render: (s) => <Badge tone="neutral">{s.turnaroundMins} mins</Badge>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (s) => (
        <Badge tone={s.isActive ? 'success' : 'danger'}>
          {s.isActive ? 'Active' : 'Disabled'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (s) => (
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => openEdit(s)}
            disabled={!canEdit}
          >
            <Edit2 className="h-3.5 w-3.5" />
            Edit
          </Button>
          <Button
            size="sm"
            variant={s.isActive ? 'danger' : 'primary'}
            disabled={!canEdit || saving.isLoading}
            onClick={() => void persistSlot({ isActive: !s.isActive }, s.id)}
          >
            {s.isActive ? 'Disable' : 'Enable'}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Time Slots & Operating Hours"
        subtitle="Configure daily time slots and turnaround buffers."
        actions={
          <div className="flex flex-wrap gap-2">
            {canEdit && <Button size="sm" variant="secondary" onClick={() => setDaySlotsOpen(true)}>Manage Day Slots</Button>}
            <Button size="sm" onClick={openCreate} disabled={!canCreate}>
              <Plus className="h-3.5 w-3.5" />
              Add Time Slot
            </Button>
          </div>
        }
      />

      {daySlotsOpen && <DaySlotsModal scope={scope} slots={slots} canReplace={canCreate} onClose={() => setDaySlotsOpen(false)} />}

      <DataTable columns={columns} data={slots} rowKey={(s) => s.id} />

      <Modal
        open={modalMode !== null}
        onClose={() => setModalMode(null)}
        title={modalMode === 'create' ? 'Add Time Slot' : 'Edit Time Slot'}
        subtitle="Set operating hours and turnaround buffer."
      >
        <div className="space-y-4">
          <FormField label="Slot Name" required>
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Late Night"
              className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm outline-none focus:border-[var(--color-primary)]"
            />
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Start Time">
              <DateTimeButton
                mode="time"
                color="primary"
                value={start}
                onChange={setStart}
              />
            </FormField>
            <FormField label="End Time">
              <DateTimeButton
                mode="time"
                color="accent"
                value={end}
                onChange={setEnd}
              />
            </FormField>
          </div>

          <FormField label="Turnaround Buffer (Minutes)">
            <input
              type="number"
              value={turnaroundMins}
              onChange={(e) => setTurnaroundMins(e.target.value)}
              className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm outline-none focus:border-[var(--color-primary)]"
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalMode(null)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving.isLoading}>
              {modalMode === 'create' ? 'Create Slot' : 'Save Slot'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
