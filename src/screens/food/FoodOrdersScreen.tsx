import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Download, Pencil, X } from 'lucide-react';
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
import { useStorePath } from '@/modules/session/storePath';
import type { FoodOrder } from '@/utils/data/food/foodData';

const dietaryTagLabels: Record<string, string> = {
  VEGETARIAN: 'Vegetarian',
  CONTAINS_EGG: 'Contains egg',
  MEAT_POULTRY: 'Meat / poultry',
  JAIN_FRIENDLY: 'Jain-friendly',
};
export const dietaryTagTones: Record<string, "success" | "warning" | "danger" | "neutral"> = {
  VEGETARIAN: 'success',
  CONTAINS_EGG: 'warning',
  MEAT_POULTRY: 'danger',
  JAIN_FRIENDLY: 'neutral',
};

export default function FoodOrdersScreen({
  embedded = false,
}: {
  embedded?: boolean;
}) {
  const navigate = useNavigate();
  const path = useStorePath();
  const vm = useFoodOrders();
  const [posOpen, setPosOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<FoodOrder>();
  const [selectedOrderId, setSelectedOrderId] = useState<string>();

  const settleTarget =
    vm.orders.find(({ id }) => id === selectedOrderId) ?? null;

  const columns: DataTableColumn<FoodOrder>[] = [
    // {
    //   key: 'ref',
    //   header: 'Order Ref',
    //   sortValue: (o) => o.orderRef,
    //   render: (o) => (
    //     <div className="flex items-center gap-2">
    //       <UtensilsCrossed className="h-3.5 w-3.5 text-[var(--icon-accent)]" />
    //       <span className="typo-mono font-semibold">{o.orderRef}</span>
    //     </div>
    //   ),
    // },
    {
      key: 'table',
      header: 'Table (Ref)',
      sortValue: (o) => o.tableName,
      className: 'w-[22%]',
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
    // {
    //   key: 'items',
    //   header: 'Items',
    //   className: 'w-[30%]',
    //   render: (o) => (
    //     <p className="max-w-xs truncate text-xs text-[var(--text-secondary)]">
    //       {o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
    //     </p>
    //   ),
    // },
    {
    key: 'items',
    header: 'Items',
    className: 'w-[30%]',
    render: (o) => (
      <div className="flex flex-col gap-3">
        {o.items.map((item) => (
          <p
            key={item.menuItemId}
            className="text-xs text-[var(--text-secondary)]"
          >
            {item.quantity}× {item.name}

                      {item.addOns?.length > 0 && (
            <div className="ml-3 mt-0.5 flex flex-col gap-0.5">
              {item.addOns.map((addOn, index) => (
                <p
                  key={`${item.menuItemId}-addon-${index}`}
                  className="text-[11px] text-[var(--text-muted)]"
                >
                  Dip: {addOn.name} (+₹
                  {(addOn.priceMinorUnits / 100).toFixed(2)})
                </p>
              ))}
            </div>
          )}
          </p>
        ))}
      </div>
    ),
  },
  {
    key: 'dietary',
    header: 'Dietary Classification',
    className: 'w-[20%]',
    render: (o) => (
      <div className="flex flex-col gap-2">
        {o.items.map((item) => (
          <div key={item.menuItemId} className="flex flex-wrap gap-1">
            {(item.dietaryTags ?? []).length > 0 ? (
              item.dietaryTags.map((tag) => (
                // <Badge key={tag} tone="neutral">
                <Badge key={tag} tone={dietaryTagTones[tag] ?? "neutral"}>
                  {dietaryTagLabels[tag] ?? tag}
                </Badge>
              ))
            ) : (
              <span className="text-xs text-[var(--text-muted)]">—</span>
            )}
          </div>
        ))}
      </div>
    ),
  },
    {
      key: 'total',
      header: 'Total',
      sortValue: (o) => o.totalAmountInr,
      className: 'w-[12%]',
      render: (o) => (
        <span className="typo-mono font-semibold">₹{o.totalAmountInr}</span>
      ),
    },
    {
      key: 'payment',
      header: 'Payment',
      sortValue: (o) => o.paymentStatus,
      className: 'w-[16%]',
      // render: (o) => (
      //   <Badge tone={o.paymentStatus === 'Paid' ? 'success' : 'warning'}>
      //     {o.paymentStatus === 'Paid'
      //       ? `Paid • ${o.paymentSummary}`
      //       : o.paymentStatus === 'Partially paid'
      //         ? `Partially paid • ₹${(o.paidAmountMinorUnits ?? 0) / 100}`
      //         : o.paymentStatus}
      //   </Badge>
      // ),
       render: (o) => (
    <div className="flex flex-col items-start gap-1">
      <Badge
        tone={
          o.paymentStatus === 'Paid'
            ? 'success'
            : o.paymentStatus === 'Partially paid'
              ? 'warning'
              : 'warning'
        }
      >
        {o.cancelledAt ? 'Cancelled' : o.paymentStatus}
      </Badge>

      {o.paymentStatus === 'Paid' && o.paymentSummary && (
        <span className="text-[11px] leading-4 text-[var(--text-secondary)]">
          {o.paymentSummary}
        </span>
      )}

      {o.paymentStatus === 'Partially paid' && (
        <span className="text-[11px] leading-4 text-[var(--text-secondary)]">
          ₹{(o.paidAmountMinorUnits ?? 0) / 100} received
        </span>
      )}
    </div>
  ),
    },
    {
      key: 'createdAtDate',
      header: 'Date',
      className: 'w-[10%]',
      render: (o) => (
        <span className="typo-mono text-xs text-[var(--text-secondary)]">
          {new Date(o.createdAt).toLocaleDateString()}
        </span>
      ),
    },
    {
      key: 'createdAtTime',
      header: 'Time',
      className: 'w-[10%]',
      render: (o) => (
        <span className="typo-mono text-xs text-[var(--text-secondary)]">
          {new Date(o.createdAt).toLocaleTimeString()}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (o) => (
        <Button
          size="sm"
          variant="secondary"
          onClick={(event) => {
            event.stopPropagation();
            navigate(path(`food/orders/${o.id}`));
          }}
        >
          <Pencil className="h-3.5 w-3.5" />
          Edit
        </Button>
      ),
    },
  ];


  return (
    <div className="space-y-6">
      {/* <PageHeader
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
      /> */}
      {!embedded && (
        <PageHeader
          title="Food & Beverage Orders"
          subtitle="Place table food orders and track Paid or To Be Paid status."
          actions={
            <div className="flex items-center justify-between gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={vm.exporting || vm.loading}
                onClick={vm.exportOrdersCsv}
              >
                <Download className="h-3.5 w-3.5" />
                {vm.exporting ? 'Exporting…' : 'Export CSV'}
              </Button>
              <Button
                size="sm"
                disabled={!vm.canCreate}
                onClick={() => setPosOpen(true)}
              >
                <Plus className="h-3.5 w-3.5" />
                Food Order
              </Button>
            </div>
          }
        />
      )}


       <div
        className={`transition-opacity duration-200 ease-out ${
          vm.loading ? 'pointer-events-none opacity-60' : 'opacity-100'
        }`}
      >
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
        filters={[
          {
            key: 'payment',
            label: 'Payment',
            value: vm.paymentFilterValue,
            options: [
              { label: 'Paid', value: 'paid' },
              { label: 'Paid by Card', value: 'card' },
              { label: 'Paid by UPI', value: 'upi' },
              { label: 'Paid by Cash', value: 'cash' },
              { label: 'To Be Paid', value: 'to_be_paid' },
            ],
            predicate: () => true,
            onChange: vm.setPaymentFilter,
            showInToolbar: false,
          },
          {
  key: 'dietary',
  label: 'Dietary Classification',
  value: vm.dietaryFilter,
  options: [
    { label: 'Vegetarian', value: 'VEGETARIAN' },
    { label: 'Contains egg', value: 'CONTAINS_EGG' },
    { label: 'Meat / poultry', value: 'MEAT_POULTRY' },
    { label: 'Jain-friendly', value: 'JAIN_FRIENDLY' },
  ],
  predicate: () => true,
  onChange: vm.setDietaryFilter,
  showInToolbar: false,
},
          {
            key: 'total',
            label: 'Total',
            value: vm.totalSortValue,
            options: [
              { label: 'Low to High', value: 'low_to_high' },
              { label: 'High to Low', value: 'high_to_low' },
            ],
            predicate: () => true,
            onChange: (value) =>
              vm.setTotalSort(
                value === 'low_to_high'
                  ? 'asc'
                  : value === 'high_to_low'
                    ? 'desc'
                    : 'none',
              ),
            showInToolbar: false,
          },
          {
          key: 'table',
          label: 'Table',
          value: vm.tableFilterValue,
          options: [
            { label: 'Counter / Walk In', value: 'counter' },
            ...vm.tables.map(({ id, name }) => ({ label: name, value: id })),
          ],
          // predicate: (o, value) => {
          //   if (!value || value === 'all') return true;
          //   const orderTable = (o.tableName ?? '').trim().toLowerCase();
          //   if (value === 'counter') {
          //     return (
          //       orderTable.includes('counter') || orderTable.includes('walk')
          //     );
          //   }
          //   const selected = vm.tables.find((t) => t.id === value);
          //   if (!selected) return true;
          //   return orderTable === selected.name.trim().toLowerCase();
          // },
          predicate:()=>true,
          onChange: vm.setTableFilter,
          showInToolbar: false,
        },
          {
            key: 'createdAtDate',
            label: 'Date',
            value: vm.createdAtDateValue,
            options: [],
            predicate: () => true,
            onChange: vm.setCreatedAtDate,
            renderControl: (value: string, onChange: (value: string) => void) => (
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
        highlightRow={(o) => !o.cancelledAt && o.paymentStatus === 'To Be Paid'}
        onRowClick={(o) => setSelectedOrderId(o.id)}
        pageSize={10}
        searchPlaceholder="Search order ref, table, or customer..."
        onSearchChange={vm.setSearch}
      />
      </div>

      <FoodOrderPosModal
        open={posOpen || !!editingOrder}
        editingOrder={editingOrder}
        onClose={() => {
          setPosOpen(false);
          setEditingOrder(undefined);
        }}
      />

      <SettleOrderPaymentModal
        key={settleTarget?.id}
        order={settleTarget}
        busy={vm.busy}
        canSettle={vm.canSettle}
        onClose={() => setSelectedOrderId(undefined)}
        onConfirm={vm.settleOrder}
        onEdit={(order) => {
          setSelectedOrderId(undefined);
          navigate(path(`food/orders/${order.id}`));
        }}
      />
    </div>
  );
}

