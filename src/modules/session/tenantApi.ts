import { baseApi, type Page } from "@/lib/http/baseApi";
import { normalizeApiError } from "@/lib/http/axiosClient";
import { listOrganizations, listStores, type TenantOption } from "./sessionApi";
import type { AuthorizedStore } from './sessionSlice';

export interface OrganizationScope {
  sessionId: string;
  organizationId: string;
}
export interface StoreScope extends OrganizationScope {
  storeId: string;
}
export interface ManagedStore extends AuthorizedStore {
  status: 'active' | 'archived';
}
export type StoreFeatureKey =
  | 'food_pos_enabled' | 'memberships_enabled' | 'membership_discount_enabled' | 'notifications_enabled'
  | 'online_payment_links_enabled' | 'client_web_booking_enabled' | 'split_booking_payments_enabled';

export interface StoreFeature {
  key: string;
  label: string;
  defaultEnabled: boolean;
  enabled: boolean;
}

export interface Permission {
  action: string;
  resource: string;
  fields: string[] | null;
}

export function organizationHeaders(scope: OrganizationScope) {
  return { "X-Organization-Id": scope.organizationId };
}
export function storeHeaders(scope: StoreScope) {
  return { ...organizationHeaders(scope), "X-Store-Id": scope.storeId };
}

export const tenantApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    organizations: build.query<TenantOption[], string>({
      async queryFn(_, { signal }) {
        try {
          return { data: await listOrganizations(signal) };
        } catch (error) {
          return { error: normalizeApiError(error) };
        }
      },
    }),
    stores: build.query<AuthorizedStore[], OrganizationScope>({
      async queryFn({ organizationId }, { signal }) {
        try {
          return { data: await listStores(organizationId, signal) };
        } catch (error) {
          return { error: normalizeApiError(error) };
        }
      },
      providesTags: (_, __, { organizationId }) => [
        { type: "Stores", id: organizationId },
      ],
    }),
    managedStores: build.query<Page<ManagedStore>, OrganizationScope & { page: number }>({
      query: ({ page, ...scope }) => ({
        url: '/organization/stores',
        params: { page },
        headers: organizationHeaders(scope),
        tenantScope: 'organization',
      }),
      providesTags: (_, __, { organizationId }) => [{ type: 'Stores', id: organizationId }],
    }),
    setStoreStatus: build.mutation<ManagedStore, StoreScope & { status: ManagedStore['status'] }>({
      query: ({ storeId, status, ...scope }) => ({
        url: `/organization/stores/${encodeURIComponent(storeId)}/status`,
        method: 'PUT',
        data: { status },
        headers: organizationHeaders(scope),
        tenantScope: 'organization',
      }),
      invalidatesTags: (_, error, { organizationId }) =>
        error ? [] : [{ type: 'Stores', id: organizationId }],
    }),
    permissions: build.query<
      { permissions: Permission[] },
      OrganizationScope & { storeId?: string }
    >({
      query: (scope) => ({
        url: "/me/permissions",
        headers: scope.storeId
          ? storeHeaders({ ...scope, storeId: scope.storeId })
          : organizationHeaders(scope),
        tenantScope: scope.storeId ? "store" : "organization",
      }),
      providesTags: (_, __, scope) => [
        { type: "Permissions", id: scope.organizationId },
      ],
    }),
    storeFeatures: build.query<{ flags: StoreFeature[] }, StoreScope>({
      query: (scope) => ({ url: '/store/feature-flags', headers: storeHeaders(scope), tenantScope: 'store' }),
      providesTags: (_, __, { storeId }) => [{ type: 'StoreFeatures', id: storeId }],
    }),
    createStore: build.mutation<
      AuthorizedStore,
      OrganizationScope & { name: string }
    >({
      query: ({ name, ...scope }) => ({
        url: "/stores",
        method: "POST",
        data: { name },
        headers: organizationHeaders(scope),
        tenantScope: "organization",
      }),
      invalidatesTags: (_, __, scope) => [
        { type: "Stores", id: scope.organizationId },
      ],
    }),
  }),
});

export function can(
  permissions: readonly Permission[],
  action: string,
  resource: string,
) {
  return permissions.some(
    (permission) =>
      permission.action === action && permission.resource === resource,
  );
}
