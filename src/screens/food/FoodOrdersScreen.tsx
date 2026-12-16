import { useState } from 'react';
import { Plus, UtensilsCrossed } from 'lucide-react';
import {
  Badge,
  Button,
  DataTable,
  PageHeader,
  type DataTableColumn,
} from '@/components';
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
  const settleTarget =
    vm.orders.find(({ id }) => id === selectedOrderId) ?? null;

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
      render: (o) => (
        <Badge tone={o.paymentStatus === 'Paid' ? 'success' : 'warning'}>
          {o.paymentStatus === 'Paid'
            ? `Paid • ${o.paymentSummary}`
            : o.paymentStatus === 'Partially paid'
              ? `Partially paid • ₹${(o.paidAmountMinorUnits ?? 0) / 100}`
              : o.paymentStatus}
        </Badge>
      ),
    },
    {
      key: 'createdAt',
      header: 'Time',
      render: (o) => (
        <span className="typo-mono text-xs text-[var(--text-secondary)]">
          {new Date(o.createdAt).toLocaleString()}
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
        data={vm.orders}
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
