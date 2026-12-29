import { AuditHistory } from '@/components/data-display/AuditHistory';
import { FoodOrderActions } from './FoodOrderActions';
import { useFoodScope } from '../hooks/useFoodScope';
import { TaxBreakdown } from '@/modules/taxes/TaxBreakdown';
import { formatPrice } from '@/lib/formatPrice';
import { Badge, Button, Modal } from '@/components';
import { PaymentSettlement } from '@/components/payments/PaymentSettlement';
import { PaymentTimeline } from '@/components/payments/PaymentTimeline';
import type { FoodOrder } from '@/utils/data/food/foodData';
import { foodApi, type FoodPaymentInput } from '../api/foodApi';

interface SettleOrderPaymentModalProps {
  order: FoodOrder | null;
  onClose: () => void;
  busy: boolean;
  canSettle: boolean;
  onEdit?: (order: FoodOrder) => void;
  onConfirm: (
    payload: FoodPaymentInput & { orderId: string },
  ) => Promise<boolean>;
}

export function SettleOrderPaymentModal({
  order,
  onClose,
  onConfirm,
  busy,
  canSettle,
  onEdit,
}: SettleOrderPaymentModalProps) {
  const { scope, ready, allows } = useFoodScope();
  const details = foodApi.useFoodOrderDetailsQuery(
    { scope, id: order?.id ?? '' },
    { skip: !order || !ready || !allows('read', 'DomainAudit') },
  );
  if (!order) return null;

  const isPaid = order.paymentStatus === 'Paid';
  const canRecord =
    canSettle && !order.cancelledAt && (order.remainingAmountMinorUnits ?? order.totalAmountMinorUnits) > 0 &&
    (order.paymentStatus === 'To Be Paid' ||
      order.paymentStatus === 'Partially paid');

  return (
    <Modal
      open
      onClose={busy ? () => undefined : onClose}
      title={`   ${order.orderRef}`}
      subtitle={`${order.tableName}${order.customerName ? ` • ${order.customerName}` : ''} • ₹${order.totalAmountInr}`}
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-muted)]/40 px-3.5 py-2.5 text-xs">
          <div>
            <p className="typo-caption">Payment Status</p>
            <p className="mt-0.5 font-semibold text-[var(--text-primary)]">
              ₹{order.totalAmountInr}
              {isPaid ? ` • ${order.paymentSummary}` : ''}
              {!isPaid && order.paymentMethod
                ? ` • ${order.paymentMethod}`
                : ''}
              {order.payments.length <= 1 && order.paymentRef
                ? ` (${order.paymentRef})`
                : ''}
            </p>
          </div>
          <Badge tone={isPaid ? 'success' : 'warning'}>
            {order.cancelledAt ? 'Cancelled' : order.paymentStatus}
          </Badge>
        </div>

        <div className="space-y-1.5 rounded-[var(--radius-md)] border border-[var(--border-default)] p-3 text-xs">
          {order.items.map((item) => (
  <div
    key={item.menuItemId}
    className="flex items-start justify-between gap-3"
  >
    <div className="min-w-0">
      <p className="text-[var(--text-primary)]">
        {item.quantity} × {item.name}
      </p>
      {order.customPriceMinorUnits == null && !order.discountAmountMinorUnits && item.taxBreakdown?.map((line) => (
        <p key={line.taxRuleId} className="typo-caption">
          {line.name} ({line.rateBps / 100}%) · {formatPrice(line.taxMinorUnits)}
        </p>
      ))}

      {item.addOns?.length > 0 && (
        <div className="ml-4 mt-1 space-y-0.5">
          {item.addOns.map((addOn, index) => (
            <p
              key={`${item.menuItemId}-addon-${index}`}
              className=" text-[var(--text-primary)]"
            >
              + {addOn.name}
            </p>
          ))}
        </div>
      )}
    </div>

    {/* <span className="shrink-0 typo-mono font-medium"> */}
      {/* ₹{item.lineTotalInr} */}
      {/* ₹{(item.baseUnitPriceInr * item.quantity).toFixed(2)}
    </span> */}

    <div className="shrink-0 text-right">
  <p className="typo-mono font-medium">
    ₹{(item.baseUnitPriceInr * item.quantity).toFixed(2)}
  </p>

  {item.addOns?.length > 0 && (
    <div className="mt-1 space-y-0.5">
      {item.addOns.map((addOn, index) => (
        <p
          key={`${item.menuItemId}-addon-price-${index}`}
          className="typo-mono text-[11px] text-[var(--text-muted)]"
        >
          ₹{((addOn.priceMinorUnits * item.quantity) / 100).toFixed(2)}
        </p>
      ))}
    </div>
  )}
</div>
  </div>
))}
        </div>

        <TaxBreakdown totals={{ ...order, taxInclusive: true }} />
        <PaymentTimeline payments={order.payments} />
        {canRecord && (
          <PaymentSettlement
            target="food-orders"
            id={order.id}
            remainingAmountMinorUnits={
              order.remainingAmountMinorUnits ?? order.totalAmountMinorUnits
            }
            payments={order.payments}
            busy={busy}
            onRecord={async (data) => {
              if (await onConfirm({ ...data, orderId: order.id })) onClose();
            }}
          />
        )}
        {ready && <FoodOrderActions order={order} access={{ scope, allows }} onEdit={onEdit} />}
        <AuditHistory title="Order History" entries={details.currentData?.auditHistory ?? []} />
        <div className="flex justify-end pt-2">
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={onClose}
          >
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
}
