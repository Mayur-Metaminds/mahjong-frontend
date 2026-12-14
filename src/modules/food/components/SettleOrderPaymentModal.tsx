import { useState } from 'react';
import { Badge, Button, Dropdown, FormField, Input, Modal } from '@/components';
import type { FoodOrder, FoodPaymentMethod } from '@/utils/data/food/foodData';

interface SettleOrderPaymentModalProps {
  order: FoodOrder | null;
  onClose: () => void;
  busy: boolean;
  canSettle: boolean;
  onConfirm: (payload: {
    orderId: string;
    paymentMethod: FoodPaymentMethod;
    paymentRef?: string;
  }) => Promise<boolean>;
}

export function SettleOrderPaymentModal({
  order,
  onClose,
  onConfirm,
  busy,
  canSettle,
}: SettleOrderPaymentModalProps) {
  const [paymentMethod, setPaymentMethod] = useState<FoodPaymentMethod>('UPI');
  const [paymentRef, setPaymentRef] = useState('');

  if (!order) return null;

  const isPaid = order.paymentStatus === 'Paid';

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
              {order.paymentMethod ? ` • ${order.paymentMethod}` : ''}
              {order.paymentRef ? ` (${order.paymentRef})` : ''}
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
              <span className="text-[var(--text-primary)]">
                {item.quantity} × {item.name}
              </span>
              <span className="typo-mono font-medium">
                ₹{item.lineTotalInr}
              </span>
            </div>
          ))}
        </div>

        {!isPaid && canSettle ? (
          <>
            <FormField label="Payment Method" required>
              <Dropdown
                fullWidth
                value={paymentMethod}
                onChange={(v) => setPaymentMethod(v as FoodPaymentMethod)}
                options={[
                  { label: 'UPI', value: 'UPI' },
                  { label: 'Cash', value: 'Cash' },
                  { label: 'Card', value: 'Card' },
                ]}
              />
            </FormField>

            {paymentMethod !== 'Cash' && (
              <FormField label="UTR / Slip Reference (Optional)">
                <Input
                  type="text"
                  placeholder="e.g. UTR123456"
                  maxLength={80}
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                />
              </FormField>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                disabled={busy}
                onClick={onClose}
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={busy}
                onClick={async () => {
                  const saved = await onConfirm({
                    orderId: order.id,
                    paymentMethod,
                    paymentRef: paymentRef.trim() || undefined,
                  });
                  if (saved) onClose();
                }}
              >
                Mark Paid (₹{order.totalAmountInr})
              </Button>
            </div>
          </>
        ) : (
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
        )}
      </div>
    </Modal>
  );
}
