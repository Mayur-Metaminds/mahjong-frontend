import { useState } from "react";
import { Card, Modal, PageSkeleton } from "@/components";
import type { TableSlotBooking } from "@/modules/bookings/api/bookingsApi";
import type { StoreScope } from "@/modules/session/tenantApi";
import { BillDetails, BillTotals } from "./BillDetails";
import { billsApi } from "./billsApi";
import { UnlinkedFoodOrders } from "./UnlinkedFoodOrders";

function TableBillOption({
  booking,
  scope,
  selected,
  onSelect,
}: {
  booking: TableSlotBooking;
  scope: StoreScope;
  selected: boolean;
  onSelect: () => void;
}) {
  const { currentData } = billsApi.useBillQuery(
    { ...scope, bookingId: booking.bookingId },
    { refetchOnFocus: true },
  );
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className="w-full rounded-[var(--radius-sm)] border border-[var(--border-default)] p-2 text-left aria-pressed:border-[var(--text-primary)] aria-pressed:bg-[var(--bg-muted)]"
    >
      <span className="block text-sm font-medium">
        {currentData?.customerName ?? currentData?.billRef ?? "Booking"}
      </span>
      {currentData?.customerPhone && (
        <span className="typo-caption block">{currentData.customerPhone}</span>
      )}
      <span className="typo-caption">
        {booking.seatCount} seats · {booking.status.replace("-", " ")}
      </span>
    </button>
  );
}

export function TableBillPicker({
  tableName,
  bookings,
  scope,
  loading,
  failed,
  onClose,
}: {
  tableName: string;
  bookings: TableSlotBooking[];
  scope: StoreScope;
  loading?: boolean;
  failed?: boolean;
  onClose: () => void;
}) {
  const [selectedId, setSelectedId] = useState(bookings[0]?.bookingId);
  const selected =
    bookings.find(({ bookingId }) => bookingId === selectedId) ?? bookings[0];
  const query = billsApi.useBillQuery(
    { ...scope, bookingId: selected?.bookingId ?? "" },
    {
      skip: !selected,
      refetchOnFocus: true,
      refetchOnMountOrArgChange: true,
      pollingInterval: 10_000,
    },
  );
  return (
    <Modal
      open
      trapFocus
      title={`Bills for ${tableName}`}
      onClose={onClose}
      maxWidthClass="max-w-5xl"
    >
      {!bookings.length ? (
        loading ? (
          <PageSkeleton />
        ) : (
          <p role="status">
            {failed
              ? "Could not load bookings for this table."
              : "There are no confirmed or checked-in bookings for this table and time."}
          </p>
        )
      ) : (
        <div className="grid gap-4 md:grid-cols-[13rem_minmax(0,1fr)]">
          <div>
            <h3 className="typo-label mb-2">
              {bookings.length} {bookings.length === 1 ? "booking" : "bookings"}
            </h3>
            <ul className="space-y-2" aria-label="Bookings at this table">
              {bookings.map((booking) => (
                <li key={booking.bookingId}>
                  <TableBillOption
                    booking={booking}
                    scope={scope}
                    selected={selected?.bookingId === booking.bookingId}
                    onSelect={() => setSelectedId(booking.bookingId)}
                  />
                </li>
              ))}
            </ul>
            {query.currentData && (
              <Card className="mt-4 space-y-3">
                <h3 className="typo-label">Bill totals</h3>
                <BillTotals bill={query.currentData} compact />
              </Card>
            )}
          </div>
          {query.currentData ? (
            <BillDetails
              bill={query.currentData}
              showTotals={false}
              foodOrderLinks={
                selected && (
                  <UnlinkedFoodOrders
                    bookingId={selected.bookingId}
                    timeZone={query.currentData.timeZone}
                  />
                )
              }
            />
          ) : query.isFetching ? (
            <PageSkeleton />
          ) : (
            <p role="status">Could not load this bill.</p>
          )}
        </div>
      )}
    </Modal>
  );
}
