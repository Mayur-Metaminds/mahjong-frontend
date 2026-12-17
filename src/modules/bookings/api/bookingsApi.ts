import { baseApi, type Page } from '@/lib/http/baseApi';
import { storeHeaders, type StoreScope } from '@/modules/session/tenantApi';

import type { PaymentTransaction } from '@/components/payments/paymentTypes';

export interface SeatPlayerInput {
  customerProfileId?: string;
  playerName?: string;
  isGuest?: boolean;
}

export type Wind = 'east' | 'south' | 'west' | 'north';
export interface TableAvailability {
  areaId: string | null;
  configurationId: string;
  id: string;
  name: string;
  status: string;
  isShareable: boolean;
  seats: {
    position: Wind;
    status: 'free' | 'booked' | 'held' | 'blocked';
    playerName: string | null;
    playerSkillLevelName: string | null;
    paymentStatus: 'paid' | 'not_paid' | null;
  }[];
  session: {
    bookingId: string | null;
    bookingMode: 'private' | 'open';
    gameFormatId: string;
    skillLevelId: string;
  } | null;
}
export interface TableSlotBooking {
  bookingId: string;
  ref: string | null;
  playerName: string;
  skillLevelId: string | null;
  skillLevelName: string | null;
  seatCount: number;
  seatPositions: Wind[];
  status: 'held' | 'confirmed' | 'checked-in';
  paymentStatus: 'paid' | 'not_paid' | null;
}

export interface BookingGroup {
  id: string;
  bookedSeatCount: number;
  amountMinorUnits: string;
  paidAmountMinorUnits: string;
  bookings: {
    id: string;
    ref: string | null;
    tableId: string;
    bookingFlow: Booking['bookingFlow'];
    bookedSeatCount: number;
    reservedSeatCount: number;
    paidAmountMinorUnits: number;
    paymentStatus: Booking['paymentStatus'];
    status: Booking['status'];
    payments?: PaymentTransaction[];
  }[];
}

export interface Booking {
  seatPlayers: {
    position: Wind;
    playerName: string;
    customerProfileId: string | null;
    isGuest: boolean;
    playerSkillLevelName: string | null;
  }[];
  group?: BookingGroup;
  bookedSeatCount: number;
  bookingFlow: 'private' | 'host' | 'join' | null;
  gameFormatId: string | null;
  skillLevelId: string | null;
  slotTemplateId: string | null;
  slotDate: string | null;
  paymentMode: 'pay_now' | 'pay_later' | 'upi_link' | null;
  paymentMethod: 'UPI' | 'NetBanking' | 'Card' | 'Cash' | null;
  paymentRef: string | null;
  id: string;
  ref: string | null;
  tableId: string;
  customerProfileId: string | null;
  customerName: string;
  notes: string | null;
  customerPhone?: string | null;
  startsAt: string;
  holdExpiresAt?: string | null;
  formHoldToken?: string;
  seatPositions: Wind[];
  status:
    'held' | 'confirmed' | 'checked-in' | 'completed' | 'cancelled' | 'no-show';
  paymentStatus: string | null;
  payments?: PaymentTransaction[];
  paidAmountMinorUnits: number;
  remainingAmountMinorUnits?: number;
  amountMinorUnits: number | null;
}
export type BookingAction =
  | 'join'
  | 'confirm'
  | 'record-payment'
  | 'cancel'
  | 'record-refund'
  | 'check-in'
  | 'complete'
  | 'no-show'
  | 'reassign-table';
export type Option = {
  id: string;
  name: string;
  isActive?: boolean;
  isPrivateLounge?: boolean;
  seatsPerTable?: number;
};

type BookingQuote = { amountMinorUnits: number };
type QuoteTable = {
  tableId: string;
  bookingMode: 'private' | 'host' | 'join';
  seatCount?: number;
};
type QuoteScope = StoreScope & { date: string; slotId: string };

const quoteRequest = ({
  date,
  slotId,
  tableId,
  bookingMode,
  seatCount,
  ...scope
}: QuoteScope & QuoteTable) => ({
  url: '/store/pricing/quote',
  headers: storeHeaders(scope),
  params: { date, slotId, tableId, bookingMode, seatCount },
});

const bookingTags = (scope: StoreScope) => [
  { type: 'Bookings' as const, id: scope.storeId },
  { type: 'Availability' as const, id: scope.storeId },
];

export const bookingsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    timeSlots: build.query<
      Page<{
        id: string;
        label: string;
        isActive: boolean;
        startsAtTime: string;
        endsAtTime: string;
      }>,
      StoreScope
    >({
      query: (scope) => ({
        url: '/store/time-slots',
        headers: storeHeaders(scope),
        params: { limit: 100 },
      }),
      providesTags: (_, __, scope) => [
        { type: 'Tables', id: scope.organizationId },
      ],
    }),
    storeHours: build.query<{ timeZone: string }, StoreScope>({
      query: (scope) => ({
        url: '/store/operating-hours',
        headers: storeHeaders(scope),
      }),
    }),
    options: build.query<
      Page<Option>,
      StoreScope & {
        name: 'areas' | 'game-formats' | 'skill-levels' | 'tables';
      }
    >({
      query: ({ name, ...scope }) => ({
        url: `/store/${name}`,
        headers: storeHeaders(scope),
        params: { limit: 100 },
      }),
      providesTags: (_, __, scope) => [
        { type: 'Tables', id: scope.organizationId },
      ],
    }),
    allGameOptions: build.query<
      Option[],
      StoreScope & { name: 'game-formats' | 'skill-levels' }
    >({
      async queryFn({ name, ...scope }, _api, _extra, request) {
        const options: Option[] = [];
        for (let page = 1; ; page++) {
          const result = await request({
            url: `/store/${name}`,
            headers: storeHeaders(scope),
            params: { page, limit: 100 },
          });
          if (result.error) return { error: result.error };
          const data = result.data as Page<Option>;
          options.push(...data.items);
          if (page >= data.meta.totalPages) return { data: options };
        }
      },
      providesTags: (_, __, scope) => [
        { type: 'Tables', id: scope.organizationId },
      ],
    }),
    availability: build.query<
      Page<TableAvailability> & { asOf: string },
      StoreScope & {
        date: string;
        slotId: string;
        areaId?: string;
        page: number;
      }
    >({
      query: ({ date, slotId, areaId, page, ...scope }) => ({
        url: '/store/tables/availability',
        params: { date, slotId, areaId, page, limit: 100 },
        headers: storeHeaders(scope),
      }),
      providesTags: (_, __, scope) => [
        { type: 'Availability', id: scope.storeId },
      ],
    }),
    availabilityForSlots: build.query<
      { slotId: string; table: TableAvailability }[],
      StoreScope & { date: string; slotIds: string[] }
    >({
      async queryFn({ date, slotIds, ...scope }, _api, _extra, request) {
        const pages = await Promise.all(
          slotIds.map(async (slotId) => {
            const tables: { slotId: string; table: TableAvailability }[] = [];
            let page = 1;
            while (true) {
              const result = await request({
                url: '/store/tables/availability',
                params: { date, slotId, page, limit: 100 },
                headers: storeHeaders(scope),
              });
              if (result.error) return result;
              const data = result.data as Page<TableAvailability>;
              tables.push(...data.items.map((table) => ({ slotId, table })));
              if (page >= data.meta.totalPages) return { data: tables };
              page++;
            }
          }),
        );
        const data: { slotId: string; table: TableAvailability }[] = [];
        for (const page of pages) {
          if ('error' in page) return { error: page.error };
          data.push(...page.data);
        }
        return { data };
      },
      providesTags: (_, __, scope) => [
        { type: 'Availability', id: scope.storeId },
      ],
    }),
    tableSlotBookings: build.query<
      { bookings: TableSlotBooking[] },
      StoreScope & { tableId: string; date: string; slotId: string }
    >({
      query: ({ tableId, date, slotId, ...scope }) => ({
        url: `/store/tables/${tableId}/slot-bookings`,
        params: { date, slotId },
        headers: storeHeaders(scope),
      }),
      providesTags: (_, __, scope) => bookingTags(scope),
    }),
    bookings: build.query<
      Page<Booking>,
      StoreScope & {
        page: number;
        limit?: number;
        formatId?: string;
        skillLevelId?: string;
        fromDate?: string;
        toDate?: string;
        slotId?: string;
        customerProfileId?: string;
        view?: 'group' | 'table';
      }
    >({
      query: ({
        view,
        page,
        limit,
        formatId,
        skillLevelId,
        fromDate,
        toDate,
        slotId,
        customerProfileId,
        ...scope
      }) => ({
        url: '/store/bookings',
        headers: storeHeaders(scope),
        params: {
          page,
          limit,
          formatId,
          skillLevelId,
          fromDate,
          toDate,
          slotId,
          customerProfileId,
          view,
        },
      }),
      providesTags: (_, __, scope) => [{ type: 'Bookings', id: scope.storeId }],
    }),
    booking: build.query<Booking, StoreScope & { bookingId: string }>({
      query: ({ bookingId, ...scope }) => ({
        url: `/store/bookings/${bookingId}`,
        headers: storeHeaders(scope),
      }),
      providesTags: (_, __, scope) => bookingTags(scope),
    }),
    groupQuote: build.query<
      BookingQuote[],
      QuoteScope & { tables: QuoteTable[] }
    >({
      async queryFn({ tables, ...scope }, _api, _extra, baseQuery) {
        const amounts = await Promise.all(
          tables.map((table) =>
            baseQuery(quoteRequest({ ...scope, ...table })),
          ),
        );
        const failure = amounts.find((result) => result.error);
        if (failure?.error) return { error: failure.error };
        return { data: amounts.map(({ data }) => data as BookingQuote) };
      },
      providesTags: (_, __, scope) => [
        { type: 'Tables', id: scope.organizationId },
      ],
    }),
    quote: build.query<BookingQuote, QuoteScope & QuoteTable>({
      query: quoteRequest,
      providesTags: (_, __, scope) => [
        { type: 'Tables', id: scope.organizationId },
      ],
    }),
    manageFormHold: build.mutation<
      { holdExpiresAt: string } | null,
      {
        scope: StoreScope;
        id: string;
        token: string;
        operation: 'renew' | 'release';
      }
    >({
      query: ({ scope, id, token, operation }) => ({
        url: `/store/bookings/${id}/${operation}-hold`,
        method: 'POST',
        data: { token },
        headers: { ...storeHeaders(scope), 'Idempotency-Key': id },
      }),
      invalidatesTags: (_, error, { scope, operation }) =>
        !error && operation === 'release' ? bookingTags(scope) : [],
    }),
    changeBooking: build.mutation<
      Booking,
      {
        scope: StoreScope;
        data: object;
        key?: string;
        action?: BookingAction;
        id?: string;
      }
    >({
      query: ({ scope, key, action, id, data }) => ({
        url: action ? `/store/bookings/${id}/${action}` : '/store/bookings',
        method: 'POST',
        data,
        headers: {
          ...storeHeaders(scope),
          ...(key ? { 'Idempotency-Key': key } : {}),
        },
      }),
      invalidatesTags: (_, __, { scope }) => bookingTags(scope),
    }),
  }),
});

export const paymentMethods = ['UPI', 'NetBanking', 'Card', 'Cash'];
