import { formatBookingTime } from '@/lib/formatTime';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { useTenantAccess } from '@/modules/access/hooks/useTenantAccess';
import {
  bookingsApi,
  type TableAvailability,
  type CustomTime,
} from '@/modules/bookings/api/bookingsApi';
import type { ParlorTable } from '@/utils/data/tables/inventory/tablesInventory';
import { setupApi } from '../api/setupApi';

const winds = {
  east: 'East',
  south: 'South',
  west: 'West',
  north: 'North',
} as const;
const positions = { east: 1, south: 2, west: 3, north: 4 } as const;

export function useTablesMap(
  date?: string,
  requestedSlot?: string,
  enabled = true,
  customTime?: CustomTime,
  tableHoldId?: string,
) {
  const access = useTenantAccess();
  const scope = { ...access.scope, storeId: access.storeId ?? '' };
  const ready =
    enabled && !!access.storeId && access.allows('read', 'Table', 'store');
  const scopeKey = `${scope.sessionId}:${scope.organizationId}:${scope.storeId}`;
  const [selection, select] = useState<{
    key: string;
    area?: string;
    slot?: string;
    table?: string;
    tableSlot?: string;
  }>({ key: '' });
  const current = selection.key === scopeKey ? selection : { key: scopeKey };
  const [editor, edit] = useState<{
    key: string;
    type: 'table' | 'area';
    row?: ParlorTable;
  }>();
  const [action, setAction] = useState<{
    key: string;
    type: 'booking' | 'maintenance';
    tableId?: string;
    mode?: 'private' | 'open';
    seats?: number[];
    slotId?: string;
    playerName?: string;
    format?: string;
    skillLevel?: string;
    reason?: string;
  }>();
  const activeEditor = editor?.key === scopeKey ? editor : undefined;
  const activeAction = action?.key === scopeKey ? action : undefined;
  const hours = bookingsApi.useStoreHoursQuery(scope, { skip: !ready });
  const timeZone = hours.currentData?.timeZone;
  const [openedAt] = useState(() => new Date());
  const storeDate = timeZone
    ? new Intl.DateTimeFormat('en-CA', { timeZone })
    : undefined;
  const storeTime = timeZone
    ? new Intl.DateTimeFormat('en-GB', {
        timeZone,
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      })
    : undefined;
  const selectedDate = date ?? storeDate?.format(openedAt) ?? '';
  const slotsQuery = bookingsApi.useTimeSlotsQuery({ ...scope, date: selectedDate }, {
    skip: !ready || !selectedDate,
    refetchOnMountOrArgChange: true,
  });
  const hasSlotEnded = (slot: { end: string } | undefined, now: Date) => {
    if (!storeDate || !storeTime || !selectedDate || !slot) return false;
    const localDate = storeDate.format(now);
    return (
      selectedDate < localDate ||
      (selectedDate === localDate && slot.end <= storeTime.format(now))
    );
  };
  const slots = (slotsQuery.currentData?.items ?? [])
    .filter((slot) => slot.isActive)
    .map((slot) => ({
      id: slot.id,
      label: slot.label,
      start: slot.startsAtTime.slice(0, 5),
      end: slot.endsAtTime.slice(0, 5),
    }));
  const customReady = !!(customTime?.customStartTime && customTime.customEndTime);
  const allSlots = requestedSlot === 'all';
  const activeSlot =
    slots.find(
      ({ id }) => id === (current.tableSlot || requestedSlot || current.slot),
    ) ??
    slots.find((slot) => !hasSlotEnded(slot, openedAt)) ??
    slots[0];
  const selectedSlotId = activeSlot?.id ?? '';
  const areas =
    bookingsApi.useOptionsQuery({ ...scope, name: 'areas' }, { skip: !ready })
      .currentData?.items ?? [];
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
  const configs =
    setupApi.useTableConfigurationsQuery(scope, {
      skip: !ready || !access.allows('read', 'TableConfiguration', 'store'),
    }).currentData ?? [];
  const pricingPlans = setupApi.usePricingPlansQuery(scope, {
    skip: !ready || !access.allows('read', 'PricingRule', 'store'),
  }).currentData ?? [];
  const selectedArea = areas.some(({ id }) => id === current.area)
    ? current.area!
    : 'all';
  const floor = bookingsApi.useAvailabilityQuery(
    {
      ...scope,
      date: selectedDate,
      slotId: selectedSlotId,
      areaId: selectedArea === 'all' ? undefined : selectedArea,
      tableHoldId,
      page: 1,
    },
    {
      skip: !ready || !!customTime || allSlots || !selectedSlotId || !selectedDate,
      pollingInterval: 10_000,
      skipPollingIfUnfocused: true,
      refetchOnFocus: true,
      refetchOnMountOrArgChange: true,
    },
  );
  const bySlot = bookingsApi.useAvailabilityForSlotsQuery(
    {
      ...scope,
      date: selectedDate,
      slotIds: slots.map(({ id }) => id),
      customTime,
      tableHoldId,
    },
    {
      skip: !ready || !selectedDate || (customTime ? !customReady : !allSlots || !slots.length),
      pollingInterval: 10_000,
      skipPollingIfUnfocused: true,
      refetchOnFocus: true,
      refetchOnMountOrArgChange: true,
    },
  );
  // NOTE: `data` (not `currentData`) is used for the floor queries on purpose.
  // `data` keeps the previous response while a new date/slot is loading, so the
  // floor view doesn't collapse to empty and make the page jump.
  const snapshotTime = floor.data?.asOf ? new Date(floor.data.asOf) : openedAt;
  const hasEnded = !customTime && hasSlotEnded(activeSlot, snapshotTime);
  const floorRows = allSlots || customTime
    ? (bySlot.data ?? [])
    : (floor.data?.items ?? []).map((table) => ({
        // Keep the slot id the rows were actually fetched for, so stale rows
        // are never labelled with the newly selected slot.
        slotId: floor.originalArgs?.slotId ?? selectedSlotId,
        table,
      }));
  const visibleTables: ParlorTable[] = floorRows.map(({ table, slotId }) => ({
    id: table.id,
    name: table.name,
    sku: table.sku,
    slotId,
    configurationId: table.configurationId,
    pricingPlanId: table.pricingPlanId,
    tableHolds: table.tableHolds,
    maintenanceReason: table.tableHolds?.length
      ? `Staff hold · ${table.tableHolds.map(({ startsAt, endsAt }) => formatBookingTime(startsAt, endsAt, timeZone)).join(', ')}`
      : undefined,
    isBookable: table.isBookable,
    customBookingTime: table.blockedByCustomBooking
      ? formatBookingTime(table.blockedByCustomBooking.startsAt, table.blockedByCustomBooking.endsAt, timeZone)
      : undefined,
    isShareable: table.isShareable,
    isVip:
      configs.some(
        ({ id, category }) =>
          id === table.configurationId && category !== 'normal',
      ) ||
      areas.some((area) => area.id === table.areaId && area.isPrivateLounge),
    areaId: table.areaId ?? '',
    areaName: areas.find(({ id }) => id === table.areaId)?.name ?? 'Unassigned',
    format:
      formats.find(({ id }) => id === table.session?.gameFormatId)?.name ?? '—',
    skillLevel: levels.find(({ id }) => id === table.session?.skillLevelId)
      ?.name,
    bookingType:
      (table.status === 'blocked' && !table.blockedByCustomBooking) || table.status === 'out-of-service'
        ? 'maintenance'
        : (table.session?.bookingMode ??
          (table.status === 'in-use' || table.status === 'reserved'
            ? 'private'
            : undefined)),
    seats: table.seats.map(
      ({
        position,
        status,
        playerName,
        bookingId,
        seatId,
        playerPhone,
        isOriginalBooker,
        bookingParty,
        playerSkillLevelName,
        paymentStatus,
      }) => ({
        id: `${table.id}:${position}`,
        wind: winds[position],
        seatNumber: positions[position],
        status,
        playerName: playerName ?? undefined,
        bookingId,
        seatId,
        playerPhone,
        isOriginalBooker,
        bookingParty,
        playerSkill: playerSkillLevelName ?? undefined,
        paymentSuccessful: paymentStatus === 'paid',
      }),
    ),
  }));
  const selectedTable =
    visibleTables.find(
      ({ id, slotId }) =>
        id === current.table &&
        (!current.tableSlot || current.tableSlot === slotId),
    ) ?? null;
  const allSeats = visibleTables.flatMap(({ seats }) => seats);
  const [save] = setupApi.useSaveSetupMutation();
  const error = (failure: { message?: string }) =>
    toast.error(failure.message ?? 'Request failed');
  const openBooking = ({
    tableId,
    mode,
    seatNumbers,
    playerName,
    format,
    skillLevel,
  }: {
    tableId?: string;
    mode?: 'private' | 'open';
    seatNumbers?: number[];
    playerName?: string;
    format?: string;
    skillLevel?: string;
  }) => {
    if (!access.allows('create', 'Booking', 'store'))
      return toast.error('Booking access is required');
    if (hasSlotEnded(activeSlot, new Date()))
      return toast.error('This slot has ended. Choose a later slot or date.');
    setAction({
      key: scopeKey,
      type: 'booking',
      tableId,
      mode,
      seats: seatNumbers,
      playerName,
      format,
      skillLevel,
      slotId: selectedSlotId,
    });
  };
  return {
    ready,
    scope,
    date: selectedDate,
    timeZone,
    hasEnded,
    hasSlotEnded,
    availability: floorRows
      .filter(
        ({ slotId }) => !!customTime || slotId === (activeAction?.slotId ?? selectedSlotId),
      )
      .map(({ table }): TableAvailability => table),
    currentCustomAvailability: customTime ? bySlot.currentData?.map(({ table }) => table) : undefined,
    refetchCustomAvailability: bySlot.refetch,
    loading:
      slotsQuery.isFetching ||
      (allSlots || customTime ? bySlot.isFetching : floor.isFetching),
    // True only while switching date/slot and no data exists yet for the new
    // arguments (not on background polls). Use it to dim the stale floor view.
    switching: allSlots || customTime
      ? bySlot.isFetching && !bySlot.currentData
      : floor.isFetching && !floor.currentData,
    error: allSlots || customTime ? bySlot.isError : floor.isError,
    availabilityError: customTime ? bySlot.error : floor.error,
    slots,
    activeSlot,
    areas,
    configurations: configs,
    pricingPlans,
    formats,
    levels,
    positions,
    selectedSlotId,
    selectedArea,
    visibleTables,
    selectedTable,
    stats: {
      free: allSeats.filter((seat) => seat.status === 'free').length,
      held: allSeats.filter((seat) => seat.status === 'held').length,
      booked: allSeats.filter((seat) => seat.status === 'booked').length,
      blocked: allSeats.filter((seat) => seat.status === 'blocked').length,
    },
    action: activeAction,
    closeAction: () => setAction(undefined),
    openBooking,
    canReadBooking: access.allows('read', 'Booking', 'store'),
    canCreateBooking: access.allows('create', 'Booking', 'store'),
    canOverrideBooking: access.allows('override', 'Booking', 'store'),
    canRecordPayment: access.allows('recordPayment', 'Payment', 'store'),
    canManageFormHold:
      access.allows('update', 'Booking', 'store') &&
      access.allows('cancel', 'Booking', 'store'),
    canReadBlocks: access.allows('read', 'TableBlock', 'store'),
    canCreateBlock: access.allows('create', 'TableBlock', 'store'),
    canRemoveBlock: access.allows('update', 'TableBlock', 'store'),
    createAreaOpen: activeEditor?.type === 'area',
    createTableOpen: activeEditor?.type === 'table',
    editingTable: activeEditor?.row ?? null,
    openCreateArea: () => edit({ key: scopeKey, type: 'area' }),
    closeCreateArea: () => edit(undefined),
    openCreateTable: () => edit({ key: scopeKey, type: 'table' }),
    openEditTable: (row: ParlorTable) =>
      edit({ key: scopeKey, type: 'table', row }),
    closeCreateTable: () => edit(undefined),
    setSlot: (slot: string) =>
      select({ ...current, slot, table: undefined, tableSlot: undefined }),
    setArea: (area: string) =>
      select({ ...current, area, table: undefined, tableSlot: undefined }),
    openTableDrawer: (table: string, tableSlot?: string) =>
      select({ ...current, table, tableSlot }),
    closeTableDrawer: () =>
      select({ ...current, table: undefined, tableSlot: undefined }),
    submitNewArea: (name: string) => {
      if (!ready) return;
      void save({ scope, resource: 'areas', data: { name } })
        .unwrap()
        .then(() => {
          edit(undefined);
          toast.success('Playing area created');
        })
        .catch(error);
    },
    submitNewTable: async (payload: {
      name: string;
      areaId: string;
      configurationId: string;
      pricingPlanId: string | null;
      isShareable: boolean;
    }) => {
      const data = { ...payload, areaId: payload.areaId || null };
      try {
        await save({ scope, resource: 'tables', data }).unwrap();
        edit(undefined);
        toast.success('Table created');
      } catch (failure) {
        error(failure as { message?: string });
      }
    },
    submitEditTable: async (payload: {
      id: string;
      name: string;
      areaId: string;
      configurationId: string;
      pricingPlanId: string | null;
      isShareable: boolean;
    }) => {
      const { id, ...changes } = payload;
      const data = { ...changes, areaId: payload.areaId || null };
      try {
        await save({
          scope,
          resource: 'tables',
          id,
          data,
        }).unwrap();
        edit(undefined);
        toast.success('Table updated');
      } catch (failure) {
        error(failure as { message?: string });
      }
    },
    toggleMaintenance: (tableId: string, reason?: string) => {
      if (!access.allows('read', 'TableBlock', 'store'))
        return toast.error('Maintenance access is required');
      setAction({
        key: scopeKey,
        type: 'maintenance',
        tableId,
        slotId: selectedSlotId,
        reason,
      });
    },
    allotTable: openBooking,
  };
}
