import { useEffect, useState } from "react";
import { Badge, Button, DateTimeButton, Card, PageHeader } from "@/components";
import type { StoreScope } from "@/modules/session/tenantApi";
import { bookingsApi } from "../api/bookingsApi";
import { BookingForm } from "./BookingForm";

const tone = {
  free: "success",
  booked: "primary",
  held: "warning",
  blocked: "neutral",
} as const;

function usePolling() {
  const visible = () =>
    navigator.onLine && document.visibilityState === "visible";
  const [online, setOnline] = useState(visible);
  useEffect(() => {
    const update = () => setOnline(visible());
    document.addEventListener("visibilitychange", update);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return online;
}

export function StoreFloor({
  scope,
  canBook,
}: {
  scope: StoreScope;
  canBook: boolean;
}) {
  const online = usePolling();
  const [selectedDate, setDate] = useState("");
  const [selectedSlot, setSlot] = useState("");
  const [areaId, setArea] = useState("");
  const [page, setPage] = useState(1);
  const [target, setTarget] = useState("");
  const hours = bookingsApi.useStoreHoursQuery(scope);
  const timeZone = hours.currentData?.timeZone;
  const date =
    selectedDate ||
    (timeZone
      ? new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date())
      : "");
  const slots = bookingsApi.useTimeSlotsQuery({ ...scope, date }, { skip: !date });
  const areas = bookingsApi.useOptionsQuery({ ...scope, name: "areas" });
  const active =
    slots.currentData?.items.filter(({ isActive }) => isActive) ?? [];
  const slotId =
    active.find(({ id }) => id === selectedSlot)?.id ?? active[0]?.id ?? "";
  const query = bookingsApi.useAvailabilityQuery(
    { ...scope, date, slotId, areaId: areaId || undefined, page },
    {
      skip: !date || !slotId,
      pollingInterval: online ? 10_000 : 0,
      refetchOnFocus: true,
      refetchOnReconnect: true,
    },
  );
  const table = query.currentData?.items.find(({ id }) => id === target);

  return (
    <div className="space-y-4">
      <PageHeader title="Live table availability" />
      <div className="flex flex-wrap items-center gap-3">
        {date && (
          <DateTimeButton
            mode="date"
            value={date}
            onChange={(value) => {
              setDate(value);
              setPage(1);
              setTarget("");
            }}
          />
        )}
        <label className="typo-label">
          Slot{" "}
          <select
            value={slotId}
            onChange={(event) => {
              setSlot(event.target.value);
              setPage(1);
              setTarget("");
            }}
          >
            {!active.length && <option value="">No active slots</option>}
            {active.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="typo-label">
          Area{" "}
          <select
            value={areaId}
            onChange={(event) => {
              setArea(event.target.value);
              setPage(1);
              setTarget("");
            }}
          >
            <option value="">All areas</option>
            {areas.currentData?.items.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        {date && slotId && (
          <Button size="sm" onClick={() => void query.refetch()}>
            Refresh
          </Button>
        )}
      </div>
      {hours.isError || slots.isError ? (
        <p role="alert">Store schedule unavailable.</p>
      ) : null}
      {query.isError && (
        <p role="alert">
          {(query.error as { message?: string }).message ??
            "Availability unavailable"}
        </p>
      )}
      {query.currentData?.asOf && (
        <p className="typo-caption">
          Updated {new Date(query.currentData.asOf).toLocaleTimeString()}
          {(!online || query.isError) && " · May be stale"}
        </p>
      )}
      {query.isFetching && !query.currentData && (
        <p role="status">Loading availability…</p>
      )}
      {query.currentData?.items.length === 0 && (
        <p>No tables for this selection.</p>
      )}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {query.currentData?.items.map((row) => (
          <Card key={row.id} className="space-y-3">
            <div className="flex justify-between gap-2">
              <h2 className="typo-h3">{row.name}</h2>
              <Badge tone="neutral">{row.status}</Badge>
            </div>
            <div className="flex flex-wrap gap-2">
              {row.seats.map(({ position, status }) => (
                <Badge key={position} tone={tone[status]}>
                  {position} · {status}
                </Badge>
              ))}
            </div>
            {canBook &&
              !query.isError &&
              (row.status === "available" ||
                (row.session?.bookingMode === "open" &&
                  row.session.bookingId &&
                  row.seats.some(({ status }) => status === "free"))) && (
                <Button size="sm" onClick={() => setTarget(row.id)}>
                  {row.session?.bookingMode === "open"
                    ? "Join table"
                    : "Book table"}
                </Button>
              )}
          </Card>
        ))}
      </div>
      {(query.currentData?.meta.totalPages ?? 0) > 1 && (
        <div className="flex gap-2">
          <Button
            disabled={page === 1}
            onClick={() => {
              setPage(page - 1);
              setTarget("");
            }}
          >
            Previous
          </Button>
          <Button
            disabled={page >= (query.currentData?.meta.totalPages ?? 0)}
            onClick={() => {
              setPage(page + 1);
              setTarget("");
            }}
          >
            Next
          </Button>
        </div>
      )}
      {table && (
        <BookingForm
          key={table.id}
          scope={scope}
          date={date}
          slotId={slotId}
          table={table}
          close={() => setTarget("")}
        />
      )}
    </div>
  );
}
