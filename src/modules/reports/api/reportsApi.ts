import { baseApi } from "@/lib/http/baseApi";
import { storeHeaders, type StoreScope } from "@/modules/session/tenantApi";

export interface DailyReportRow {
  date: string;
  bookings: number;
  revenueMinorUnits: string;
  collectionsMinorUnits: string;
  refundsMinorUnits: string;
  cancellations: number;
  occupancyPct: number | null;
}

export const reportsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    dailyReport: build.query<
      { items: DailyReportRow[] },
      StoreScope & { fromDate: string; toDate: string }
    >({
      query: ({ fromDate, toDate, ...scope }) => ({
        url: "/store/reports/daily",
        headers: storeHeaders(scope),
        params: { fromDate, toDate },
        tenantScope: "store",
      }),
      providesTags: ["Bookings", "FoodOrders", "Tables"],
    }),
  }),
});
