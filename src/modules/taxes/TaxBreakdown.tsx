import { Fragment } from "react";
import { formatPrice } from "@/lib/formatPrice";
import type { TaxLine } from "./taxesApi";

export function TaxBreakdown({
  label = "Tax breakdown",
  totals,
}: {
  label?: string;
  totals: {
    subtotalMinorUnits?: number | string;
    totalAmountMinorUnits?: number | string;
    discountAmountMinorUnits?: number | string | null;
    discountReason?: string | null;
    taxInclusive?: boolean;
    taxBreakdown?: TaxLine<number | string>[];
  };
}) {
  if (
    !totals.taxBreakdown?.length ||
    totals.subtotalMinorUnits == null ||
    totals.totalAmountMinorUnits == null
  )
    return null;
  const discount = Number(totals.discountAmountMinorUnits ?? 0);
  const subtotal = BigInt(totals.subtotalMinorUnits);
  const total = BigInt(totals.totalAmountMinorUnits);

  return (
    <section
      aria-label={label}
      className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-default)] p-3 text-sm"
    >
      <h3 className="font-medium">{label}</h3>
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
        {discount > 0 && (
          <>
            <dt>
              {totals.taxInclusive
                ? "Price including tax (before discount)"
                : "Subtotal before discount"}
            </dt>
            <dd className="text-right">
              {formatPrice(
                (totals.taxInclusive ? total : subtotal) + BigInt(discount),
              )}
            </dd>
            <dt>
              Discount{totals.discountReason ? ` (${totals.discountReason})` : ""}
            </dt>
            <dd className="text-right text-[var(--color-success)]">
              -{formatPrice(BigInt(discount))}
            </dd>
          </>
        )}
        <dt>Base price</dt>
        <dd className="text-right">{formatPrice(subtotal)}</dd>
        {totals.taxBreakdown.map((line) => (
          <Fragment
            key={JSON.stringify([line.taxRuleId, line.name, line.rateBps])}
          >
            <dt>
              {line.name} ({line.rateBps / 100}%)
            </dt>
            <dd className="text-right">
              {formatPrice(BigInt(line.taxMinorUnits))}
            </dd>
          </Fragment>
        ))}
        <dt className="font-medium">Total including tax</dt>
        <dd className="text-right font-medium">{formatPrice(total)}</dd>
      </dl>
    </section>
  );
}
