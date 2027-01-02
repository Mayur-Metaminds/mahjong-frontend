import { PriceAdjustmentFields } from '@/components/payments/PriceAdjustmentFields';
import { priceAdjustment, type PriceDraft } from '@/components/payments/priceAdjustment';
import { TaxBreakdown } from '@/modules/taxes/TaxBreakdown';
import { formatBookingTime, formatTime } from '@/lib/formatTime';
import { useEffect, useId, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { AlertTriangle, UserPlus, UtensilsCrossed } from 'lucide-react';
import { formatPrice } from '@/lib/formatPrice';
import { useSubmissionKey } from '@/lib/http/submissionKey';
import {
  customersApi,
  type Customer,
} from '@/modules/customers/api/customersApi';
import { membershipApi } from '@/modules/customers/api/membershipApi';
import { useStoreFeatures } from '@/modules/session/useStoreFeatures';
import { useTenantAccess } from '@/modules/access/hooks/useTenantAccess';
import { useTablesMap } from '@/modules/tables/hooks/useTablesMap';
import { bookingsApi, type BookingConflict, type CustomBookingTerms, type CustomTime, type SeatPlayerInput } from '../api/bookingsApi';
import { SeatedPlayers } from './SeatedPlayers';
import { CoPlayerInput } from './CoPlayerInput';
import { GroupBookingActions } from './GroupBookingActions';
import { GroupTablePicker } from './GroupTablePicker';
import { allocateGroupSeats, groupTableOption } from '../groupBooking';
import { useGroupCheckout } from '../hooks/useGroupCheckout';
import { SeatHoldMessage } from './SeatHoldMessage';
import { useBookingFormHold } from '../hooks/useBookingFormHold';
import type { ApiError } from '@/lib/http/axiosClient';
import { FoodOrderPosModal } from '@/modules/food/components/FoodOrderPosModal';
import { TableBillPicker } from '@/modules/bills/TableBillPicker';
import {
  Button,
  Checkbox,
  DateTimeButton,
  Dropdown,
  FormField,
  Input,
  Modal,
  PhoneInput,
  isValidTenDigitPhone,
} from '@/components';
import { CustomerPhoneAutocomplete } from '@/components/forms/CustomerPhoneAutocomplete';
import {
  createDefaultPaymentParts,
  PaymentPartsEditor,
  validateAndBuildPayments,
} from '@/components/payments/PaymentPartsEditor';
import type { PaymentInput } from '@/components/payments/paymentTypes';
import type { BookingFlowType } from '@/utils/data/bookings/list/bookingsData';

interface BookingFlowModalProps {
  open: boolean;
  onClose: () => void;
  multiTable?: boolean;
  preferredTable?: string;
  initialDate?: string;
  initialSlot?: string;
  initialTableHoldId?: string;
  initialCustomTime?: CustomTime;
  initialFlow?: BookingFlowType;
  initialSeats?: number[];
  initialPlayerName?: string;
  initialFormat?: string;
  initialSkillLevel?: string;
}

const report = (error: { message?: string }) =>
  toast.error(error.message ?? 'Request failed');

export function BookingFlowModal({
  open,
  onClose,
  multiTable = false,
  preferredTable,
  initialDate,
  initialSlot,
  initialTableHoldId,
  initialCustomTime,
  initialFlow,
  initialSeats,
  initialPlayerName,
  initialFormat,
  initialSkillLevel,
}: BookingFlowModalProps) {
  const [date, setDate] = useState(initialDate ?? '');
  const [slotId, setSlotId] = useState(initialSlot ?? '');
  const [standardFlow, setFlow] = useState<BookingFlowType>(initialFlow ?? 'open_host');
  const [tableId, setTableId] = useState(preferredTable ?? '');
  const [seatCount, setSeatCount] = useState<string>(
    String(initialSeats?.length || (multiTable ? 6 : 1)),
  );
  const [format, setFormat] = useState('');
  const [skill, setSkill] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [coPlayers, setCoPlayers] = useState<SeatPlayerInput[]>([]);
  const [playerName, setPlayerName] = useState(initialPlayerName ?? '');
  const [customer, setCustomer] = useState<Customer | null>(null);
  const customerId = customer?.id ?? '';
  const membershipAccess = useTenantAccess();
  const membershipFeatures = useStoreFeatures();
  const [openedAt] = useState(() => new Date());
  const [useCustomTime, setUseCustomTime] = useState(!!initialCustomTime);
  const [customStartTime, setCustomStartTime] = useState(initialCustomTime?.customStartTime ?? '');
  const [customEndTime, setCustomEndTime] = useState(initialCustomTime?.customEndTime ?? '');
  const [customPricing, setCustomPricing] = useState(false);
  const [priceDraft, setPriceDraft] = useState<PriceDraft>({});
  const [customPriceReason, setCustomPriceReason] = useState('');
  const noteInput = useRef<HTMLInputElement>(null);
  const affectedBookingsId = useId();
  const [noteErrorKey, setNoteErrorKey] = useState('');
  const [review, setReview] = useState({ key: '', confirmed: false, note: '' });
  const [debouncedReviewNote, setDebouncedReviewNote] = useState('');
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedReviewNote(review.note);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [review.note]);
  const customTime = useCustomTime ? { customStartTime, customEndTime } : undefined;
  const workspace = useTablesMap(date || undefined, slotId, open, customTime, initialTableHoldId);
  const { scope, ready, slots, visibleTables, availability, hasEnded } = workspace;
  const customerMemberships = membershipApi.useMembershipsQuery(
    { ...scope, customerProfileId: customerId, page: 1, limit: 10 },
    {
      skip:
        !open || !ready || !customerId ||
        !membershipFeatures.enabled('memberships_enabled') ||
        !membershipAccess.allows('read', 'Membership', 'organization'),
    },
  );
  const currentMembership = customerMemberships.currentData?.items.find(
    (membership) =>
      (!membership.storeId || membership.storeId === scope.storeId) &&
      (membership.status === 'active' ||
        membership.status === 'pending_activation'),
  );
  const defaultApplyMembership = membershipFeatures.enabled('membership_discount_enabled');
  const [applyMembershipOverride, setApplyMembershipOverride] = useState<{
    customerId: string;
    applied: boolean;
  } | null>(null);
  const applyMembership =
    applyMembershipOverride?.customerId === customerId
      ? applyMembershipOverride.applied
      : defaultApplyMembership;
  const membershipQuoteOption = currentMembership
    ? { applyMembership }
    : {};
  const flow = useCustomTime ? 'private' : standardFlow;
  const bookingWindow = customTime ?? { slotId: workspace.selectedSlotId };
  const adjustment = priceAdjustment(priceDraft);
  const customPriceValid = adjustment !== null;
  const useCustomPrice = priceDraft.price !== undefined;
  const priceOptions: CustomBookingTerms = {
    ...adjustment,
    priceIncludesTax: true,
    ...(useCustomPrice && { customPriceReason: customPriceReason.trim() || undefined }),
  };
  const [lookup, lookingUp] = customersApi.useLazyCustomersQuery();
  const [createCustomer, creating] = customersApi.useCreateCustomerMutation();
  const [submitBooking, saving] = bookingsApi.useChangeBookingMutation();
  const locks = useBookingFormHold(saving.isLoading && !multiTable);
  const { start, clear, releaseSeats, isReleasing } = locks;
  const hold = multiTable ? null : locks.hold;
  const group = useGroupCheckout();
  const [partialDeposit, setPartialDeposit] = useState(false);
  const [gstin, setGstin] = useState('');
  const busy = saving.isLoading || isReleasing || group.busy;
  const customerKey = useSubmissionKey();
  const bookingKey = useSubmissionKey();
  const [paymentMode, setPaymentMode] = useState<'pay_now' | 'pay_later'>(
    'pay_now',
  );
  const [paymentParts, setPaymentParts] = useState(() =>
    createDefaultPaymentParts('UPI'),
  );
  const [mismatchAgreedKey, setMismatchAgreedKey] = useState<string | null>(
    null,
  );

  // Nested Quick Add Customer popup state
  const [customerPopupOpen, setCustomerPopupOpen] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustEmail, setNewCustEmail] = useState('');
  const [newCustFormat, setNewCustFormat] = useState('');
  const [newCustSkill, setNewCustSkill] = useState('');

  const [foodOrderOpen, setFoodOrderOpen] = useState(false);
  const [billTable, setBillTable] = useState<{ id: string; name: string }>();

  const formatOptions = workspace.formats
    .filter((item) => item.isActive !== false)
    .map(({ id, name }) => ({ label: name, value: id }));
  const levelOptions = workspace.levels
    .filter((item) => item.isActive !== false)
    .map(({ id, name }) => ({ label: name, value: id }));

  const availableTables = hasEnded
    ? []
    : visibleTables.filter(({ id }) => {
        if (initialTableHoldId && id !== preferredTable) return false;
        const table = availability.find((item) => item.id === id);
        if (!table || table.isBookable === false) return false;
        if (useCustomTime)
          return (
            table.status !== 'out-of-service' &&
            (table.status !== 'blocked' ||
              (!!table.blockedByCustomBooking && workspace.canOverrideBooking))
          );
        if (flow === 'open_join') {
          return (
            table.session?.bookingMode === 'open' &&
            !!table.session.bookingId &&
            table.seats.some((seat) => seat.status === 'free')
          );
        }
        return (
          table.status === 'available' &&
          (flow === 'private' || table.isShareable)
        );
      });
  const activeTable = tableId
    ? availableTables.find(({ id }) => id === tableId)
    : availableTables[0];
  const liveTable = availability.find(({ id }) => id === activeTable?.id);
  const isFirstBooking = flow !== 'open_join';
  const joinId =
    flow === 'open_join' ? liveTable?.session?.bookingId : undefined;
  const freeSeats =
    liveTable?.seats.filter((seat) => useCustomTime || seat.status === 'free') ?? [];
  const freeCount = freeSeats.length;
  const parsedSeats = seatCount === '' ? 1 : Number(seatCount);
  const count = !activeTable
    ? 0
    : flow === 'private'
      ? freeCount
      : Math.max(1, parsedSeats || 1);
  const canSelectSeats = !!activeTable && count > 0 && count <= freeCount;
  const requestedTable = visibleTables.find(({ id }) => id === tableId);
  const requestedTableIsFull =
    !!requestedTable?.seats.length &&
    requestedTable.seats.every(({ status }) => status !== 'free');
  const bookingMode: 'join' | 'host' | 'private' =
    flow === 'open_join' ? 'join' : flow === 'open_host' ? 'host' : 'private';
  const activeFormat =
    format ||
    (!isFirstBooking
      ? liveTable?.session?.gameFormatId
      : formatOptions.find(({ label }) => label === initialFormat)?.value ||
        formatOptions[0]?.value);
  const activeLevel =
    skill ||
    (!isFirstBooking
      ? liveTable?.session?.skillLevelId
      : levelOptions.find(({ label }) => label === initialSkillLevel)?.value ||
        levelOptions[0]?.value);
  const groupContext = JSON.stringify([
    scope,
    workspace.date,
    useCustomTime ? 'custom' : bookingWindow,
    activeFormat,
    activeLevel,
  ]);
  const [selection, setSelection] = useState<{
    key: string;
    ids: string[];
  }>({
    key: '',
    ids: [],
  });
  const selectedIds = selection.key === groupContext ? selection.ids : [];
  const requestedSeats =
    Number.isSafeInteger(parsedSeats) && seatCount !== ''
      ? Math.max(0, parsedSeats)
      : 0;
  const groupAvailability = bookingsApi.useAvailabilityForSlotsQuery(
    {
      ...scope,
      date: workspace.date,
      slotIds: [workspace.selectedSlotId],
    },
    {
      skip:
        !multiTable || useCustomTime || !open || !ready || !workspace.selectedSlotId || hasEnded,
      pollingInterval: 10_000,
      skipPollingIfUnfocused: true,
      refetchOnFocus: true,
    },
  );
  const customWindowReady = !!(customStartTime && customEndTime);
  const tableInventory = bookingsApi.useAvailabilityForSlotsQuery(
    { ...scope, date: workspace.date, slotIds: [], inventoryOnly: true },
    {
      skip: !multiTable || !useCustomTime || !open || !ready || !workspace.date,
      refetchOnMountOrArgChange: true,
    },
  );
  const liveCustomTables = workspace.currentCustomAvailability ?? [];
  const hasCustomAvailability =
    customWindowReady && !workspace.error && liveCustomTables.length > 0;
  const customGroupTables = hasCustomAvailability
    ? liveCustomTables
    : (tableInventory.currentData ?? []).map(({ table }) => table);
  const groupTables =
    !multiTable || !activeFormat || !activeLevel || hasEnded
      ? []
      : (useCustomTime ? customGroupTables : (groupAvailability.currentData ?? []).map(({ table }) => table))
        .flatMap((table) => {
          const configuration = workspace.configurations.find(
            ({ id }) => id === table.configurationId,
          );
          if (configuration && !configuration.enabled) return [];
          const privateLounge = workspace.areas.some(
            ({ id, isPrivateLounge }) => id === table.areaId && isPrivateLounge,
          );
          const capacity =
            workspace.formats.find(({ id }) => id === activeFormat)
              ?.seatsPerTable ?? 4;
          if (useCustomTime) {
            const blockedForOverride =
              table.status === 'blocked' &&
              (!table.blockedByCustomBooking || !workspace.canOverrideBooking);
            if (
              table.isBookable === false ||
              table.status === 'out-of-service' ||
              blockedForOverride ||
              capacity > table.seats.length
            )
              return [];
            return [{ table, seats: table.seats.map(({ position }) => position), bookingMode: 'private' as const }];
          }
          const option = groupTableOption(
            table,
            activeFormat,
            activeLevel,
            capacity,
            privateLounge ||
              Boolean(
                configuration &&
                (!configuration.allowsSharing ||
                  configuration.category !== 'normal'),
              ),
          );
          return option ? [option] : [];
        });
  const eligibleTables = new Map(
    groupTables.map((entry) => [entry.table.id, entry]),
  );
  const hideSeatInput = multiTable && useCustomTime;
  const selectedEligibleTables = selectedIds.flatMap((id) => {
    const row = eligibleTables.get(id);
    return row ? [row] : [];
  });
  const allocations = hideSeatInput
    ? selectedEligibleTables
    : allocateGroupSeats(selectedEligibleTables, requestedSeats);
  const allocatedSeats = allocations.reduce(
    (sum, { seats }) => sum + seats.length,
    0,
  );
  const effectiveRequestedSeats = hideSeatInput ? allocatedSeats : requestedSeats;
  const canQuoteGroup = (!useCustomTime || hasCustomAvailability) &&
    allocations.length > 1 && effectiveRequestedSeats > 0 && allocatedSeats === effectiveRequestedSeats;
  const groupQuoteInput = {
    ...scope,
    ...(customerId && { customerProfileId: customerId }),
    ...membershipQuoteOption,
    date: workspace.date,
    ...bookingWindow,
    ...adjustment,
    tables: allocations.map(({ table, seats, bookingMode }) => ({
      tableId: table.id,
      bookingMode,
      seatCount: bookingMode === 'private' ? undefined : seats.length,
    })),
  };
  const skipGroupQuote = !multiTable || !open || !ready || !canQuoteGroup || !!group.order || !customPriceValid;
  const baseGroupQuote = bookingsApi.useGroupQuoteQuery(groupQuoteInput, {
    skip: skipGroupQuote,
    refetchOnMountOrArgChange: true,
    pollingInterval: useCustomTime ? 10_000 : 0,
  });
  const hostedSession = isFirstBooking
    ? null
    : (liveTable ?? availability.find(({ id }) => id === requestedTable?.id))
        ?.session;
  const customerDifferences = [];
  if (
    hostedSession &&
    customer?.preferredFormatId &&
    customer.preferredFormatId !== hostedSession.gameFormatId
  ) {
    customerDifferences.push('game format');
  }
  if (
    hostedSession &&
    customer?.skillLevelId &&
    customer.skillLevelId !== hostedSession.skillLevelId
  ) {
    customerDifferences.push('difficulty');
  }
  const hostedFormatName = hostedSession
    ? (workspace.formats.find(({ id }) => id === hostedSession.gameFormatId)
        ?.name ?? 'Unavailable')
    : null;
  const hostedLevelName = hostedSession
    ? (workspace.levels.find(({ id }) => id === hostedSession.skillLevelId)
        ?.name ?? 'Unavailable')
    : null;
  const currentMismatchKey =
    hostedSession && customer
      ? `${activeTable?.id ?? ''}:${customer.id}:${hostedSession.gameFormatId}:${hostedSession.skillLevelId}`
      : null;
  const agreedToMismatch = Boolean(
    currentMismatchKey && mismatchAgreedKey === currentMismatchKey,
  );
  const needsMismatchConsent =
    customerDifferences.length > 0 && !agreedToMismatch;
  const seatedTable = activeTable ?? requestedTable;
  const seatsSection = !multiTable && seatedTable ? 4 : 3;
  const tableOccupancy = availability.find(({ id }) => id === seatedTable?.id);
  const seatedPlayers =
    (tableOccupancy ?? seatedTable)?.seats.filter((s) => s.status !== 'free') ?? [];
  const seatedFormat = tableOccupancy?.session
    ? workspace.formats.find(({ id }) => id === tableOccupancy.session?.gameFormatId)?.name
    : hostedFormatName;
  const seatedLevel = tableOccupancy?.session
    ? workspace.levels.find(({ id }) => id === tableOccupancy.session?.skillLevelId)?.name
    : hostedLevelName;
  const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: workspace.timeZone }).format(openedAt);
  const isToday = !workspace.date || workspace.date === todayStr;
  const currentSlotId =
    slots.find((slot) => !workspace.hasSlotEnded(slot, openedAt))?.id ??
    slots[0]?.id;
  const isAdvanceBooking =
    !isToday || (useCustomTime
      ? !!customStartTime && !!workspace.timeZone && customStartTime > new Intl.DateTimeFormat('en-GB', {
          timeZone: workspace.timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
        }).format(openedAt)
      : !!currentSlotId && workspace.selectedSlotId !== currentSlotId);
  const canCreateBooking = workspace.canCreateBooking;
  const quoteInput = {
    ...scope,
    ...(customerId && { customerProfileId: customerId }),
    ...membershipQuoteOption,
    date: workspace.date,
    ...bookingWindow,
    tableHoldId: initialTableHoldId,
    ...adjustment,
    priceIncludesTax: true,
    tableId: activeTable?.id ?? '',
    bookingMode,
    seatCount: flow === 'private' ? undefined : count,
  };
  const skipQuote = multiTable || !open || !ready || !!hold || !canSelectSeats || !customPriceValid;
  const baseQuote = bookingsApi.useQuoteQuery(quoteInput, {
    skip: skipQuote,
    refetchOnMountOrArgChange: true,
    pollingInterval: useCustomTime ? 10_000 : 0,
  });
  const quoteError = (multiTable ? baseGroupQuote.error : baseQuote.error) as ApiError | undefined;
  const conflictDetails = useCustomTime && quoteError?.errorCode === 'CUSTOM_TIME_CONFLICT'
    ? quoteError.details as BookingConflict | undefined : undefined;
  const reviewKey = JSON.stringify([groupContext, bookingWindow, multiTable ? groupQuoteInput.tables : quoteInput.tableId, conflictDetails]);
  const confirmed = review.key === reviewKey && review.confirmed;
  const overrideNote = review.key === reviewKey ? review.note : '';
  const debouncedOverrideNote =
    review.key === reviewKey ? debouncedReviewNote.trim() : '';
  const overrideOptions: CustomBookingTerms | undefined =
    conflictDetails?.canOverride && confirmed && overrideNote.trim().length >= 5
      ? {
          overrideConflicts: true,
          overrideNote: overrideNote.trim(),
          reviewedConflictIds: conflictDetails.bookings.map(({ bookingId }) => bookingId),
        }
      : undefined;
  const quoteOverrideOptions: CustomBookingTerms | undefined =
    conflictDetails?.canOverride && confirmed && debouncedOverrideNote.length >= 5
      ? {
          overrideConflicts: true,
          overrideNote: debouncedOverrideNote,
          reviewedConflictIds: conflictDetails.bookings.map(({ bookingId }) => bookingId),
        }
      : undefined;
  const reviewedQuote = bookingsApi.useQuoteQuery(
    { ...quoteInput, ...quoteOverrideOptions },
    { skip: skipQuote || !quoteOverrideOptions, refetchOnMountOrArgChange: true },
  );
  const reviewedGroupQuote = bookingsApi.useGroupQuoteQuery(
    { ...groupQuoteInput, ...quoteOverrideOptions },
    { skip: skipGroupQuote || !quoteOverrideOptions, refetchOnMountOrArgChange: true },
  );
  const overrideQuoteError = (multiTable ? reviewedGroupQuote.error : reviewedQuote.error) as ApiError | undefined;
  const quote = quoteOverrideOptions ? reviewedQuote : baseQuote;
  const groupQuote = quoteOverrideOptions ? reviewedGroupQuote : baseGroupQuote;
  const activeQuote = multiTable ? groupQuote : quote;
  const quoteSkipped = multiTable ? skipGroupQuote : skipQuote;
  const pricingError = !quoteSkipped && (!conflictDetails || quoteOverrideOptions) && activeQuote.isError
    ? activeQuote.error as ApiError | undefined
    : undefined;
  const groupFrozen = !!group.order;
  const quotedGroupTotal = group.order
    ? Number(group.order.amountMinorUnits)
    : groupQuote.currentData?.reduce((sum, { amountMinorUnits }) => sum + amountMinorUnits, 0);
  const groupLines = group.order
    ? group.order.bookings.map((line) => ({
        tableId: line.tableId, seats: line.bookedSeatCount, amount: line.amountMinorUnits,
        name: visibleTables.find(({ id }) => id === line.tableId)?.name ?? 'Table',
      }))
    : allocations.map(({ table, seats }, index) => ({
        tableId: table.id, seats: seats.length, name: table.name,
        amount: groupQuote.currentData?.[index]?.amountMinorUnits ?? null,
      }));
  const groupCanLock =
    canQuoteGroup &&
    !!groupQuote.currentData &&
    !groupQuote.isFetching &&
    !groupQuote.isError &&
    workspace.canCreateBooking;
  const pricePreview = multiTable
    ? group.order
      ? {
          baseAmountMinorUnits: Number(group.order.amountMinorUnits) + (group.order.discountAmountMinorUnits ?? 0),
          discountAmountMinorUnits: group.order.discountAmountMinorUnits ?? 0,
          taxAmountMinorUnits: Number(group.order.taxAmountMinorUnits),
          totalAmountMinorUnits: Number(group.order.amountMinorUnits),
        }
      : groupQuote.currentData?.reduce(
          (total, row) => ({
            baseAmountMinorUnits: total.baseAmountMinorUnits + row.amountMinorUnits + (row.discountAmountMinorUnits ?? 0),
            discountAmountMinorUnits: total.discountAmountMinorUnits + (row.discountAmountMinorUnits ?? 0),
            taxAmountMinorUnits: total.taxAmountMinorUnits + (row.taxAmountMinorUnits ?? 0),
            totalAmountMinorUnits: total.totalAmountMinorUnits + row.amountMinorUnits,
          }), { baseAmountMinorUnits: 0, discountAmountMinorUnits: 0, taxAmountMinorUnits: 0, totalAmountMinorUnits: 0 })
    : hold
      ? {
          baseAmountMinorUnits: (hold.amountMinorUnits ?? 0) + (hold.discountAmountMinorUnits ?? 0),
          discountAmountMinorUnits: hold.discountAmountMinorUnits ?? 0,
          taxAmountMinorUnits: hold.taxAmountMinorUnits ?? 0,
          totalAmountMinorUnits: hold.amountMinorUnits ?? 0,
        }
      : quote.currentData && {
          ...quote.currentData,
          baseAmountMinorUnits: quote.currentData.amountMinorUnits + (quote.currentData.discountAmountMinorUnits ?? 0),
        };
  const price = hold ?? quote.currentData;
  const memberQuote = multiTable ? groupQuote.currentData?.[0] : quote.currentData;
  const membershipBenefitMinorUnits = multiTable
    ? group.order?.bookings.reduce(
        (sum, row) => sum + (row.membershipBenefitMinorUnits ?? 0),
        0,
      ) ?? groupQuote.currentData?.reduce(
        (sum, row) => sum + (row.membershipBenefitMinorUnits ?? 0),
        0,
      ) ?? 0
    : hold?.membershipBenefitMinorUnits ?? quote.currentData?.membershipBenefitMinorUnits ?? 0;
  const paymentTotal = multiTable ? quotedGroupTotal : (price?.amountMinorUnits ?? undefined);
  const effectivePaymentMode =
    workspace.canRecordPayment && paymentTotal !== 0 ? paymentMode : 'pay_later';
  const hasPayableQuote = paymentTotal !== undefined &&
    (!!hold || groupFrozen || (!quoteSkipped && !activeQuote.isFetching && !activeQuote.isError));
  const paymentEditorDisabled = busy || group.complete || !hasPayableQuote;
  const canViewBills = !multiTable && workspace.canReadBooking;
  const billWindowReady = customTime ? customWindowReady : !!workspace.selectedSlotId;
  const displayedTableId = billTable?.id ?? seatedTable?.id ?? '';
  const tableBookings = bookingsApi.useTableSlotBookingsQuery(
    {
      ...scope,
      date: workspace.date,
      ...bookingWindow,
      tableId: displayedTableId,
    },
    {
      skip:
        !open ||
        !ready ||
        !canViewBills ||
        !displayedTableId ||
        !workspace.date ||
        !billWindowReady ||
        (useCustomTime && !billTable),
      pollingInterval: 10_000,
      refetchOnMountOrArgChange: true,
    },
  );
  const tableBookingsInWindow = tableBookings.currentData?.bookings ?? [];
  const billBookings = tableBookingsInWindow.filter(
    ({ status }) => status === 'confirmed' || status === 'checked-in',
  );
  const otherHolds = (useCustomTime ? [] : tableBookingsInWindow).filter(
    (booking) => booking.status === 'held' && booking.bookingId !== hold?.id,
  );

  const openQuickCustomerPopup = (prefillPhone = phone) => {
    setNewCustPhone(prefillPhone);
    setNewCustName(playerName);
    setNewCustEmail('');
    setNewCustFormat(activeFormat ?? '');
    setNewCustSkill(activeLevel ?? '');
    setCustomerPopupOpen(true);
  };

  const handleSelectTable = (nextId: string) => {
    setTableId(nextId);
    if (flow === 'open_join') {
      const nextLive = availability.find(({ id }) => id === nextId);
      if (nextLive?.session?.gameFormatId) {
        setFormat(nextLive.session.gameFormatId);
      }
      if (nextLive?.session?.skillLevelId) {
        setSkill(nextLive.session.skillLevelId);
      }
    }
  };

  const handlePhoneLookup = async (targetPhone = phone) => {
    if (!ready || lookingUp.isFetching) return;
    const entered = targetPhone.trim();
    if (!entered) {
      openQuickCustomerPopup('');
      return;
    }
    if (!isValidTenDigitPhone(entered)) {
      toast.error('Enter a valid country code and 10-digit phone number');
      return;
    }
    try {
      const { items } = await lookup({
        ...scope,
        phone: entered,
        page: 1,
      }).unwrap();
      const found = items[0];
      if (!found) {
        openQuickCustomerPopup(entered);
        return;
      }
      setCustomer(found);
      setPlayerName(found.displayName);
      setPhone(found.phone);
      toast.success('Customer matched');
    } catch (error) {
      report(error as { message?: string });
    }
  };

  const handleSaveQuickCustomer = async () => {
    if (!ready || creating.isLoading) return;
    const displayName = newCustName.trim();
    const phone = newCustPhone.trim();
    const email = newCustEmail.trim();
    if (!displayName || !isValidTenDigitPhone(phone)) {
      toast.error('Customer name and 10-digit phone number are required');
      return;
    }
    const data = {
      displayName,
      phone,
      ...(email ? { email } : {}),
      ...(newCustFormat ? { preferredFormatId: newCustFormat } : {}),
      ...(newCustSkill ? { skillLevelId: newCustSkill } : {}),
    };
    try {
      const created = await createCustomer({
        scope,
        data,
        key: customerKey.for(data),
      }).unwrap();
      setCustomer(created);
      setPlayerName(created.displayName);
      setPhone(created.phone);
      if (isFirstBooking) {
        setFormat(newCustFormat);
        setSkill(newCustSkill);
      }
      setCustomerPopupOpen(false);
      customerKey.clear();
      toast.success('Customer added');
    } catch (error) {
      report(error as { message?: string });
    }
  };

  const handleClose = async () => {
    if (busy) return;
    if (multiTable && !(await group.release())) return;
    else if (hold) await releaseSeats();
    onClose();
  };

  const handleGroupSubmit = async (lockSeats: boolean) => {
    if (busy) return;
    if (!group.lockComplete) {
      if (!groupCanLock || !activeFormat || !activeLevel ||
          (lockSeats && (overrideOptions || !workspace.canManageFormHold)))
        return;
      if (!useCustomTime && workspace.hasSlotEnded(workspace.activeSlot, new Date())) {
        toast.error('This slot has ended. Choose a later slot or date.');
        return;
      }
      if (!playerName.trim()) {
        toast.error('Player / Host Name is required');
        return;
      }
      if ((phone.trim() || isAdvanceBooking) && !isValidTenDigitPhone(phone)) {
        toast.error('Enter a valid country code and 10-digit phone number');
        return;
      }
      if (!customerId && (phone.trim() || isAdvanceBooking)) {
        await handlePhoneLookup();
        return;
      }
    }
    let details: PaymentInput = {};
    if (!lockSeats && effectivePaymentMode === 'pay_now') {
      const validated = validateAndBuildPayments(
        paymentParts,
        paymentTotal ?? 0,
        partialDeposit,
      );
      if (!validated.ok) {
        toast.error(validated.error);
        return;
      }
      details = validated.data;
    }
    const submitted = await group.submit({
      input:
        group.lockComplete || !activeFormat || !activeLevel
          ? undefined
          : {
              scope,
              date: workspace.date,
              window: bookingWindow,
              customTerms: {
                ...priceOptions,
                ...overrideOptions,
                ...membershipQuoteOption,
              },
              format: activeFormat,
              difficulty: activeLevel,
              tables: allocations,
              notes: notes.trim() || undefined,
              customer: customerId
                ? { customerProfileId: customerId }
                : { guestName: playerName.trim() },
            },
      payment: lockSeats
        ? undefined
        : { paymentMode: effectivePaymentMode, ...details },
      quotedTotal: quotedGroupTotal,
      billingGstin: gstin.trim() || undefined,
    });
    if (submitted === false && useCustomTime && !group.lockComplete) {
      setReview({ key: '', confirmed: false, note: '' });
      void baseGroupQuote.refetch();
    }
  };

  const handleSubmit = async (lockSeats = false) => {
    if (!lockSeats && conflictDetails?.canOverride && !overrideOptions) {
      if (!confirmed) toast.error('Confirm the affected cancellations first');
      else {
        setNoteErrorKey(reviewKey);
        noteInput.current?.focus();
      }
      return;
    }
    if (multiTable) {
      await handleGroupSubmit(lockSeats);
      return;
    }
    if (busy) return;

    let paymentData: PaymentInput = {};
    if (!lockSeats && effectivePaymentMode === 'pay_now') {
      const validated = validateAndBuildPayments(
        paymentParts,
        paymentTotal ?? 0,
        partialDeposit,
      );
      if (!validated.ok) {
        toast.error(validated.error);
        return;
      }
      paymentData = validated.data;
    }
    const payment = {
      paymentMode: effectivePaymentMode,
      expectedTotalMinorUnits: paymentTotal,
      ...paymentData,
    };
    if (hold) {
      try {
        await submitBooking({
          scope: hold.scope,
          id: hold.id,
          action: 'confirm',
          data: payment,
          key: bookingKey.for({ id: hold.id, payment }),
        }).unwrap();
        clear();
        bookingKey.clear();
        toast.success('Booking confirmed');
        onClose();
      } catch (error) {
        if ((error as ApiError).errorCode === 'SEAT_HOLD_EXPIRED') clear();
        report(error as ApiError);
      }
      return;
    }
    if (lockSeats && (!workspace.canManageFormHold || overrideOptions)) return;

    if (!useCustomTime && workspace.hasSlotEnded(workspace.activeSlot, new Date())) {
      toast.error('This slot has ended. Choose a later slot or date.');
      return;
    }
    if (
      !canCreateBooking ||
      !activeTable ||
      !canSelectSeats ||
      !quote.currentData ||
      quote.isFetching ||
      quote.isError ||
      saving.isLoading
    )
      return;
    if (!playerName.trim()) {
      toast.error('Player / Host Name is required');
      return;
    }
    if (needsMismatchConsent) {
      toast.error(
        'Confirm that the customer agreed to play on this format and difficulty',
      );
      return;
    }
    if (isAdvanceBooking && !isValidTenDigitPhone(phone)) {
      toast.error(
        '10-digit phone number is required for future slots or dates',
      );
      return;
    }
    if (phone.trim() && !isValidTenDigitPhone(phone)) {
      toast.error('Enter a valid 10-digit phone number');
      return;
    }
    if (!customerId && phone.trim()) {
      await handlePhoneLookup();
      return;
    }
    if (!customerId && isAdvanceBooking) {
      await handlePhoneLookup();
      return;
    }
    if (isFirstBooking && (!activeFormat || !activeLevel)) {
      toast.error('Select a format and difficulty');
      return;
    }
    if (flow === 'open_join' && !joinId) return;
    const orderedSeats = [...freeSeats].sort(
      (a, b) =>
        Number(
          initialSeats?.includes(workspace.positions[b.position]) ?? false,
        ) -
        Number(
          initialSeats?.includes(workspace.positions[a.position]) ?? false,
        ),
    );
    const data = {
      seatPlayers: [
        {},
        ...Array.from(
          { length: Math.max(0, count - 1) },
          (_, index) => coPlayers[index] ?? {},
        ),
      ],
      ...(notes.trim() && { notes: notes.trim() }),
      ...(customerId
        ? { customerProfileId: customerId, ...membershipQuoteOption }
        : { guestName: playerName.trim() }),
      ...(flow === 'private'
        ? {}
        : {
            seatPositions: orderedSeats
              .slice(0, count)
              .map(({ position }) => position),
          }),
      ...(joinId
        ? {}
        : {
            date: workspace.date,
            ...bookingWindow,
            ...overrideOptions,
            tableId: activeTable.id,
            tableHoldId: initialTableHoldId,
            bookingFlow: bookingMode,
            gameFormatId: activeFormat,
            skillLevelId: activeLevel,
          }),
      ...priceOptions,
      ...(lockSeats ? { hold: true, formHold: true, expectedTotalMinorUnits: paymentTotal } : payment),
    };
    try {
      const booking = await submitBooking({
        scope,
        data,
        id: joinId ?? undefined,
        action: joinId ? 'join' : undefined,
        key: bookingKey.for({ scope, joinId, data }),
      }).unwrap();
      bookingKey.clear();
      if (lockSeats && booking.formHoldToken && booking.holdExpiresAt) {
        setTableId(activeTable.id);
        setFormat(activeFormat ?? '');
        setSkill(activeLevel ?? '');
        start({
          scope,
          id: booking.id,
          token: booking.formHoldToken,
          expiresAt: booking.holdExpiresAt,
          tableName: activeTable.name,
          playerName: booking.customerName,
          positions: booking.seatPositions,
          amountMinorUnits: booking.amountMinorUnits,
          subtotalMinorUnits: booking.subtotalMinorUnits,
          baseAmountMinorUnits: booking.baseAmountMinorUnits,
          discountAmountMinorUnits: booking.discountAmountMinorUnits,
          membershipBenefitMinorUnits: booking.membershipBenefitMinorUnits,
          taxAmountMinorUnits: booking.taxAmountMinorUnits,
          totalAmountMinorUnits: booking.totalAmountMinorUnits,
          taxBreakdown: booking.taxBreakdown,
        });
        toast.success('Seats locked');
        return;
      }
      if (lockSeats) {
        toast.error('The server did not return a renewable seat lock.');
        return;
      }
      toast.success(overrideOptions
        ? 'Booking confirmed. Any paid bookings cancelled by this change are now Refund Pending.'
        : 'Booking confirmed');
      onClose();
    } catch (error) {
      if (useCustomTime && (error as ApiError).errorCode === 'CUSTOM_TIME_CONFLICT') {
        setReview({ key: '', confirmed: false, note: '' });
        void baseQuote.refetch();
      }
      report(error as { message?: string });
    }
  };

  return (
    <>
      <Modal
        open={open}
        onClose={() => void handleClose()}
        title={multiTable ? 'Multi-Table / Group Booking' : 'New Table Booking'}
        subtitle={
          multiTable
            ? 'Select tables and check out under one booking order.'
            : 'Pick date, slot, available table, seats, and player details.'
        }
        maxWidthClass="max-w-3xl"
        headerAction={
          !multiTable && (
            <div className="flex flex-wrap justify-end gap-2">
              {preferredTable && (
                <Button
                  size="sm"
                  color="accent"
                  onClick={() => setFoodOrderOpen(true)}
                >
                  <UtensilsCrossed className="mr-1.5 h-4 w-4" />
                  Food Order
                </Button>
              )}
              {canViewBills && (
                <Button
                  size="sm"
                  variant="secondary"
                  aria-haspopup="dialog"
                  disabled={!ready || workspace.switching || !seatedTable || !workspace.date || !billWindowReady}
                  onClick={() => setBillTable(seatedTable)}
                >
                  View Bill
                </Button>
              )}
            </div>
          )
        }
      >
        <div className="space-y-4">
          {(hold || group.lockComplete) && (
            <div className="rounded-[var(--radius-md)] bg-[var(--color-warning-soft)] px-3 py-2 text-sm" role="status">
              <SeatHoldMessage
                playerName={hold?.playerName ?? group.order?.customerName ?? ''}
                seatCount={hold?.positions.length ?? group.order?.bookedSeatCount ?? 0}
              />
            </div>
          )}
          {otherHolds.length > 0 && (
            <ul
              aria-live="polite"
              className="space-y-1 rounded-[var(--radius-md)] bg-[var(--color-warning-soft)] px-3 py-2 text-sm"
            >
              {otherHolds.map((booking) => (
                <li key={booking.bookingId}>
                  <SeatHoldMessage
                    playerName={booking.playerName}
                    seatCount={booking.seatCount}
                  />
                </li>
              ))}
            </ul>
          )}
          <fieldset
            disabled={!!hold || groupFrozen || busy}
            className="m-0 min-w-0 space-y-4 border-0 p-0"
          >
            <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-muted)]/40 p-3.5">
              <p className="typo-label text-[var(--color-primary)]">
                1. Customer Details
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormField
                  label="Customer Phone"
                  required={isAdvanceBooking}
                  hint={
                    isAdvanceBooking
                      ? 'Required (+91 + 10 digits) for future slots or dates.'
                      : 'Optional for offline walk-in in current slot; enter 10 digits to lookup.'
                  }
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <CustomerPhoneAutocomplete
                        scope={scope}
                        ready={ready}
                        value={phone}
                        selectedCustomerId={customerId}
                        onChange={(next) => {
                          setPhone(next);
                          setCustomer(null);
                          if (isValidTenDigitPhone(next)) {
                            void handlePhoneLookup(next);
                          }
                        }}
                        onSelectCustomer={(found) => {
                          setCustomer(found);
                          setPhone(found.phone);
                          setPlayerName(found.displayName);
                        }}
                      />
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="shrink-0"
                      disabled={
                        !isValidTenDigitPhone(phone) || lookingUp.isFetching
                      }
                      onClick={() => void handlePhoneLookup()}
                    >
                      Lookup
                    </Button>
                  </div>
                </FormField>

                <FormField label="Player / Host Name" required>
                  <div className="flex min-w-0 items-center gap-2">
                    <Input
                      type="text"
                      placeholder="Enter any player name..."
                      value={playerName}
                      onChange={(e) => {
                        setPlayerName(e.target.value);
                        setCustomer(null);
                      }}
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="shrink-0"
                      onClick={() => openQuickCustomerPopup(phone)}
                      title="Add new customer"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </FormField>
              </div>
              {currentMembership && (
                <div
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] bg-[var(--color-primary-soft)] px-3 py-2 text-[var(--color-primary)]"
                  role="status"
                >
                  <span className="typo-caption text-[var(--color-primary)]">
                    Member ·{' '}
                    {currentMembership.planName ??
                      memberQuote?.membershipPlanName ??
                      'Active plan'}
                    {applyMembership && membershipBenefitMinorUnits > 0
                      ? ' · 1 seat free (₹0)'
                      : ' · 1 seat free when applied'}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant={applyMembership ? 'secondary' : 'primary'}
                    onClick={() =>
                      setApplyMembershipOverride({
                        customerId,
                        applied: !applyMembership,
                      })
                    }
                  >
                    {applyMembership ? 'Applied (Remove)' : 'Apply'}
                  </Button>
                </div>
              )}
            </div>

            <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-muted)]/40 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="typo-label text-[var(--color-primary)]">
                  2. Schedule & Table
                </p>
                {workspace.canOverrideBooking && (
                  <div
                    role="group"
                    aria-label="Booking schedule mode"
                    className="inline-flex rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setUseCustomTime(false);
                        setReview({ key: '', confirmed: false, note: '' });
                      }}
                      className={`cursor-pointer rounded-[calc(var(--radius-md)-2px)] px-2.5 py-1 text-xs font-medium transition-colors ${
                        !useCustomTime
                          ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      Normal
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUseCustomTime(true);
                        if (!customStartTime && !customEndTime && workspace.activeSlot) {
                          setCustomStartTime(workspace.activeSlot.start);
                          setCustomEndTime(workspace.activeSlot.end);
                        }
                        setReview({ key: '', confirmed: false, note: '' });
                      }}
                      className={`cursor-pointer rounded-[calc(var(--radius-md)-2px)] px-2.5 py-1 text-xs font-medium transition-colors ${
                        useCustomTime
                          ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      Custom
                    </button>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormField label="Booking Date">
                  <DateTimeButton
                    mode="date"
                    value={workspace.date}
                    onChange={setDate}
                    className="w-full justify-between"
                  />
                </FormField>
                {!useCustomTime && (
                  <FormField label="Time Slot">
                    <Dropdown
                      fullWidth
                      value={workspace.selectedSlotId}
                      onChange={setSlotId}
                      options={slots.map((s) => ({
                        label: `${s.label} (${formatTime(s.start)} – ${formatTime(s.end)})`,
                        value: s.id,
                      }))}
                    />
                  </FormField>
                )}
              </div>
              {useCustomTime && (
                <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)]/70 p-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <FormField label="Start Time">
                      <DateTimeButton
                        mode="time"
                        value={customStartTime}
                        onChange={setCustomStartTime}
                        className="w-full justify-between"
                      />
                    </FormField>
                    <FormField label="End Time">
                      <DateTimeButton
                        mode="time"
                        value={customEndTime}
                        onChange={setCustomEndTime}
                        className="w-full justify-between"
                      />
                    </FormField>
                  </div>
                  <p className="typo-caption">
                    Whole-table booking · 30 minutes to 12 hours
                    {workspace.timeZone ? ` · ${workspace.timeZone}` : ''}
                    {customEndTime && customStartTime && customEndTime < customStartTime ? ' · Ends the next day' : ''}
                  </p>
                  {workspace.error && <p role="alert" className="typo-caption text-[var(--color-danger)]">
                    {(workspace.availabilityError as ApiError | undefined)?.message ?? 'Could not load tables for these times.'}
                  </p>}

                </div>
              )}

              {!multiTable && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <FormField label="Book Table">
                    <Dropdown
                      fullWidth
                      value={flow}
                      disabled={useCustomTime}
                      onChange={(v) => {
                        const nextFlow = v as BookingFlowType;
                        setFlow(nextFlow);
                        if (nextFlow === 'open_join' && liveTable?.session) {
                          setFormat(liveTable.session.gameFormatId);
                          setSkill(liveTable.session.skillLevelId);
                        }
                      }}
                      options={[
                        { label: 'Join Table', value: 'open_join' },
                        { label: 'Host Table', value: 'open_host' },
                        {
                          label: 'Private Table (All 4)',
                          value: 'private',
                        },
                      ]}
                    />
                  </FormField>

                  <FormField label={useCustomTime ? 'Table' : 'Available Table'}>
                    <Dropdown
                      fullWidth
                      searchable
                      value={activeTable?.id ?? ''}
                      onChange={handleSelectTable}
                      placeholder={
                        requestedTable?.name ??
                        (flow === 'open_join'
                          ? 'No open tables to join yet — switch to Host Table'
                          : 'No tables available for this flow')
                      }
                      options={availableTables.map((t) => {
                        const free = t.seats.filter(
                          (s) => s.status === 'free',
                        ).length;
                        const isVip =
                          t.isVip ??
                          (t.areaId === 'vip-suite' ||
                            t.name.toLowerCase().includes('vip'));
                        return {
                          label: useCustomTime ? t.name : `${t.name} (${free}/${t.seats.length} free${isVip ? ' • VIP' : ''})`,
                          value: t.id,
                          description: t.areaName,
                        };
                      })}
                    />
                  </FormField>
                </div>
              )}
            </div>

            {!multiTable && seatedTable && (
              <div className="space-y-2.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-muted)]/40 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="typo-label text-[var(--color-primary)]">
                    3. Current Table & Seated Players
                  </p>
                  <span className="typo-caption">
                    {seatedTable.name} ({seatedTable.areaName})
                  </span>
                </div>

                <div className="typo-caption grid grid-cols-1 gap-2 rounded-[var(--radius-sm)] bg-[var(--bg-surface)] px-3 py-2 sm:grid-cols-2">
                  <div>
                    <span className="text-[var(--text-muted)]">
                      Table Format & Difficulty:{' '}
                    </span>
                    <span className="font-semibold text-[var(--text-primary)]">
                      {tableOccupancy?.session
                        ? `${seatedFormat ?? 'Unavailable'} • ${seatedLevel ?? 'Unavailable'}`
                        : 'Open / Not hosted yet'}
                    </span>
                  </div>
                  {customer && (
                    <div>
                      <span className="text-[var(--text-muted)]">
                        Player Preferences:{' '}
                      </span>
                      <span className="font-semibold text-[var(--text-primary)]">
                        {customer.preferredFormatId
                          ? (workspace.formats.find(
                              ({ id }) => id === customer.preferredFormatId,
                            )?.name ?? 'Unavailable')
                          : 'Not set'}{' '}
                        •{' '}
                        {customer.skillLevelId
                          ? (workspace.levels.find(
                              ({ id }) => id === customer.skillLevelId,
                            )?.name ?? 'Unavailable')
                          : 'Not set'}
                      </span>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5 text-xs">
                  <span className="text-[var(--text-muted)]">
                    Seated Players:
                  </span>
                  {seatedPlayers.length > 0 ? (
                    <SeatedPlayers
                      seats={seatedPlayers}
                      scope={scope}
                      format={seatedFormat}
                      skillLevel={seatedLevel}
                      formats={workspace.formats}
                      levels={workspace.levels}
                    />
                  ) : (
                    <p className="text-[var(--text-secondary)]">
                      No players seated yet
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-muted)]/40 p-3.5">
              <p className="typo-label text-[var(--color-primary)]">
                {seatsSection}. Seats, Format & Difficulty
              </p>
              <div className={`grid grid-cols-1 gap-3 ${hideSeatInput ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
                {!hideSeatInput && (
                  <FormField label="No. of Seats">
                    <Input
                      type="number"
                      min={1}
                      aria-label="Number of seats"
                      max={multiTable ? undefined : Math.max(1, freeCount)}
                      step={1}
                      disabled={
                        !multiTable && (flow === 'private' || !activeTable)
                      }
                      value={
                        multiTable
                          ? seatCount
                          : hold
                            ? hold.positions.length
                            : !activeTable
                              ? ''
                              : flow === 'private'
                                ? freeCount
                                : seatCount
                      }
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (multiTable) {
                          setSeatCount(raw);
                          return;
                        }
                        if (raw === '') {
                          setSeatCount('');
                          return;
                        }
                        const num = Number(raw);
                        if (!Number.isNaN(num)) {
                          setSeatCount(
                            String(
                              Math.min(Math.max(1, num), Math.max(1, freeCount)),
                            ),
                          );
                        }
                      }}
                      onBlur={() => {
                        if (seatCount === '' || Number(seatCount) < 1) {
                          setSeatCount('1');
                        }
                      }}
                    />
                  </FormField>
                )}

                <FormField label="Game Format">
                  <Dropdown
                    fullWidth
                    value={activeFormat ?? ''}
                    onChange={setFormat}
                    options={formatOptions}
                  />
                </FormField>

                <FormField label="Difficulty Level">
                  <Dropdown
                    fullWidth
                    value={activeLevel ?? ''}
                    onChange={setSkill}
                    options={levelOptions}
                  />
                </FormField>
              </div>
              {!multiTable && count > 1 && (
                <div className="space-y-3">
                  <p className="typo-label">Co-Players (optional)</p>
                  {Array.from(
                    { length: Math.max(0, Math.min(count, 4) - 1) },
                    (_, index) => (
                      <CoPlayerInput
                        key={index}
                        scope={scope}
                        ready={ready}
                        seatNumber={index + 2}
                        hostName={customer?.displayName ?? playerName}
                        value={coPlayers[index] ?? {}}
                        onChange={(value) =>
                          setCoPlayers((previous) =>
                            Array.from(
                              {
                                length: Math.max(previous.length, index + 1),
                              },
                              (_, seat) =>
                                seat === index ? value : (previous[seat] ?? {}),
                            ),
                          )
                        }
                      />
                    ),
                  )}
                </div>
              )}
              {!multiTable && customerDifferences.length > 0 && (
                <div className="flex items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--color-warning)]/40 bg-[var(--color-warning-soft)] px-3 py-2 text-xs text-[var(--color-warning)]">
                  <AlertTriangle
                    aria-hidden="true"
                    className="mt-0.5 h-3.5 w-3.5 shrink-0"
                  />
                  <span>
                    Customer preferences differ from the hosted table for{' '}
                    {customerDifferences.join(' and ')}.
                  </span>
                </div>
              )}
            </div>
            {multiTable && !groupFrozen && (
              <section
                className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-default)] p-3.5"
                aria-label="Available tables"
              >
                <div className="flex justify-between gap-2">
                  <h3 className="typo-label">Available Tables</h3>
                  <span className="typo-caption">
                    {hideSeatInput
                      ? `${allocations.length} ${allocations.length === 1 ? 'table' : 'tables'} selected (${allocatedSeats} seats)`
                      : `${allocatedSeats} of ${requestedSeats} seats selected`}
                  </span>
                </div>
                {hasEnded ? (
                  <p className="typo-caption">
                    This slot has ended. Choose a later slot or date.
                  </p>
                ) : !useCustomTime && groupAvailability.isError ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => void groupAvailability.refetch()}
                  >
                    Retry table availability
                  </Button>
                ) : !useCustomTime && groupAvailability.isLoading ? (
                  <p role="status" className="typo-caption">
                    Loading tables…
                  </p>
                ) : (
                  <>
                    {useCustomTime && !hasCustomAvailability && (
                      <div className="space-y-2">
                        <p role="status" className="typo-caption">
                          {!customWindowReady
                            ? 'Choose a start and end time to check seat availability.'
                            : workspace.switching
                              ? 'Checking seat availability for these times…'
                              : 'Seat availability is unavailable for these times. Check the start and end time or retry.'}
                        </p>
                        {tableInventory.isLoading && <p role="status" className="typo-caption">Loading bookable tables…</p>}
                        {(tableInventory.isError || (customWindowReady && !workspace.switching)) && (
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => {
                              if (tableInventory.isError) void tableInventory.refetch();
                              if (customWindowReady) void workspace.refetchCustomAvailability();
                            }}
                          >
                            Retry table availability
                          </Button>
                        )}
                      </div>
                    )}
                    <GroupTablePicker
                      tables={groupTables}
                      custom={useCustomTime}
                      showSeatAvailability={!useCustomTime || hasCustomAvailability}
                      selected={allocations}
                      canAdd={hideSeatInput ? true : allocatedSeats < requestedSeats}
                      slotTime={
                        customTime ? (customWindowReady ? `${formatTime(customStartTime)} – ${formatTime(customEndTime)}` : '') : workspace.activeSlot
                          ? `${workspace.activeSlot.label} (${formatTime(workspace.activeSlot.start)} – ${formatTime(workspace.activeSlot.end)})`
                          : ''
                      }
                      onToggle={(id) => {
                        const active = allocations.map(({ table }) => table.id);
                        setSelection({
                          key: groupContext,
                          ids: active.includes(id)
                            ? active.filter((item) => item !== id)
                            : [...active, id],
                        });
                      }}
                    />
                  </>
                )}
              </section>
            )}
            {conflictDetails && (
              <section className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-warning)]/40 bg-[var(--color-warning-soft)] p-3.5" aria-label="Overlapping bookings">
                <p role="alert" className="text-sm font-semibold">{quoteError?.message}</p>
                <ul id={affectedBookingsId} className="space-y-1 text-sm">
                  {conflictDetails.bookings.map((booking) => (
                    <li key={booking.bookingId}>
                      {booking.playerName ?? 'Customer'} · {booking.tableName ?? (multiTable ? customGroupTables : availability).find(({ id }) => id === booking.tableId)?.name ?? 'Group table'} · {booking.ref ?? 'Booking'}
                      {booking.startsAt && booking.endsAt && ` · ${formatBookingTime(booking.startsAt, booking.endsAt, workspace.timeZone)}`}
                      {booking.orderRef ? ` · Order ${booking.orderRef}` : ''}
                      {' · '}{booking.seats} seat(s) · {booking.status} · {booking.paymentStatus?.replaceAll('_', ' ') ?? 'Payment status unavailable'}
                    </li>
                  ))}
                </ul>
                {conflictDetails.bookings.some(({ orderRef }) => orderRef) && (
                  <p className="typo-caption">Affected group orders will be cancelled in full.</p>
                )}
                {overrideOptions && overrideQuoteError && (
                  <p role="alert" className="typo-caption text-[var(--color-danger)]">{overrideQuoteError.message}</p>
                )}
                {conflictDetails.canOverride && conflictDetails.bookings.length > 0 && (
                  <>
                    <Checkbox
                      checked={confirmed}
                      onChange={(checked) => {
                        setReview({ key: reviewKey, confirmed: checked, note: overrideNote });
                        if (checked && overrideNote.trim().length < 5) noteInput.current?.focus();
                      }}
                      aria-describedby={affectedBookingsId}
                      label="Cancel overlapping bookings and move paid ones to Refund Pending"
                    />
                    <FormField label="Override Note" required>
                      <Input ref={noteInput} aria-label="Override Note"
                        aria-invalid={noteErrorKey === reviewKey && overrideNote.trim().length < 5}
                        placeholder="Explain why these bookings need to be cancelled"
                        maxLength={400} value={overrideNote} onChange={(event) => setReview({ key: reviewKey, confirmed, note: event.target.value })} />
                      {noteErrorKey === reviewKey && overrideNote.trim().length < 5 && (
                        <p role="alert" className="typo-caption text-[var(--color-danger)]">Enter a cancellation note of at least 5 characters.</p>
                      )}
                    </FormField>
                  </>
                )}
              </section>
            )}
          </fieldset>

          <PriceAdjustmentFields
            sectionNumber={seatsSection + 1}
            label="Table price including GST (₹)"
            taxInclusive
            priceMode={{
              custom: customPricing,
              onChange: (custom) => {
                setCustomPricing(custom);
                if (!custom) setPriceDraft((draft) => ({ ...draft, price: undefined }));
              },
            }}
            draft={priceDraft}
            onChange={setPriceDraft}
            preview={pricingError ? undefined : pricePreview}
            editable={workspace.canOverrideBooking}
            disabled={busy || !!hold || groupFrozen}
          >
            {pricingError && !quoteOverrideOptions && (
              <p role="alert" className="typo-caption text-[var(--color-danger)]">
                {pricingError.message || 'Could not load the booking price.'}
              </p>
            )}
            {useCustomPrice && !hold && !groupFrozen && (
              <FormField label="Custom price reason">
                <Input aria-label="Custom price reason" value={customPriceReason} maxLength={200}
                  disabled={busy} onChange={(event) => setCustomPriceReason(event.target.value)} />
              </FormField>
            )}
            <label className="block space-y-1.5">
              <span className="typo-label">Booking note (optional)</span>
              <textarea
                className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-2.5 text-sm"
                rows={2}
                maxLength={1000}
                value={notes}
                disabled={busy || !!hold || groupFrozen}
                onChange={(event) => setNotes(event.target.value)}
              />
            </label>
          </PriceAdjustmentFields>

          <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-muted)]/40 p-3.5">
            <p className="typo-label text-[var(--color-primary)]">
              {seatsSection + 2}. Payment Option
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <FormField label="Payment Mode">
                <Dropdown
                  fullWidth
                  value={effectivePaymentMode}
                  disabled={!workspace.canRecordPayment || paymentEditorDisabled}
                  onChange={(v) => setPaymentMode(v as 'pay_now' | 'pay_later')}
                  options={[
                    {
                      label: 'Pay Now (Staff Verified)',
                      value: 'pay_now',
                    },
                    {
                      label: 'Pay Later (At Check-in / Checkout)',
                      value: 'pay_later',
                    },
                    {
                      label: 'Send UPI Link (Coming Soon)',
                      value: 'upi_link',
                      disabled: true,
                    },
                  ]}
                />
              </FormField>

              {hasPayableQuote && effectivePaymentMode === 'pay_now' && (
                <div className="sm:col-span-2">
                  <PaymentPartsEditor
                    totalInr={(paymentTotal ?? 0) / 100}
                    allowPartial={partialDeposit}
                    parts={paymentParts}
                    onChange={setPaymentParts}
                    disabled={paymentEditorDisabled}
                  />
                </div>
              )}
            </div>
            {!hasPayableQuote && (
              <p className="typo-caption">Payment options are available once the booking price loads.</p>
            )}
            {hasPayableQuote && effectivePaymentMode === 'pay_now' && !group.complete && (
              <Checkbox
                checked={partialDeposit}
                onChange={setPartialDeposit}
                disabled={paymentEditorDisabled}
                label="Record a partial deposit"
              />
            )}
            {multiTable && !group.complete && (
              <FormField label="Billing GSTIN (optional)">
                <Input aria-label="Billing GSTIN" maxLength={15} value={gstin} onChange={(event) => setGstin(event.target.value.toUpperCase())} />
              </FormField>
            )}
          </div>

          {!multiTable && price && (
            <TaxBreakdown totals={{ ...price, taxInclusive: true }} />
          )}
          {membershipBenefitMinorUnits > 0 && (
            <p className="typo-caption text-[var(--color-primary)]">
              Member seat (1 seat) · −{formatPrice(membershipBenefitMinorUnits)}
            </p>
          )}

          {!multiTable && customerDifferences.length > 0 && (
            <Checkbox
              checked={agreedToMismatch}
              onChange={(checked) =>
                setMismatchAgreedKey(checked ? currentMismatchKey : null)
              }
              label={`Customer agreed to play on ${hostedFormatName} (${hostedLevelName}) before confirming`}
              className="w-full rounded-[var(--radius-md)] border border-[var(--color-warning)]/40 bg-[var(--color-warning-soft)] px-3.5 py-2.5 text-xs font-medium"
            />
          )}

          {multiTable ? (
            <GroupBookingActions
              group={group}
              lines={groupLines}
              requestedSeats={effectiveRequestedSeats}
              total={quotedGroupTotal}
              busy={busy}
              canCheckout={groupCanLock || (!!conflictDetails?.canOverride && !overrideOptions)}
              canLock={groupCanLock && workspace.canManageFormHold && !overrideOptions}
              quoteStatus={
                groupQuote.isError && !conflictDetails
                  ? 'error'
                  : canQuoteGroup && !conflictDetails
                    ? 'loading'
                    : 'idle'
              }
              onClose={() => void handleClose()}
              onSubmit={(lockSeats) => void handleSubmit(lockSeats)}
            />
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3.5 py-2.5">
              <div className="text-xs text-[var(--text-secondary)]">
                {hold ? (
                  <span className="font-semibold text-[var(--text-primary)]">
                    {hold.tableName} • {hold.positions.length}{' '}
                    {hold.positions.length === 1 ? 'seat' : 'seats'}
                    {hold.amountMinorUnits !== null &&
                      ` • ${formatPrice(hold.amountMinorUnits)}`}
                  </span>
                ) : activeTable && !canSelectSeats ? (
                  `Only ${freeCount} ${freeCount === 1 ? 'seat is' : 'seats are'} free in this slot.`
                ) : activeTable ? (
                  <>
                    <span className="font-semibold text-[var(--text-primary)]">
                      {activeTable.name}
                    </span>{' '}
                    • {count} seat(s) •{' '}
                    <span className="font-semibold text-[var(--color-primary)]">
                      {quote.isError
                        ? 'Price unavailable'
                        : !customPriceValid
                          ? 'Enter a valid price and discount'
                          : quote.currentData
                            ? formatPrice(quote.currentData.amountMinorUnits)
                            : 'Loading price…'}
                    </span>
                  </>
                ) : hasEnded ? (
                  'This slot has ended. Choose a later slot or date.'
                ) : requestedTableIsFull ? (
                  'All seats are currently booked or locked.'
                ) : tableId && availableTables.length > 0 ? (
                  'The selected table is unavailable. Choose another table.'
                ) : (
                  'Select an available table to continue'
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => void handleClose()}
                  disabled={busy}
                >
                  Cancel
                </Button>
                {hold ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => void releaseSeats()}
                    disabled={busy}
                  >
                    {isReleasing ? 'Releasing…' : 'Release Seats'}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => void handleSubmit(true)}
                    disabled={
                      busy ||
                      !canCreateBooking ||
                      !workspace.canManageFormHold ||
                      !!overrideOptions ||
                      !canSelectSeats ||
                      !quote.currentData ||
                      quote.isFetching ||
                      quote.isError
                    }
                  >
                    Lock Seats
                  </Button>
                )}
                <Button
                  type="button"
                  onClick={() => void handleSubmit()}
                  disabled={
                    busy ||
                    !canCreateBooking ||
                    needsMismatchConsent ||
                    (!hold &&
                      !(!overrideOptions && conflictDetails?.canOverride) &&
                      (!canSelectSeats ||
                        !quote.currentData ||
                        quote.isFetching ||
                        quote.isError))
                  }
                >
                  Confirm Booking
                </Button>
              </div>
            </div>
          )}
        </div>
      </Modal>

      {open && billTable && canViewBills && (
        <TableBillPicker
          tableName={billTable.name}
          bookings={billBookings}
          scope={scope}
          loading={tableBookings.isFetching}
          failed={tableBookings.isError}
          onClose={() => setBillTable(undefined)}
        />
      )}

      <FoodOrderPosModal
  open={foodOrderOpen}
  onClose={() => setFoodOrderOpen(false)}
  defaultTableId={seatedTable?.id}
  date={workspace.date}
  slotId={workspace.selectedSlotId}
  customTime={customTime}
/>

      {/* Top Popup: Quick Add Customer (when phone not given / not found) */}
      <Modal
        open={customerPopupOpen}
        onClose={() => setCustomerPopupOpen(false)}
        title="Add Customer Details"
        subtitle="Customer not found — create a quick profile for this booking."
        maxWidthClass="max-w-xl"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Customer Name" required>
              <Input
                type="text"
                placeholder="Full name"
                value={newCustName}
                onChange={(e) => setNewCustName(e.target.value)}
              />
            </FormField>
            <FormField label="Phone Number" required>
              <PhoneInput value={newCustPhone} onChange={setNewCustPhone} />
            </FormField>
          </div>

          <FormField label="Email (Optional)">
            <Input
              type="email"
              placeholder="player@example.com"
              value={newCustEmail}
              onChange={(e) => setNewCustEmail(e.target.value)}
            />
          </FormField>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Preferred Game Format">
              <Dropdown
                fullWidth
                value={newCustFormat}
                onChange={setNewCustFormat}
                options={formatOptions}
              />
            </FormField>
            <FormField label="Difficulty Level">
              <Dropdown
                fullWidth
                value={newCustSkill}
                onChange={setNewCustSkill}
                options={levelOptions}
              />
            </FormField>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCustomerPopupOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleSaveQuickCustomer}
              disabled={creating.isLoading}
            >
              Save & Use Customer
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
