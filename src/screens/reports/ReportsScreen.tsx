import { BookingExportButton } from "@/modules/bookings/components/BookingExportButton";
import { useState } from "react";
import toast from "react-hot-toast";
import { Download } from "lucide-react";
import {
  Badge,
  Button,
  DataTable,
  DateTimeButton,
  PageHeader,
  type DataTableColumn,
} from "@/components";
import { formatPrice } from "@/lib/formatPrice";
import { useTenantAccess } from "@/modules/access/hooks/useTenantAccess";
import {
  reportsApi,
  type DailyReportRow,
} from "@/modules/reports/api/reportsApi";

function csvAmount(minorUnits: string) {
  const value = BigInt(minorUnits);
  return (
    (value / 100n).toString() + "." + (value % 100n).toString().padStart(2, "0")
  );
}

export default function ReportsScreen() {
  const { scope, storeId, enabled, allows } = useTenantAccess();
  const [fromDate, setFromDate] = useState(() =>
    new Date(Date.now() - 6 * 86_400_000).toLocaleDateString("en-CA"),
  );
  const [toDate, setToDate] = useState(() =>
    new Date().toLocaleDateString("en-CA"),
  );
  const days = (Date.parse(toDate) - Date.parse(fromDate)) / 86_400_000 + 1;
  const validDates = Number.isInteger(days) && days >= 1 && days <= 366;
  const canRead = allows("read", "Report", "store");
  const report = reportsApi.useDailyReportQuery(
    { ...scope, storeId: storeId ?? "", fromDate, toDate },
    {
      skip: !enabled || !storeId || !canRead || !validDates,
      refetchOnMountOrArgChange: true,
      refetchOnFocus: true,
    },
  );
  const rows = report.currentData?.items ?? [];

  const exportCsv = () => {
    const header =
      "Date,Bookings,RevenueINR,CollectionsINR,RefundsINR,Cancellations,OccupancyPct";
    const lines = rows.map((row) =>
      [
        row.date,
        row.bookings,
        csvAmount(row.revenueMinorUnits),
        csvAmount(row.collectionsMinorUnits),
        csvAmount(row.refundsMinorUnits),
        row.cancellations,
        row.occupancyPct ?? "",
      ].join(","),
    );
    const blob = new Blob([[header, ...lines].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `mahjerie-report-${fromDate}-to-${toDate}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success("CSV report downloaded");
  };

  const columns: DataTableColumn<DailyReportRow>[] = [
    {
      key: "date",
      header: "Date",
      sortValue: (row) => row.date,
      render: (row) => <span className="typo-mono">{row.date}</span>,
    },
    {
      key: "bookings",
      header: "Bookings",
      sortValue: (row) => row.bookings,
      render: (row) => row.bookings,
    },
    {
      key: "revenue",
      header: "Revenue",
      sortValue: (row) => Number(row.revenueMinorUnits),
      render: (row) => (
        <span className="font-medium">
          {formatPrice(BigInt(row.revenueMinorUnits))}
        </span>
      ),
    },
    {
      key: "collections",
      header: "Collections",
      render: (row) => formatPrice(BigInt(row.collectionsMinorUnits)),
    },
    {
      key: "refunds",
      header: "Refunds",
      render: (row) => (
        <Badge
          tone={BigInt(row.refundsMinorUnits) > 0n ? "warning" : "neutral"}
        >
          {formatPrice(BigInt(row.refundsMinorUnits))}
        </Badge>
      ),
    },
    {
      key: "cancellations",
      header: "Cancellations",
      render: (row) => row.cancellations,
    },
    {
      key: "occupancy",
      header: "Capacity",
      sortValue: (row) => row.occupancyPct ?? -1,
      render: (row) => (
        <Badge tone="success">
          {row.occupancyPct === null ? "—" : row.occupancyPct + "%"}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Exports"
        subtitle="Date-filtered revenue, collections, refunds, and capacity reports."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <BookingExportButton fromDate={fromDate} toDate={toDate} />
            <Button
              onClick={exportCsv}
              disabled={
                !canRead ||
                !allows("export", "Report", "store") ||
                !validDates ||
                report.isFetching ||
                report.isError ||
                !rows.length
              }
            >
              <Download className="h-4 w-4" />
              Export Summary CSV
            </Button>
          </div>
        }
      />
      <div className="flex flex-wrap items-center gap-3">
        <DateTimeButton
          mode="date"
          label="From"
          color="primary"
          value={fromDate}
          onChange={setFromDate}
        />
        <DateTimeButton
          mode="date"
          label="To"
          color="primary"
          value={toDate}
          onChange={setToDate}
        />
      </div>
      {!validDates && <p role="alert">Select a date range of 1 to 366 days.</p>}
      {!canRead && (
        <p role="alert">Report access is required for this store.</p>
      )}
      {canRead && validDates && report.isFetching && (
        <p role="status">Loading reports…</p>
      )}
      {canRead && validDates && report.isError && (
        <div role="alert" className="flex items-center gap-3">
          <p>
            {"message" in report.error
              ? report.error.message
              : "Unable to load reports."}
          </p>
          <Button variant="secondary" onClick={() => void report.refetch()}>
            Retry
          </Button>
        </div>
      )}
      {canRead && validDates && !report.isError && !report.isFetching && (
        <DataTable columns={columns} data={rows} rowKey={(row) => row.date} />
      )}
    </div>
  );
}
