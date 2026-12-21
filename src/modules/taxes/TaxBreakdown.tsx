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
    taxBreakdown?: TaxLine<number | string>[];
  };
}) {
  if (
    !totals.taxBreakdown?.length ||
    totals.subtotalMinorUnits == null ||
    totals.totalAmountMinorUnits == null
  )
    return null;

  return (
    <section
      aria-label={label}
      className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-default)] p-3 text-sm"
    >
      <h3 className="font-medium">{label}</h3>
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
        <dt>Base price</dt>
        <dd className="text-right">
          {formatPrice(BigInt(totals.subtotalMinorUnits))}
        </dd>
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
        <dd className="text-right font-medium">
          {formatPrice(BigInt(totals.totalAmountMinorUnits))}
        </dd>
      </dl>
    </section>
  );
}
