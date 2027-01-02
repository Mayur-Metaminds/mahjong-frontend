import { Link } from "react-router-dom";
import type { ReactNode } from "react";
import { Card } from "@/components";
import { PaymentTimeline } from "@/components/payments/PaymentTimeline";
import { formatPrice } from "@/lib/formatPrice";
import { useStorePath } from "@/modules/session/storePath";
import { useStoreFeatures } from "@/modules/session/useStoreFeatures";
import { BillBalance } from "./BillList";
import type { CustomerBillDetails } from "./billsApi";

function statuses(status?: string, payment?: string) {
  return [status, payment].filter(Boolean).join(" · ").replaceAll("_", " ");
}

export function BillTotals({
  bill,
  compact = false,
}: {
  bill: CustomerBillDetails;
  compact?: boolean;
}) {
  const totals = [
    ["Table charges", bill.tableTotalMinorUnits],
    ["Food and drinks", bill.foodTotalMinorUnits],
    ["Discounts", bill.discountTotalMinorUnits],
    ["Tax included in total", bill.taxTotalMinorUnits],
    ["Grand total", bill.grandTotalMinorUnits],
    ["Collected", bill.collectedMinorUnits],
    ["Refunded", bill.refundedMinorUnits],
    ["Paid so far", bill.paidAmountMinorUnits],
    ["Balance due", bill.balanceDueMinorUnits],
    ["Refund pending", bill.refundDueMinorUnits],
  ] as const;
  return (
    <dl
      className={compact ? "space-y-2" : "grid gap-x-5 gap-y-2 sm:grid-cols-2"}
    >
      {totals.flatMap(([label, amount]) =>
        amount === undefined ||
        (compact &&
          (label === "Collected" ||
            (amount === "0" &&
              ["Discounts", "Refunded", "Refund pending"].includes(label)))) ? (
          []
        ) : (
          <div
            key={label}
            className={`flex justify-between gap-2 ${compact ? "text-xs" : "text-sm"}`}
          >
            <dt>{label}</dt>
            <dd className="whitespace-nowrap font-medium tabular-nums">
              {formatPrice(BigInt(amount))}
            </dd>
          </div>
        ),
      )}
    </dl>
  );
}

export function BillDetails({
  bill,
  showTotals = true,
  foodOrderLinks,
}: {
  bill: CustomerBillDetails;
  showTotals?: boolean;
  foodOrderLinks?: ReactNode;
}) {
  const path = useStorePath();
  const foodEnabled = useStoreFeatures().enabled("food_pos_enabled");
  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="typo-h3">{bill.billRef}</h2>
            <p className="typo-caption">
              {[bill.customerName, bill.customerPhone, bill.date]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <BillBalance bill={bill} />
        </div>
        {showTotals && <BillTotals bill={bill} />}
      </Card>
      <Card className="space-y-3">
        <h2 className="typo-h3">Booking</h2>
        {bill.bookingOrder && (
          <p className="text-sm">
            {[
              bill.bookingOrder.orderRef,
              statuses(
                bill.bookingOrder.status,
                bill.bookingOrder.paymentStatus,
              ),
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
        {bill.bookings.map((booking) => (
          <section
            key={booking.id}
            className="space-y-1 border-t border-[var(--border-default)] pt-2"
          >
            <div className="flex justify-between gap-3">
              <Link
                className="font-medium underline"
                to={path(`bookings/${booking.id}`)}
              >
                {[booking.tableName, booking.ref].filter(Boolean).join(" · ") ||
                  "View booking"}
              </Link>
              {booking.amountMinorUnits != null && (
                <span>{formatPrice(booking.amountMinorUnits)}</span>
              )}
            </div>
            <p className="typo-caption capitalize">
              {statuses(
                booking.status,
                bill.bookingOrder ? undefined : booking.paymentStatus,
              )}
            </p>
            {booking.playerCount != null && (
              <p className="typo-caption">{booking.playerCount} seats</p>
            )}
            {!!booking.seats?.length && (
              <ul className="flex flex-wrap gap-x-3 text-xs">
                {booking.seats.map((seat, index) => (
                  <li key={`${seat.position}-${index}`} className="capitalize">
                    {[
                      seat.position,
                      seat.playerName,
                      seat.status === "released" && seat.status,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </Card>
      {!!bill.foodOrders?.length && (
        <Card className="space-y-3">
          <h2 className="typo-h3">Food orders</h2>
          {bill.foodOrders.map((order) => (
            <section
              key={order.id}
              className="space-y-1 border-t border-[var(--border-default)] pt-2"
            >
              <div className="flex justify-between gap-3">
                {foodEnabled ? (
                  <Link
                    className="font-medium underline"
                    to={path(`food/orders/${order.id}`)}
                  >
                    {order.orderRef ?? "View food order"}
                  </Link>
                ) : (
                  <span className="font-medium">
                    {order.orderRef ?? "Food order"}
                  </span>
                )}
                {order.totalAmountMinorUnits !== undefined && (
                  <span>{formatPrice(order.totalAmountMinorUnits)}</span>
                )}
              </div>
              <p className="typo-caption capitalize">
                {statuses(order.status, order.paymentStatus)}
              </p>
              <ul className="space-y-1 text-sm">
                {order.items?.map((item) => (
                  <li key={item.id}>
                    <div className="flex justify-between gap-3">
                      <span>
                        {item.quantity} × {item.itemName}
                      </span>
                      <span>{formatPrice(item.lineTotalMinorUnits)}</span>
                    </div>
                    {item.addOns.length > 0 && (
                      <p className="typo-caption">
                        {item.addOns
                          .map(
                            (addOn) =>
                              `${addOn.name} (${formatPrice(addOn.priceMinorUnits)})`,
                          )
                          .join(" · ")}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </Card>
      )}
      {foodOrderLinks}
      {!!bill.payments?.length && (
        <Card>
          <PaymentTimeline payments={bill.payments} />
        </Card>
      )}
    </div>
  );
}
