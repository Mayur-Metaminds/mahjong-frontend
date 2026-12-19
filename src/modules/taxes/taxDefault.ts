import type { TaxRule, TaxTarget } from "./taxesApi";

export function taxDefault(
  rules: TaxRule[],
  target: Exclude<TaxTarget, "all">,
) {
  const defaults = rules.filter(
    (rule) =>
      rule.isActive &&
      rule.isDefault &&
      (rule.appliesTo === target || rule.appliesTo === "all"),
  );
  return (
    defaults.find((rule) => rule.storeId && rule.appliesTo === target) ??
    defaults.find((rule) => rule.storeId) ??
    defaults.find((rule) => rule.appliesTo === target) ??
    defaults[0]
  );
}
