import { baseApi } from '@/lib/http/baseApi';
import { storeHeaders, type StoreScope } from '@/modules/session/tenantApi';

export type PaymentLinkTarget = 'bookings' | 'booking-orders' | 'food-orders';

export const paymentLinkTags = (target: PaymentLinkTarget, storeId: string) =>
  target !== 'food-orders'
    ? [
        { type: 'Bookings' as const, id: storeId },
        { type: 'Availability' as const, id: storeId },
      ]
    : [{ type: 'FoodOrders' as const, id: storeId }];

export const paymentLinksApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    createPaymentLink: build.mutation<
      {
        transactionId: string;
        paymentLinkUrl: string;
        providerLinkId: string;
        expiresAt: string;
        amountMinorUnits: number;
      },
      {
        scope: StoreScope;
        target: PaymentLinkTarget;
        id: string;
        amountMinorUnits: number;
        key: string;
      }
    >({
      query: ({ scope, target, id, amountMinorUnits, key }) => ({
        url: `/store/${target}/${id}/payment-links`,
        method: 'POST',
        headers: { ...storeHeaders(scope), 'Idempotency-Key': key },
        data: { amountMinorUnits },
      }),
      invalidatesTags: (_, __, { target, scope }) =>
        paymentLinkTags(target, scope.storeId),
    }),
  }),
});
