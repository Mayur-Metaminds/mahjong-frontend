import { baseApi, type Page } from '@/lib/http/baseApi';
import {
  organizationHeaders,
  storeHeaders,
  type StoreScope,
} from '@/modules/session/tenantApi';

const routes = {
  areas: '/store/areas',
  tables: '/store/tables',
  configurations: '/store/table-configurations',
  pricingTiers: '/organization/table-configurations',
  formats: '/organization/game-formats',
  levels: '/organization/skill-levels',
  pricing: '/organization/pricing/plans',
  storePricing: '/store/pricing/plans',
  slots: '/store/time-slots',
  weekdays: '/store/pricing/weekday-rules',
  specialDates: '/store/pricing/special-dates',
} as const;
export type SetupResource = keyof typeof routes;
export type TableCategory = 'normal' | 'premium' | 'private_room';
export type TableConfiguration = {
  id: string;
  name: string;
  code: string;
  category: TableCategory;
  allowsSharing: boolean;
  enabled: boolean;
};
export type PricingPlan = {
  id: string;
  name: string;
  storeId: string | null;
  privateTablePriceMinorUnits: number;
  openSeatPriceMinorUnits: number | null;
  taxRuleId: string | null;
  isActive: boolean;
};
export type SetupRow = {
  id: string;
  name?: string;
  description?: string | null;
  seatsPerTable?: number;
  badgeTone?: string;
  code?: string;
  category?: TableCategory;
  sku?: string;
  enabled?: boolean;
  configurationId?: string;
  pricingPlanId?: string;
  taxRuleId?: string | null;
  privateTablePriceMinorUnits?: number | null;
  openSeatPriceMinorUnits?: number | null;
  label?: string;
  startsAtTime?: string;
  endsAtTime?: string;
  turnaroundMinutes?: number;
  isActive?: boolean;
  date?: string;
  reason?: string;
  daysOfWeek?: number[];
  slotTemplateId?: string | null;
  normalSeatPriceMinorUnits?: number;
  normalPrivatePriceMinorUnits?: number;
  vipPrivatePriceMinorUnits?: number;
};

function scoped(scope: StoreScope, resource: SetupResource) {
  return routes[resource].startsWith('/organization/')
    ? {
        url: routes[resource],
        tenantScope: 'organization' as const,
        headers: organizationHeaders(scope),
      }
    : {
        url: routes[resource],
        tenantScope: 'store' as const,
        headers: storeHeaders(scope),
      };
}

export const setupApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    setupRows: build.query<
      Page<SetupRow>,
      StoreScope & { resource: SetupResource; page: number }
    >({
      query: ({ resource, page, ...scope }) => ({
        ...scoped(scope, resource),
        params: { page, limit: 100 },
      }),
      providesTags: (_, __, scope) => [
        { type: 'Tables', id: scope.organizationId },
      ],
    }),
    tableConfigurations: build.query<TableConfiguration[], StoreScope>({
      async queryFn(scope, _api, _extra, request) {
        const items: TableConfiguration[] = [];
        for (let page = 1; ; page++) {
          const result = await request({
            ...scoped(scope, 'configurations'),
            params: { page, limit: 100 },
          });
          if (result.error) return { error: result.error };
          const response = result.data as Page<TableConfiguration>;
          items.push(...response.items);
          if (page >= response.meta.totalPages) return { data: items };
        }
      },
      providesTags: (_, __, scope) => [
        { type: 'Tables', id: scope.organizationId },
      ],
    }),
    pricingPlans: build.query<PricingPlan[], StoreScope>({
      async queryFn(scope, _api, _extra, request) {
        const items: PricingPlan[] = [];
        for (let page = 1; ; page++) {
          const result = await request({
            ...scoped(scope, scope.storeId ? 'storePricing' : 'pricing'),
            params: { page, limit: 100 },
          });
          if (result.error) return { error: result.error };
          const response = result.data as Page<PricingPlan>;
          items.push(...response.items);
          if (page >= response.meta.totalPages) return { data: items };
        }
      },
      providesTags: (_, __, scope) => [
        { type: 'Tables', id: scope.organizationId },
      ],
    }),
    removePricingPlan: build.mutation<
      null,
      { scope: StoreScope; id: string; organization: boolean }
    >({
      query: ({ scope, id, organization }) => {
        const route = scoped(scope, organization ? 'pricing' : 'storePricing');
        return { ...route, url: `${route.url}/${id}`, method: 'DELETE' };
      },
      invalidatesTags: (_, error, { scope }) =>
        error ? [] : [{ type: 'Tables', id: scope.organizationId }],
    }),
    saveSetup: build.mutation<
      unknown,
      { scope: StoreScope; resource: SetupResource; data: object; id?: string }
    >({
      query: ({ scope, resource, id, data }) => {
        const request = scoped(scope, resource);
        return {
          ...request,
          url: id ? `${request.url}/${id}` : request.url,
          method: id ? 'PATCH' : 'POST',
          data,
        };
      },
      invalidatesTags: (result, _, { scope }) =>
        result
          ? [
              { type: 'Tables', id: scope.organizationId },
              { type: 'Availability', id: scope.storeId },
            ]
          : [],
    }),
  }),
});
