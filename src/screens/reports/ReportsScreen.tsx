import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Download } from 'lucide-react';
import {
  Badge,
  Button,
  DataTable,
  DateTimeButton,
  PageHeader,
  type DataTableColumn,
} from '@/components';
import {
  REPORT_ROWS,
  type ReportRow,
} from '@/utils/data/reports/summary/reportsData';

export default function ReportsScreen() {
  const [fromDate, setFromDate] = useState('2026-12-01');
  const [toDate, setToDate] = useState('2026-12-07');

  const filtered = useMemo(
    () => REPORT_ROWS.filter((r) => r.date >= fromDate && r.date <= toDate),
    [fromDate, toDate],
  );

  const exportCsv = () => {
    const header =
      'Date,Bookings,RevenueINR,CollectionsINR,RefundsINR,Cancellations,OccupancyPct';
    const lines = filtered.map(
      (r) =>
        `${r.date},${r.bookings},${r.revenueInr},${r.collectionsInr},${r.refundsInr},${r.cancellations},${r.occupancyPct}`,
    );
    const blob = new Blob([[header, ...lines].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `margaery-report-${fromDate}-to-${toDate}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('CSV report downloaded');
  };

  const columns: DataTableColumn<ReportRow>[] = [
    {
      key: 'date',
      header: 'Date',
      sortValue: (r) => r.date,
      render: (r) => <span className="typo-mono">{r.date}</span>,
    },
    {
      key: 'bookings',
      header: 'Bookings',
      sortValue: (r) => r.bookings,
      render: (r) => r.bookings,
    },
    {
      key: 'revenue',
      header: 'Revenue',
      sortValue: (r) => r.revenueInr,
      render: (r) => <span className="font-medium">₹{r.revenueInr}</span>,
    },
    {
      key: 'collections',
      header: 'Collections',
      render: (r) => `₹${r.collectionsInr}`,
    },
    {
      key: 'refunds',
      header: 'Refunds',
      render: (r) => (
        <Badge tone={r.refundsInr > 0 ? 'warning' : 'neutral'}>
          ₹{r.refundsInr}
        </Badge>
      ),
    },
    {
      key: 'occupancy',
      header: 'Capacity',
      sortValue: (r) => r.occupancyPct,
      render: (r) => <Badge tone="success">{r.occupancyPct}%</Badge>,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Exports"
        subtitle="Date-filtered revenue, collections, refunds, and capacity reports."
        actions={
          <Button onClick={exportCsv}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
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

      <DataTable columns={columns} data={filtered} rowKey={(r) => r.id} />
    </div>
  );
}
