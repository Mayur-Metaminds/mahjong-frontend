import type { AuditHistoryEntry } from '@/components/data-display/AuditHistory';
import type { PriceAdjustment, PricePreview } from '@/components/payments/priceAdjustment';
import type { TaxLine, TaxTotals } from '@/modules/taxes/taxesApi';
import { baseApi, type Page } from '@/lib/http/baseApi';
import { storeHeaders, type StoreScope } from '@/modules/session/tenantApi';

import type { PaymentTransaction } from '@/components/payments/paymentTypes';

export interface SeatPlayerInput {
  customerProfileId?: string;
  playerName?: string;
  isGuest?: boolean;
}

export type Wind = 'east' | 'south' | 'west' | 'north';
export type TableShiftHold = { id: string; startsAt: string; endsAt: string };
export interface BookingParty {
  id: string;
  bookerName: string;
  ref: string | null;
}

export interface TableAvailability {
  areaId: string | null;
  configurationId: string;
  pricingPlanId?: string | null;
  isBookable?: boolean;
  id: string;
  name: string;
  status: string;
  blockedByCustomBooking?: {
    bookingId: string;
    ref: string | null;
    startsAt: string;
    endsAt: string;
  } | null;
  tableHolds?: TableShiftHold[];
  isShareable: boolean;
  seats: {
    position: Wind;
    status: 'free' | 'booked' | 'held' | 'blocked';
    playerName: string | null;
    bookingId?: string | null;
    seatId?: string | null;
    playerPhone?: string | null;
    isOriginalBooker?: boolean;
    bookingParty?: BookingParty | null;
    playerSkillLevelName: string | null;
    paymentStatus: 'paid' | 'not_paid' | null;
  }[];
  session: {
    bookingId: string | null;
    bookingMode: 'private' | 'open';
    gameFormatId: string;
    skillLevelId: string;
  } | null;
  sku?:string;
}
export type BookingPlayerSeat = Omit<TableAvailability['seats'][number], 'status'> & {
  status: 'held' | 'booked' | 'released';
};

export interface TableSlotBooking {
  bookingId: string;
  ref: string | null;
  playerName: string;
  skillLevelId: string | null;
  skillLevelName: string | null;
  seatCount: number;
  seatPositions: Wind[];
  seats?: TableAvailability['seats'];
  status: 'held' | 'confirmed' | 'checked-in';
  paymentStatus: 'paid' | 'not_paid' | null;
}

export interface BookingGroup {
  baseAmountMinorUnits?: number;
  discountAmountMinorUnits?: number;
  discountReason?: string | null;
  id: string;
  ref: string;
  customerName: string;
  status: Booking['status'];
  paymentStatus: string;
  billingGstin: string | null;
  isCustomPrice?: boolean;
  customPriceReason?: string | null;
  holdExpiresAt: string | null;
  payments: PaymentTransaction[];
  bookedSeatCount: number;
  amountMinorUnits: string;
  paidAmountMinorUnits: string;
  subtotalMinorUnits?: string;
  taxAmountMinorUnits?: string;
  taxBreakdown?: TaxLine<string>[];
  bookings: {
    id: string;
    ref: string | null;
    tableId: string;
    bookingFlow: Booking['bookingFlow'];
    bookedSeatCount: number;
    reservedSeatCount: number;
    amountMinorUnits: number | null;
    membershipBenefitMinorUnits?: number;
    seatPositions: Wind[];
    gameFormatId?: string | null;
    skillLevelId?: string | null;
    playerSeats?: BookingPlayerSeat[];

    paidAmountMinorUnits: number;
    paymentStatus: Booking['paymentStatus'];
    status: Booking['status'];
    payments?: PaymentTransaction[];
  }[];
}

export interface Booking extends TaxTotals {
  auditHistory?: AuditHistoryEntry[];
  baseAmountMinorUnits?: number;
  discountAmountMinorUnits?: number;
  membershipBenefitMinorUnits?: number;
  discountReason?: string | null;
  playerSeats?: BookingPlayerSeat[];
  seatPlayers: {
    position: Wind;
    playerName: string;
    customerProfileId: string | null;
    isGuest: boolean;
    playerSkillLevelName: string | null;
  }[];
  group?: BookingGroup;
  bookingOrderId?: string | null;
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
  activityNotes?: { id: string; action: string; note: string; createdAt: string }[];
  customerPhone?: string | null;
  startsAt: string;
  endsAt: string;
  isCustomPrice?: boolean;
  customPriceReason?: string | null;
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
export type SeatCancellationInput = {
  seatPositions: Wind[];
  reason?: string;
  refundExcess?: boolean;
  expectedNewTotalMinorUnits?: number;
  expectedExcessMinorUnits?: number;
};
type SeatCancellationQuote = {
  oldTotalMinorUnits: number;
  newTotalMinorUnits: number;
  newTableTotalMinorUnits: number;
  excessMinorUnits: number;
  remainingMinorUnits: number;
};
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
  enabled?: boolean;
  configurationId?: string;
  isPrivateLounge?: boolean;
  seatsPerTable?: number;
};

export type CustomTime = { customStartTime: string; customEndTime: string };
export type BookingWindow = { slotId: string } | CustomTime;
export type CustomBookingTerms = PriceAdjustment & {
  tableHoldId?: string;
  priceIncludesTax?: boolean;
  customTotalMinorUnits?: number;
  taxRuleId?: string;
  customPriceReason?: string;
  overrideConflicts?: boolean;
  overrideNote?: string;
  reviewedConflictIds?: string[];
};
export type ShiftInput = {
  targetTableId: string;
  startsAt?: string;
  seatPositions?: Wind[];
  applyTimeToGroup?: boolean;
  tableHoldId?: string;
};
export type PendingShift = ShiftInput & { id: string };
export type ShiftConflict = {
  bookingId: string;
  tableId: string;
  tableName: string | null;
  ref: string | null;
  orderRef: string | null;
  customerName: string | null;
  customerPhone: string | null;
  startsAt: string;
  endsAt: string;
  status: Booking['status'];
  paymentStatus: string | null;
};
export type ShiftPreview = {
  canShiftDirectly: boolean;
  blockReason: string | null;
  targetStartsAt: string;
  targetEndsAt: string;
  hasSeatConflict: boolean;
  conflictingSeatPositions: Wind[];
  availableSeatPositions: Wind[];
  seatPositions: Wind[];
  canRemapSeats: boolean;
  conflicts: ShiftConflict[];
  overrideConflicts: ShiftConflict[];
  canOverride: boolean;
  swapEligible: boolean;
  swapBlockReason: string | null;
  freeTablesForConflicting: { bookingId: string; tables: Option[] }[];
  linkedOpenFoodOrderCount: number;
  rateMayChange: boolean;
  priceDifferenceMinorUnits: number | null;
  canHoldVacatedTable: boolean;
  requiresOverrideReason: boolean;
  tableHolds: TableShiftHold[];
};
export type ShiftCommand = ShiftInput & {
  mode: 'move' | 'swap' | 'chain_move' | 'override';
  chainMovements?: { bookingId: string; targetTableId: string }[];
  reviewedConflictIds?: string[];
  swapBookingId?: string;
  overrideNote?: string;
  holdVacatedTable?: boolean;
  shiftHoldId?: string;
};
type ShiftScope = { scope: StoreScope; bookingId: string };
const shiftPath = (id: string) => `/store/bookings/${id}/shift`;
export type BookingConflict = {
  canOverride: boolean;
  bookings: {
    bookingId: string;
    tableId: string;
    tableName?: string | null;
    startsAt?: string;
    endsAt?: string;
    ref: string | null;
    orderRef?: string;
    playerName: string | null;
    seats: number;
    paymentStatus: string | null;
    status: string;
  }[];
};

type BookingQuote = TaxTotals & PricePreview & {
  amountMinorUnits: number;
  membershipBenefitMinorUnits?: number;
  membershipPlanName?: string | null;
};
type QuoteTable = {
  tableId: string;
  bookingMode: 'private' | 'host' | 'join';
  seatCount?: number;
};
type QuoteScope = StoreScope & { date: string } & BookingWindow;
type SelectionQuote = QuoteScope &
  CustomBookingTerms & {
    customerProfileId?: string;
    applyMembership?: boolean;
  };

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
      StoreScope & { date?: string }
    >({
      query: ({ date, ...scope }) => ({
        url: '/store/time-slots',
        headers: storeHeaders(scope),
        params: { date, limit: 100 },
      }),
      providesTags: (_, __, scope) => [
        { type: 'Tables', id: scope.organizationId },
        { type: 'Availability', id: scope.storeId },
      ],
    }),
    customWindows: build.query<CustomTime[], StoreScope & { date: string }>({
      query: ({ date, ...scope }) => ({
        url: '/store/tables/custom-windows',
        headers: storeHeaders(scope),
        params: { date },
      }),
      providesTags: (_, __, scope) => bookingTags(scope),
    }),
    daySlotOverrides: build.query<{
      id: string;
      disabledSlotTemplateId: string | null;
      disabledLabel: string | null;
      replacement: { id: string; label: string; startsAtTime: string; endsAtTime: string } | null;
    }[], StoreScope & { date: string }>({
      query: ({ date, ...scope }) => ({
        url: '/store/time-slots/day-overrides', params: { date }, headers: storeHeaders(scope),
      }),
      providesTags: (_, __, scope) => bookingTags(scope),
    }),
    createDaySlotOverride: build.mutation<
      { id: string }, { scope: StoreScope; data: object; key: string }
    >({
      query: ({ scope, data, key }) => ({
        url: '/store/time-slots/day-overrides', method: 'POST',
        headers: { ...storeHeaders(scope), 'Idempotency-Key': key }, data,
      }),
      invalidatesTags: (_, error, { scope }) => error ? [] : bookingTags(scope),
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
        { type: 'Availability', id: scope.storeId },
      ],
    }),
    allOptions: build.query<
      Option[],
      StoreScope & { name: 'game-formats' | 'skill-levels' | 'tables' }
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
        { type: 'Availability', id: scope.storeId },
      ],
    }),
    availability: build.query<
      Page<TableAvailability> & { asOf: string },
      StoreScope & {
        date: string;
        slotId: string;
        areaId?: string;
        tableHoldId?: string;
        page: number;
      }
    >({
      query: ({ date, slotId, areaId, page, tableHoldId, ...scope }) => ({
        url: '/store/tables/availability',
        params: { date, slotId, areaId, page, limit: 100, tableHoldId },
        headers: storeHeaders(scope),
      }),
      providesTags: (_, __, scope) => [
        { type: 'Availability', id: scope.storeId },
      ],
    }),
    availabilityForSlots: build.query<
      { slotId: string; table: TableAvailability }[],
      StoreScope & { date: string; slotIds: string[]; customTime?: CustomTime; inventoryOnly?: boolean; tableHoldId?: string }
    >({
      async queryFn({ date, slotIds, customTime, inventoryOnly, tableHoldId, ...scope }, _api, _extra, request) {
        const pages = await Promise.all(
          (customTime || inventoryOnly ? [''] : slotIds).map(async (slotId) => {
            const tables: { slotId: string; table: TableAvailability }[] = [];
            let page = 1;
            while (true) {
              const result = await request({
                url: '/store/tables/availability',
                params: { date, ...(inventoryOnly ? { inventoryOnly: 'true' } : customTime ?? { slotId }), page, limit: 100, tableHoldId },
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
      StoreScope & { tableId: string; date: string } & BookingWindow
    >({
      query: ({ tableId, date, organizationId, storeId, sessionId, ...window }) => ({
        url: `/store/tables/${tableId}/slot-bookings`,
        params: { date, ...window },
        headers: storeHeaders({ organizationId, storeId, sessionId }),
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
        tableType?: 'Normal' | 'VIP'; // ADD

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
        tableType,
        customerProfileId,
        ...scope
      }) => ({
        url: '/store/bookings',
        headers: storeHeaders(scope),
        params: {
          page,
          limit,
          formatId: formatId || undefined,
          skillLevelId: skillLevelId || undefined,
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
          slotId: slotId || undefined,
          tableType,
          customerProfileId: customerProfileId || undefined,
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
    previewBookingShift: build.query<ShiftPreview, ShiftScope & { data: ShiftInput }>({
      query: ({ scope, bookingId, data }) => ({
        url: `${shiftPath(bookingId)}/preview`,
        method: 'POST',
        headers: storeHeaders(scope),
        data,
      }),
      providesTags: (_, __, { scope }) => bookingTags(scope),
    }),
    shiftBooking: build.mutation<{ bookingId: string; tableHoldId: string | null }, ShiftScope & { data: ShiftCommand; key: string }>({
      query: ({ scope, bookingId, data, key }) => ({
        url: shiftPath(bookingId),
        method: 'POST',
        headers: { ...storeHeaders(scope), 'Idempotency-Key': key },
        data,
      }),
      invalidatesTags: (_, error, { scope }) => error ? [] : [
        ...bookingTags(scope), { type: 'FoodOrders', id: scope.storeId },
      ],
    }),
    shiftHold: build.query<PendingShift | null, ShiftScope>({
      query: ({ scope, bookingId }) => ({
        url: `${shiftPath(bookingId)}/hold`,
        headers: storeHeaders(scope),
      }),
      providesTags: (_, __, { scope }) => bookingTags(scope),
    }),
    changeShiftHold: build.mutation<PendingShift | null, ShiftScope & ({ data: ShiftInput } | { holdId: string })>({
      query: ({ scope, bookingId, ...action }) => ({
        url: `${shiftPath(bookingId)}/hold${'holdId' in action ? `/${action.holdId}` : ''}`,
        method: 'holdId' in action ? 'DELETE' : 'POST',
        headers: storeHeaders(scope),
        data: 'data' in action ? action.data : undefined,
      }),
      invalidatesTags: (_, error, { scope }) => error ? [] : bookingTags(scope),
    }),
    groupQuote: build.query<
      BookingQuote[],
      SelectionQuote & { tables: QuoteTable[] }
    >({
      query: ({ storeId, organizationId, sessionId, ...data }) => ({
        url: '/store/booking-orders/quote',
        method: 'POST',
        headers: storeHeaders({ storeId, organizationId, sessionId }),
        data,
      }),
      providesTags: (_, __, scope) => [
        { type: 'Tables', id: scope.organizationId },
        { type: 'Availability', id: scope.storeId },
      ],
    }),
    changeBookingOrder: build.mutation<
      BookingGroup,
      { scope: StoreScope; id?: string; action?: 'confirm' | 'cancel' | 'record-payment' | 'record-refund'; data: object; key: string }
    >({
      query: ({ scope, id, action, data, key }) => ({
        url: id ? `/store/booking-orders/${id}/${action}` : '/store/booking-orders',
        method: 'POST',
        headers: { ...storeHeaders(scope), 'Idempotency-Key': key },
        data,
      }),
      invalidatesTags: (_, error, { scope }) => error ? [] : bookingTags(scope),
    }),
    quote: build.query<BookingQuote, SelectionQuote & QuoteTable>({
      query: ({ storeId, organizationId, sessionId, ...data }) => ({
        url: '/store/bookings/quote',
        method: 'POST',
        headers: storeHeaders({ storeId, organizationId, sessionId }),
        data,
      }),
      providesTags: (_, __, scope) => [
        { type: 'Tables', id: scope.organizationId },
        { type: 'Availability', id: scope.storeId },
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
    updateSeatPlayer: build.mutation<
      void,
      { scope: StoreScope; bookingId: string; seatId: string; data: SeatPlayerInput }
    >({
      query: ({ scope, bookingId, seatId, data }) => ({
        url: `/store/bookings/${bookingId}/seats/${seatId}/player`,
        method: 'PATCH',
        data,
        headers: storeHeaders(scope),
      }),
      invalidatesTags: (_, error, { scope }) =>
        error ? [] : bookingTags(scope),
    }),
    seatCancellationQuote: build.query<SeatCancellationQuote, { scope: StoreScope; id: string; data: SeatCancellationInput }>({
      query: ({ scope, id, data }) => ({
        url: `/store/bookings/${id}/cancel-seats/quote`,
        method: 'POST',
        headers: storeHeaders(scope),
        data,
      }),
      providesTags: (_, __, { scope }) => bookingTags(scope),
    }),
    cancelBookingSeats: build.mutation<SeatCancellationQuote, { scope: StoreScope; id: string; data: SeatCancellationInput; key: string }>({
      query: ({ scope, id, data, key }) => ({
        url: `/store/bookings/${id}/cancel-seats`,
        method: 'POST',
        headers: { ...storeHeaders(scope), 'Idempotency-Key': key },
        data,
      }),
      invalidatesTags: (_, error, { scope }) => error ? [] : [
        ...bookingTags(scope), { type: 'Tables', id: scope.organizationId },
      ],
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
      invalidatesTags: (_, error, { scope }) =>
        error ? [] : bookingTags(scope),
    }),
  }),
});

export const paymentMethods = ['UPI', 'NetBanking', 'Card', 'Cash'];
