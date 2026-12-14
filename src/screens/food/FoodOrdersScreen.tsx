import { useMemo, useState } from 'react';
import { Plus, UtensilsCrossed, X } from 'lucide-react';
import {
  Badge,
  Button,
  DataTable,
  PageHeader,
  type DataTableColumn,
} from '@/components';
import { DateTimeButton } from '@/components/ui/DateTimeButton';
import {
  FoodOrderPosModal,
  SettleOrderPaymentModal,
  useFoodOrders,
} from '@/modules/food';
import type { FoodOrder } from '@/utils/data/food/foodData';

export default function FoodOrdersScreen() {
  const vm = useFoodOrders();
  const [posOpen, setPosOpen] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string>();
  const [totalSort, setTotalSort] = useState<
    'none' | 'low_to_high' | 'high_to_low'
  >('none');

  const settleTarget =
    vm.orders.find(({ id }) => id === selectedOrderId) ?? null;

  const sortedOrders = useMemo(() => {
    if (totalSort === 'none') return vm.orders;

    return [...vm.orders].sort((a, b) => {
      const diff = a.totalAmountInr - b.totalAmountInr;
      return totalSort === 'low_to_high' ? diff : -diff;
    });
  }, [vm.orders, totalSort]);

  const columns: DataTableColumn<FoodOrder>[] = [
    {
      key: 'ref',
      header: 'Order Ref',
      sortValue: (o) => o.orderRef,
      render: (o) => (
        <div className="flex items-center gap-2">
          <UtensilsCrossed className="h-3.5 w-3.5 text-[var(--icon-accent)]" />
          <span className="typo-mono font-semibold">{o.orderRef}</span>
        </div>
      ),
    },
    {
      key: 'table',
      header: 'Table (Ref)',
      sortValue: (o) => o.tableName,
      render: (o) => (
        <div>
          <p className="font-medium">{o.tableName}</p>
          {(o.customerName || o.customerPhone) && (
            <p className="typo-caption">
              {[o.customerName, o.customerPhone].filter(Boolean).join(' • ')}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'items',
      header: 'Items',
      render: (o) => (
        <p className="max-w-xs truncate text-xs text-[var(--text-secondary)]">
          {o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
        </p>
      ),
    },
    {
      key: 'total',
      header: 'Total',
      sortValue: (o) => o.totalAmountInr,
      render: (o) => (
        <span className="typo-mono font-semibold">₹{o.totalAmountInr}</span>
      ),
    },
    {
      key: 'payment',
      header: 'Payment',
      sortValue: (o) => o.paymentStatus,
      render: (o) => (
        <Badge tone={o.paymentStatus === 'Paid' ? 'success' : 'warning'}>
          {o.paymentStatus === 'Paid'
            ? `Paid • ${o.paymentMethod ?? 'Cash'}`
            : 'To Be Paid'}
        </Badge>
      ),
    },
    {
      key: 'createdAtDate',
      header: 'Date',
      render: (o) => (
        <span className="typo-mono text-xs text-[var(--text-secondary)]">
          {new Date(o.createdAt).toLocaleDateString()}
        </span>
      ),
    },
    {
      key: 'createdAtTime',
      header: 'Time',
      render: (o) => (
        <span className="typo-mono text-xs text-[var(--text-secondary)]">
          {new Date(o.createdAt).toLocaleTimeString()}
        </span>
      ),
    },

  ];


  return (
    <div className="space-y-6">
      <PageHeader
        title="Food & Beverage Orders"
        subtitle="Place table food orders and track Paid or To Be Paid status."
        actions={
          <Button
            size="sm"
            disabled={!vm.canCreate}
            onClick={() => setPosOpen(true)}
          >
            <Plus className="h-3.5 w-3.5" />
            Food Order
          </Button>
        }
      />

      <DataTable
        columns={columns}
        data={sortedOrders}
        serverPagination={vm.pagination}
        emptyTitle={
          vm.loading
            ? 'Loading orders…'
            : vm.failed
              ? 'Could not load orders'
              : 'No orders found'
        }
        rowKey={(o) => o.id}
        stickyHeader
        filters={[
          {
            key: 'payment',
            label: 'Payment',
            options: [
              { label: 'Paid', value: 'paid' },
              { label: 'Paid by Card', value: 'card' },
              { label: 'Paid by UPI', value: 'upi' },
              { label: 'Paid by Cash', value: 'cash' },
              { label: 'To Be Paid', value: 'to_be_paid' },
            ],
            predicate: (order, value) => {
              if (value === 'to_be_paid') {
                return order.paymentStatus === 'To Be Paid';
              }
              if (value === 'paid') {
                return order.paymentStatus === 'Paid';
              }
              if (order.paymentStatus !== 'Paid') return false;

              const method = (order.paymentMethod ?? 'Cash').toLowerCase();
              return method === value;
            },
            onChange: (value) => {
              if (value === 'to_be_paid') {
                vm.setPaymentStatus('to_be_paid');
              } else if (
                value === 'paid' ||
                value === 'card' ||
                value === 'upi' ||
                value === 'cash'
              ) {
                // Fetch all 'paid' rows from server so client predicate can filter by Card/UPI/Cash
                vm.setPaymentStatus('paid');
              } else {
                vm.setPaymentStatus('all');
              }
            },
            showInToolbar: false,
          },
          {
            key: 'total',
            label: 'Total',
            options: [
              { label: 'Low to High', value: 'low_to_high' },
              { label: 'High to Low', value: 'high_to_low' },
            ],
            predicate: () => true,
            onChange: (value) =>
              setTotalSort(
                value === 'low_to_high' || value === 'high_to_low'
                  ? value
                  : 'none',
              ),
            showInToolbar: false,
          },
          {
            key: 'table',
            label: 'Table',
            options: [
              { label: 'Counter / Walk In', value: 'counter-walk-in' },
              { label: 'Table 01', value: 'table-01' },
              { label: 'Table 02', value: 'table-02' },
              { label: 'Table 03', value: 'table-03' },
              { label: 'Table 04', value: 'table-04' },
              { label: 'Table 05', value: 'table-05' },
              { label: 'Table 06', value: 'table-06' },
              { label: 'VIP Amber', value: 'vip-amber' },
              { label: 'VIP Jade', value: 'vip-jade' },
              { label: 'VIP Ruby', value: 'vip-ruby' },
              { label: 'VIP Sapphire', value: 'vip-sapphire' },
            ],
            predicate: (order, value) => {
              const normalizedTable = (order.tableName ?? '')
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-|-$/g, '');

              return normalizedTable === value;
            },
            showInToolbar: false,
          },
          {
            key: 'createdAtDate',
            label: 'Date',
            options: [],
            predicate: (order, value) => {
              const date = new Date(order.createdAt);
              const localDate = [
                date.getFullYear(),
                String(date.getMonth() + 1).padStart(2, '0'),
                String(date.getDate()).padStart(2, '0'),
              ].join('-');
              return localDate === value;
            },
            onChange: vm.setCreatedAtDate,
            renderControl: (value, onChange) => (
              <div className="inline-flex items-center gap-1">
                <DateTimeButton
                  mode="date"
                  size="sm"
                  value={value === 'all' ? '' : value}
                  onChange={onChange}
                />
                {value !== 'all' && (
                  <button
                    type="button"
                    aria-label="Clear date filter"
                    onClick={() => onChange('all')}
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ),
            showInToolbar: false,
          },
        ]}
        highlightRow={(o) => o.paymentStatus === 'To Be Paid'}
        onRowClick={(o) => setSelectedOrderId(o.id)}
        pageSize={10}
        searchPlaceholder="Search order ref, table, or customer..."
        onSearchChange={vm.setSearch}
      />

      <FoodOrderPosModal open={posOpen} onClose={() => setPosOpen(false)} />

      <SettleOrderPaymentModal
        key={settleTarget?.id}
        order={settleTarget}
        busy={vm.busy}
        canSettle={vm.canSettle}
        onClose={() => setSelectedOrderId(undefined)}
        onConfirm={vm.settleOrder}
      />
    </div>
  );
}

