import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import {
  Button,
  Card,
  DateTimeButton,
  Input,
  PageHeader,
  PageSkeleton,
  Tabs,
} from "@/components";
import { useTenantAccess } from "@/modules/access/hooks/useTenantAccess";
import { BillList } from "@/modules/bills/BillList";

type BillPaymentFilter = "all" | "due" | "settled";

export default function BillsScreen() {
  const access = useTenantAccess();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [date, setDate] = useState("");
  const [paymentFilter, setPaymentFilter] = useState<BillPaymentFilter>("all");
  const canFilterDate = access.allows("read", "Booking", "store", "startsAt");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const settled =
    paymentFilter === "all" ? undefined : paymentFilter === "settled";
  const hasFilters = Boolean(
    debouncedSearch || date || paymentFilter !== "all",
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title="Bills"
        subtitle="Unified customer bills combining table charges and linked food orders."
      />
      {access.loading && !access.allows("read", "Booking", "store") ? (
        <PageSkeleton />
      ) : access.storeId && access.allows("read", "Booking", "store") ? (
        <>
          <Card className="p-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-[260px] flex-1 flex-wrap items-center gap-2">
                <div className="relative min-w-[240px] flex-1 max-w-sm">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                  <Input
                    value={search}
                    maxLength={120}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search bill ref, booking, or customer..."
                    className="pl-9 pr-8"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {canFilterDate && (
                  <div className="flex items-center gap-1.5">
                    <DateTimeButton
                      mode="date"
                      size="sm"
                      color={date ? "primary" : "neutral"}
                      value={date}
                      onChange={setDate}
                    />
                    {date && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setDate("")}
                        aria-label="Clear booking date"
                      >
                        <X className="h-3.5 w-3.5" />
                        All dates
                      </Button>
                    )}
                  </div>
                )}

                {hasFilters && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setSearch("");
                      setDebouncedSearch("");
                      setDate("");
                      setPaymentFilter("all");
                    }}
                  >
                    Reset
                  </Button>
                )}
              </div>

              <Tabs
                value={paymentFilter}
                onChange={(v) => setPaymentFilter(v as BillPaymentFilter)}
                options={[
                  { id: "all", label: "All Bills" },
                  { id: "due", label: "Balance Due" },
                  { id: "settled", label: "Settled" },
                ]}
              />
            </div>
          </Card>

          <BillList
            key={JSON.stringify([
              access.storeId,
              debouncedSearch,
              date,
              paymentFilter,
            ])}
            scope={{ ...access.scope, storeId: access.storeId }}
            search={debouncedSearch || undefined}
            date={canFilterDate ? date || undefined : undefined}
            settled={settled}
          />
        </>
      ) : (
        <p role="status">You don’t have permission to view bills.</p>
      )}
    </div>
  );
}
