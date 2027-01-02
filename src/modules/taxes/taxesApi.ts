import { baseApi } from "@/lib/http/baseApi";
import {
  organizationHeaders,
  storeHeaders,
  type OrganizationScope,
} from "@/modules/session/tenantApi";

export type TaxTarget = "booking" | "food" | "membership" | "all";

export interface TaxRule {
  id: string;
  storeId: string | null;
  name: string;
  rateBps: number;
  ratePercent: number;
  appliesTo: TaxTarget;
  isActive: boolean;
  isDefault: boolean;
}

export interface TaxTotals {
  subtotalMinorUnits?: number;
  totalAmountMinorUnits?: number;
  taxAmountMinorUnits?: number;
  taxBreakdown?: TaxLine<number>[];
}

export type TaxLine<T extends number | string> = {
  taxRuleId: string;
  name: string;
  rateBps: number;
  taxMinorUnits: T;
};

type Scope = OrganizationScope & { storeId?: string };
type RuleInput = Partial<
  Pick<TaxRule, "name" | "ratePercent" | "appliesTo" | "isActive" | "isDefault">
>;

function request(scope: Scope) {
  return scope.storeId
    ? {
        url: "/store/taxes",
        tenantScope: "store" as const,
        headers: storeHeaders({ ...scope, storeId: scope.storeId }),
      }
    : {
        url: "/organization/taxes",
        tenantScope: "organization" as const,
        headers: organizationHeaders(scope),
      };
}

const tag = (scope: Scope) => ({
  type: "TaxRules" as const,
  id: scope.organizationId,
});

export const taxesApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    taxRules: build.query<TaxRule[], Scope>({
      query: request,
      providesTags: (_, __, scope) => [tag(scope)],
    }),
    saveTaxRule: build.mutation<
      TaxRule,
      { scope: Scope; id?: string; data: RuleInput }
    >({
      query: ({ scope, id, data }) => {
        const endpoint = request(scope);
        return id
          ? { ...endpoint, url: `${endpoint.url}/${id}`, method: "PATCH", data }
          : { ...endpoint, method: "POST", data };
      },
      invalidatesTags: (_, error, { scope }) =>
        error ? [] : [tag(scope), { type: "Tables", id: scope.organizationId }],
    }),
    deleteTaxRule: build.mutation<null, { scope: Scope; id: string }>({
      query: ({ scope, id }) => {
        const endpoint = request(scope);
        return { ...endpoint, url: `${endpoint.url}/${id}`, method: "DELETE" };
      },
      invalidatesTags: (_, error, { scope }) =>
        error
          ? []
          : [
              tag(scope),
              { type: "Tables", id: scope.organizationId },
              "FoodCatalog",
              "Availability",
            ],
    }),
  }),
});
