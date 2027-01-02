import { Dropdown, FormField } from "@/components";
import { formatPrice } from "@/lib/formatPrice";
import { useTenantAccess } from "@/modules/access/hooks/useTenantAccess";
import { taxDefault } from "./taxDefault";
import { taxesApi, type TaxTarget } from "./taxesApi";

export function TaxRuleField({
  target,
  value,
  onChange,
  categoryTaxId,
  prices = [],
  organizationOnly = false,
  storeId: selectedStoreId,
  inheritLabel,
  rowName,
  disabled,
}: {
  target: Exclude<TaxTarget, "all">;
  value?: string | null;
  onChange: (id: string | null) => void;
  categoryTaxId?: string | null;
  prices?: { label: string; amount: number | null }[];
  organizationOnly?: boolean;
  storeId?: string | null;
  inheritLabel?: string;
  rowName?: string;
  disabled?: boolean;
}) {
  const access = useTenantAccess();
  const canReadOrg = access.allows("read", "PricingRule", "organization");
  const requestedStoreId =
    selectedStoreId === undefined ? access.storeId : selectedStoreId;
  const canReadStore =
    Boolean(requestedStoreId) &&
    (canReadOrg || access.allows("read", "PricingRule", "store"));
  const storeId = canReadStore ? (requestedStoreId ?? undefined) : undefined;
  const query = taxesApi.useTaxRulesQuery(
    { ...access.scope, storeId },
    { skip: !access.enabled || (!canReadStore && !canReadOrg) },
  );
  if (!canReadStore && !canReadOrg) return null;
  const applicable = (query.currentData ?? []).filter(
    (rule) =>
      rule.isActive &&
      (!organizationOnly || !rule.storeId) &&
      (rule.appliesTo === target || rule.appliesTo === "all"),
  );
  const choices = applicable.filter(
    (rule) => !organizationOnly || !rule.storeId,
  );
  const selected = choices.find((rule) => rule.id === value);
  const parentTax = applicable.find(
    (candidate) => candidate.id === categoryTaxId,
  );
  const inherited = parentTax ?? taxDefault(applicable, target);
  const rule = selected ?? inherited;

  const label = organizationOnly ? "Organization tax rule" : "Tax rule";
  const picker = (
    <Dropdown
      ariaLabel={rowName ? `Tax rule for ${rowName}` : label}
      size={rowName ? "sm" : "md"}
      fullWidth
      disabled={disabled || !query.currentData}
      value={value ?? ""}
      onChange={(id) => {
        if (id !== (value ?? "")) onChange(id || null);
      }}
      options={[
        {
          value: "",
          label:
            inheritLabel ??
            (inherited
              ? `Inherit ${inherited.name} (${inherited.ratePercent}%)`
              : "No tax configured"),
        },
        ...(value && !selected
          ? [
              {
                value,
                label: "Unavailable rule · inherited tax applies",
                disabled: true,
              },
            ]
          : []),
        ...choices.map(({ id, name, ratePercent, storeId }) => ({
          value: id,
          label: `${name} (${ratePercent}%)`,
          description: storeId ? "Store rule" : "Organization rule",
        })),
      ]}
    />
  );

  return (
    <div className="space-y-1">
      {rowName ? picker : <FormField label={label}>{picker}</FormField>}
      {inheritLabel && !selected && inherited && (
        <p className="typo-caption">
          {parentTax
            ? "Inherited rule"
            : inherited.storeId
              ? "Store default"
              : "Organization default"}{" "}
          · {inherited.name} ({inherited.ratePercent}%)
        </p>
      )}
      {query.isError && (
        <p role="status" className="typo-caption">
          Could not load tax rules.
        </p>
      )}
      {prices.length > 0 && rule && (
        <div className="typo-caption">
          <p>
            {rule.name} · {rule.ratePercent}% of the entered total
            {organizationOnly && storeId ? " at this store" : ""}
          </p>
          {prices.map(({ label, amount }) => {
            const total = Math.round((amount ?? -1) * 100);
            if (total < 0 || !Number.isSafeInteger(total)) return null;
            const tax = Number(
              (BigInt(total) * BigInt(rule.rateBps) + 5000n) / 10000n,
            );
            return (
              <p key={label}>
                {label} · {formatPrice(total - tax)} base + {formatPrice(tax)}{" "}
                tax = {formatPrice(total)}
              </p>
            );
          })}
        </div>
      )}
    </div>
  );
}
