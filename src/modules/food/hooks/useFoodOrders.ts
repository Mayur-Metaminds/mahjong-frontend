import { useState } from 'react';
import toast from 'react-hot-toast';
import { useSubmissionKey } from '@/lib/http/submissionKey';
import type { StoreScope } from '@/modules/session/tenantApi';
import { toFoodOrder } from '@/utils/data/food/foodData';
import { foodApi, type FoodPaymentInput } from '../api/foodApi';
import { useFoodScope } from './useFoodScope';

const pageSize = 10;

export function useFoodOrders() {
  const { scope, ready, allows } = useFoodScope();
  const [{ page, search }, setFilters] = useState({ page: 1, search: '' });
  const query = foodApi.useFoodOrdersQuery(
    { ...scope, page, limit: pageSize, search: search || undefined },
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
      onPageChange: (next: number) => setFilters({ page: next, search }),
    },
    setSearch: (next: string) => setFilters({ page: 1, search: next.trim() }),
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
