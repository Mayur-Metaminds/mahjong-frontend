import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Button, Checkbox, Modal } from '@/components';
import { formatPrice } from '@/lib/formatPrice';
import {
  createDefaultPaymentParts,
  PaymentPartsEditor,
  validateAndBuildPayments,
} from './PaymentPartsEditor';
import type { PaymentInput } from './paymentTypes';

export function RecordManualPaymentDialog({
  remaining,
  available,
  busy = false,
  onClose,
  onRecord,
}: {
  remaining: number;
  available: number;
  busy?: boolean;
  onClose: () => void;
  onRecord: (data: PaymentInput) => void | Promise<unknown>;
}) {
  const [parts, setParts] = useState(() => createDefaultPaymentParts('UPI'));
  const [fullAmount, setFullAmount] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const canRecordFull = available === remaining && remaining > 0;
  const recordingFull = fullAmount && canRecordFull;
  const allowPartial = remaining > 0 && !recordingFull;
  const canSave = available > 0 || remaining === 0;
  const disabled = busy || saving;

  const close = () => {
    if (!savingRef.current) onClose();
  };

  const save = async () => {
    if (busy || savingRef.current || !canSave) return;
    const payment = validateAndBuildPayments(parts, available, allowPartial);
    if (!payment.ok) {
      toast.error(payment.error);
      return;
    }
    const { paymentMethod, paymentRef } = payment.data;
    // Send the amount reviewed in the dialog instead of asking the server to infer it.
    const data =
      recordingFull && paymentMethod
        ? {
            payments: [
              {
                method: paymentMethod,
                amountMinorUnits: available,
                paymentRef,
              },
            ],
          }
        : payment.data;

    savingRef.current = true;
    setSaving(true);
    try {
      if ((await onRecord(data)) !== false) onClose();
    } catch (error) {
      toast.error(
        (error as { message?: string }).message ?? 'Could not record payment',
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <Modal open trapFocus title="Record payment" onClose={close}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <div className="space-y-1">
          <p className="typo-label">Remaining {formatPrice(remaining)}</p>
          {available < remaining && (
            <p className="typo-caption">
              {formatPrice(available)} available to record after pending payment
              links.
            </p>
          )}
        </div>
        {canRecordFull && (
          <Checkbox
            label={`Record full amount · ${formatPrice(remaining)}`}
            checked={recordingFull}
            disabled={disabled}
            onChange={(checked) => {
              setFullAmount(checked);
              if (!checked)
                setParts((current) =>
                  current.map((part) => ({ ...part, amountStr: '' })),
                );
            }}
          />
        )}
        {canSave && (
          <PaymentPartsEditor
            totalInr={available / 100}
            allowPartial={allowPartial}
            parts={parts}
            onChange={setParts}
            disabled={disabled}
          />
        )}
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            disabled={saving}
            onClick={close}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={disabled || !canSave}>
            {saving ? 'Saving…' : 'Save payment'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
