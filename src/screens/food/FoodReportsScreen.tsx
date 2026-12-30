
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Download,
  Utensils,
  Coffee,
  IndianRupee,
  ShoppingBag,
  Clock,
  CalendarDays,
} from 'lucide-react';
import { DateTimeButton } from '@/components/ui/DateTimeButton';

import { useFoodScope } from '@/modules/food/hooks/useFoodScope';
import { foodApi } from '@/modules/food/api/foodApi';
import { Badge } from '@/components/ui/Badge';
import {
  DataTable,
  type DataTableColumn,
} from '@/components/data-display/DataTable';
import { dietaryTagTones } from './FoodOrdersScreen';

type ReportType = 'FOOD' | 'BEVERAGE';

type PaymentStatus =
  | 'PAID'
  | 'PARTIALLY_PAID'
  | 'TO_BE_PAID'
  | 'REFUNDED';

type BackendPaymentStatus =
  | 'paid'
  | 'partially_paid'
  | 'to_be_paid'
  | 'refunded';

type FoodReportRow = {
  id: string;
  orderId: string;
  itemName: string;
  type: ReportType;
  dietaryTags: string[];
  quantity: number;
  totalAmount: number;
  paidAmount: number;
  pendingAmount: number;
  paymentStatus: PaymentStatus;
  date: string;
  time: string;
  tableName: string;
};

const paymentLabels: Record<PaymentStatus, string> = {
  PAID: 'Paid',
  PARTIALLY_PAID: 'Partially Paid',
  TO_BE_PAID: 'To Be Paid',
  REFUNDED: 'Refunded',
};

const dietaryLabels: Record<string, string> = {
  VEGETARIAN: 'Vegetarian',
  CONTAINS_EGG: 'Contains egg',
  MEAT_POULTRY: 'Meat / poultry',
  JAIN_FRIENDLY: 'Jain-friendly',
};

const safeText = (value: unknown, fallback = ''): string => {
  if (typeof value === 'string') return value;

  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }

  return fallback;
};

const safeNumber = (value: unknown): number => {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }

  if (typeof value === 'string') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  return 0;
};

const safeTags = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];

  return value.filter(
    (tag): tag is string => typeof tag === 'string',
  );
};

const safeDate = (value: unknown): Date | null => {
  if (typeof value !== 'string' && typeof value !== 'number') {
    return null;
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
};

const getPaymentStatus = (
  status: BackendPaymentStatus,
): PaymentStatus => {
  switch (status) {
    case 'paid':
      return 'PAID';
    case 'partially_paid':
      return 'PARTIALLY_PAID';
    case 'refunded':
      return 'REFUNDED';
    default:
      return 'TO_BE_PAID';
  }
};

const formatPrice = (amount: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);

const getLocalDate = (date: Date | null) => {
  if (!date) return '—';

  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
};

const getLocalTime = (date: Date | null) => {
  if (!date) return '—';

  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
};

const getDateBoundary = (date: string, addDay = false) => {
  if (!date) return undefined;

  const value = new Date(`${date}T00:00:00+05:30`);

  if (Number.isNaN(value.getTime())) return undefined;

  if (addDay) {
    value.setDate(value.getDate() + 1);
  }

  return value.toISOString();
};

const getPaymentTone = (
  status: PaymentStatus,
): 'success' | 'warning' | 'danger' | 'neutral' => {
  switch (status) {
    case 'PAID':
      return 'success';
    case 'PARTIALLY_PAID':
      return 'warning';
    case 'TO_BE_PAID':
      return 'danger';
    case 'REFUNDED':
      return 'neutral';
  }
};

const csvEscape = (value: string | number) =>
  `"${String(value).replace(/"/g, '""')}"`;

type SummaryCardTint =
  | 'burgundy'
  | 'blue'
  | 'green'
  | 'amber'
  | 'purple'
  | 'teal';

const tintColors: Record<SummaryCardTint, string> = {
  burgundy: 'rgba(128, 32, 56, 0.14)',
  blue: 'rgba(59, 130, 246, 0.12)',
  green: 'rgba(34, 197, 94, 0.12)',
  amber: 'rgba(245, 158, 11, 0.14)',
  purple: 'rgba(139, 92, 246, 0.12)',
  teal: 'rgba(20, 184, 166, 0.12)',
};

const summaryIconTints: Record<SummaryCardTint, string> = {
  burgundy: 'bg-[rgba(128,32,56,0.12)] text-[#802038]',
  blue: 'bg-[rgba(59,130,246,0.12)] text-[#3b82f6]',
  green: 'bg-[rgba(34,197,94,0.12)] text-[#16a34a]',
  amber: 'bg-[rgba(245,158,11,0.14)] text-[#d97706]',
  purple: 'bg-[rgba(139,92,246,0.12)] text-[#8b5cf6]',
  teal: 'bg-[rgba(20,184,166,0.12)] text-[#0d9488]',
};

function SummaryCard({
  title,
  value,
  icon,
  description,
  tint = 'burgundy',
}: {
  title: string;
  value: string;
  icon: ReactNode;
  description?: string;
  tint?: SummaryCardTint;
}) {
  return (
    <div
      className="glass-card rounded-[var(--radius-lg)] border border-[var(--table-border)] p-4 shadow-[var(--shadow-sm)]"
      style={{
        background: `linear-gradient(135deg, ${tintColors[tint]} 0%, var(--bg-card) 100%)`,
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-[var(--text-muted)]">{title}</p>

          <p className="mt-2 text-xl font-semibold text-[var(--text-primary)]">
            {value}
          </p>

          {description && (
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {description}
            </p>
          )}
        </div>

        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] ${summaryIconTints[tint]}`}
        >
          {icon}
        </div>
      </div>
    </div>
  );
}

export default function FoodReportsScreen() {
  const { scope, ready } = useFoodScope();

  const [activeType, setActiveType] = useState<ReportType>('FOOD');
  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [dietaryFilter, setDietaryFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [totalSort, setTotalSort] = useState<'asc' | 'desc' | 'all'>('all');
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [exporting, setExporting] = useState(false);

  const reportQuery = {
    ...scope,
    page,
    limit,
    categoryType: activeType,
    search: search.trim() || undefined,
    dietaryTag:
      dietaryFilter === 'all' ? undefined : dietaryFilter,
    paymentStatus:
      paymentFilter === 'all'
        ? undefined
        : (paymentFilter as BackendPaymentStatus),
    createdAtFrom: getDateBoundary(dateFrom),
    createdAtBefore: getDateBoundary(dateTo, true),
    totalSort: totalSort === 'all' ? undefined : totalSort,
  };

  const {
    data: reportsResponse,
    isLoading,
    isFetching,
    error,
    refetch,
  } = foodApi.useFoodReportsQuery(reportQuery, {
    skip: !ready,
  });

  const [triggerReports] = foodApi.useLazyFoodReportsQuery();

  const reportItems = useMemo<FoodReportRow[]>(() => {
    const items = Array.isArray(reportsResponse?.items)
      ? reportsResponse.items
      : [];

    return items.map((item) => {
      const createdAt = safeDate(item.createdAt);

      const rawType = safeText(item.categoryType).toUpperCase();

      const rawStatus = safeText(item.paymentStatus).toLowerCase();

      return {
        id: safeText(item.id),
        orderId:
          safeText(item.orderRef) || safeText(item.orderId),
        itemName: safeText(item.itemName, 'Unknown item'),
        type: rawType === 'BEVERAGE' ? 'BEVERAGE' : 'FOOD',
        dietaryTags: safeTags(item.dietaryTags),
        quantity: safeNumber(item.quantity),
        totalAmount:
          safeNumber(item.lineTotalMinorUnits) / 100,
        paidAmount:
          safeNumber(item.paidAmountMinorUnits) / 100,
        pendingAmount:
          safeNumber(item.pendingAmountMinorUnits) / 100,
        paymentStatus: getPaymentStatus(
          rawStatus as BackendPaymentStatus,
        ),
        date: getLocalDate(createdAt),
        time: getLocalTime(createdAt),
        tableName: safeText(item.tableName) || 'Counter',
      };
    });
  }, [reportsResponse]);

  const summary = {
    quantity: safeNumber(
      reportsResponse?.summary?.totalQuantity,
    ),
    sales:
      safeNumber(
        reportsResponse?.summary?.totalSalesMinorUnits,
      ) / 100,
    paid:
      safeNumber(
        reportsResponse?.summary?.totalPaidMinorUnits,
      ) / 100,
    pending:
      safeNumber(
        reportsResponse?.summary?.totalPendingMinorUnits,
      ) / 100,
  };

  const columns: DataTableColumn<FoodReportRow>[] = [
    // {
    //   key: 'item',
    //   header: 'Item',
    //   accessor: 'itemName',
    //   sortValue: (row) => row.itemName,
    //   align: 'left',
    //   className: 'min-w-[180px]',
    // },
    {
  key: 'item',
  header: 'Item',
  accessor: 'itemName',
  sortValue: (row) => row.itemName,
  align: 'left',
  className: 'min-w-[200px]',
  render: (row) => (
    <div className="flex min-w-[180px] flex-col items-start gap-1.5">
      <span className="font-medium text-[var(--text-primary)]">
        {row.itemName}
      </span>

      {row.dietaryTags.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {row.dietaryTags.map((tag) => (
            <Badge
              key={tag}
              tone={dietaryTagTones[tag] ?? 'neutral'}
            >
              {dietaryLabels[tag] ?? tag}
            </Badge>
          ))}
        </div>
      )}
    </div>
  ),
},
    // {
    //   key: 'dietary',
    //   header: 'Dietary',
    //   align: 'left',
    //   render: (row) => (
    //     <div className="flex min-w-[130px] flex-wrap gap-1">
    //       {row.dietaryTags.length > 0 ? (
    //         row.dietaryTags.map((tag) => (
    //           // <Badge key={tag} tone="neutral">
    //           <Badge key={tag} tone={dietaryTagTones[tag] ?? "neutral"}>
    //             {dietaryLabels[tag] ?? tag}
    //           </Badge>
    //         ))
    //       ) : (
    //         <span className="text-xs text-[var(--text-muted)]">
    //           —
    //         </span>
    //       )}
    //     </div>
    //   ),
    // },
    {
      key: 'quantity',
      header: 'Qty',
      accessor: 'quantity',
      sortValue: (row) => row.quantity,
      align: 'center',
    },
    {
      key: 'total',
      header: 'Total',
      sortValue: (row) => row.totalAmount,
      align: 'right',
      render: (row) => (
        <span className="font-medium">
          {formatPrice(row.totalAmount)}
        </span>
      ),
    },
    {
      key: 'payment',
      header: 'Payment',
      align: 'center',
      render: (row) => (
        <div className="flex min-w-[125px] flex-col items-center gap-1">
          <Badge tone={getPaymentTone(row.paymentStatus)}>
            {paymentLabels[row.paymentStatus]}
          </Badge>

          <span className="text-xs text-[var(--text-muted)]">
            Paid: {formatPrice(row.paidAmount)}
          </span>

          {row.pendingAmount > 0 && (
            <span className="text-xs text-[var(--text-muted)]">
              Due: {formatPrice(row.pendingAmount)}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'table',
      header: 'Table',
      accessor: 'tableName',
      sortValue: (row) => row.tableName,
    },
    {
      key: 'date',
      header: 'Date & Time',
      sortValue: (row) => `${row.date} ${row.time}`,
      render: (row) => (
        <div className="flex flex-col min-w-[125px] items-center">
          <div className="flex items-center gap-1.5 text-xs">
            <CalendarDays className="h-3.5 w-3.5 text-[var(--text-muted)]" />
            {row.date}
          </div>

          <div className="mt-1 flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <Clock className="h-3.5 w-3.5" />
            {row.time}
          </div>
        </div>
      ),
    },
    {
      key: 'order',
      header: 'Order ID',
      accessor: 'orderId',
      sortValue: (row) => row.orderId,
      align: 'left',
    },
  ];

  const handleExport = async () => {
    if (exporting || !ready) return;

    setExporting(true);

    try {
      const exportLimit = 100;

      const exportQuery = {
        ...scope,
        limit: exportLimit,
        categoryType: activeType,
        search: search.trim() || undefined,
        dietaryTag:
          dietaryFilter === 'all' ? undefined : dietaryFilter,
        paymentStatus:
          paymentFilter === 'all'
            ? undefined
            : (paymentFilter as BackendPaymentStatus),
        createdAtFrom: getDateBoundary(dateFrom),
        createdAtBefore: getDateBoundary(dateTo, true),
        totalSort: totalSort === 'all' ? undefined : totalSort,
      };

      const firstPage = await triggerReports({
        ...exportQuery,
        page: 1,
      }).unwrap();

      const allItems = Array.isArray(firstPage.items)
        ? [...firstPage.items]
        : [];

      const totalPages = Math.ceil(
        safeNumber(firstPage.total) / exportLimit,
      );

      for (
        let currentPage = 2;
        currentPage <= totalPages;
        currentPage++
      ) {
        const response = await triggerReports({
          ...exportQuery,
          page: currentPage,
        }).unwrap();

        if (Array.isArray(response.items)) {
          allItems.push(...response.items);
        }
      }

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

      const rows = allItems.map((item) => {
        const createdAt = safeDate(item.createdAt);

        const status = getPaymentStatus(
          safeText(item.paymentStatus).toLowerCase() as BackendPaymentStatus,
        );

        return [
          safeText(item.orderRef) || safeText(item.orderId),
          safeText(item.itemName, 'Unknown item'),
          safeText(item.categoryType),
          safeTags(item.dietaryTags)
            .map((tag) => dietaryLabels[tag] ?? tag)
            .join(', '),
          safeNumber(item.quantity),
          (
            safeNumber(item.lineTotalMinorUnits) / 100
          ).toFixed(2),
          (
            safeNumber(item.paidAmountMinorUnits) / 100
          ).toFixed(2),
          (
            safeNumber(item.pendingAmountMinorUnits) / 100
          ).toFixed(2),
          paymentLabels[status],
          safeText(item.tableName) || 'Counter',
          getLocalDate(createdAt),
          getLocalTime(createdAt),
        ];
      });

      const csvContent = [
        headers.map(csvEscape).join(','),
        ...rows.map((row) => row.map(csvEscape).join(',')),
      ].join('\n');

      const blob = new Blob(['\uFEFF' + csvContent], {
        type: 'text/csv;charset=utf-8;',
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');

      link.href = url;
      link.download = `food-reports-${activeType.toLowerCase()}-${getLocalDate(new Date())}.csv`;

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      URL.revokeObjectURL(url);
    } catch (exportError) {
      console.error('Food report export failed:', exportError);
      window.alert(
        'Unable to export the food report. Please try again.',
      );
    } finally {
      setExporting(false);
    }
  };

  const resetPage = () => setPage(1);

  const handleTypeChange = (type: ReportType) => {
    setActiveType(type);
    resetPage();
  };

  const handleDateFromChange = (value: string) => {
    setDateFrom(value);
    resetPage();
  };

  const handleDateToChange = (value: string) => {
    setDateTo(value);
    resetPage();
  };

  const hasInvalidDateRange =
    Boolean(dateFrom && dateTo && dateFrom > dateTo);

  const totalItems = safeNumber(reportsResponse?.total);
  const totalPages = Math.max(
    1,
    Math.ceil(totalItems / limit),
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {/* <h1 className="text-xl font-semibold text-[var(--text-primary)]"> */}
          <h1 className="typo-h1">
            Food & Beverage Reports
          </h1>

          <p className="mt-1 text-sm text-[var(--text-muted)]">
            View food and beverage sales, quantities and payment details.
          </p>
        </div>

        {/* <button
          type="button"
          onClick={handleExport}
          disabled={
            exporting ||
            isLoading ||
            totalItems === 0 ||
            hasInvalidDateRange
          }
          className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-md)] bg-[var(--color-primary)] px-4 text-sm font-medium text-[var(--color-primary-foreground)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          {exporting ? 'Exporting...' : 'Export CSV'}
        </button> */}
        {/* Food / Beverage tabs */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => handleTypeChange('FOOD')}
          className={`inline-flex items-center gap-2 rounded-[var(--radius-md)] border px-4 py-2 text-sm font-medium transition-colors ${
            activeType === 'FOOD'
              ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-primary-foreground)]'
              : 'border-[var(--border-default)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]'
          }`}
        >
          <Utensils className="h-4 w-4" />
          Foods
        </button>

        <button
          type="button"
          onClick={() => handleTypeChange('BEVERAGE')}
          className={`inline-flex items-center gap-2 rounded-[var(--radius-md)] border px-4 py-2 text-sm font-medium transition-colors ${
            activeType === 'BEVERAGE'
              ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-primary-foreground)]'
              : 'border-[var(--border-default)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]'
          }`}
        >
          <Coffee className="h-4 w-4" />
          Beverages
        </button>
      </div>
      </div>

      {/* Food / Beverage tabs */}
      {/* <div className="flex gap-2">
        <button
          type="button"
          onClick={() => handleTypeChange('FOOD')}
          className={`inline-flex items-center gap-2 rounded-[var(--radius-md)] border px-4 py-2 text-sm font-medium transition-colors ${
            activeType === 'FOOD'
              ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-primary-foreground)]'
              : 'border-[var(--border-default)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]'
          }`}
        >
          <Utensils className="h-4 w-4" />
          Foods
        </button>

        <button
          type="button"
          onClick={() => handleTypeChange('BEVERAGE')}
          className={`inline-flex items-center gap-2 rounded-[var(--radius-md)] border px-4 py-2 text-sm font-medium transition-colors ${
            activeType === 'BEVERAGE'
              ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-primary-foreground)]'
              : 'border-[var(--border-default)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]'
          }`}
        >
          <Coffee className="h-4 w-4" />
          Beverages
        </button>
      </div> */}

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Total Quantity"
          value={summary.quantity.toLocaleString('en-IN')}
          icon={<ShoppingBag className="h-5 w-5" />}
          description="Units sold across matching records"
          tint="burgundy"
        />

        <SummaryCard
          title="Total Sales"
          value={formatPrice(summary.sales)}
          icon={<IndianRupee className="h-5 w-5" />}
          description="Total value of matching items"
          tint="green"
        />

        <SummaryCard
          title="Amount Paid"
          value={formatPrice(summary.paid)}
          icon={<IndianRupee className="h-5 w-5" />}
          description="Allocated payments"
          tint="green"
        />

        <SummaryCard
          title="Pending Amount"
          value={formatPrice(summary.pending)}
          icon={<Clock className="h-5 w-5" />}
          description="Outstanding amount"
          tint="amber"
        />
      </div>

      {/* Date and sort filters */}
      <div className='flex justify-between items-center flex flex-wrap gap-3 rounded-[var(--radius-lg)] border border-[var(--table-border)] card-gradient glass-card p-4 '>
      <div className="flex flex-wrap items-end gap-3 rounded-[var(--radius-lg)] items-end">
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-[var(--text-muted)]">
            From date
          </label>

          {/* <input
            type="date"
            value={dateFrom}
            max={dateTo || undefined}
            onChange={(event) =>
              handleDateFromChange(event.target.value)
            }
            className="h-9 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--color-primary)]"
          /> */}
          <DateTimeButton
  mode="date"
  size="md"
  value={dateFrom}
  onChange={handleDateFromChange}
  min={undefined}
  max={dateTo || undefined}
  className="
    w-full
    [&>button]:h-10
    [&>button]:w-full
    [&>button]:items-center
    [&>button]:justify-start
    [&>button]:gap-2
    [&>button]:rounded-[var(--radius-md)]
    [&>button]:border-[var(--table-border)]
    [&>button]:bg-[var(--bg-card)]
    [&>button]:px-3
    [&>button]:text-sm
    [&>button]:font-normal
    [&>button]:text-[var(--text-primary)]
    [&>button>svg]:order-2
    [&>button>svg]:h-4
    [&>button>svg]:w-4
    [&>button>span]:order-1
    [&>button>span]:mr-auto
[&>button>span]:!ml-0
    [&>button>span:empty]:before:content-['mm/dd/yyyy']
    [&>button>span:empty]:before:text-[var(--text-muted)]
  "
/>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-[var(--text-muted)]">
            To date
          </label>

          {/* <input
            type="date"
            value={dateTo}
            min={dateFrom || undefined}
            onChange={(event) =>
              handleDateToChange(event.target.value)
            }
            className="h-9 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--color-primary)]"
          /> */}
          <DateTimeButton
  mode="date"
  size="md"
  value={dateTo}
  onChange={handleDateToChange}
  min={dateFrom || undefined}
  className="w-full [&>button]:h-10 [&>button]:w-full [&>button]:justify-start [&>button]:items-center [&>button]:gap-2 [&>button]:rounded-[var(--radius-md)] [&>button]:border-[var(--table-border)] [&>button]:bg-[var(--bg-card)] [&>button]:px-3 [&>button]:text-sm [&>button]:font-normal [&>button]:text-[var(--text-primary)] [&>button>svg]:order-2 [&>button>svg]:h-4 [&>button>svg]:w-4 [&>button>span]:order-1 [&>button>span]:mr-auto
[&>button>span]:!ml-0 [&>button>span:empty]:before:content-['mm/dd/yyyy'] [&>button>span:empty]:before:text-[var(--text-muted)]"
/>
        </div>

        {/* <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-[var(--text-muted)]">
            Total amount
          </label>

          <select
            value={totalSort}
            onChange={(event) => {
              setTotalSort(
                event.target.value as 'asc' | 'desc' | 'all',
              );
              resetPage();
            }}
            className="h-9 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--color-primary)]"
          >
            <option value="all">Default order</option>
            <option value="asc">Low to High</option>
            <option value="desc">High to Low</option>
          </select>
        </div> */}

        {(dateFrom || dateTo || totalSort !== 'all') && (
          <button
            type="button"
            onClick={() => {
              setDateFrom('');
              setDateTo('');
              setTotalSort('all');
              resetPage();
            }}
            className="h-9 px-2 text-sm font-medium text-[var(--color-primary)] hover:underline"
          >
            Clear filters
          </button>
        )}

        {hasInvalidDateRange && (
          <p className="w-full text-xs text-red-500">
            The From date cannot be later than the To date.
          </p>
        )}

      </div>

      <button
          type="button"
          onClick={handleExport}
          disabled={
            exporting ||
            isLoading ||
            totalItems === 0 ||
            hasInvalidDateRange
          }
          className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-md)] bg-[var(--color-primary)] px-4 text-sm font-medium text-[var(--color-primary-foreground)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          {exporting ? 'Exporting...' : 'Export CSV'}
        </button>
      </div>

      {/* Report table */}
      <DataTable
        columns={columns}
        data={reportItems}
        rowKey={(item) => item.id}
        searchPlaceholder="Search item, order ID or table..."
        onSearchChange={(value) => {
          setSearch(value);
          resetPage();
        }}
        filters={[
          {
            key: 'payment',
            label: 'Payment',
            value: paymentFilter,
            options: [
              { label: 'Paid', value: 'paid' },
              {
                label: 'Partially Paid',
                value: 'partially_paid',
              },
              { label: 'To Be Paid', value: 'to_be_paid' },
              { label: 'Refunded', value: 'refunded' },
            ],
            onChange: (value) => {
              setPaymentFilter(value);
              resetPage();
            },
            showInToolbar: false,
          },
          {
            key: 'dietary',
            label: 'Dietary',
            value: dietaryFilter,
            options: [
              { label: 'Vegetarian', value: 'VEGETARIAN' },
              { label: 'Contains egg', value: 'CONTAINS_EGG' },
              { label: 'Meat / poultry', value: 'MEAT_POULTRY' },
              { label: 'Jain-friendly', value: 'JAIN_FRIENDLY' },
            ],
            onChange: (value) => {
              setDietaryFilter(value);
              resetPage();
            },
            showInToolbar: false,
          },
          {
  key: 'total',
  label: 'Total Amount',
  value: totalSort,
  options: [
    { label: 'Low to High', value: 'asc' },
    { label: 'High to Low', value: 'desc' },
  ],
  onChange: (value) => {
  setTotalSort(value as 'asc' | 'desc' | 'all');
    resetPage();
  },
  showInToolbar: false,
},
        ]}
        paginated
        serverPagination={{
          page,
          pageSize: limit,
          totalPages,
          totalItems,
          onPageChange: setPage,
        }}
        stickyHeader
        maxHeightClass="max-h-[540px]"
        emptyTitle={
          error ? 'Unable to load reports' : 'No report records found'
        }
        emptyDescription={
          error
            ? 'Please check your connection and try again.'
            : 'Try changing the date range, search term or filters.'
        }
        toolbarRight={
          isFetching ? (
            <span className="text-xs text-[var(--text-muted)]">
              Updating...
            </span>
          ) : undefined
        }
      />

      {error && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => refetch()}
            className="text-sm font-medium text-[var(--color-primary)] hover:underline"
          >
            Retry loading reports
          </button>
        </div>
      )}
    </div>
  );
}
