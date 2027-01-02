import { formatPrice } from '@/lib/formatPrice';
import type { PaymentTransaction } from './paymentTypes';

export function PaymentTimeline({
  payments,
  heading = 'Payment History',
}: {
  payments?: (Pick<PaymentTransaction, 'id'> & Partial<PaymentTransaction>)[];
  heading?: string;
}) {
  if (!payments?.length) return null;
  return (
    <section className="space-y-2" aria-label={heading}>
      <h3 className="typo-label">{heading}</h3>
      <ul className="space-y-1.5 text-xs">
        {payments?.map((payment) => (
          <li
            key={payment.id}
            className="rounded-[var(--radius-md)] border border-[var(--border-default)] px-3 py-2"
          >
            <div className="flex justify-between gap-2">
              <span>
                {payment.direction === 'refund'
                  ? 'Refund'
                  : (payment.method ?? (payment.mode === 'upi_link' ? 'UPI link' : 'Payment'))}
                {payment.status && <> · <span className="capitalize">{payment.status}</span></>}
              </span>
              {payment.amountMinorUnits !== undefined && <span>{formatPrice(payment.amountMinorUnits)}</span>}
            </div>
            <p className="typo-caption mt-0.5">
              {[
                payment.createdAt &&
                  new Date(payment.createdAt).toLocaleString('en-IN'),
                payment.provider !== 'manual' && payment.provider,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
            {(payment.paymentRef || payment.providerLinkId) && (
              <p className="typo-caption typo-mono mt-0.5 text-[var(--text-secondary)]">
                {[
                  payment.paymentRef && `Ref: ${payment.paymentRef}`,
                  payment.providerLinkId && `Link: ${payment.providerLinkId}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
