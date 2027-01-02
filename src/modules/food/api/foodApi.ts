import type { AuditHistoryEntry } from '@/components/data-display/AuditHistory';
import type { PriceAdjustment, PricePreview } from '@/components/payments/priceAdjustment';
import type { TaxTotals } from '@/modules/taxes/taxesApi';
import { baseApi, type Page } from '@/lib/http/baseApi';
import type { ApiError } from '@/lib/http/axiosClient';
import { storeHeaders, type StoreScope } from '@/modules/session/tenantApi';

import type {
  PaymentInput,
  PaymentMethod,
  PaymentTransaction,
} from '@/components/payments/paymentTypes';

export type FoodPaymentMethod = PaymentMethod;
export type FoodPaymentStatus =
  'paid' | 'to_be_paid' | 'partially_paid' | 'refunded';

export interface FoodCategoryRecord {
  id: string;
  name: string;
  description: string | null;
  type: 'FOOD' | 'BEVERAGE';
  sortOrder: number;
  isActive: boolean;
  menuItemCount: number;
  taxRuleId?: string | null;
}
export type FoodCategoryInput = Pick<
  FoodCategoryRecord,
  'name' | 'description' | 'sortOrder' | 'isActive' | 'taxRuleId'
>;

export interface FoodMenuItemRecord {
  id: string;
  categoryId: string;
  categoryName: string;
  categoryActive: boolean;
  name: string;
  description: string | null;
  amountMinorUnits: number;
  currency: string;
  isAvailable: boolean;
  taxRuleId?: string | null;
  dietaryTags: string[];
}
export type FoodMenuInput = Pick<
  FoodMenuItemRecord,
  'categoryId' | 'name' | 'description' | 'amountMinorUnits' | 'isAvailable' | 'taxRuleId' | 'dietaryTags'
>;

export interface FoodOrderAddOn {
  name: string;
  priceMinorUnits: number;
}

interface OrderLine {
  menuItemId: string;
  quantity: number;
  customUnitPriceMinorUnits?: number;
  addOns?: FoodOrderAddOn[];
}

export interface FoodOrderRecord extends TaxTotals {
  id: string;
  orderRef: string;
  tableId: string | null;
  tableName: string;
  customerProfileId: string | null;
  customerName: string | null;
  customerPhone: string | null;
  items: (OrderLine & TaxTotals & {
    itemName: string;
    dietaryTags: string[];
    categoryType: 'FOOD' | 'BEVERAGE';
    addOns: FoodOrderAddOn[];
    unitPriceMinorUnits: number;
    lineTotalMinorUnits: number;
  })[];
  totalAmountMinorUnits: number;
  currency: string;
  paymentStatus: FoodPaymentStatus;
  paymentMethod: FoodPaymentMethod | null;
  paymentRef: string | null;
  payments: PaymentTransaction[];
  paidAmountMinorUnits?: number;
  remainingAmountMinorUnits?: number;
  paymentProvider: string;
  paidAt: string | null;
  cancelledAt?: string | null;
  discountAmountMinorUnits?: number;
  orderType?: 'paid' | 'complementary';
  customPriceMinorUnits?: number | null;
  customPriceReason?: string | null;
  discountType?: PriceAdjustment['discountType'] | null;
  discountValue?: number | null;
  discountReason?: string | null;
  createdAt: string;
}

export interface FoodReportItem {
  id: string;
  orderId: string;
  orderRef: string;
  itemName: string;
  categoryType: 'FOOD' | 'BEVERAGE';
  dietaryTags: string[];
  quantity: number;
  lineTotalMinorUnits: number;
  paidAmountMinorUnits: number;
  pendingAmountMinorUnits: number;
  paymentStatus: FoodPaymentStatus;
  tableName: string;
  createdAt: string;
}

export interface FoodReportSummary {
  totalItems: number;
  totalQuantity: number;
  totalSalesMinorUnits: number;
  totalPaidMinorUnits: number;
  totalPendingMinorUnits: number;
}

export interface FoodReportsResponse {
  items: FoodReportItem[];
  total: number;
  page: number;
  limit: number;
  summary: FoodReportSummary;
}

export interface FoodOrderInput extends PaymentInput, PriceAdjustment {
  bookingId?: string;
  priceIncludesTax?: boolean;
  expectedTotalMinorUnits?: number;
  tableId?: string;
  customerProfileId?: string;
  customerName?: string;
  customerPhone?: string;
  items: OrderLine[];
  paymentStatus: 'paid' | 'to_be_paid';
}


export type FoodPaymentInput = PaymentInput;

interface LinkableFoodOrder {
  id: string;
  orderRef?: string;
  totalAmountMinorUnits?: number;
  createdAt?: string;
}

type Scope = { scope: StoreScope };
type Mutation<T> = Scope & { id?: string; data: Partial<T> };

const categories = '/store/food-categories';
const menu = '/store/food-menu-items';
const orders = '/store/food-orders';

const catalogTag = (scope: StoreScope) => [
  { type: 'FoodCatalog' as const, id: scope.storeId },
];
const ordersTag = (scope: StoreScope) => [
  { type: 'FoodOrders' as const, id: scope.storeId },
];

type PageResult = { data?: unknown; error?: ApiError };

async function fetchAll<T>(
  requestPage: (page: number) => PageResult | PromiseLike<PageResult>,
) {
  const items: T[] = [];
  for (let page = 1; ; page++) {
    const response = await requestPage(page);
    if (response.error) return { error: response.error };
    const result = response.data as Page<T>;
    items.push(...result.items);
    if (page >= result.meta.totalPages) return { data: items };
  }
}

export const foodApi = baseApi.injectEndpoints({
  endpoints: (build) => ({

foodCategories: build.query<
  FoodCategoryRecord[],
  StoreScope & {
    activeOnly?: boolean;
    name?: string;
    menuItemCountSort?: 'asc' | 'desc';
    sortOrderSort?: 'asc' | 'desc';
  }
>({
  queryFn: (
    { activeOnly, name, menuItemCountSort, sortOrderSort, ...scope },
    _api,
    _options,
    request,
  ) =>
    fetchAll<FoodCategoryRecord>((page) =>
      request({
        url: categories,
        headers: storeHeaders(scope),
        params: {
          activeOnly,
          name,
          menuItemCountSort,
          sortOrderSort,
          page,
          limit: 100,
        },
      }),
    ),
  providesTags: (_, __, scope) => catalogTag(scope),
}),

    // foodMenu: build.query<
    //   FoodMenuItemRecord[],
    //   StoreScope & { availableOnly?: boolean }
    // >({
    //   queryFn: ({ availableOnly, ...scope }, _api, _options, request) =>
    //     fetchAll<FoodMenuItemRecord>((page) =>
    //       request({
    //         url: menu,
    //         headers: storeHeaders(scope),
    //         params: { availableOnly, page, limit: 100 },
    //       }),
    //     ),
    //   providesTags: (_, __, scope) => catalogTag(scope),
    // }),
    foodMenu: build.query<
  FoodMenuItemRecord[],
  StoreScope & {
    availableOnly?: boolean;
    categoryId?: string;
    isAvailable?: boolean;
    amountSort?: 'asc' | 'desc';
    dietaryTag?: string;

  }
>({
  queryFn: (
    { availableOnly, categoryId, isAvailable, amountSort,dietaryTag, ...scope },
    _api,
    _options,
    request,
  ) =>
    fetchAll<FoodMenuItemRecord>((page) =>
      request({
        url: menu,
        headers: storeHeaders(scope),
        params: {
          availableOnly,
          categoryId,
          isAvailable,
          amountSort,
          dietaryTag,
          page,
          limit: 100,
        },
      }),
    ),
  providesTags: (_, __, scope) => catalogTag(scope),
}),
    foodOrderTables: build.query<{ id: string; name: string }[], StoreScope>({
      queryFn: (scope, _api, _options, request) =>
        fetchAll<{ id: string; name: string }>((page) =>
          request({
            url: '/store/tables',
            headers: storeHeaders(scope),
            params: { page, limit: 100 },
          }),
        ),
      providesTags: (_, __, scope) => [
        { type: 'Tables', id: scope.organizationId },
      ],
    }),
    foodOrders: build.query<
      Page<FoodOrderRecord>,
      StoreScope & {
        page: number;
        limit: number;
        search?: string;
        customerProfileId?: string;
        paymentStatus?: FoodPaymentStatus;
        paymentMethod?: FoodPaymentMethod;
        createdAtFrom?: string;
        createdAtBefore?: string;
        counterOnly?: boolean;
        totalSort?: 'asc' | 'desc';
        dietaryTag?: string;
      }
    >({
      query: ({
        page,
        limit,
        search,
        customerProfileId,
        paymentStatus,
        paymentMethod,
        createdAtFrom,
        createdAtBefore,
        counterOnly,
        totalSort,
        dietaryTag,
        ...scope
      }) => ({
        url: orders,
        headers: storeHeaders(scope),
        params: {
          page,
          limit,
          search,
          customerProfileId,
          paymentStatus,
          paymentMethod,
          createdAtFrom,
          createdAtBefore,
          counterOnly,
          totalSort,
          dietaryTag,
        },
      }),
      providesTags: (_, __, scope) => ordersTag(scope),
    }),
    foodReports: build.query<
  FoodReportsResponse,
  StoreScope & {
    page: number;
    limit: number;
    search?: string;
    categoryType?: 'FOOD' | 'BEVERAGE';
    dietaryTag?: string;
    paymentStatus?: FoodPaymentStatus;
    createdAtFrom?: string;
    createdAtBefore?: string;
    totalSort?: 'asc' | 'desc';
  }
>({
  query: ({
    page,
    limit,
    search,
    categoryType,
    dietaryTag,
    paymentStatus,
    createdAtFrom,
    createdAtBefore,
    totalSort,
    ...scope
  }) => ({
    url: orders + '/reports',
    headers: storeHeaders(scope),
    params: {
      page,
      limit,
      search,
      categoryType,
      dietaryTag,
      paymentStatus,
      createdAtFrom,
      createdAtBefore,
      totalSort,
    },
  }),
  providesTags: (_, __, scope) => ordersTag(scope),
}),
    saveFoodCategory: build.mutation<
      FoodCategoryRecord,
      Mutation<FoodCategoryInput>
    >({
      query: ({ scope, id, data }) => ({
        url: id ? categories + '/' + id : categories,
        method: id ? 'PATCH' : 'POST',
        headers: storeHeaders(scope),
        data,
      }),
      invalidatesTags: (_, error, { scope }) =>
        error ? [] : catalogTag(scope),
    }),
    deleteFoodCategory: build.mutation<void, Scope & { id: string }>({
      query: ({ scope, id }) => ({
        url: categories + '/' + id,
        method: 'DELETE',
        headers: storeHeaders(scope),
      }),
      invalidatesTags: (_, error, { scope }) =>
        error ? [] : catalogTag(scope),
    }),
    saveFoodMenuItem: build.mutation<
      FoodMenuItemRecord,
      Mutation<FoodMenuInput>
    >({
      query: ({ scope, id, data }) => ({
        url: id ? menu + '/' + id : menu,
        method: id ? 'PATCH' : 'POST',
        headers: storeHeaders(scope),
        data,
      }),
      invalidatesTags: (_, error, { scope }) =>
        error ? [] : catalogTag(scope),
    }),
    deleteFoodMenuItem: build.mutation<void, Scope & { id: string }>({
      query: ({ scope, id }) => ({
        url: menu + '/' + id,
        method: 'DELETE',
        headers: storeHeaders(scope),
      }),
      invalidatesTags: (_, error, { scope }) =>
        error ? [] : catalogTag(scope),
    }),
    foodOrderDetails: build.query<FoodOrderRecord & { auditHistory: AuditHistoryEntry[] }, Scope & { id: string }>({
      query: ({ scope, id }) => ({ url: orders + '/' + id, headers: storeHeaders(scope) }),
      providesTags: (_, __, { scope }) => ordersTag(scope),
    }),
    foodOrderQuote: build.query<
      PricePreview,
      Scope & {
        data: Pick<FoodOrderInput, 'items' | 'priceIncludesTax'> &
          PriceAdjustment;
      }
    >({
      query: ({ scope, data }) => ({
        url: orders + '/quote',
        method: 'POST',
        headers: storeHeaders(scope),
        data,
      }),
      providesTags: (_, __, { scope }) => catalogTag(scope),
    }),
    createFoodOrder: build.mutation<
      FoodOrderRecord,
      Scope & { data: FoodOrderInput; key: string }
    >({
      query: ({ scope, data, key }) => ({
        url: orders,
        method: 'POST',
        headers: { ...storeHeaders(scope), 'Idempotency-Key': key },
        data,
      }),
      invalidatesTags: (_, error, { scope }) =>
        error ? catalogTag(scope) : ordersTag(scope),
    }),
    updateFoodOrder: build.mutation<
      FoodOrderRecord,
      Scope & { id: string; data: Pick<FoodOrderInput, 'items' | 'expectedTotalMinorUnits' | 'priceIncludesTax'> & PriceAdjustment & { customPriceReason?: string }; key: string }
    >({
      query: ({ scope, id, data, key }) => ({
        url: orders + '/' + id,
        method: 'PATCH',
        headers: { ...storeHeaders(scope), 'Idempotency-Key': key },
        data,
      }),
      invalidatesTags: (_, error, { scope }) => error ? catalogTag(scope) : ordersTag(scope),
    }),
    linkableFoodOrders: build.query<LinkableFoodOrder[], StoreScope & { bookingId: string }>({
      query: ({ bookingId, ...scope }) => ({
        url: orders + '/linkable',
        headers: storeHeaders(scope),
        params: { bookingId },
      }),
      providesTags: (_, __, scope) => ordersTag(scope),
    }),
    linkFoodOrder: build.mutation<void, Scope & { id: string; bookingId: string; key: string }>({
      query: ({ scope, id, bookingId, key }) => ({
        url: orders + '/' + id + '/link-booking',
        method: 'POST',
        headers: { ...storeHeaders(scope), 'Idempotency-Key': key },
        data: { bookingId },
      }),
      invalidatesTags: (_, error, { scope }) => error ? [] : ordersTag(scope),
    }),
    foodOrderAction: build.mutation<
      FoodOrderRecord,
      Scope & { id: string; action: 'cancel' | 'record-refund'; reason: string; paymentRef?: string; key: string }
    >({
      query: ({ scope, id, action, reason, paymentRef, key }) => ({
        url: orders + '/' + id + '/' + action,
        method: 'POST',
        headers: { ...storeHeaders(scope), 'Idempotency-Key': key },
        data: { reason, paymentRef },
      }),
      invalidatesTags: (_, error, { scope }) => error ? [] : ordersTag(scope),
    }),
    recordFoodPayment: build.mutation<
      FoodOrderRecord,
      Scope & { id: string; data: FoodPaymentInput; key: string }
    >({
      query: ({ scope, id, data, key }) => ({
        url: orders + '/' + id + '/record-payment',
        method: 'POST',
        headers: { ...storeHeaders(scope), 'Idempotency-Key': key },
        data,
      }),
      invalidatesTags: (_, __, { scope }) => ordersTag(scope),
    }),
  }),
});
