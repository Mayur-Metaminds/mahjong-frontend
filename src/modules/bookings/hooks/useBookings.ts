import { formatBookingTime } from '@/lib/formatTime';
import { useConfirmation } from '@/lib/confirmation';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { formatPrice } from '@/lib/formatPrice';
import type { PaymentInput } from '@/components/payments/paymentTypes';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { useTenantAccess } from '@/modules/access/hooks/useTenantAccess';
import { useSubmissionKey } from '@/lib/http/submissionKey';
import type {
  BookingFlowType,
  BookingRecord,
  WaitlistEntry,
} from '@/utils/data/bookings/list/bookingsData';
import {
  shouldShowTableBookings,
  type ParlorTable,
} from '@/utils/data/tables/inventory/tablesInventory';
import type { TableBookingSelection } from '../components/TableBookingDetailsModal';
import { bookingsApi, type Booking, type CustomTime } from '../api/bookingsApi';
import {
  closeBookingModal,
  openBookingModal,
  setFormatFilter,
  setSkillFilter,
} from '../store/bookingsSlice';

const status: Record<Booking['status'], BookingRecord['status']> = {
  held: 'Held',
  confirmed: 'Confirmed',
  'checked-in': 'Checked in',
  completed: 'Completed',
  cancelled: 'Cancelled',
  'no-show': 'No-show',
};
const winds = ['east', 'south', 'west', 'north'] as const;

function paymentLabel(paymentStatus: Booking['paymentStatus']): BookingRecord['paymentStatus'] {
  switch (paymentStatus) {
    case 'successful': return 'Successful';
    case 'partially_paid': return 'Partially paid';
    case 'pending': return 'Pending';
    case 'refund_pending': return 'Refund pending';
    case 'refunded': return 'Refunded';
    case 'cancelled': return 'Cancelled';
    default: return '—';
  }
}



export function useBookings({
  bookingId,
  ...filters
}: {
  fromDate?: string;
  toDate?: string;
  slotId?: string;
  bookingId?: string;
  view?: 'table';
  tableType?: 'Normal' | 'VIP';

} = {}) {
  const confirm = useConfirmation();
  const dispatch = useAppDispatch();
  const access = useTenantAccess();
  const scope = { ...access.scope, storeId: access.storeId ?? '' };
  const ready = !!scope.storeId && access.allows('read', 'Booking', 'store');
  const { filterFormat, filterSkill, modalOpen } = useAppSelector(
    (state) => state.bookings,
  );
  const tables =
    bookingsApi.useOptionsQuery({ ...scope, name: 'tables' }, { skip: !ready })
      .currentData?.items ?? [];
  const timeZone = bookingsApi.useStoreHoursQuery(scope, { skip: !ready }).currentData?.timeZone;
  const formats =
    bookingsApi.useOptionsQuery(
      { ...scope, name: 'game-formats' },
      { skip: !ready },
    ).currentData?.items ?? [];
  const levels =
    bookingsApi.useOptionsQuery(
      { ...scope, name: 'skill-levels' },
      { skip: !ready },
    ).currentData?.items ?? [];
  const slots =
    bookingsApi.useTimeSlotsQuery(scope, { skip: !ready }).currentData?.items ??
    [];
  const filterKey = JSON.stringify([scope, filters, filterFormat, filterSkill]);
  const [paging, setPaging] = useState({ key: '', page: 1 });
  const page = paging.key === filterKey ? paging.page : 1;
  const query = bookingsApi.useBookingsQuery(
    {
      ...scope,
      ...filters,
      page,
      limit: 10,
       formatId:
      filterFormat === 'All'
        ? undefined
        : formats.find(({ name }) => name === filterFormat)?.id,
    skillLevelId:
      filterSkill === 'All'
        ? undefined
        : levels.find(({ name }) => name === filterSkill)?.id,
    },
    { skip: !ready || !!bookingId },
  );
  const [triggerBookingsExport] = bookingsApi.useLazyBookingsQuery();
  const detail = bookingsApi.useBookingQuery(
    { ...scope, bookingId: bookingId ?? '' },
    { skip: !ready || !bookingId },
  );
  const rawBookings = bookingId
    ? detail.currentData
      ? [detail.currentData]
      : []
    : (query.currentData?.items ?? []);
  const meta = query.currentData?.meta;
  const [change, saving] = bookingsApi.useChangeBookingMutation();
  const [changeOrder, savingOrder] = bookingsApi.useChangeBookingOrderMutation();
  const busy = saving.isLoading || savingOrder.isLoading;
  const [preferredBooking, setPreferredBooking] = useState<{
    tableId: string;
    date?: string;
    slotId?: string;
    flow?: BookingFlowType;
    format?: string;
    skillLevel?: string;
  }>();
  const [tableDetails, setTableDetails] = useState<TableBookingSelection>();
  const submission = useSubmissionKey();
  const records = rawBookings
    .map((row): BookingRecord & { paymentAmountLabel: string } => {
      const summary = bookingId ? undefined : row.group;
      return {
        group: row.group && {
          ...row.group,
          bookings: row.group.bookings.map((entry) => ({
            ...entry,
            tableName: tables.find(({ id }) => id === entry.tableId)?.name ?? 'Table',
          })),
        },
        subtotalMinorUnits: row.subtotalMinorUnits,
        totalAmountMinorUnits: row.totalAmountMinorUnits,
        taxBreakdown: row.taxBreakdown,
        discountAmountMinorUnits: row.discountAmountMinorUnits,
        discountReason: row.discountReason,
        id: row.id,
        slotDate: row.slotDate,
        ref: row.group?.ref ?? row.ref ?? row.id,
        flow:
          row.bookingFlow === 'join'
            ? 'open_join'
            : row.bookingFlow === 'host'
              ? 'open_host'
              : 'private',
        hostName: row.customerName,
        tableName: summary?.bookings.map((entry) => tables.find(({ id }) => id === entry.tableId)?.name ?? 'Table').join(', ') ??
          tables.find(({ id }) => id === row.tableId)?.name ?? '—',
        format: formats.find(({ id }) => id === row.gameFormatId)?.name ?? '—',
        skill: levels.find(({ id }) => id === row.skillLevelId)?.name ?? '—',
        slotLabel: !row.slotTemplateId && row.slotDate
          ? `Custom Time (${formatBookingTime(row.startsAt, row.endsAt, timeZone)})`
          : slots.find(({ id }) => id === row.slotTemplateId)?.label ?? (row.slotDate && row.endsAt ? formatBookingTime(row.startsAt, row.endsAt, timeZone) : '—'),
        seatsBooked: summary ? summary.bookedSeatCount : row.bookedSeatCount,
        seatNumbers: (row.seatPositions ?? []).map(
          (wind) => winds.indexOf(wind) + 1,
        ),
        maxSeats: 4,
        amountInr:
          Number(summary?.amountMinorUnits ?? row.amountMinorUnits ?? 0) / 100,
        paymentStatus: paymentLabel((row.group ?? row).paymentStatus),
        paymentMode: row.paymentMode ?? undefined,
        paymentMethod: row.paymentMethod ?? undefined,
        paymentRef: row.paymentRef ?? undefined,
        payments: row.group?.payments ?? row.payments,
        paidAmountMinorUnits: Number(
          summary?.paidAmountMinorUnits ?? row.paidAmountMinorUnits ?? 0,
        ),
        paymentAmountLabel: formatPrice(summary ? BigInt(summary.paidAmountMinorUnits) : row.paidAmountMinorUnits),
        remainingAmountMinorUnits: summary
          ? Math.max(
              0,
              Number(summary.amountMinorUnits) -
                Number(summary.paidAmountMinorUnits),
            )
          : row.remainingAmountMinorUnits,
        status: status[summary?.status ?? row.status],
      };
    })
    .filter(
      (row) =>
        !!bookingId ||
        ((filterFormat === 'All' || row.format === filterFormat) &&
          (filterSkill === 'All' || row.skill === filterSkill)),
    );

  const exportBookingsCsv = async () => {
  try {
    const exportFilters = {
      ...scope,
      ...filters,
      limit: 100,
      formatId:
        filterFormat === 'All'
          ? undefined
          : formats.find(({ name }) => name === filterFormat)?.id,
      skillLevelId:
        filterSkill === 'All'
          ? undefined
          : levels.find(({ name }) => name === filterSkill)?.id,
    };

    // Fetch every page using the same filters as the bookings table.
    const firstPage = await triggerBookingsExport({
      ...exportFilters,
      page: 1,
    }).unwrap();

    const allBookings = [...firstPage.items];

    for (let page = 2; page <= firstPage.meta.totalPages; page++) {
      const result = await triggerBookingsExport({
        ...exportFilters,
        page,
      }).unwrap();

      allBookings.push(...result.items);
    }

    const escapeCsv = (value: unknown) =>
      `"${String(value ?? '').replace(/"/g, '""')}"`;

    const headers = [
      'Booking Ref',
      'Booking Date',
      'Customer',
      'Table',
      'Booking Type',
      'Format',
      'Skill',
      'Time Slot',
      'Seats',
      'Amount',
      'Paid Amount',
      'Remaining Amount',
      'Payment Status',
      'Payment Mode',
      'Payment Method',
      'Payment Reference',
      'Booking Status',
    ];

    const rows = allBookings.map((row) => {
      const summary = row.group;

      const tableName =
        summary?.bookings
          .map(
            (entry) =>
              tables.find(({ id }) => id === entry.tableId)?.name ?? 'Table',
          )
          .join(', ') ??
        tables.find(({ id }) => id === row.tableId)?.name ??
        '—';

      const slotLabel =
        !row.slotTemplateId && row.slotDate
          ? `Custom Time (${formatBookingTime(
              row.startsAt,
              row.endsAt,
              timeZone,
            )})`
          : slots.find(({ id }) => id === row.slotTemplateId)?.label ??
            (row.slotDate
              ? formatBookingTime(row.startsAt, row.endsAt, timeZone)
              : '—');

      const amount = Number(
        summary?.amountMinorUnits ?? row.amountMinorUnits ?? 0,
      );

      const paid = Number(
        summary?.paidAmountMinorUnits ?? row.paidAmountMinorUnits ?? 0,
      );

      const paymentStatus = paymentLabel(
        (summary?.paymentStatus ?? row.paymentStatus) as Booking['paymentStatus'],
      );

      return [
        summary?.ref ?? row.ref ?? row.id,
        row.slotDate ?? row.startsAt.slice(0, 10),
        row.customerName,
        tableName,
        row.bookingFlow === 'join'
          ? 'Open Join'
          : row.bookingFlow === 'host'
            ? 'Open Host'
            : 'Private',
        formats.find(({ id }) => id === row.gameFormatId)?.name ?? '—',
        levels.find(({ id }) => id === row.skillLevelId)?.name ?? '—',
        slotLabel,
        summary?.bookedSeatCount ?? row.bookedSeatCount,
        (amount / 100).toFixed(2),
        (paid / 100).toFixed(2),
        (Math.max(0, amount - paid) / 100).toFixed(2),
        paymentStatus,
        row.paymentMode ?? '—',
        row.paymentMethod ?? '—',
        row.paymentRef ?? '—',
        status[summary?.status ?? row.status],
      ];
    });

    const csv = [
      headers.map(escapeCsv).join(','),
      ...rows.map((row) => row.map(escapeCsv).join(',')),
    ].join('\r\n');

    const blob = new Blob(['\uFEFF', csv], {
      type: 'text/csv;charset=utf-8;',
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = `bookings-${new Date().toISOString().slice(0, 10)}.csv`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast.success(`${allBookings.length} bookings exported successfully`);
  } catch (error) {
    toast.error(
      (error as { message?: string }).message ?? 'Failed to export bookings',
    );
  }
};

  const showBookingForm = ({ table, date, slotId }: TableBookingSelection) => {
    setTableDetails(undefined);
    setPreferredBooking({
      tableId: table.id,
      date,
      slotId,
      flow:
        table.bookingType === 'open'
          ? 'open_join'
          : table.isVip
            ? 'private'
            : 'open_host',
      format: table.format,
      skillLevel: table.skillLevel,
    });
    dispatch(openBookingModal());
  };
  function changeFinancial(id: string, action: 'record-payment' | 'record-refund' | 'cancel', data: object) {
    const record = rawBookings.find((row) => row.id === id);
    const orderId = record?.group?.id ?? record?.bookingOrderId;
    const payload = { scope, id: orderId ?? id, action, data, key: submission.for({ id: orderId ?? id, action, data }) };
    return orderId ? changeOrder(payload).unwrap() : change(payload).unwrap();
  }

  return {
    exportBookingsCsv,
    canCancel: access.allows('cancel', 'Booking', 'store'),
    canRefund: access.allows('refund', 'Payment', 'store'),
    canShift: access.allows('update', 'Booking', 'store'),
    canReadTable: access.allows('read', 'Table', 'store'),
    timeZone,
    pagination: meta
      ? {
          page,
          totalPages: meta.totalPages,
          totalItems: meta.total,
          onPageChange: (page: number) => setPaging({ key: filterKey, page }),
        }
      : undefined,
    scope,
    formats,
    levels,
    tables,
    slots,
    rawBookings,
    records,
    isLoading: bookingId
      ? access.loading || (detail.isFetching && !detail.currentData)
      : query.isLoading,
    busy,
    ready,
    preferredBooking,
    tableDetails,
    closeTableDetails: () => setTableDetails(undefined),
    openTables: records.filter(
      (row) =>
        !row.group &&
        row.flow === 'open_host' &&
        row.status === 'Confirmed' &&
        row.seatsBooked < row.maxSeats,
    ),
    waitlist: [] as WaitlistEntry[],
    filterFormat,
    filterSkill,
    modalOpen: modalOpen && ready,
    openModal: () => {
      setPreferredBooking(undefined);
      dispatch(openBookingModal());
    },
    openModalForTable: (
      table: ParlorTable,
      date: string,
      slotId = table.slotId,
      customTime?: CustomTime,
    ) => {
      if (table.bookingType === 'maintenance') {
        toast.error(`${table.name} is currently under maintenance`);
        return;
      }
      if (customTime || shouldShowTableBookings(table)) {
        setTableDetails({ table, date, slotId, customTime });
        return;
      }
      showBookingForm({ table, date, slotId });
    },
    showBookingForm,
    closeModal: () => {
      setPreferredBooking(undefined);
      dispatch(closeBookingModal());
    },
    setFormat: (value: string) => dispatch(setFormatFilter(value)),
    setSkill: (value: string) => dispatch(setSkillFilter(value)),
    reserveOpenSeat: (id: string, _seats = 1) => {
      const record = query.currentData?.items.find((row) => row.id === id);
      if (record) {
        setPreferredBooking({
          tableId: record.tableId,
          date: record.slotDate ?? record.startsAt.slice(0, 10),
          slotId: record.slotTemplateId ?? undefined,
        });
        dispatch(openBookingModal());
      }
    },
    recordPayment: async ({
      bookingId,
      skipConfirm,
      ...data
    }: PaymentInput & {
      bookingId: string;
      skipConfirm?: boolean;
    }) => {
      if (
        busy ||
        !access.allows('recordPayment', 'Payment', 'store')
      )
        return false;
      if (
        !skipConfirm &&
        !(await confirm({
          title: 'Record payment',
          message: 'Record this booking payment?',
          confirmLabel: 'Record payment',
        }))
      )
        return false;
      try {
        const booking = await changeFinancial(bookingId, 'record-payment', data);
        submission.clear();
        toast.success(
          booking.paymentStatus === 'partially_paid'
            ? 'Partial payment recorded'
            : 'Payment recorded',
        );
        return true;
      } catch (error) {
        toast.error(
          (error as { message?: string }).message ?? 'Payment failed',
        );
        return false;
      }
    },
    cancelBooking: (bookingId: string, overrideReason?: string) => {
      if (busy || !access.allows('cancel', 'Booking', 'store'))
        return;
      const trimmed = overrideReason?.trim();
      const data =
        trimmed && trimmed.length >= 5 ? { overrideReason: trimmed } : {};
      void changeFinancial(bookingId, 'cancel', data)
        .then((booking) => {
          submission.clear();
          toast.success(booking.paymentStatus === 'refund_pending'
            ? 'Booking cancelled. The paid amount is now Refund Pending.'
            : 'Booking cancelled and seats released');
        })
        .catch((error: { message?: string }) =>
          toast.error(error.message ?? 'Cancel failed'),
        );
    },
    recordRefund: (
      bookingId: string,
      reason = 'Refund issued at parlor counter',
    ) => {
      if (busy || !access.allows('refund', 'Payment', 'store'))
        return;
      const trimmed = reason.trim();
      const data = {
        reason: trimmed,
      };
      void changeFinancial(bookingId, 'record-refund', data)
        .then((booking) => {
          submission.clear();
          toast.success(
            booking.paymentStatus === 'refunded'
              ? 'Refund marked as completed'
              : 'Manual refund recorded',
          );
        })
        .catch((error: { message?: string }) =>
          toast.error(error.message ?? 'Refund update failed'),
        );
    },
    joinWaitlist: (_request: unknown) => {
      toast('Waitlist is unavailable');
    },
  };
}
