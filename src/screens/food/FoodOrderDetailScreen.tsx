import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CreditCard, Pencil, User, UtensilsCrossed } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  PageSkeleton,
} from '@/components';
import { AuditHistory } from '@/components/data-display/AuditHistory';
import { PaymentSettlement } from '@/components/payments/PaymentSettlement';
import { PaymentTimeline } from '@/components/payments/PaymentTimeline';
import { formatPrice } from '@/lib/formatPrice';
import {
  FoodOrderPosModal,
  useFoodOrders,
} from '@/modules/food';
import { FoodOrderActions } from '@/modules/food/components/FoodOrderActions';
import { foodApi } from '@/modules/food/api/foodApi';
import { useFoodScope } from '@/modules/food/hooks/useFoodScope';
import { TaxBreakdown } from '@/modules/taxes/TaxBreakdown';
import { toFoodOrder, type FoodOrder } from '@/utils/data/food/foodData';

export default function FoodOrderDetailScreen() {
  const { orderId = '' } = useParams<{ orderId: string }>();
  return <FoodOrderDetail key={orderId} orderId={orderId} />;
}

function FoodOrderDetail({ orderId }: { orderId: string }) {
  const navigate = useNavigate();
  const { scope, ready, allows } = useFoodScope();
  const vm = useFoodOrders();
  const [editingOrder, setEditingOrder] = useState<FoodOrder>();

  const details = foodApi.useFoodOrderDetailsQuery(
    { scope, id: orderId },
    { skip: !ready || !orderId || !allows('read', 'FoodOrder') },
  );

  if (details.isLoading) {
    return <PageSkeleton />;
  }

  if (!details.currentData) {
    return (
      <div className="space-y-4">
        <Button variant="secondary" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </Button>
        <Card className="p-6 text-center">
          <p className="typo-h3">Food order not found</p>
          <p className="typo-caption mt-1">
            Check the selected store and your food order permissions.
          </p>
        </Card>
      </div>
    );
  }

  const raw = details.currentData;
  const order = toFoodOrder(raw);
  const isCancelled = !!order.cancelledAt;
  const isPaid = order.paymentStatus === 'Paid';
  const canRecord =
    vm.canSettle &&
    !isCancelled &&
    (order.remainingAmountMinorUnits ?? order.totalAmountMinorUnits) > 0 &&
    (order.paymentStatus === 'To Be Paid' ||
      order.paymentStatus === 'Partially paid');
  const canEdit =
    !isCancelled &&
    !isPaid &&
    allows('update', 'FoodOrder') &&
    order.orderType !== 'complementary';

  const statusTone = isCancelled
    ? 'danger'
    : isPaid
      ? 'success'
      : order.paymentStatus === 'Partially paid' ||
          order.paymentStatus === 'To Be Paid'
        ? 'warning'
        : 'primary';

  const totalMinor = order.totalAmountMinorUnits;
  const paidMinor =
    order.paidAmountMinorUnits ?? (isPaid ? totalMinor : 0);
  const remainingMinor =
    order.remainingAmountMinorUnits ?? Math.max(0, totalMinor - paidMinor);

  const methods = [
    ...new Set(
      order.payments
        .filter(
          (row) => row.direction === 'payment' && row.status === 'successful',
        )
        .map(({ method }) => method),
    ),
  ];
  const methodSummary = methods.join(' + ') || order.paymentMethod || '';

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Button variant="secondary" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </Button>
        <PageHeader
          title={`Order #${order.orderRef}`}
          subtitle={`${order.tableName} • ${new Date(order.createdAt).toLocaleString()}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={statusTone}>
                {isCancelled ? 'Cancelled' : order.paymentStatus}
              </Badge>
              {canEdit && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setEditingOrder(order)}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Order
                </Button>
              )}
            </div>
          }
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="space-y-4">
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-[var(--icon-accent)]" />
            <h3 className="typo-h3">Customer &amp; Table Details</h3>
          </div>
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <dt className="typo-caption">Customer Name</dt>
              <dd className="mt-0.5 font-medium text-[var(--text-primary)]">
                {order.customerName || 'Walk-in Guest'}
              </dd>
            </div>
            <div>
              <dt className="typo-caption">Phone Number</dt>
              <dd className="mt-0.5 font-medium text-[var(--text-primary)]">
                {order.customerPhone || '—'}
              </dd>
            </div>
            <div>
              <dt className="typo-caption">Table / Counter</dt>
              <dd className="mt-0.5 font-medium text-[var(--text-primary)]">
                {order.tableName}
              </dd>
            </div>
            <div>
              <dt className="typo-caption">Order Type</dt>
              <dd className="mt-0.5 font-medium capitalize text-[var(--text-primary)]">
                {order.orderType ?? 'paid'}
              </dd>
            </div>
            {order.customPriceReason && (
              <div className="col-span-2">
                <dt className="typo-caption">Custom Price Reason</dt>
                <dd className="mt-0.5 text-[var(--text-secondary)]">
                  {order.customPriceReason}
                </dd>
              </div>
            )}
          </dl>
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center gap-2">
            <UtensilsCrossed className="h-4 w-4 text-[var(--icon-accent)]" />
            <h3 className="typo-h3">Order Items ({order.items.length})</h3>
          </div>
          <div className="space-y-2 text-xs">
            {order.items.map((item) => (
              <div
                key={item.menuItemId}
                className="flex items-start justify-between gap-3 rounded-[var(--radius-sm)] border border-[var(--border-default)] p-2.5"
              >
                <div className="min-w-0">
                  <p className="font-medium text-[var(--text-primary)]">
                    {item.quantity} × {item.name}
                  </p>
                  <p className="typo-caption">
                    ₹{item.baseUnitPriceInr.toFixed(2)} each
                  </p>
                  {item.addOns?.length > 0 && (
                    <div className="mt-1 space-y-0.5">
                      {item.addOns.map((addOn, index) => (
                        <p
                          key={`${item.menuItemId}-addon-${index}`}
                          className="typo-caption"
                        >
                          + {addOn.name} (₹
                          {(addOn.priceMinorUnits / 100).toFixed(2)})
                        </p>
                      ))}
                    </div>
                  )}
                </div>
                <div className="shrink-0 text-right">
                  <p className="typo-mono font-semibold text-[var(--text-primary)]">
                    ₹{(item.baseUnitPriceInr * item.quantity).toFixed(2)}
                  </p>
                  {item.addOns?.map((addOn, index) => (
                    <p
                      key={`${item.menuItemId}-addon-price-${index}`}
                      className="typo-mono text-[11px] text-[var(--text-muted)]"
                    >
                      +₹{((addOn.priceMinorUnits * item.quantity) / 100).toFixed(2)}
                    </p>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-[var(--icon-accent)]" />
            <h3 className="typo-h3">Payment &amp; Tax Breakdown</h3>
          </div>
          <Badge tone={statusTone}>
            {isCancelled ? 'Cancelled' : order.paymentStatus}
          </Badge>
        </div>

        <div
          className={`grid grid-cols-1 gap-3 text-xs ${methodSummary ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}
        >
          <div>
            <p className="typo-caption">Total amount</p>
            <p className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">
              {formatPrice(totalMinor)}
            </p>
          </div>
          <div>
            <p className="typo-caption">
              {isCancelled ? 'Net paid' : 'Paid / remaining'}
            </p>
            <p className="mt-0.5 font-medium text-[var(--text-primary)]">
              {formatPrice(paidMinor)}
              {!isCancelled &&
                (remainingMinor > 0
                  ? ` • ${formatPrice(remainingMinor)} due`
                  : ' • Settled')}
            </p>
          </div>
          {methodSummary && (
            <div>
              <p className="typo-caption">Payment methods</p>
              <p className="mt-0.5 font-medium text-[var(--text-primary)]">
                {methodSummary}
              </p>
            </div>
          )}
        </div>

        <TaxBreakdown totals={{ ...order, taxInclusive: true }} />
        <PaymentTimeline payments={order.payments} />

        {canRecord && (
          <PaymentSettlement
            target="food-orders"
            id={order.id}
            remainingAmountMinorUnits={remainingMinor}
            payments={order.payments}
            busy={vm.busy}
            onRecord={async (data) =>
              vm.settleOrder({ ...data, orderId: order.id })
            }
          />
        )}

        {ready && (
          <FoodOrderActions
            order={order}
            access={{ scope, allows }}
            onEdit={(target) => setEditingOrder(target)}
          />
        )}
      </Card>

      <Card>
        <AuditHistory
          title="Order History"
          entries={raw.auditHistory ?? []}
        />
      </Card>

      <FoodOrderPosModal
        open={!!editingOrder}
        editingOrder={editingOrder}
        onClose={() => setEditingOrder(undefined)}
      />
    </div>
  );
}
