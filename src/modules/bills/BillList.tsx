import { useState } from "react";
import { Link } from "react-router-dom";
import { Eye } from "lucide-react";
import {
  Badge,
  Button,
  DataTable,
  PageSkeleton,
  type DataTableColumn,
} from "@/components";
import { formatPrice } from "@/lib/formatPrice";
import { formatBookingTime, formatStoreDateTime } from "@/lib/formatTime";
import { useStorePath } from "@/modules/session/storePath";
import type { StoreScope } from "@/modules/session/tenantApi";
import { billsApi, type CustomerBill } from "./billsApi";

export function BillBalance({ bill }: { bill: CustomerBill }) {
  if (bill.settled === undefined) return null;
  if (bill.settled) return <Badge tone="success">Settled</Badge>;
  return (
    <span className="flex flex-wrap gap-1">
      {bill.balanceDueMinorUnits !== "0" && (
        <Badge tone="warning">Balance due</Badge>
      )}
      {bill.refundDueMinorUnits !== "0" && (
        <Badge tone="warning">Refund pending</Badge>
      )}
    </span>
  );
}

export function BillList({
  scope,
  customerProfileId,
  search,
  date,
  settled,
  compact = false,
}: {
  scope: StoreScope;
  customerProfileId?: string;
  search?: string;
  date?: string;
  settled?: boolean;
  compact?: boolean;
}) {
  const path = useStorePath();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const limit = compact ? 5 : pageSize;
  const { currentData, isError } = billsApi.useBillsQuery(
    { ...scope, customerProfileId, search, date, settled, page, limit },
    { refetchOnFocus: true, refetchOnMountOrArgChange: true },
  );
  if (isError)
    return (
      <p className="typo-caption" role="alert">
        Could not load bills.
      </p>
    );
  if (!currentData) return <PageSkeleton />;

  const columns: DataTableColumn<CustomerBill>[] = [
    {
      key: "billRef",
      header: "Bill",
      render: (bill) => (
        <Link
          className="font-mono text-xs font-semibold text-[var(--color-primary)] hover:underline"
          to={path(`bills/${bill.id}`)}
        >
          {bill.billRef}
        </Link>
      ),
    },
    ...(customerProfileId
      ? []
      : [
          {
            key: "customerName",
            header: "Customer",
            render: (bill: CustomerBill) => (
              <div className="min-w-0">
                <div className="truncate font-medium text-[var(--text-primary)]">
                  {bill.customerName?.trim() || "—"}
                </div>
                {!compact && bill.customerPhone && (
                  <div className="typo-caption truncate text-[var(--text-muted)]">
                    {bill.customerPhone}
                  </div>
                )}
              </div>
            ),
          },
        ]),
    ...(!compact
      ? [
          {
            key: "table",
            header: "Table",
            render: (bill: CustomerBill) =>
              bill.bookings?.length
                ? bill.bookings.map(({ id, tableName }) => (
                    <div
                      key={id}
                      className="max-w-44 truncate"
                      title={tableName}
                    >
                      {tableName ?? "—"}
                    </div>
                  ))
                : "—",
          },
        ]
      : []),
    { key: "date", header: "Booking date", accessor: "date" },
    ...(!compact
      ? [
          {
            key: "bookingTime",
            header: "Table time",
            render: (bill: CustomerBill) =>
              bill.bookings?.length
                ? bill.bookings.map(({ id, startsAt, endsAt }) => {
                    const localDate =
                      startsAt && bill.timeZone
                        ? formatStoreDateTime(startsAt, bill.timeZone).slice(
                            0,
                            10,
                          )
                        : undefined;
                    return (
                      <div key={id} className="whitespace-nowrap">
                        {localDate &&
                          localDate !== bill.date &&
                          `${localDate} · `}
                        {startsAt && endsAt
                          ? formatBookingTime(startsAt, endsAt, bill.timeZone)
                          : "—"}
                      </div>
                    );
                  })
                : "—",
          },
        ]
      : []),
    {
      key: "grandTotalMinorUnits",
      header: "Total",
      align: "right",
      render: (bill) => (
        <span className="font-medium tabular-nums">
          {bill.grandTotalMinorUnits === undefined
            ? "—"
            : formatPrice(BigInt(bill.grandTotalMinorUnits))}
        </span>
      ),
    },
    {
      key: "balanceDueMinorUnits",
      header: "Balance due",
      align: "right",
      render: (bill) => {
        if (bill.balanceDueMinorUnits === undefined) return "—";
        const hasDue = bill.balanceDueMinorUnits !== "0";
        return (
          <span
            className={`font-medium tabular-nums ${
              hasDue
                ? "text-[var(--color-warning)]"
                : "text-[var(--text-muted)]"
            }`}
          >
            {formatPrice(BigInt(bill.balanceDueMinorUnits))}
          </span>
        );
      },
    },
    {
      key: "settled",
      header: "Payment",
      render: (bill) => <BillBalance bill={bill} />,
    },
    ...(!compact
      ? [
          {
            key: "actions",
            header: "Actions",
            render: (bill: CustomerBill) => (
              <Link to={path(`bills/${bill.id}`)}>
                <Button type="button" size="sm" variant="secondary">
                  <Eye className="h-3.5 w-3.5" />
                  View
                </Button>
              </Link>
            ),
          },
        ]
      : []),
  ];
  return (
    <DataTable
      columns={columns}
      data={currentData.items}
      rowKey={(bill) => bill.id}
      dense={compact}
      stickyHeader={!compact}
      paginated={!compact}
      pageSizeOptions={[10, 20, 50, 100]}
      serverPagination={
        compact
          ? undefined
          : {
              page,
              pageSize: limit,
              totalItems: currentData.meta.total,
              totalPages: currentData.meta.totalPages,
              onPageChange: setPage,
              onPageSizeChange: (nextSize) => {
                setPageSize(nextSize);
                setPage(1);
              },
            }
      }
      emptyTitle="No bills found"
    />
  );
}
