import { baseApi, type Page } from "@/lib/http/baseApi";
import { storeHeaders, type StoreScope } from "@/modules/session/tenantApi";

export interface Customer {
  id: string;
  customerRef?: string | null;
  displayName: string;
  phone: string;
  email: string | null;
  preferredFormatId: string | null;
  skillLevelId: string | null;
}
export const customersApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    customers: build.query<
      Page<Customer>,
      StoreScope & { page: number; phone?: string; search?: string }
    >({
      query: ({ page, phone, search, ...scope }) => ({
        url: "/store/customers",
        headers: storeHeaders(scope),
        params: { page, phone, search },
      }),
      providesTags: (_, __, scope) => [
        { type: "Customers", id: scope.organizationId },
      ],
    }),
    customer: build.query<Customer, StoreScope & { customerId: string }>({
      query: ({ customerId, ...scope }) => ({
        url: `/store/customers/${customerId}`,
        headers: storeHeaders(scope),
      }),
      providesTags: (_, __, scope) => [
        { type: "Customers", id: scope.organizationId },
      ],
    }),
    createCustomer: build.mutation<
      Customer,
      {
        scope: StoreScope;
        data: {
          displayName: string;
          phone: string;
          email?: string;
          preferredFormatId?: string | null;
          skillLevelId?: string | null;
        };
        key: string;
      }
    >({
      query: ({ scope, data, key }) => ({
        url: "/store/customers",
        method: "POST",
        data,
        headers: { ...storeHeaders(scope), "Idempotency-Key": key },
      }),
      invalidatesTags: (result, _, { scope }) =>
        result ? [{ type: "Customers", id: scope.organizationId }] : [],
    }),
    updateCustomer: build.mutation<
      Customer,
      {
        scope: StoreScope;
        id: string;
        data: Partial<
          Pick<
            Customer,
            "displayName" | "email" | "preferredFormatId" | "skillLevelId"
          >
        >;
      }
    >({
      query: ({ scope, id, data }) => ({
        url: `/store/customers/${id}`,
        method: "PATCH",
        data,
        headers: storeHeaders(scope),
      }),
      invalidatesTags: (result, _, { scope }) =>
        result ? [{ type: "Customers", id: scope.organizationId }] : [],
    }),
  }),
});
