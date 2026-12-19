import { useStorePath } from '@/modules/session/storePath';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import {
  Badge,
  Button,
  DataTable,
  FormField,
  Input,
  Modal,
  PageHeader,
  type DataTableColumn,
} from '@/components';
import { useSubmissionKey } from '@/lib/http/submissionKey';
import type { StoreScope } from '@/modules/session/tenantApi';
import {
  bookingsApi,
  paymentMethods,
  type Booking,
  type BookingAction,
} from '../api/bookingsApi';
import { formatPrice } from '@/lib/formatPrice';

const actions = [
  {
    id: 'confirm',
    label: 'Confirm hold',
    status: ['held'],
    action: 'update',
    resource: 'Booking',
    key: true,
  },
  {
    id: 'record-payment',
    label: 'Record payment',
    status: ['confirmed', 'checked-in'],
    action: 'recordPayment',
    resource: 'Payment',
    key: true,
  },
  {
    id: 'check-in',
    label: 'Check in',
    status: ['confirmed'],
    action: 'checkIn',
    resource: 'TableSession',
    key: false,
  },
  {
    id: 'complete',
    label: 'Complete',
    status: ['checked-in'],
    action: 'close',
    resource: 'TableSession',
    key: false,
  },
  {
    id: 'no-show',
    label: 'No-show',
    status: ['confirmed'],
    action: 'update',
    resource: 'Booking',
    key: false,
  },
  {
    id: 'cancel',
    label: 'Cancel',
    status: ['held', 'confirmed'],
    action: 'cancel',
    resource: 'Booking',
    key: true,
  },
  {
    id: 'record-refund',
    label: 'Record refund',
    status: ['cancelled'],
    action: 'refund',
    resource: 'Payment',
    key: true,
  },
  {
    id: 'reassign-table',
    label: 'Reassign table',
    status: ['confirmed', 'checked-in'],
    action: 'update',
    resource: 'Booking',
    key: false,
  },
] satisfies {
  id: BookingAction;
  label: string;
  status: Booking['status'][];
  action: string;
  resource: string;
  key: boolean;
}[];

export function BookingOperations({
  scope,
  allows,
}: {
  scope: StoreScope;
  allows: (action: string, resource: string) => boolean;
}) {
  const path = useStorePath();
  const [page, setPage] = useState(1);
  const [date, setDate] = useState('');
  const [target, setTarget] = useState<{
    row: Booking;
    option: (typeof actions)[number];
  } | null>(null);
  const [mode, setMode] = useState('pay_later');
  const key = useSubmissionKey();
  const query = bookingsApi.useBookingsQuery({
    ...scope,
    view: 'table',
    page,
    fromDate: date || undefined,
    toDate: date || undefined,
  });
  const tables = bookingsApi.useOptionsQuery(
    { ...scope, name: 'tables' },
    { skip: target?.option.id !== 'reassign-table' },
  );
  const [change, saving] = bookingsApi.useChangeBookingMutation();
  const columns: DataTableColumn<Booking>[] = [
    {
      key: 'customerName',
      header: 'Customer',
      render: (row) => (
        <div>
          {row.customerName}
          <p className="typo-caption">{row.ref ?? row.id}</p>
        </div>
      ),
    },
    {
      key: 'startsAt',
      header: 'Start',
      render: (row) => new Date(row.startsAt).toLocaleString(),
    },
    {
      key: 'seats',
      header: 'Wind seats',
      render: (row) => row.seatPositions.join(', ') || '—',
    },
    {
      key: 'status',
      header: 'Booking status',
      render: (row) => <Badge tone="neutral">{row.status}</Badge>,
    },
    {
      key: 'paymentStatus',
      header: 'Payment',
      render: (row) => (
        <div>
          {row.bookingOrderId ? <Link to={path(`bookings/${row.id}`)} className="underline">View order payment</Link> : (row.paymentStatus ?? '—')}
          <p className="typo-caption">
            {row.amountMinorUnits !== null
              ? formatPrice(row.amountMinorUnits)
              : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) =>
        row.ref && (
          <select
            aria-label={`Actions for ${row.ref}`}
            value=""
            onChange={(event) => {
              const option = actions.find(
                ({ id }) => id === event.target.value,
              );
              if (option) {
                key.clear();
                setMode('pay_later');
                setTarget({ row, option });
              }
            }}
          >
            <option value="">Select action</option>
            {actions
              .filter(
                (item) =>
                  item.status.some((value) => value === row.status) &&
                  allows(item.action, item.resource) &&
                  (!row.bookingOrderId || ['check-in', 'complete', 'no-show'].includes(item.id)) &&
                  (item.id !== 'record-payment' ||
                    ['pending', 'partially_paid'].includes(row.paymentStatus ?? '')) &&
                  (item.id !== 'record-refund' ||
                    row.paymentStatus === 'refund_pending'),
              )
              .map(({ id, label }) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
          </select>
        ),
    },
  ];
  const action = target?.option.id;
  const payment =
    action === 'record-payment' || (action === 'confirm' && mode === 'pay_now');
  return (
    <div className="space-y-4">
      <PageHeader
        title="Store bookings"
        actions={
          <Link className="typo-label underline" to={path('tables')}>
            Open live floor
          </Link>
        }
      />
      <label className="typo-label">
        Booking date{' '}
        <Input
          className="ml-2"
          fullWidth={false}
          type="date"
          value={date}
          onChange={(event) => {
            setDate(event.target.value);
            setPage(1);
            setTarget(null);
          }}
        />
      </label>
      {query.isError ? (
        <Button onClick={() => void query.refetch()}>Retry bookings</Button>
      ) : query.isLoading ? (
        <p role="status">Loading bookings…</p>
      ) : (
        <DataTable
          columns={columns}
          data={query.currentData?.items ?? []}
          rowKey={(row) => row.id}
          pageSize={20}
        />
      )}
      {(query.currentData?.meta.totalPages ?? 0) > 1 && (
        <div className="flex gap-2">
          <Button disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <Button
            disabled={page >= (query.currentData?.meta.totalPages ?? 0)}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      )}
      <Modal
        open={!!target}
        onClose={() => setTarget(null)}
        title={target?.option.label ?? 'Booking action'}
      >
        <form
          key={`${target?.row.id}:${action}`}
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (!target || saving.isLoading) return;
            const form = new FormData(event.currentTarget);
            const ref = String(form.get('ref') ?? '').trim();
            const reason = String(form.get('overrideReason') ?? '').trim();
            const data = {
              ...(payment
                ? {
                    paymentMethod: form.get('method'),
                    ...(ref ? { paymentRef: ref } : {}),
                  }
                : {}),
              ...(action === 'confirm' ? { paymentMode: mode } : {}),
              ...(action === 'record-refund'
                ? { reason: form.get('refundReason') }
                : {}),
              ...(action === 'reassign-table'
                ? { tableId: form.get('table') }
                : {}),
              ...(reason ? { overrideReason: reason } : {}),
            };
            void change({
              scope,
              id: target.row.id,
              action: target.option.id,
              data,
              key: target.option.key
                ? key.for({ id: target.row.id, action, data })
                : undefined,
            })
              .unwrap()
              .then(() => {
                setTarget(null);
                toast.success('Booking updated');
              })
              .catch((error: { message?: string }) => {
                toast.error(error.message ?? 'Booking update failed');
                if (!target.option.key) setTarget(null);
              });
          }}
        >
          {target && (
            <p className="typo-label">
              {target.row.customerName} · {target.row.ref ?? target.row.id}
            </p>
          )}
          {action === 'confirm' && (
            <label>
              Payment{' '}
              <select
                value={mode}
                onChange={(event) => setMode(event.target.value)}
              >
                <option value="pay_later">Pay later</option>
                <option value="pay_now">Pay now</option>
              </select>
            </label>
          )}
          {payment && (
            <>
              <label className="block">
                Method{' '}
                <select name="method">
                  {paymentMethods.map((method) => (
                    <option key={method}>{method}</option>
                  ))}
                </select>
              </label>
              <FormField label="Payment reference">
                <Input name="ref" maxLength={80} />
              </FormField>
            </>
          )}
          {action === 'record-refund' && (
            <FormField label="Refund reason" required>
              <Input
                name="refundReason"
                required
                minLength={5}
                maxLength={400}
              />
            </FormField>
          )}
          {action === 'reassign-table' && (
            <label className="block">
              Destination table{' '}
              <select name="table" required>
                <option value="">Select a table</option>
                {tables.currentData?.items
                  .filter(({ id }) => id !== target?.row.tableId)
                  .map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
              </select>
            </label>
          )}
          {(action === 'cancel' || action === 'reassign-table') &&
            allows(
              'override',
              action === 'cancel' ? 'Booking' : 'TableSession',
            ) && (
              <FormField label="Override reason">
                <Input name="overrideReason" minLength={5} maxLength={400} />
              </FormField>
            )}
          <Button type="submit" disabled={saving.isLoading}>
            {target?.option.label}
          </Button>
        </form>
      </Modal>
    </div>
  );
}
