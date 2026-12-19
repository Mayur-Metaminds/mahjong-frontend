import { TaxBreakdown } from '@/modules/taxes/TaxBreakdown';
import { formatPrice } from '@/lib/formatPrice';
import { Badge, Button, Modal } from '@/components';
import { PaymentSettlement } from '@/components/payments/PaymentSettlement';
import { PaymentTimeline } from '@/components/payments/PaymentTimeline';
import type { FoodOrder } from '@/utils/data/food/foodData';
import type { FoodPaymentInput } from '../api/foodApi';

interface SettleOrderPaymentModalProps {
  order: FoodOrder | null;
  onClose: () => void;
  busy: boolean;
  canSettle: boolean;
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
}: SettleOrderPaymentModalProps) {
  if (!order) return null;

  const isPaid = order.paymentStatus === 'Paid';
  const canRecord =
    canSettle &&
    (order.paymentStatus === 'To Be Paid' ||
      order.paymentStatus === 'Partially paid');

  return (
    <Modal
      open
      onClose={busy ? () => undefined : onClose}
      title={`Food Order — ${order.orderRef}`}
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
            {order.paymentStatus}
          </Badge>
        </div>

        <div className="space-y-1.5 rounded-[var(--radius-md)] border border-[var(--border-default)] p-3 text-xs">
          {order.items.map((item) => (
            <div
              key={item.menuItemId}
              className="flex items-center justify-between"
            >
              <div>
                <p className="text-[var(--text-primary)]">{item.quantity} × {item.name}</p>
                {item.taxBreakdown?.map((line) => (
                  <p key={line.taxRuleId} className="typo-caption">
                    {line.name} ({line.rateBps / 100}%) · {formatPrice(line.taxMinorUnits)}
                  </p>
                ))}
              </div>
              <span className="typo-mono font-medium">
                ₹{item.lineTotalInr}
              </span>
            </div>
          ))}
        </div>

        <TaxBreakdown totals={order} />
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
