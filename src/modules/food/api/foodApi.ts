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
  createdAt: string;
}

export interface FoodOrderInput extends PaymentInput {
  tableId?: string;
  customerProfileId?: string;
  customerName?: string;
  customerPhone?: string;
  items: OrderLine[];
  paymentStatus: 'paid' | 'to_be_paid';
}


export type FoodPaymentInput = PaymentInput;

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
