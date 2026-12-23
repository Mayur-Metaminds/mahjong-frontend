import { useState } from 'react';
import toast from 'react-hot-toast';
import { Button, FormField, Input } from '@/components';
import { useSubmissionKey } from '@/lib/http/submissionKey';
import type { FoodOrder } from '@/utils/data/food/foodData';
import { foodApi } from '../api/foodApi';
import type { useFoodScope } from '../hooks/useFoodScope';

type Action = 'cancel' | 'record-refund';

export function FoodOrderActions({ order, access, onEdit }: {
  order: FoodOrder;
  access: Pick<ReturnType<typeof useFoodScope>, 'scope' | 'allows'>;
  onEdit?: (order: FoodOrder) => void;
}) {
  const [action, setAction] = useState<Action>();
  const [reason, setReason] = useState('');
  const [paymentRef, setPaymentRef] = useState('');
  const [submit, { isLoading }] = foodApi.useFoodOrderActionMutation();
  const key = useSubmissionKey();
  const canCancel = !order.cancelledAt && access.allows('update', 'FoodOrder');
  const canEdit = canCancel && onEdit && order.orderType !== 'complementary' &&
    order.paymentStatus === 'To Be Paid' && !order.payments.some((row) => row.status === 'pending');
  const canRefund = order.cancelledAt && (order.paidAmountMinorUnits ?? 0) > 0 &&
    access.allows('refund', 'Payment');
  const selected = action === 'cancel' ? canCancel : canRefund;

  async function confirm() {
    if (!action || !selected || reason.trim().length < 5) return;
    const request = { scope: access.scope, id: order.id, action, reason: reason.trim(),
      paymentRef: action === 'record-refund' ? paymentRef.trim() || undefined : undefined };
    try {
      await submit({ ...request, key: key.for(request) }).unwrap();
      toast.success(action === 'cancel' ? 'Food order cancelled' : 'Refund recorded');
      setAction(undefined);
      setReason('');
      setPaymentRef('');
      key.clear();
    } catch (error) {
      toast.error((error as { message?: string }).message ?? 'Could not update order');
    }
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {canEdit && <Button type="button" variant="secondary" disabled={isLoading} onClick={() => onEdit(order)}>Edit order</Button>}
        {canCancel && <Button type="button" variant="secondary" disabled={isLoading} onClick={() => setAction('cancel')}>Cancel order</Button>}
        {canRefund && <Button type="button" variant="secondary" disabled={isLoading} onClick={() => setAction('record-refund')}>Record refund</Button>}
      </div>
      {action && selected && (
        <div className="space-y-2">
          {action === 'record-refund' && <p className="typo-caption">Record this after returning the manual payments. Use the payment provider for online payments.</p>}
          <FormField label={action === 'cancel' ? 'Cancellation reason' : 'Refund reason'}>
            <Input value={reason} maxLength={200} disabled={isLoading} onChange={(event) => setReason(event.target.value)} />
          </FormField>
          {action === 'record-refund' && (
            <FormField label="Refund reference (optional)">
              <Input value={paymentRef} maxLength={80} disabled={isLoading} onChange={(event) => setPaymentRef(event.target.value)} />
            </FormField>
          )}
          <Button type="button" disabled={reason.trim().length < 5 || isLoading} onClick={() => void confirm()}>
            {action === 'cancel' ? 'Confirm cancellation' : 'Confirm refund record'}
          </Button>
        </div>
      )}
    </>
  );
}
