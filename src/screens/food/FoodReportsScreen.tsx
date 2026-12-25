import { useMemo, useState } from 'react';
import {
  Search,
  Download,
  Utensils,
  Coffee,
  IndianRupee,
  ShoppingBag,
  Clock,
  CalendarDays,
  ChevronDown,
  Eye,
} from 'lucide-react';

type ReportType = 'FOOD' | 'BEVERAGE';
type PaymentStatus = 'PAID' | 'PARTIALLY_PAID' | 'TO_BE_PAID';

type FoodReportItem = {
  id: string;
  orderId: string;
  itemName: string;
  type: ReportType;
  dietaryTags: string[];
  quantity: number;
  totalAmount: number;
  paidAmount: number;
  paymentStatus: PaymentStatus;
  date: string;
  time: string;
  tableName: string;
};

const mockReportItems: FoodReportItem[] = [
  {
    id: '1',
    orderId: 'FO-1024',
    itemName: 'Moist Carrot Cake',
    type: 'FOOD',
    dietaryTags: ['Contains egg'],
    quantity: 2,
    totalAmount: 450,
    paidAmount: 450,
    paymentStatus: 'PAID',
    date: '2026-12-25',
    time: '10:30 AM',
    tableName: 'Table 01',
  },
  {
    id: '2',
    orderId: 'FO-1025',
    itemName: 'Paneer Sandwich',
    type: 'FOOD',
    dietaryTags: ['Vegetarian'],
    quantity: 1,
    totalAmount: 280,
    paidAmount: 0,
    paymentStatus: 'TO_BE_PAID',
    date: '2026-12-25',
    time: '11:15 AM',
    tableName: 'Table 03',
  },
  {
    id: '3',
    orderId: 'FO-1026',
    itemName: 'Matcha Latte',
    type: 'BEVERAGE',
    dietaryTags: ['Vegetarian'],
    quantity: 3,
    totalAmount: 540,
    paidAmount: 300,
    paymentStatus: 'PARTIALLY_PAID',
    date: '2026-12-25',
    time: '11:45 AM',
    tableName: 'Table 02',
  },
  {
    id: '4',
    orderId: 'FO-1027',
    itemName: 'Iced Coffee',
    type: 'BEVERAGE',
    dietaryTags: [],
    quantity: 2,
    totalAmount: 360,
    paidAmount: 360,
    paymentStatus: 'PAID',
    date: '2026-12-24',
    time: '04:20 PM',
    tableName: 'Counter',
  },
  {
    id: '5',
    orderId: 'FO-1028',
    itemName: 'Margherita Pizza',
    type: 'FOOD',
    dietaryTags: ['Vegetarian'],
    quantity: 1,
    totalAmount: 420,
    paidAmount: 420,
    paymentStatus: 'PAID',
    date: '2026-12-24',
    time: '06:10 PM',
    tableName: 'Table 04',
  },
  {
    id: '6',
    orderId: 'FO-1029',
    itemName: 'Cold Coffee',
    type: 'BEVERAGE',
    dietaryTags: [],
    quantity: 2,
    totalAmount: 400,
    paidAmount: 0,
    paymentStatus: 'TO_BE_PAID',
    date: '2026-12-24',
    time: '06:30 PM',
    tableName: 'Table 04',
  },
];

const formatPrice = (amount: number) =>
  `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const paymentLabels: Record<PaymentStatus, string> = {
  PAID: 'Paid',
  PARTIALLY_PAID: 'Partially paid',
  TO_BE_PAID: 'To be paid',
};

export default function FoodReportsScreen() {
  const [activeType, setActiveType] = useState<ReportType>('FOOD');
  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const reportItems = useMemo(() => {
    return mockReportItems.filter((item) => {
      const matchesType = item.type === activeType;

      const matchesSearch =
        item.itemName.toLowerCase().includes(search.toLowerCase()) ||
        item.orderId.toLowerCase().includes(search.toLowerCase()) ||
        item.tableName.toLowerCase().includes(search.toLowerCase());

      const matchesPayment =
        paymentFilter === 'ALL' || item.paymentStatus === paymentFilter;

      const matchesFrom = !dateFrom || item.date >= dateFrom;
      const matchesTo = !dateTo || item.date <= dateTo;

      return (
        matchesType &&
        matchesSearch &&
        matchesPayment &&
        matchesFrom &&
        matchesTo
      );
    });
  }, [activeType, search, paymentFilter, dateFrom, dateTo]);

  const summary = useMemo(() => {
    return reportItems.reduce(
      (acc, item) => ({
        quantity: acc.quantity + item.quantity,
        sales: acc.sales + item.totalAmount,
        paid: acc.paid + item.paidAmount,
        pending: acc.pending + (item.totalAmount - item.paidAmount),
      }),
      { quantity: 0, sales: 0, paid: 0, pending: 0 },
    );
  }, [reportItems]);

  const exportCsv = () => {
    const headers = [
      'Order ID',
      'Item',
      'Type',
      'Dietary Classification',
      'Quantity',
      'Total',
      'Paid',
      'Pending',
      'Payment Status',
      'Table',
      'Date',
      'Time',
    ];

    const rows = reportItems.map((item) => [
      item.orderId,
      item.itemName,
      item.type,
      item.dietaryTags.join(', '),
      item.quantity,
      item.totalAmount,
      item.paidAmount,
      item.totalAmount - item.paidAmount,
      paymentLabels[item.paymentStatus],
      item.tableName,
      item.date,
      item.time,
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map((value) => `"${String(value).replace(/"/g, '""')}"`)
          .join(','),
      )
      .join('\n');

    const url = URL.createObjectURL(
      new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
    );

    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeType.toLowerCase()}-report.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-[var(--text-primary)]">
            Food Reports
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Track food and beverage sales, quantities and payments.
          </p>
        </div>

        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface)]"
        >
          <Download size={16} />
          Export CSV
        </button>
      </div>

      {/* Food / Beverage tabs */}
      <div className="glass-card card-gradient-one inline-flex w-fit items-center gap-1 rounded-xl border-[0.5px] border-[var(--border-default)] p-1">
        <button
          type="button"
          onClick={() => setActiveType('FOOD')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-all ${
            activeType === 'FOOD'
              ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)] shadow-sm'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Utensils size={16} />
          Foods
        </button>

        <button
          type="button"
          onClick={() => setActiveType('BEVERAGE')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-all ${
            activeType === 'BEVERAGE'
              ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)] shadow-sm'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Coffee size={16} />
          Beverages
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Items Sold"
          value={summary.quantity.toString()}
          description={`Total ${activeType === 'FOOD' ? 'food' : 'beverage'} quantity`}
          icon={<ShoppingBag size={19} />}
        />

        <SummaryCard
          label="Total Sales"
          value={formatPrice(summary.sales)}
          description="Total item value"
          icon={<IndianRupee size={19} />}
        />

        <SummaryCard
          label="Amount Paid"
          value={formatPrice(summary.paid)}
          description="Payments received"
          icon={<IndianRupee size={19} />}
        />

        <SummaryCard
          label="Pending Amount"
          value={formatPrice(summary.pending)}
          description="Amount yet to be collected"
          icon={<Clock size={19} />}
        />
      </div>

      {/* Filters */}
      <div className="glass-card card-gradient-one rounded-2xl border-[0.5px] border-[var(--border-default)] p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          {/* Search */}
          <div className="relative min-w-0 flex-1">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search item, order ID or table..."
              className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)] py-2.5 pl-9 pr-3 text-sm text-[var(--text-primary)] outline-none transition-colors placeholder:text-[var(--text-muted)] focus:border-[var(--color-primary)]"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {/* Payment filter */}
            <div className="relative">
              <select
                value={paymentFilter}
                onChange={(e) => setPaymentFilter(e.target.value)}
                className="w-full appearance-none rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)] py-2.5 pl-3 pr-9 text-sm text-[var(--text-primary)] outline-none transition-colors focus:border-[var(--color-primary)]"
              >
                <option value="ALL">All Payments</option>
                <option value="PAID">Paid</option>
                <option value="PARTIALLY_PAID">Partially Paid</option>
                <option value="TO_BE_PAID">To Be Paid</option>
              </select>
              <ChevronDown
                size={15}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
              />
            </div>

            {/* From date */}
            <div className="flex items-center gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)] px-3">
              <CalendarDays
                size={15}
                className="shrink-0 text-[var(--text-muted)]"
              />
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                aria-label="From date"
                className="w-[125px] bg-transparent py-2.5 text-xs text-[var(--text-primary)] outline-none"
              />
            </div>

            {/* To date */}
            <div className="flex items-center gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)] px-3">
              <span className="text-xs font-medium text-[var(--text-muted)]">
                To
              </span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                aria-label="To date"
                className="w-[125px] bg-transparent py-2.5 text-xs text-[var(--text-primary)] outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Report table */}
      <div className="glass-card card-gradient-one overflow-hidden rounded-2xl border-[0.5px] border-[var(--border-default)]">
        {/* Table header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-default)] px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {activeType === 'FOOD' ? 'Food Items' : 'Beverage Items'}
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {reportItems.length} records found
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-lg bg-[var(--color-primary-soft)] px-3 py-1.5 text-xs font-medium text-[var(--color-primary)]">
            {activeType === 'FOOD' ? (
              <Utensils size={14} />
            ) : (
              <Coffee size={14} />
            )}
            {activeType === 'FOOD' ? 'Food Report' : 'Beverage Report'}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] text-left">
            <thead>
              <tr className="border-b border-[var(--border-default)] bg-[var(--bg-surface)]">
                {[
                  'Item',
                  'Dietary Classification',
                  'Qty',
                  'Total',
                  'Payment',
                  'Date & Time',
                  'Order / Table',
                  'Actions',
                ].map((heading) => (
                  <th
                    key={heading}
                    className="whitespace-nowrap px-5 py-3 text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-[var(--border-default)]">
              {reportItems.map((item) => (
                <tr
                  key={item.id}
                  className="transition-colors hover:bg-[var(--bg-surface)]"
                >
                  <td className="px-5 py-4">
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      {item.itemName}
                    </p>
                  </td>

                  <td className="px-5 py-4">
                    <div className="flex flex-wrap gap-1.5">
                      {item.dietaryTags.length ? (
                        item.dietaryTags.map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex items-center rounded-md border border-[var(--border-default)] bg-[var(--bg-card)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)]"
                          >
                            {tag}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-[var(--text-muted)]">
                          —
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="px-5 py-4 text-sm text-[var(--text-primary)]">
                    {item.quantity}
                  </td>

                  <td className="px-5 py-4 text-sm font-semibold text-[var(--text-primary)]">
                    {formatPrice(item.totalAmount)}
                  </td>

                  <td className="px-5 py-4">
                    <PaymentBadge status={item.paymentStatus} />
                    {item.paymentStatus !== 'PAID' && (
                      <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                        Due: {formatPrice(item.totalAmount - item.paidAmount)}
                      </p>
                    )}
                  </td>

                  <td className="whitespace-nowrap px-5 py-4">
                    <p className="text-sm text-[var(--text-primary)]">
                      {new Date(`${item.date}T00:00:00`).toLocaleDateString(
                        'en-IN',
                        {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        },
                      )}
                    </p>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      {item.time}
                    </p>
                  </td>

                  <td className="px-5 py-4">
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      {item.orderId}
                    </p>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      {item.tableName}
                    </p>
                  </td>

                  <td className="px-5 py-4">
                    <button
                      type="button"
                      title="View order"
                      onClick={() => {
                        // Connect to the order detail screen later.
                      }}
                      className="rounded-lg border border-transparent p-2 text-[var(--text-secondary)] transition-colors hover:border-[var(--border-default)] hover:bg-[var(--bg-card)] hover:text-[var(--color-primary)]"
                    >
                      <Eye size={17} />
                    </button>
                  </td>
                </tr>
              ))}

              {reportItems.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-5 py-14 text-center">
                    <div className="flex flex-col items-center">
                      {activeType === 'FOOD' ? (
                        <Utensils
                          size={28}
                          className="text-[var(--text-muted)]"
                        />
                      ) : (
                        <Coffee
                          size={28}
                          className="text-[var(--text-muted)]"
                        />
                      )}
                      <p className="mt-3 text-sm font-medium text-[var(--text-primary)]">
                        No {activeType === 'FOOD' ? 'food' : 'beverage'} records
                        found
                      </p>
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        Try changing your search or filters.
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Table footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-default)] px-5 py-3">
          <p className="text-xs text-[var(--text-muted)]">
            Showing {reportItems.length} records
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            Total: <span className="font-semibold text-[var(--text-primary)]">{formatPrice(summary.sales)}</span>
          </p>
        </div>
      </div>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  description,
  icon,
}: {
  label: string;
  value: string;
  description: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="glass-card card-gradient-one group relative overflow-hidden rounded-2xl border-[0.5px] border-[var(--border-default)] p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg">
      {/* Subtle background accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full opacity-[0.07] blur-2xl transition-opacity duration-200 group-hover:opacity-[0.12]"
        style={{
          background:
            'radial-gradient(circle, var(--color-primary), transparent 70%)',
        }}
      />

      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            {label}
          </p>

          <p className="mt-2 text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            {value}
          </p>
        </div>

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-default)] bg-[var(--color-primary-soft)] text-[var(--color-primary)] transition-transform duration-200 group-hover:scale-105">
          {icon}
        </div>
      </div>

      <div className="relative mt-4 border-t border-[var(--border-default)] pt-3">
        <p className="text-[11px] text-[var(--text-muted)]">
          {description}
        </p>
      </div>
    </div>
  );
}

function PaymentBadge({ status }: { status: PaymentStatus }) {
  const styles: Record<PaymentStatus, string> = {
    PAID: 'border border-emerald-500/20 bg-emerald-500/10 text-emerald-600',
    PARTIALLY_PAID: 'border border-amber-500/20 bg-amber-500/10 text-amber-600',
    TO_BE_PAID: 'border border-red-500/20 bg-red-500/10 text-red-600',
  };

  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium ${styles[status]}`}
    >
      {paymentLabels[status]}
    </span>
  );
}
