import { useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import {
  Badge,
  Button,
  Card,
  Dropdown,
  FormField,
  Input,
  Modal,
} from "@/components";
import { useTenantAccess } from "@/modules/access/hooks/useTenantAccess";
import { taxDefault } from "./taxDefault";
import { taxesApi, type TaxRule, type TaxTarget } from "./taxesApi";

const targets: { label: string; value: TaxTarget }[] = [
  { label: "All prices", value: "all" },
  { label: "Table bookings", value: "booking" },
  { label: "Food", value: "food" },
  { label: "Memberships", value: "membership" },
];

export function TaxRulesPanel({ storeName }: { storeName?: string }) {
  const access = useTenantAccess();
  const org = access.allows("read", "PricingRule", "organization");
  const store =
    Boolean(access.storeId) && access.allows("read", "PricingRule", "store");
  const scope = {
    ...access.scope,
    storeId: store ? (access.storeId ?? undefined) : undefined,
  };
  const sections = [
    {
      heading: "Organization tax rules",
      name: "Organization",
      storeId: null,
      canManage: access.allows("update", "PricingRule", "organization"),
    },
    {
      heading: "Store tax rules",
      name: storeName ?? "Current store",
      storeId: scope.storeId,
      canManage: access.allows("update", "PricingRule", "store"),
    },
  ].filter((section) => section.storeId !== undefined);
  const rules = taxesApi.useTaxRulesQuery(scope, {
    skip: !access.enabled || (!org && !store),
  });
  const [save, saving] = taxesApi.useSaveTaxRuleMutation();
  const [remove, deleting] = taxesApi.useDeleteTaxRuleMutation();
  const [editor, setEditor] = useState<{
    rule?: TaxRule;
    storeId: string | null;
    target: TaxTarget;
  }>();
  const [toDelete, setToDelete] = useState<TaxRule>();
  const busy = saving.isLoading || deleting.isLoading;
  if (!org && !store) return null;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor) return;
    const fields = new FormData(event.currentTarget);
    try {
      await save({
        scope: { ...access.scope, storeId: editor.storeId ?? undefined },
        id: editor.rule?.id,
        data: {
          name: String(fields.get("name") ?? "").trim(),
          ratePercent: Number(fields.get("rate")),
          appliesTo: editor.target,
          isDefault: fields.has("default"),
        },
      }).unwrap();
      setEditor(undefined);
      toast.success("Tax rule saved");
    } catch (error) {
      toast.error(
        (error as { message?: string }).message ?? "Could not save tax rule",
      );
    }
  }

  return (
    <Card className="space-y-4">
      <div>
        <h2 className="typo-h2">Tax rules</h2>
        <p className="typo-caption">
          Store defaults take priority over organization defaults. A rule
          assigned to a table, item, or membership plan overrides its default.
        </p>
      </div>
      {rules.isFetching && !rules.currentData && (
        <p role="status">Loading tax rules…</p>
      )}
      {rules.isError && <p role="alert">Could not load tax rules.</p>}
      {rules.currentData &&
        sections.map((section) => {
          const allRules = rules.currentData ?? [];
          const ownRules = allRules.filter(
            (rule) => rule.storeId === section.storeId,
          );
          return (
            <section
              key={section.heading}
              className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-default)] p-4"
              aria-label={section.heading}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="typo-h3">{section.heading}</h3>
                  {section.storeId && (
                    <p className="typo-caption">{section.name}</p>
                  )}
                </div>
                {section.canManage && (
                  <Button
                    type="button"
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      setEditor({
                        storeId: section.storeId ?? null,
                        target: "all",
                      })
                    }
                  >
                    {section.storeId
                      ? "Add store rule"
                      : "Add organization rule"}
                  </Button>
                )}
              </div>
              <dl className="grid gap-2 sm:grid-cols-3">
                {(["booking", "food", "membership"] as const).map((target) => {
                  const ownDefault = taxDefault(ownRules, target);
                  const inherited = section.storeId
                    ? taxDefault(allRules, target)
                    : undefined;
                  return (
                    <div
                      key={target}
                      className="rounded-[var(--radius-sm)] bg-[var(--bg-muted)] px-3 py-2"
                    >
                      <dt className="typo-caption">
                        {target === "booking"
                          ? "Table default"
                          : target === "food"
                            ? "Food default"
                            : "Membership default"}
                      </dt>
                      <dd className="text-sm">
                        {ownDefault
                          ? `${ownDefault.name} · ${ownDefault.ratePercent}%`
                          : inherited
                            ? `Inherits organization · ${inherited.ratePercent}%`
                            : "No default configured"}
                      </dd>
                    </div>
                  );
                })}
              </dl>
              {ownRules.length ? (
                <ul className="divide-y divide-[var(--border-default)]">
                  {ownRules.map((rule) => (
                    <li
                      key={rule.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div className="space-y-1">
                        <p className="font-medium">
                          {rule.name} · {rule.ratePercent}%
                        </p>
                        <p className="typo-caption">
                          {
                            targets.find(
                              ({ value }) => value === rule.appliesTo,
                            )?.label
                          }
                          {rule.isDefault && rule.isActive ? " · Default" : ""}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={rule.isActive ? "success" : "neutral"}>
                          {rule.isActive ? "Active" : "Inactive"}
                        </Badge>
                        {section.canManage && (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              disabled={busy}
                              onClick={() =>
                                setEditor({
                                  rule,
                                  storeId: rule.storeId,
                                  target: rule.appliesTo,
                                })
                              }
                            >
                              Edit
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              disabled={busy}
                              onClick={async () => {
                                try {
                                  await save({
                                    scope: {
                                      ...access.scope,
                                      storeId: rule.storeId ?? undefined,
                                    },
                                    id: rule.id,
                                    data: { isActive: !rule.isActive },
                                  }).unwrap();
                                  toast.success(
                                    rule.isActive
                                      ? "Tax rule deactivated"
                                      : "Tax rule activated",
                                  );
                                } catch (error) {
                                  toast.error(
                                    (error as { message?: string }).message ??
                                      "Could not update tax rule",
                                  );
                                }
                              }}
                            >
                              {rule.isActive ? "Deactivate" : "Activate"}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="danger"
                              disabled={busy}
                              onClick={() => setToDelete(rule)}
                            >
                              Delete
                            </Button>
                          </>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="typo-caption">
                  No rules configured in this scope.
                </p>
              )}
            </section>
          );
        })}

      {editor && (
        <Modal
          open
          title={editor.rule ? "Edit tax rule" : "Add tax rule"}
          subtitle={
            editor.storeId ? (storeName ?? "Current store") : "Organization"
          }
          onClose={() => {
            if (!busy) setEditor(undefined);
          }}
        >
          <form className="space-y-4" onSubmit={submit}>
            <FormField label="Name" required>
              <Input
                aria-label="Name"
                name="name"
                maxLength={60}
                defaultValue={editor.rule?.name}
                required
              />
            </FormField>
            <FormField label="Percent of the total" required>
              <Input
                aria-label="Percent of the total"
                name="rate"
                type="number"
                min={0}
                max={100}
                step="0.01"
                defaultValue={editor.rule?.ratePercent}
                required
              />
            </FormField>
            <FormField label="Applies to">
              <Dropdown
                ariaLabel="Applies to"
                fullWidth
                value={editor.target}
                options={targets}
                onChange={(value) =>
                  setEditor({ ...editor, target: value as TaxTarget })
                }
              />
            </FormField>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="default"
                defaultChecked={editor.rule?.isDefault}
              />{" "}
              {editor.storeId
                ? "Use as the store default"
                : "Use as the organization default"}
            </label>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={busy}
                onClick={() => setEditor(undefined)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                Save tax rule
              </Button>
            </div>
          </form>
        </Modal>
      )}
      {toDelete && (
        <Modal
          open
          title={`Delete ${toDelete.name}?`}
          onClose={() => {
            if (!busy) setToDelete(undefined);
          }}
        >
          <p className="text-sm">
            Future prices using this rule will use the next applicable rule.
            Saved bookings and food orders keep their tax amounts.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => setToDelete(undefined)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={busy}
              onClick={async () => {
                try {
                  await remove({
                    scope: {
                      ...access.scope,
                      storeId: toDelete.storeId ?? undefined,
                    },
                    id: toDelete.id,
                  }).unwrap();
                  setToDelete(undefined);
                  toast.success("Tax rule deleted");
                } catch (error) {
                  toast.error(
                    (error as { message?: string }).message ??
                      "Could not delete tax rule",
                  );
                }
              }}
            >
              Delete tax rule
            </Button>
          </div>
        </Modal>
      )}
    </Card>
  );
}
