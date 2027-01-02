import type { AxiosRequestConfig } from "axios";
import { createApi, type BaseQueryFn } from "@reduxjs/toolkit/query/react";
import { axiosClient, normalizeApiError, type ApiError } from "./axiosClient";

interface Request extends Pick<
  AxiosRequestConfig,
  "url" | "method" | "data" | "params" | "tenantScope" | "headers"
> {
  url: string;
}

const baseQuery: BaseQueryFn<Request, unknown, ApiError> = async (
  args,
  api,
) => {
  try {
    const response = await axiosClient.request<{
      success: true;
      data: unknown;
    }>({
      ...args,
      signal: api.signal,
    });
    return { data: response.status === 204 ? null : response.data.data };
  } catch (error) {
    return { error: normalizeApiError(error) };
  }
};

export const baseApi = createApi({
  reducerPath: "api",
  baseQuery,
  tagTypes: [
    "Invitations",
    "Stores",
    "StoreFeatures",
    "PlatformOrganizations",
    "PlatformStore",
    "PlatformNotifications",
    "PlatformAudit",
    "Members",
    "Permissions",
    "Roles",
    "Tables",
    "TaxRules",
    "Customers",
    "Bookings",
    "Availability",
    "FoodCatalog",
    "FoodOrders",
    "Memberships",
    "NotificationSettings",
    "NotificationTemplates",
    "NotificationLogs",
  ],
  endpoints: () => ({}),
});

export interface Page<T> {
  items: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}
