import type { PaymentTransaction } from "@/components/payments/paymentTypes";
import { baseApi, type Page } from "@/lib/http/baseApi";
import { storeHeaders, type StoreScope } from "@/modules/session/tenantApi";

interface BillTableTime {
  id: string;
  tableName?: string;
  startsAt?: string;
  endsAt?: string;
}

export interface CustomerBill {
  id: string;
  billRef: string;
  customerName?: string | null;
  customerPhone?: string | null;
  date?: string;
  timeZone?: string;
  bookings?: BillTableTime[];
  tableTotalMinorUnits?: string;
  foodTotalMinorUnits?: string;
  discountTotalMinorUnits?: string;
  taxTotalMinorUnits?: string;
  grandTotalMinorUnits?: string;
  paidAmountMinorUnits?: string;
  balanceDueMinorUnits?: string;
  refundDueMinorUnits?: string;
  settled?: boolean;
}

export interface CustomerBillDetails extends CustomerBill {
  bookings: (BillTableTime & {
    ref?: string | null;
    amountMinorUnits?: number | null;
    playerCount?: number | null;
    status?: string;
    paymentStatus?: string;
    seats?: { position?: string; playerName?: string; status?: string }[];
  })[];
  bookingOrder?: {
    id: string;
    orderRef?: string;
    status?: string;
    paymentStatus?: string;
  };
  foodOrders?: {
    id: string;
    orderRef?: string;
    status?: string;
    paymentStatus?: string;
    totalAmountMinorUnits?: number;
    items?: {
      id: string;
      itemName: string;
      quantity: number;
      lineTotalMinorUnits: number;
      addOns: { name: string; priceMinorUnits: number }[];
    }[];
  }[];
  payments?: (Pick<PaymentTransaction, "id"> & Partial<PaymentTransaction>)[];
  collectedMinorUnits?: string;
  refundedMinorUnits?: string;
}

type ListQuery = StoreScope & {
  page: number;
  limit: number;
  search?: string;
  date?: string;
  tableId?: string;
  slotId?: string;
  bookingId?: string;
  customerProfileId?: string;
  settled?: boolean;
};
type DetailQuery = StoreScope & ({ billId: string } | { bookingId: string });

const sourceTags = ({ storeId, organizationId }: StoreScope) => [
  { type: "Bookings" as const, id: storeId },
  { type: "FoodOrders" as const, id: storeId },
  { type: "Tables" as const, id: organizationId },
];

export const billsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    bills: build.query<Page<CustomerBill>, ListQuery>({
      query: ({ sessionId, organizationId, storeId, ...params }) => ({
        url: "/store/bills",
        headers: storeHeaders({ sessionId, organizationId, storeId }),
        params,
      }),
      providesTags: (_, __, scope) => sourceTags(scope),
    }),
    bill: build.query<CustomerBillDetails, DetailQuery>({
      query: (query) => ({
        url:
          "billId" in query
            ? `/store/bills/${query.billId}`
            : `/store/bookings/${query.bookingId}/bill`,
        headers: storeHeaders(query),
      }),
      providesTags: (_, __, scope) => sourceTags(scope),
    }),
  }),
});
