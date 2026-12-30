import type { ReactNode } from 'react';
import { Button, FormField, Input } from '@/components';
import { formatPrice } from '@/lib/formatPrice';

import {
  priceAdjustment,
  type PriceDraft,
  type PricePreview,
} from './priceAdjustment';

export function PriceAdjustmentFields({
  draft,
  onChange,
  preview,
  label,
  editable,
  disabled,
  taxInclusive,
  sectionNumber,
  priceMode,
  children,
}: {
  draft: PriceDraft;
  onChange: (draft: PriceDraft) => void;
  preview?: PricePreview;
  label: string;
  editable: boolean;
  disabled?: boolean;
  taxInclusive?: boolean;
  sectionNumber?: number;
  priceMode?: { custom: boolean; onChange: (custom: boolean) => void };
  children?: ReactNode;
}) {
  const locked = !editable || disabled;
  const price =
    draft.price ??
    (preview ? (preview.baseAmountMinorUnits / 100).toFixed(2) : '');

  return (
    <section className="space-y-3 glass-card card-gradient-one !rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-muted)]/40 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3
          className={
            sectionNumber
              ? 'typo-label text-[var(--color-primary)]'
              : 'typo-label'
          }
        >
          {sectionNumber && `${sectionNumber}. `}Pricing &amp; Discount
        </h3>
        {priceMode && (
          <div
            role="group"
            aria-label="Pricing mode"
            className="inline-flex rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-0.5"
          >
            {[
              { custom: false, title: 'Default' },
              { custom: true, title: 'Custom' },
            ].map(({ custom, title }) => (
              <button
                key={title}
                type="button"
                aria-pressed={priceMode.custom === custom}
                disabled={locked}
                onClick={() => priceMode.onChange(custom)}
                className={`cursor-pointer rounded-[calc(var(--radius-md)-2px)] px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                  priceMode.custom === custom
                    ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {title}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 sm:items-start">
        {priceMode && !priceMode.custom ? (
          <FormField label={label}>
            <div className="flex h-[38px] items-center rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)]/60 px-3 text-sm font-medium text-[var(--text-primary)]">
              {preview ? formatPrice(preview.baseAmountMinorUnits) : '—'}
            </div>
          </FormField>
        ) : (
          <FormField label={label}>
            <Input
              aria-label={label}
              value={price}
              inputMode="decimal"
              disabled={!editable || disabled}
              onChange={(event) =>
                onChange({ ...draft, price: event.target.value })
              }
            />
            {draft.price !== undefined && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled}
                onClick={() => onChange({ ...draft, price: undefined })}
              >
                Reset to active price
              </Button>
            )}
          </FormField>
        )}

        <FormField label="Discount">
          <div
            role="group"
            aria-label="Discount type"
            className="grid h-[38px] w-full grid-cols-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-0.5"
          >
            {[
              { type: undefined, title: 'None' },
              { type: 'flat' as const, title: 'Flat (₹)' },
              { type: 'percent' as const, title: '%' },
            ].map(({ type, title }) => {
              const active = draft.discountType === type;
              return (
                <button
                  key={title}
                  type="button"
                  aria-pressed={active}
                  disabled={locked}
                  onClick={() => {
                    if (type === undefined) {
                      onChange({ price: draft.price });
                    } else if (draft.discountType !== type) {
                      onChange({
                        ...draft,
                        discountType: type,
                        discountValue: undefined,
                      });
                    }
                  }}
                  className={`cursor-pointer whitespace-nowrap rounded-[calc(var(--radius-md)-2px)] px-2 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                    active
                      ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {title}
                </button>
              );
            })}
          </div>
        </FormField>

        {draft.discountType && (
          <>
            <FormField
              label={
                draft.discountType === 'percent'
                  ? 'Discount (%)'
                  : 'Discount amount (₹)'
              }
            >
              <Input
                aria-label="Discount value"
                inputMode="decimal"
                placeholder={
                  draft.discountType === 'percent' ? 'e.g. 10' : 'e.g. 200'
                }
                value={draft.discountValue ?? ''}
                disabled={locked}
                onChange={(event) =>
                  onChange({ ...draft, discountValue: event.target.value })
                }
              />
            </FormField>
            <FormField label="Discount reason">
              <Input
                aria-label="Discount reason"
                maxLength={200}
                placeholder="Optional reason"
                value={draft.discountReason ?? ''}
                disabled={locked}
                onChange={(event) =>
                  onChange({ ...draft, discountReason: event.target.value })
                }
              />
            </FormField>
          </>
        )}
      </div>
      {children}
      {priceAdjustment(draft) === null && (
        <p role="alert" className="typo-caption text-[var(--color-danger)]">
          Enter a valid price and discount.
        </p>
      )}
      {preview && (
        <p className="typo-caption" aria-live="polite">
          {taxInclusive ? 'Price including GST' : 'Base'}{' '}
          {formatPrice(preview.baseAmountMinorUnits)}
          {' · '}Discount {formatPrice(preview.discountAmountMinorUnits)}
          {taxInclusive &&
            ` · Taxable value ${formatPrice(preview.totalAmountMinorUnits - preview.taxAmountMinorUnits)}`}
          {' · '}
          {taxInclusive ? 'GST included' : 'Tax'}{' '}
          {formatPrice(preview.taxAmountMinorUnits)}
          {' · '}Final total {formatPrice(preview.totalAmountMinorUnits)}
        </p>
      )}
    </section>
  );
}
