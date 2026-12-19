import { useState } from 'react';
import toast from 'react-hot-toast';
import { useSubmissionKey } from '@/lib/http/submissionKey';
import type { StoreScope } from '@/modules/session/tenantApi';
import { toFoodOrder } from '@/utils/data/food/foodData';
import {
  foodApi,
  type FoodPaymentInput,
  type FoodPaymentMethod,
  type FoodPaymentStatus,
} from '../api/foodApi';
import { useFoodScope } from './useFoodScope';

const pageSize = 10;

function getLocalDayRange(date: string) {
  const [year, month, day] = date.split('-').map(Number);
  const from = new Date(year, month - 1, day);
  const before = new Date(year, month - 1, day + 1);
  return {
    createdAtFrom: from.toISOString(),
    createdAtBefore: before.toISOString(),
  };
}

export function useFoodOrders() {
  const { scope, ready, allows } = useFoodScope();
  const [
    {
      page,
      search,
      paymentStatus,
      paymentMethod,
      tableFilter,
      totalSort,
      createdAtDate,
      dietaryFilter,
    },
    setFilters,
  ] = useState<{
    page: number;
    search: string;
    paymentStatus: FoodPaymentStatus | 'all';
    paymentMethod: FoodPaymentMethod | 'all';
    tableFilter: string;
    totalSort: 'none' | 'asc' | 'desc';
    createdAtDate: string | 'all';
    dietaryFilter: string;
  }>({
    page: 1,
    search: '',
    paymentStatus: 'all',
    paymentMethod: 'all',
    tableFilter: 'all',
    totalSort: 'none',
    createdAtDate: 'all',
    dietaryFilter: 'all',
  });
  const dateRange =
    createdAtDate === 'all' ? undefined : getLocalDayRange(createdAtDate);
  const tablesQuery = foodApi.useFoodOrderTablesQuery(scope, {
    skip: !ready,
  });

  const sharedQueryArgs = {
    ...scope,
    search: search || undefined,
    paymentStatus: paymentStatus === 'all' ? undefined : paymentStatus,
    paymentMethod: paymentMethod === 'all' ? undefined : paymentMethod,
    tableId:
      tableFilter === 'all' || tableFilter === 'counter'
        ? undefined
        : tableFilter,
    counterOnly: tableFilter === 'counter' ? true : undefined,
    totalSort: totalSort === 'none' ? undefined : totalSort,
    createdAtFrom: dateRange?.createdAtFrom,
    createdAtBefore: dateRange?.createdAtBefore,
    dietaryTag: dietaryFilter === 'all' ? undefined : dietaryFilter,
  };

  const query = foodApi.useFoodOrdersQuery(
    {
      ...sharedQueryArgs,
      page,
      limit: pageSize,
    },
    { skip: !ready },
  );

  const [triggerExport, { isFetching: exporting }] =
    foodApi.useLazyFoodOrdersQuery();

  const exportOrdersCsv = async () => {
    try {
      const res = await triggerExport(
        {
          ...sharedQueryArgs,
          page: 1,
          limit: 100,
        },
        false,
      ).unwrap();

      let rows = (res.items ?? []).map(toFoodOrder);

      if (tableFilter !== 'all') {
        rows = rows.filter((o) => {
          const name = (o.tableName ?? '').trim().toLowerCase();
          if (tableFilter === 'counter') {
            return name.includes('counter') || name.includes('walk');
          }
          const selected = (tablesQuery.currentData ?? []).find(
            (t) => t.id === tableFilter,
          );
          return selected
            ? name === selected.name.trim().toLowerCase()
            : true;
        });
      }

      if (!rows.length) {
        toast.error('No orders to export');
        return;
      }

      const headers = [
        'Order Ref',
        'Table',
        'Customer',
        'Items',
        'Total (INR)',
        'Payment',
        'Date',
        'Time',
      ];

      const escapeCsv = (val: string | number) =>
        `"${String(val ?? '').replace(/"/g, '""')}"`;

      const csvContent = [
        headers.map(escapeCsv).join(','),
        ...rows.map((o) => {
          const dt = new Date(o.createdAt);
          return [
            o.orderRef,
            o.tableName,
            [o.customerName, o.customerPhone].filter(Boolean).join(' • ') || '-',
            o.items.map((i) => `${i.quantity}x ${i.name}`).join(', '),
            o.totalAmountInr,
            o.paymentStatus === 'Paid'
              ? `Paid (${o.paymentMethod ?? 'Cash'})`
              : 'To Be Paid',
            dt.toLocaleDateString(),
            dt.toLocaleTimeString(),
          ]
            .map(escapeCsv)
            .join(',');
        }),
      ].join('\n');

      const blob = new Blob(['\uFEFF' + csvContent], {
        type: 'text/csv;charset=utf-8;',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `food-orders-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Could not export CSV');
    }
  };

  const payment = useFoodOrderPayment(
    scope,
    ready && allows('recordPayment', 'Payment'),
  );

  const activeData = query.currentData ?? query.data;

  return {
    orders: (activeData?.items ?? []).map(toFoodOrder),
    pagination: {
      page,
      pageSize,
      totalPages: activeData?.meta.totalPages ?? 0,
      totalItems: activeData?.meta.total,
      onPageChange: (next: number) =>
        setFilters((prev) => ({ ...prev, page: next })),
    },
    setSearch: (next: string) =>
      setFilters((prev) => ({ ...prev, page: 1, search: next.trim() })),
    setPaymentFilter: (value: string) => {
      let nextPaymentStatus: FoodPaymentStatus | 'all' = 'all';
      let nextPaymentMethod: FoodPaymentMethod | 'all' = 'all';
      switch (value) {
        case 'to_be_paid':
          nextPaymentStatus = 'to_be_paid';
          break;
        case 'paid':
          nextPaymentStatus = 'paid';
          break;
        case 'card':
          nextPaymentStatus = 'paid';
          nextPaymentMethod = 'Card';
          break;
        case 'upi':
          nextPaymentStatus = 'paid';
          nextPaymentMethod = 'UPI';
          break;
        case 'cash':
          nextPaymentStatus = 'paid';
          nextPaymentMethod = 'Cash';
          break;
      }
      setFilters((prev) => ({
        ...prev,
        page: 1,
        paymentStatus: nextPaymentStatus,
        paymentMethod: nextPaymentMethod,
      }));
    },
        dietaryFilter,
    setDietaryFilter: (next: string) =>
      setFilters((prev) => ({
        ...prev,
        page: 1,
        dietaryFilter: next || 'all',
      })),
    setTableFilter: (next: string) =>
      setFilters((prev) => ({ ...prev, page: 1, tableFilter: next })),
    setTotalSort: (next: 'none' | 'asc' | 'desc') =>
      setFilters((prev) => ({ ...prev, page: 1, totalSort: next })),
    setCreatedAtDate: (next: string) =>
      setFilters((prev) => ({
        ...prev,
        page: 1,
        createdAtDate: next || 'all',
      })),
    paymentFilterValue:
      paymentMethod === 'all'
        ? paymentStatus === 'all'
          ? 'all'
          : paymentStatus === 'to_be_paid'
            ? 'to_be_paid'
            : 'paid'
        : paymentMethod === 'Card'
          ? 'card'
          : paymentMethod === 'UPI'
            ? 'upi'
            : 'cash',
    tableFilterValue: tableFilter,
    totalSortValue:
      totalSort === 'none'
        ? 'all'
        : totalSort === 'asc'
          ? 'low_to_high'
          : 'high_to_low',
    createdAtDateValue: createdAtDate,
    tables: tablesQuery.currentData ?? [],
    ...payment,
    exporting,
    exportOrdersCsv,
    loading: query.isLoading,
    fetching: query.isFetching,
    failed: query.isError,
    canCreate: ready && allows('create', 'FoodOrder'),
  };
}

export function useFoodOrderPayment(scope: StoreScope, canSettle: boolean) {
  const [record, recording] = foodApi.useRecordFoodPaymentMutation();
  const key = useSubmissionKey();

  const settleOrder = async ({
    orderId,
    ...data
  }: FoodPaymentInput & { orderId: string }) => {
    if (!canSettle || recording.isLoading) return false;
    try {
      const updated = await record({
        scope,
        id: orderId,
        data,
        key: key.for({ scope, orderId, data }),
      }).unwrap();
      key.clear();
      const summary = data.payments?.length
        ? data.payments
            .map((p) => `${p.method} ₹${p.amountMinorUnits / 100}`)
            .join(' + ')
        : (data.paymentMethod ?? 'Paid');
      toast.success(
        updated.paymentStatus === 'paid'
          ? `Order marked Paid (${summary})`
          : 'Partial payment recorded',
      );
      return true;
    } catch (error) {
      toast.error(
        (error as { message?: string }).message ?? 'Could not record payment',
      );
      return false;
    }
  };

  return { busy: recording.isLoading, canSettle, settleOrder };
}
