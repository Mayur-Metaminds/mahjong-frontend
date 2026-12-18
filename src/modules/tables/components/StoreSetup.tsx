import { formatTime } from '@/lib/formatTime';
import { TableBlocks } from './TableBlocks';
import { useState } from 'react';
import toast from 'react-hot-toast';
import {
  Button,
  DataTable,
  FormField,
  Input,
  Modal,
  PageHeader,
  Tabs,
  type DataTableColumn,
} from '@/components';
import type { StoreScope } from '@/modules/session/tenantApi';
import { setupApi, type SetupResource, type SetupRow } from '../api/setupApi';
import { formatPrice } from '@/lib/formatPrice';

const sections = [
  { id: 'tables', label: 'Tables', permission: 'Table', scope: 'store' },
  { id: 'areas', label: 'Areas', permission: 'PlayingArea', scope: 'store' },
  {
    id: 'formats',
    label: 'Game formats',
    permission: 'GameFormat',
    scope: 'organization',
  },
  {
    id: 'levels',
    label: 'Skill levels',
    permission: 'SkillLevel',
    scope: 'organization',
  },
  {
    id: 'pricing',
    label: 'Base pricing',
    permission: 'PricingRule',
    scope: 'organization',
  },
  { id: 'slots', label: 'Time slots', permission: 'TimeSlot', scope: 'store' },
  {
    id: 'weekdays',
    label: 'Weekday pricing',
    permission: 'PricingRule',
    scope: 'store',
  },
  {
    id: 'specialDates',
    label: 'Special-date pricing',
    permission: 'PricingRule',
    scope: 'store',
  },
] as const;
type Section = (typeof sections)[number];

export function StoreSetup({
  scope,
  allows,
}: {
  scope: StoreScope;
  allows: (
    action: string,
    resource: string,
    level: 'organization' | 'store',
  ) => boolean;
}) {
  const [selected, select] = useState<SetupResource>('tables');
  const available = sections.filter((section) =>
    allows('read', section.permission, section.scope),
  );
  const section = available.find(({ id }) => id === selected) ?? available[0];
  return (
    <div className="space-y-4">
      <PageHeader title="Store setup" />
      {section && (
        <>
          <Tabs
            value={section.id}
            onChange={(item) => select(item as SetupResource)}
            options={available.map(({ id, label }) => ({ id, label }))}
          />
          <ResourceForm
            key={section.id}
            section={section}
            scope={scope}
            writable={allows(
              section.id === 'pricing' ? 'update' : 'create',
              section.permission,
              section.scope,
            )}
            editable={allows('update', section.permission, section.scope)}
            blocks={{
              read:
                section.id === 'tables' &&
                allows('read', 'TableBlock', 'store'),
              create: allows('create', 'TableBlock', 'store'),
              remove: allows('update', 'TableBlock', 'store'),
            }}
          />
        </>
      )}
      {!section && <p>No inventory or pricing permissions for this scope.</p>}
    </div>
  );
}

function ResourceForm({
  section,
  scope,
  writable,
  editable,
  blocks,
}: {
  section: Section;
  scope: StoreScope;
  writable: boolean;
  editable: boolean;
  blocks: { read: boolean; create: boolean; remove: boolean };
}) {
  const { id: resource } = section;
  const override = resource === 'weekdays' || resource === 'specialDates';
  const [maintenance, setMaintenance] = useState<SetupRow | null>(null);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<SetupRow | 'new' | null>(null);
  const row = selected && selected !== 'new' ? selected : undefined;
  const list = setupApi.useSetupRowsQuery({ ...scope, resource, page });
  const configs = setupApi.useSetupRowsQuery(
    { ...scope, resource: 'configurations', page: 1 },
    { skip: resource !== 'tables' && resource !== 'pricing' },
  );
  const areas = setupApi.useSetupRowsQuery(
    { ...scope, resource: 'areas', page: 1 },
    { skip: resource !== 'tables' },
  );
  const slots = setupApi.useSetupRowsQuery(
    { ...scope, resource: 'slots', page: 1 },
    { skip: !override },
  );
  const [save, saving] = setupApi.useSaveSetupMutation();
  const columns: DataTableColumn<SetupRow>[] = [
    {
      key: 'name',
      header: resource === 'pricing' ? 'Configuration' : 'Name',
      render: (item) =>
        item.name ??
        item.label ??
        item.date ??
        configs.currentData?.items.find(({ id }) => id === item.configurationId)
          ?.name ??
        item.configurationId,
    },
    {
      key: 'detail',
      header: 'Details',
      render: (item) =>
        resource === 'pricing' ? (
          <div>
            Private {formatPrice(item.privateTablePriceMinorUnits ?? 0)}
            {item.openSeatPriceMinorUnits != null &&
              ` · Seat ${formatPrice(item.openSeatPriceMinorUnits)}`}
          </div>
        ) : resource === 'slots' ? (
          `${formatTime(item.startsAtTime)}–${formatTime(item.endsAtTime)}`
        ) : (
          (item.reason ??
          item.sku ??
          item.code ??
          (item.enabled === false ? 'Disabled' : '—'))
        ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (item) => (
        <div className="flex gap-2">
          {editable && (
            <Button size="sm" onClick={() => setSelected(item)}>
              Edit
            </Button>
          )}
          {blocks.read && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setMaintenance(item)}
            >
              Maintenance
            </Button>
          )}
        </div>
      ),
    },
  ];
  return (
    <div className="space-y-3">
      {writable && (
        <Button onClick={() => setSelected('new')}>
          {resource === 'pricing' ? 'Set base price' : 'Add entry'}
        </Button>
      )}
      {list.isError ? (
        <Button onClick={() => void list.refetch()}>Retry list</Button>
      ) : list.isLoading ? (
        <p role="status">Loading setup…</p>
      ) : (
        <DataTable
          columns={columns}
          data={list.currentData?.items ?? []}
          rowKey={(item) => item.id ?? item.configurationId ?? ''}
          pageSize={20}
        />
      )}
      {(list.currentData?.meta.totalPages ?? 0) > 1 && (
        <div className="flex gap-2">
          <Button disabled={page === 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <Button
            disabled={page >= (list.currentData?.meta.totalPages ?? 0)}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      )}
      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={section.label}
      >
        <form
          key={row?.id ?? selected?.toString()}
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (!selected || saving.isLoading) return;
            const form = new FormData(event.currentTarget);
            const field = (name: string) => String(form.get(name) ?? '').trim();
            let data: object = { name: field('name') };
            if (resource === 'tables')
              data = {
                ...data,
                ...(row
                  ? { enabled: form.has('enabled') }
                  : {
                      configurationId: field('configuration'),
                      ...(field('area') ? { areaId: field('area') } : {}),
                      sku: field('sku'),
                      isShareable: form.has('sharing'),
                    }),
              };
            if (resource === 'formats' && !row)
              data = {
                ...data,
                code: field('code'),
                seatsPerTable: Number(field('seats')),
              };
            if (resource === 'levels' && !row)
              data = { ...data, badgeTone: 'neutral' };
            if (resource === 'areas' && !row)
              data = { ...data, isPrivateLounge: form.has('private') };
            if (resource === 'slots')
              data = {
                label: field('name'),
                startsAtTime: field('startsAtTime'),
                endsAtTime: field('endsAtTime'),
                turnaroundMinutes: Number(field('turnaroundMinutes')),
                isActive: form.has('isActive'),
              };
            if (override) {
              const daysOfWeek = form.getAll('day').map(Number);
              if (resource === 'weekdays' && !daysOfWeek.length) {
                toast.error('Select at least one weekday');
                return;
              }
              data = {
                ...(resource === 'weekdays'
                  ? { name: field('name'), daysOfWeek }
                  : { date: field('date'), reason: field('reason') }),
                slotTemplateId: field('slot') || null,
                isActive: form.has('isActive'),
                normalSeatPriceMinorUnits: Math.round(
                  Number(field('normalSeatPrice')) * 100,
                ),
                normalPrivatePriceMinorUnits: Math.round(
                  Number(field('normalPrivatePrice')) * 100,
                ),
                vipPrivatePriceMinorUnits: Math.round(
                  Number(field('vipPrice')) * 100,
                ),
              };
            }
            if (resource === 'pricing')
              data = {
                configurationId: row?.configurationId ?? field('configuration'),
                privateTablePriceMinorUnits: Math.round(
                  Number(field('privatePrice')) * 100,
                ),
                openSeatPriceMinorUnits: field('seatPrice')
                  ? Math.round(Number(field('seatPrice')) * 100)
                  : null,
              };
            void save({
              scope,
              resource,
              data,
              id: resource === 'pricing' ? undefined : row?.id,
            })
              .unwrap()
              .then(() => {
                setSelected(null);
                toast.success('Setup saved');
              })
              .catch((error: { message?: string }) =>
                toast.error(error.message ?? 'Setup failed'),
              );
          }}
        >
          {resource !== 'pricing' && resource !== 'specialDates' && (
            <FormField label="Name" required>
              <Input
                name="name"
                defaultValue={row?.name ?? row?.label}
                required
                maxLength={120}
              />
            </FormField>
          )}
          {((resource === 'tables' && !row) ||
            (resource === 'pricing' && !row)) && (
            <label className="block">
              Configuration{' '}
              <select name="configuration" required>
                <option value="">Select configuration</option>
                {configs.currentData?.items.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {resource === 'tables' && !row && (
            <>
              <FormField label="Table SKU" required>
                <Input name="sku" required maxLength={40} />
              </FormField>
              <label className="block">
                Area{' '}
                <select name="area">
                  <option value="">Unassigned</option>
                  {areas.currentData?.items.map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <input type="checkbox" name="sharing" /> Allow shared bookings
              </label>
            </>
          )}
          {resource === 'tables' && row && (
            <label className="block">
              <input
                type="checkbox"
                name="enabled"
                defaultChecked={row.enabled}
              />{' '}
              Enabled
            </label>
          )}
          {resource === 'areas' && !row && (
            <label className="block">
              <input type="checkbox" name="private" /> Private lounge
            </label>
          )}
          {resource === 'formats' && !row && (
            <>
              <FormField label="Format code" required>
                <Input name="code" required maxLength={24} />
              </FormField>
              <FormField label="Seats per table" required>
                <Input
                  type="number"
                  name="seats"
                  min={1}
                  max={4}
                  defaultValue={4}
                  required
                />
              </FormField>
            </>
          )}
          {resource === 'slots' && (
            <>
              <FormField label="Starts at" required>
                <Input
                  type="time"
                  name="startsAtTime"
                  required
                  defaultValue={row?.startsAtTime?.slice(0, 5)}
                />
              </FormField>
              <FormField label="Ends at" required>
                <Input
                  type="time"
                  name="endsAtTime"
                  required
                  defaultValue={row?.endsAtTime?.slice(0, 5)}
                />
              </FormField>
              <FormField label="Turnaround minutes" required>
                <Input
                  type="number"
                  name="turnaroundMinutes"
                  min={0}
                  max={1439}
                  required
                  defaultValue={row?.turnaroundMinutes ?? 30}
                />
              </FormField>
            </>
          )}
          {(resource === 'slots' || override) && (
            <label className="block">
              <input
                type="checkbox"
                name="isActive"
                defaultChecked={row?.isActive ?? true}
              />{' '}
              Active
            </label>
          )}
          {override && (
            <>
              {resource === 'weekdays' ? (
                <fieldset className="flex flex-wrap gap-2">
                  <legend>Weekdays</legend>
                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(
                    (day, index) => (
                      <label key={day}>
                        <input
                          name="day"
                          type="checkbox"
                          value={index + 1}
                          defaultChecked={row?.daysOfWeek?.includes(index + 1)}
                        />{' '}
                        {day}
                      </label>
                    ),
                  )}
                </fieldset>
              ) : (
                <>
                  <FormField label="Date" required>
                    <Input
                      name="date"
                      type="date"
                      required
                      defaultValue={row?.date}
                    />
                  </FormField>
                  <FormField label="Reason" required>
                    <Input
                      name="reason"
                      required
                      maxLength={160}
                      defaultValue={row?.reason}
                    />
                  </FormField>
                </>
              )}
              <label className="block">
                Time slot{' '}
                <select name="slot" defaultValue={row?.slotTemplateId ?? ''}>
                  <option value="">All slots</option>
                  {slots.currentData?.items.map(({ id, label }) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <FormField label="Normal seat price (INR)" required>
                <Input
                  name="normalSeatPrice"
                  type="number"
                  min={0}
                  step=".01"
                  required
                  defaultValue={
                    row?.normalSeatPriceMinorUnits != null
                      ? row.normalSeatPriceMinorUnits / 100
                      : ''
                  }
                />
              </FormField>
              <FormField label="Normal private table price (INR)" required>
                <Input
                  name="normalPrivatePrice"
                  type="number"
                  min={0}
                  step=".01"
                  required
                  defaultValue={
                    row?.normalPrivatePriceMinorUnits != null
                      ? row.normalPrivatePriceMinorUnits / 100
                      : ''
                  }
                />
              </FormField>
              <FormField label="VIP private table price (INR)" required>
                <Input
                  name="vipPrice"
                  type="number"
                  min={0}
                  step=".01"
                  required
                  defaultValue={
                    row?.vipPrivatePriceMinorUnits != null
                      ? row.vipPrivatePriceMinorUnits / 100
                      : ''
                  }
                />
              </FormField>
            </>
          )}
          {resource === 'pricing' && (
            <>
              <FormField label="Private table price (INR)" required>
                <Input
                  name="privatePrice"
                  type="number"
                  min={0}
                  step=".01"
                  required
                  defaultValue={
                    row?.privateTablePriceMinorUnits != null
                      ? row.privateTablePriceMinorUnits / 100
                      : ''
                  }
                />
              </FormField>
              <FormField label="Open seat price (INR)">
                <Input
                  name="seatPrice"
                  type="number"
                  min={0}
                  step=".01"
                  defaultValue={
                    row?.openSeatPriceMinorUnits != null
                      ? row.openSeatPriceMinorUnits / 100
                      : ''
                  }
                />
              </FormField>
            </>
          )}
          <Button type="submit" disabled={saving.isLoading}>
            Save
          </Button>
        </form>
      </Modal>
      {maintenance && (
        <TableBlocks
          scope={scope}
          table={maintenance}
          close={() => setMaintenance(null)}
          create={blocks.create}
          remove={blocks.remove}
        />
      )}
    </div>
  );
}
