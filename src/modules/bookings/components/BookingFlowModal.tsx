import { useState } from 'react';
import toast from 'react-hot-toast';
import { AlertTriangle, UserPlus } from 'lucide-react';
import { formatPrice } from '@/lib/formatPrice';
import { useSubmissionKey } from '@/lib/http/submissionKey';
import {
  customersApi,
  type Customer,
} from '@/modules/customers/api/customersApi';
import { useTablesMap } from '@/modules/tables/hooks/useTablesMap';
import { bookingsApi } from '../api/bookingsApi';
import { SeatHoldMessage } from './SeatHoldMessage';
import { useBookingFormHold } from '../hooks/useBookingFormHold';
import type { ApiError } from '@/lib/http/axiosClient';
import {
  Button,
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
  preferredTable?: string;
  initialDate?: string;
  initialSlot?: string;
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
  preferredTable,
  initialDate,
  initialSlot,
  initialFlow,
  initialSeats,
  initialPlayerName,
  initialFormat,
  initialSkillLevel,
}: BookingFlowModalProps) {
  const [date, setDate] = useState(initialDate ?? '');
  const [slotId, setSlotId] = useState(initialSlot ?? '');
  const [flow, setFlow] = useState<BookingFlowType>(initialFlow ?? 'open_host');
  const [tableId, setTableId] = useState(preferredTable ?? '');
  const [seatCount, setSeatCount] = useState<string>(
    String(initialSeats?.length || 1),
  );
  const [format, setFormat] = useState('');
  const [skill, setSkill] = useState('');
  const [phone, setPhone] = useState('');
  const [playerName, setPlayerName] = useState(initialPlayerName ?? '');
  const [customer, setCustomer] = useState<Customer | null>(null);
  const customerId = customer?.id ?? '';
  const workspace = useTablesMap(date || undefined, slotId, open);
  const { scope, ready, slots, visibleTables, availability, hasEnded } =
    workspace;
  const [lookup, lookingUp] = customersApi.useLazyCustomersQuery();
  const [createCustomer, creating] = customersApi.useCreateCustomerMutation();
  const [submitBooking, saving] = bookingsApi.useChangeBookingMutation();
  const { hold, start, clear, releaseSeats, isReleasing } = useBookingFormHold(
    saving.isLoading,
  );
  const busy = saving.isLoading || isReleasing;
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

  const formatOptions = workspace.formats
    .filter((item) => item.isActive !== false)
    .map(({ id, name }) => ({ label: name, value: id }));
  const levelOptions = workspace.levels
    .filter((item) => item.isActive !== false)
    .map(({ id, name }) => ({ label: name, value: id }));

  const availableTables = hasEnded
    ? []
    : visibleTables.filter(({ id }) => {
        const table = availability.find((item) => item.id === id);
        if (!table) return false;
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
    liveTable?.seats.filter((seat) => seat.status === 'free') ?? [];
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
  const bookingMode =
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
  const needsMismatchConsent = customerDifferences.length > 0 && !agreedToMismatch;
  const seatedPlayers =
    (liveTable ?? activeTable)?.seats.filter((s) => s.status !== 'free') ?? [];
  const todayStr = new Intl.DateTimeFormat('en-CA').format(new Date());
  const isToday = !workspace.date || workspace.date === todayStr;
  const currentSlotId =
    slots.find((slot) => !workspace.hasSlotEnded(slot, new Date()))?.id ??
    slots[0]?.id;
  const isAdvanceBooking =
    !isToday || (!!currentSlotId && workspace.selectedSlotId !== currentSlotId);
  const canCreateBooking = workspace.canCreateBooking;
  const quote = bookingsApi.useQuoteQuery(
    {
      ...scope,
      date: workspace.date,
      slotId: workspace.selectedSlotId,
      tableId: activeTable?.id ?? '',
      bookingMode,
      seatCount: flow === 'private' ? undefined : count,
    },
    { skip: !open || !ready || !!hold || !canSelectSeats },
  );

  const displayedTableId = activeTable?.id ?? requestedTable?.id ?? '';
  const tableBookings = bookingsApi.useTableSlotBookingsQuery(
    {
      ...scope,
      date: workspace.date,
      slotId: workspace.selectedSlotId,
      tableId: displayedTableId,
    },
    {
      skip:
        !open ||
        !ready ||
        !workspace.canReadBooking ||
        !displayedTableId ||
        !workspace.date ||
        !workspace.selectedSlotId,
      pollingInterval: 10_000,
      refetchOnMountOrArgChange: true,
    },
  );
  const otherHolds = (tableBookings.currentData?.bookings ?? []).filter(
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
    if (hold) await releaseSeats();
    onClose();
  };

  const handleSubmit = async (lockSeats = false) => {
    if (busy) return;

    let paymentData: PaymentInput = {};
    if (!lockSeats && paymentMode === 'pay_now') {
      const validated = validateAndBuildPayments(
        paymentParts,
        hold?.amountMinorUnits ?? quote.currentData?.amountMinorUnits ?? 0,
      );
      if (!validated.ok) {
        toast.error(validated.error);
        return;
      }
      paymentData = validated.data;
    }
    const payment = { paymentMode, ...paymentData };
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
    if (lockSeats && !workspace.canManageFormHold) return;

    if (workspace.hasSlotEnded(workspace.activeSlot, new Date())) {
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
      ...(customerId
        ? { customerProfileId: customerId }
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
            slotId: workspace.selectedSlotId,
            tableId: activeTable.id,
            bookingFlow: bookingMode,
            gameFormatId: activeFormat,
            skillLevelId: activeLevel,
          }),
      ...(lockSeats ? { hold: true, formHold: true } : payment),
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
        });
        toast.success('Seats locked');
        return;
      }
      if (lockSeats) {
        toast.error('The server did not return a renewable seat lock.');
        return;
      }
      toast.success('Booking confirmed');
      onClose();
    } catch (error) {
      report(error as { message?: string });
    }
  };

  return (
    <>
      <Modal
        open={open}
        onClose={() => void handleClose()}
        title="New Table Booking"
        subtitle="Pick date, slot, available table, seats, and player details."
        maxWidthClass="max-w-3xl"
      >
        <div className="space-y-4">
          {hold && (
            <div
              className="rounded-[var(--radius-md)] bg-[var(--color-warning-soft)] px-3 py-2 text-sm"
              role="status"
            >
              <SeatHoldMessage
                playerName={hold.playerName}
                seatCount={hold.positions.length}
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
            disabled={!!hold || busy}
            className="m-0 min-w-0 space-y-4 border-0 p-0"
          >
            {/* 3. Player / Customer */}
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
            </div>

            {/* 2. Schedule & Table */}
            <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-muted)]/40 p-3.5">
              <p className="typo-label text-[var(--color-primary)]">
                2. Schedule & Table
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormField label="Booking Date">
                  <DateTimeButton
                    mode="date"
                    value={workspace.date}
                    onChange={setDate}
                    className="w-full justify-between"
                  />
                </FormField>
                <FormField label="3-Hour Slot">
                  <Dropdown
                    fullWidth
                    value={workspace.selectedSlotId}
                    onChange={setSlotId}
                    options={slots.map((s) => ({
                      label: `${s.start} – ${s.end}`,
                      value: s.id,
                    }))}
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormField label="Book Table">
                  <Dropdown
                    fullWidth
                    value={flow}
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
                      { label: 'Private Table (All 4)', value: 'private' },
                    ]}
                  />
                </FormField>

                <FormField label="Available Table">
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
                        label: `${t.name} (${free}/${t.seats.length} free${isVip ? ' • VIP' : ''})`,
                        value: t.id,
                        description: t.areaName,
                      };
                    })}
                  />
                </FormField>
              </div>
            </div>

            {/* Current Table & Seated Players */}
            {activeTable && (
              <div className="space-y-2.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-muted)]/40 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="typo-label text-[var(--color-primary)]">
                    Current Table & Seated Players
                  </p>
                  <span className="typo-caption">
                    {activeTable.name} ({activeTable.areaName})
                  </span>
                </div>

                <div className="typo-caption grid grid-cols-1 gap-2 rounded-[var(--radius-sm)] bg-[var(--bg-surface)] px-3 py-2 sm:grid-cols-2">
                  <div>
                    <span className="text-[var(--text-muted)]">
                      Table Format & Difficulty:{' '}
                    </span>
                    <span className="font-semibold text-[var(--text-primary)]">
                      {hostedSession
                        ? `${hostedFormatName} • ${hostedLevelName}`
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
                    <div className="space-y-1">
                      {seatedPlayers.map((seat) => {
                        const seatWind =
                          'position' in seat ? seat.position : seat.wind;
                        const seatSkill =
                          ('playerSkillLevelName' in seat
                            ? seat.playerSkillLevelName
                            : seat.playerSkill) ?? hostedLevelName;
                        return (
                          <div
                            key={'id' in seat ? seat.id : seatWind}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1.5 text-[var(--text-primary)]"
                          >
                            <span className="font-medium">
                              {seatWind[0]}:{' '}
                              {seat.playerName ??
                                (seat.status === 'held'
                                  ? 'Held'
                                  : seat.status === 'blocked'
                                    ? 'Blocked'
                                    : 'Booked')}
                            </span>
                            <span className="typo-caption text-[var(--text-secondary)]">
                              {hostedFormatName ?? '—'} • {seatSkill ?? '—'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-[var(--text-secondary)]">
                      No players seated yet
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* 3. Game & Seats */}
            <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-muted)]/40 p-3.5">
              <p className="typo-label text-[var(--color-primary)]">
                3. Seats, Format & Difficulty
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <FormField label="No. of Seats">
                  <Input
                    type="number"
                    min={1}
                    max={Math.max(1, freeCount)}
                    disabled={flow === 'private' || !activeTable}
                    value={
                      hold
                        ? hold.positions.length
                        : !activeTable
                          ? ''
                          : flow === 'private'
                            ? freeCount
                            : seatCount
                    }
                    onChange={(e) => {
                      const raw = e.target.value;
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
              {customerDifferences.length > 0 && (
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
          </fieldset>

          {/* 4. Payment Option */}
          <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-muted)]/40 p-3.5">
            <p className="typo-label text-[var(--color-primary)]">
              4. Payment Option
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <FormField label="Payment Mode">
                <Dropdown
                  fullWidth
                  value={paymentMode}
                  onChange={(v) => setPaymentMode(v as 'pay_now' | 'pay_later')}
                  options={[
                    { label: 'Pay Now (Staff Verified)', value: 'pay_now' },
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

              {paymentMode === 'pay_now' && (
                <div className="sm:col-span-2">
                  <PaymentPartsEditor
                    totalInr={
                      (hold?.amountMinorUnits ??
                        quote.currentData?.amountMinorUnits ??
                        0) / 100
                    }
                    parts={paymentParts}
                    onChange={setPaymentParts}
                    disabled={busy}
                  />
                </div>
              )}
            </div>
          </div>

          {customerDifferences.length > 0 && (
            <label className="flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-md)] border border-[var(--color-warning)]/40 bg-[var(--color-warning-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={agreedToMismatch}
                onChange={(e) =>
                  setMismatchAgreedKey(
                    e.target.checked ? currentMismatchKey : null,
                  )
                }
                className="h-3.5 w-3.5 rounded border-[var(--border-strong)] accent-[var(--color-primary)]"
              />
              <span>
                Customer agreed to play on {hostedFormatName} ({hostedLevelName})
                before confirming
              </span>
            </label>
          )}

          {/* Summary & Actions */}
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
                    {quote.currentData
                      ? formatPrice(quote.currentData.amountMinorUnits)
                      : quote.isError
                        ? 'Price unavailable'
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
        </div>
      </Modal>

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
