import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Button, FormField, Input } from '@/components';
import { useAppDispatch } from '@/app/hooks';
import { formatPrice } from '@/lib/formatPrice';
import { useSubmissionKey } from '@/lib/http/submissionKey';
import { baseApi } from '@/lib/http/baseApi';
import { useStoreFeatures } from '@/modules/session/useStoreFeatures';
import { useTenantAccess } from '@/modules/access/hooks/useTenantAccess';
import {
  createDefaultPaymentParts,
  PaymentPartsEditor,
  validateAndBuildPayments,
} from './PaymentPartsEditor';
import {
  paymentLinksApi,
  paymentLinkTags,
  type PaymentLinkTarget,
} from './paymentLinksApi';
import type { PaymentInput, PaymentTransaction } from './paymentTypes';
import { RecordManualPaymentDialog } from './RecordManualPaymentDialog';

interface PaymentSettlementProps {
  target: PaymentLinkTarget;
  id: string;
  remainingAmountMinorUnits: number;
  payments?: PaymentTransaction[];
  busy?: boolean;
  onRecord: (data: PaymentInput) => void | Promise<unknown>;
}

export function PaymentSettlement({
  target,
  id,
  remainingAmountMinorUnits,
  payments = [],
  busy,
  onRecord,
}: PaymentSettlementProps) {
  const access = useTenantAccess();
  const canCreateLink = useStoreFeatures().enabled('online_payment_links_enabled');
  const dispatch = useAppDispatch();
  const scope = { ...access.scope, storeId: access.storeId ?? '' };
  const canRecord =
    !!scope.storeId && access.allows('recordPayment', 'Payment', 'store');
  const [parts, setParts] = useState(() => createDefaultPaymentParts('UPI'));
  const [partial, setPartial] = useState(false);
  const [recordOpen, setRecordOpen] = useState(false);
  const [linkAmount, setLinkAmount] = useState('');
  const [selectedUrl, setSelectedUrl] = useState<string>();
  const [qr, setQr] = useState<string>();
  const [createLink, creating] = paymentLinksApi.useCreatePaymentLinkMutation();
  const key = useSubmissionKey();
  const retrySlot = JSON.stringify([
    'mahjerie-payment-link',
    scope.sessionId,
    scope.organizationId,
    scope.storeId,
    target,
    id,
  ]);
  const [retryState, setRetryState] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(retrySlot) ?? 'null') as {
        amountMinorUnits: number;
        key: string;
      } | null;
      if (
        saved &&
        Number.isSafeInteger(saved.amountMinorUnits) &&
        saved.amountMinorUnits > 0 &&
        typeof saved.key === 'string'
      ) {
        return { slot: retrySlot, request: saved };
      }
    } catch {
      // Session storage may be unavailable in a restricted browser.
    }
    return { slot: retrySlot, request: undefined };
  });
  const retry = retryState.slot === retrySlot ? retryState.request : undefined;
  const remember = (request?: { amountMinorUnits: number; key: string }) => {
    setRetryState({ slot: retrySlot, request });
    try {
      if (request) sessionStorage.setItem(retrySlot, JSON.stringify(request));
      else sessionStorage.removeItem(retrySlot);
    } catch {
      // The in-memory retry still works while this view is open.
    }
  };
  const pending = payments.filter(
    ({ status, mode }) => status === 'pending' && mode === 'upi_link',
  );
  const available = Math.max(
    0,
    remainingAmountMinorUnits -
      pending.reduce((sum, row) => sum + row.amountMinorUnits, 0),
  );
  const shouldPoll = pending.length > 0 || creating.isLoading;
  const allowPartial = partial || available < remainingAmountMinorUnits;
  const canEnterPayment = available > 0 || remainingAmountMinorUnits === 0;

  useEffect(() => {
    if (!shouldPoll || !scope.storeId) return;
    const refresh = () =>
      dispatch(
        baseApi.util.invalidateTags(paymentLinkTags(target, scope.storeId)),
      );
    const timer = window.setInterval(refresh, 5_000);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [dispatch, scope.storeId, shouldPoll, target]);

  useEffect(() => {
    if (!selectedUrl) return;
    let active = true;
    void import('qrcode')
      .then(({ default: QRCode }) =>
        QRCode.toDataURL(selectedUrl, { width: 192 }),
      )
      .then((image) => {
        if (active) setQr(image);
      })
      .catch(() => {
        if (active) toast.error('Could not draw the QR code');
      });
    return () => {
      active = false;
    };
  }, [selectedUrl]);

  if (!canRecord) return null;

  const generate = async () => {
    if (!canCreateLink) return;
    const rupees = linkAmount.trim();
    const amountMinorUnits =
      retry?.amountMinorUnits ??
      (rupees === '' ? available : Math.round(Number(rupees) * 100));
    if (
      !retry &&
      ((rupees && !/^\d+(\.\d{1,2})?$/.test(rupees)) ||
        !Number.isSafeInteger(amountMinorUnits) ||
        amountMinorUnits < 1 ||
        amountMinorUnits > available)
    ) {
      toast.error('Enter an amount within the available balance');
      return;
    }
    const request = retry ?? {
      amountMinorUnits,
      key: key.for({ scope, target, id, amountMinorUnits }),
    };
    remember(request);
    try {
      const link = await createLink({ scope, target, id, ...request }).unwrap();
      remember();
      key.clear();
      setQr(undefined);
      setSelectedUrl(link.paymentLinkUrl);
    } catch (error) {
      const failure = error as { message?: string; statusCode?: number };
      if (
        failure.statusCode &&
        failure.statusCode >= 400 &&
        failure.statusCode < 500
      ) {
        remember();
        key.clear();
      }
      toast.error(failure.message ?? 'Could not create payment link');
    }
  };

  function record() {
    const payment = validateAndBuildPayments(parts, available, allowPartial);
    if (!payment.ok) {
      toast.error(payment.error);
      return;
    }
    void onRecord(payment.data);
  }

  return (
    <div className="space-y-3 border-t border-[var(--border-default)] pt-3">
      <p className="typo-caption">
        Remaining {formatPrice(remainingAmountMinorUnits)}
        {pending.length > 0 &&
          ` · ${formatPrice(remainingAmountMinorUnits - available)} reserved by payment links`}
      </p>
      {target !== 'food-orders' ? (
        <>
          {canEnterPayment && (
            <Button type="button" disabled={busy} onClick={() => setRecordOpen(true)}>
              Record Payment
            </Button>
          )}
          {recordOpen && (
            <RecordManualPaymentDialog
              remaining={remainingAmountMinorUnits}
              available={available}
              busy={busy}
              onClose={() => setRecordOpen(false)}
              onRecord={onRecord}
            />
          )}
        </>
      ) : canEnterPayment && (
        <>
          {available > 0 && available === remainingAmountMinorUnits && (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={partial}
                onChange={(e) => setPartial(e.target.checked)}
              />
              Record a partial payment
            </label>
          )}
          <PaymentPartsEditor
            totalInr={available / 100}
            allowPartial={allowPartial}
            parts={parts}
            onChange={setParts}
            disabled={busy}
          />
          <Button type="button" disabled={busy} onClick={record}>
            Record Payment
          </Button>
        </>
      )}
      {((canCreateLink && (available > 0 || retry)) || pending.length > 0 || selectedUrl) && (
        <details className="space-y-2">
          <summary className="cursor-pointer text-sm">UPI Payment Link</summary>
          {canCreateLink && retry && (
            <Button
              type="button"
              variant="secondary"
              disabled={busy || creating.isLoading}
              onClick={() => void generate()}
            >
              Retry UPI Link · {formatPrice(retry.amountMinorUnits)}
            </Button>
          )}
          {canCreateLink && available > 0 && !retry && (
            <div className="flex flex-wrap items-end gap-2">
              <FormField label="Link amount (₹)">
                <Input
                  type="number"
                  min={0.01}
                  step={0.01}
                  max={available / 100}
                  value={linkAmount}
                  placeholder={String(available / 100)}
                  onChange={(e) => setLinkAmount(e.target.value)}
                />
              </FormField>
              <Button
                type="button"
                variant="secondary"
                disabled={creating.isLoading || busy}
                onClick={() => void generate()}
              >
                Generate UPI Link
              </Button>
            </div>
          )}
          {pending.map(
            (row) =>
              row.paymentLinkUrl && (
                <Button
                  key={row.id}
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    if (row.paymentLinkUrl !== selectedUrl) setQr(undefined);
                    setSelectedUrl(row.paymentLinkUrl ?? undefined);
                  }}
                >
                  Show link · {formatPrice(row.amountMinorUnits)}
                </Button>
              ),
          )}
          {selectedUrl && (
            <div className="space-y-2">
              <Input aria-label="Payment link" readOnly value={selectedUrl} />
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    void navigator.clipboard.writeText(selectedUrl).then(
                      () => toast.success('Payment link copied'),
                      () => toast.error('Select the link to copy it'),
                    );
                  }}
                >
                  Copy Link
                </Button>
                <a
                  className="text-sm underline"
                  href={selectedUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open Link
                </a>
              </div>
              {qr && (
                <img
                  alt="QR code for this UPI payment link"
                  src={qr}
                  width={192}
                  height={192}
                />
              )}
            </div>
          )}
        </details>
      )}
    </div>
  );
}
