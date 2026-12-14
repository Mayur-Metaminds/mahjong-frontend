import { useState } from 'react';
import toast from 'react-hot-toast';
import { useSubmissionKey } from '@/lib/http/submissionKey';
import type { StoreScope } from '@/modules/session/tenantApi';
import { toFoodOrder } from '@/utils/data/food/foodData';
import {
  foodApi,
  type FoodPaymentInput,
  type FoodPaymentStatus,
} from '../api/foodApi';
import { useFoodScope } from './useFoodScope';

const pageSize = 10;

function getLocalDayRange(date: string) {
  const [year, month, day] = date.split('-').map(Number);
  const from = new Date(year, month - 1, day);
  const before = new Date(year, month - 1, day + 1);
  return { createdAtFrom: from.toISOString(), createdAtBefore: before.toISOString() };
}

export function useFoodOrders() {
  const { scope, ready, allows } = useFoodScope();
  const [{ page, search, paymentStatus, createdAtDate }, setFilters] = useState<{
    page: number;
    search: string;
    paymentStatus: FoodPaymentStatus | 'all';
    createdAtDate: string | 'all';
  }>({ page: 1, search: '', paymentStatus: 'all', createdAtDate: 'all' });
  const dateRange =
    createdAtDate === 'all' ? undefined : getLocalDayRange(createdAtDate);
  const query = foodApi.useFoodOrdersQuery(
    {
      ...scope,
      page,
      limit: pageSize,
      search: search || undefined,
      paymentStatus: paymentStatus === 'all' ? undefined : paymentStatus,
      createdAtFrom: dateRange?.createdAtFrom,
      createdAtBefore: dateRange?.createdAtBefore,
    },
    { skip: !ready },
  );
  const payment = useFoodOrderPayment(
    scope,
    ready && allows('recordPayment', 'Payment'),
  );

  return {
    orders: (query.currentData?.items ?? []).map(toFoodOrder),
    pagination: {
      page,
      pageSize,
      totalPages: query.currentData?.meta.totalPages ?? 0,
      totalItems: query.currentData?.meta.total,
      onPageChange: (next: number) =>
        setFilters((prev) => ({ ...prev, page: next })),
    },
    setSearch: (next: string) =>
      setFilters((prev) => ({ ...prev, page: 1, search: next.trim() })),
    setPaymentStatus: (next: FoodPaymentStatus | 'all') =>
      setFilters((prev) => ({ ...prev, page: 1, paymentStatus: next })),
    setCreatedAtDate: (next: string) =>
      setFilters((prev) => ({
        ...prev,
        page: 1,
        createdAtDate: next || 'all',
      })),
    ...payment,
    loading: query.isFetching && !query.currentData,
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
      await record({
        scope,
        id: orderId,
        data,
        key: key.for({ scope, orderId, data }),
      }).unwrap();
      key.clear();
      toast.success(`Order marked Paid (${data.paymentMethod})`);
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
