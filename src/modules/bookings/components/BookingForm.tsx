import { TaxBreakdown } from '@/modules/taxes/TaxBreakdown';
import { formatPrice } from '@/lib/formatPrice';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Button, FormField, Input, Modal, PhoneInput } from '@/components';
import { customersApi } from '@/modules/customers/api/customersApi';
import { useSubmissionKey } from '@/lib/http/submissionKey';
import type { StoreScope } from '@/modules/session/tenantApi';
import {
  bookingsApi,
  paymentMethods,
  type TableAvailability,
  type Wind,
} from '../api/bookingsApi';

export function BookingForm({
  scope,
  date,
  slotId,
  table,
  close,
}: {
  scope: StoreScope;
  date: string;
  slotId: string;
  table: TableAvailability;
  close: () => void;
}) {
  const joinId =
    table.session?.bookingMode === 'open' ? table.session.bookingId : null;
  const [mode, setMode] = useState<'private' | 'host'>('private');
  const bookingMode = joinId ? 'join' : mode;
  const [phone, setPhone] = useState('');
  const [lookupInput, setLookupInput] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [seats, setSeats] = useState<Wind[]>([]);
  const [paymentMode, setPaymentMode] = useState('pay_later');
  const [hold, setHold] = useState(false);
  const customers = customersApi.useCustomersQuery(
    { ...scope, phone, page: 1 },
    { skip: !phone },
  );
  const formats = bookingsApi.useOptionsQuery(
    { ...scope, name: 'game-formats' },
    { skip: !!joinId },
  );
  const levels = bookingsApi.useOptionsQuery(
    { ...scope, name: 'skill-levels' },
    { skip: !!joinId },
  );
  const [createCustomer, customerSaving] =
    customersApi.useCreateCustomerMutation();
  const [quickAdd, setQuickAdd] = useState(false);
  const customerKey = useSubmissionKey();
  const free = table.seats.filter(({ status }) => status === 'free');
  const selectedSeats = seats.filter((seat) =>
    free.some(({ position }) => position === seat),
  );
  const quote = bookingsApi.useQuoteQuery(
    {
      ...scope,
      date,
      slotId,
      tableId: table.id,
      bookingMode,
      seatCount: bookingMode === 'private' ? undefined : selectedSeats.length,
    },
    { skip: bookingMode !== 'private' && !selectedSeats.length },
  );
  const [submit, saving] = bookingsApi.useChangeBookingMutation();
  const key = useSubmissionKey();
  const report = (error: { message?: string }) =>
    toast.error(error.message ?? 'Request failed');
  const canSubmit =
    quote.currentData &&
    !quote.isFetching &&
    !quote.isError &&
    !!customerId &&
    (bookingMode === 'private' || selectedSeats.length > 0) &&
    (joinId || table.status === 'available');

  return (
    <Modal
      open
      onClose={close}
      title={joinId ? `Join ${table.name}` : `Book ${table.name}`}
    >
      <form
        className="mb-4 flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setCustomerId('');
          setQuickAdd(false);
          setPhone(lookupInput.trim());
        }}
      >
        <FormField label="Find customer by phone">
          <PhoneInput value={lookupInput} onChange={setLookupInput} />
        </FormField>
        <Button type="submit" size="sm">
          Find
        </Button>
      </form>
      {customers.isError && (
        <p role="alert">{(customers.error as { message?: string }).message}</p>
      )}
      {customers.isFetching && <p role="status">Looking up customer…</p>}
      {customers.currentData?.items.length === 0 && !quickAdd && (
        <Button size="sm" variant="secondary" onClick={() => setQuickAdd(true)}>
          Quick-add customer
        </Button>
      )}
      {quickAdd && (
        <form
          className="mb-4 space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (customerSaving.isLoading) return;
            const displayName = String(
              new FormData(event.currentTarget).get('displayName'),
            ).trim();
            const data = { displayName, phone };
            void createCustomer({ scope, data, key: customerKey.for(data) })
              .unwrap()
              .then(({ id }) => {
                setCustomerId(id);
                setQuickAdd(false);
                customerKey.clear();
              })
              .catch(report);
          }}
        >
          <FormField label="Customer name" required>
            <Input name="displayName" required maxLength={120} />
          </FormField>
          <Button size="sm" type="submit" disabled={customerSaving.isLoading}>
            Save customer
          </Button>
        </form>
      )}
      <label className="mb-4 block typo-label">
        Customer{' '}
        <select
          value={customerId}
          onChange={(event) => setCustomerId(event.target.value)}
        >
          <option value="">Select a customer</option>
          {customerId &&
            !customers.currentData?.items.some(
              ({ id }) => id === customerId,
            ) && <option value={customerId}>New customer</option>}
          {customers.currentData?.items.map(({ id, displayName }) => (
            <option key={id} value={id}>
              {displayName}
            </option>
          ))}
        </select>
      </label>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!canSubmit || saving.isLoading) return;
          const form = new FormData(event.currentTarget);
          const method = form.get('method');
          const reference = String(form.get('reference') ?? '').trim();
          const notes = String(form.get('notes') ?? '').trim();
          const data = {
            customerProfileId: customerId,
            ...(notes && { notes }),
            ...(bookingMode !== 'private'
              ? { seatPositions: selectedSeats }
              : {}),
            ...(!joinId
              ? {
                  date,
                  slotId,
                  tableId: table.id,
                  bookingFlow: mode,
                  gameFormatId: form.get('format'),
                  skillLevelId: form.get('level'),
                }
              : {}),
            ...(hold
              ? { hold: true }
              : {
                  paymentMode,
                  ...(paymentMode === 'pay_now'
                    ? {
                        paymentMethod: method,
                        ...(reference ? { paymentRef: reference } : {}),
                      }
                    : {}),
                }),
          };
          const action = joinId ? ('join' as const) : undefined;
          void submit({
            scope,
            data,
            id: joinId ?? undefined,
            action,
            key: key.for({ joinId, data }),
          })
            .unwrap()
            .then((booking) => {
              toast.success(
                booking.status === 'held' ? 'Seats held' : 'Booking confirmed',
              );
              close();
            })
            .catch(report);
        }}
      >
        {!joinId && (
          <>
            <label className="block typo-label">
              Mode{' '}
              <select
                value={mode}
                onChange={(event) =>
                  setMode(event.target.value === 'host' ? 'host' : 'private')
                }
              >
                <option value="private">Private table</option>
                {table.isShareable && (
                  <option value="host">Host open table</option>
                )}
              </select>
            </label>
            <label className="block typo-label">
              Game format{' '}
              <select name="format" required>
                <option value="">Select format</option>
                {formats.currentData?.items.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block typo-label">
              Skill level{' '}
              <select name="level" required>
                <option value="">Select skill level</option>
                {levels.currentData?.items.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        {joinId && (
          <p className="typo-caption">
            This booking inherits the open session’s format and skill level.
          </p>
        )}
        {bookingMode !== 'private' && (
          <fieldset className="flex gap-3 flex-wrap">
            <legend>Free Wind seats</legend>
            {free.map(({ position }) => (
              <label key={position}>
                <input
                  type="checkbox"
                  checked={selectedSeats.includes(position)}
                  onChange={(event) =>
                    setSeats(
                      event.target.checked
                        ? [...selectedSeats, position]
                        : selectedSeats.filter((seat) => seat !== position),
                    )
                  }
                />{' '}
                {position}
              </label>
            ))}
          </fieldset>
        )}
        {quote.isError && (
          <p role="alert">{(quote.error as { message?: string }).message}</p>
        )}
        {quote.currentData && (
          quote.currentData.taxBreakdown?.length
            ? <TaxBreakdown totals={quote.currentData} />
            : <p className="typo-label">Quote {formatPrice(quote.currentData.amountMinorUnits)}</p>
        )}
        <label className="block">
          <input
            type="checkbox"
            checked={hold}
            onChange={(event) => setHold(event.target.checked)}
          />{' '}
          Hold seats for later confirmation
        </label>
        {!hold && (
          <label className="block typo-label">
            Payment{' '}
            <select
              value={paymentMode}
              onChange={(event) => setPaymentMode(event.target.value)}
            >
              <option value="pay_later">Pay later</option>
              <option value="pay_now">Pay now</option>
            </select>
          </label>
        )}
        {!hold && paymentMode === 'pay_now' && (
          <>
            <label className="block typo-label">
              Method{' '}
              <select name="method">
                {paymentMethods.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <FormField label="Payment reference">
              <Input name="reference" maxLength={80} />
            </FormField>
          </>
        )}
        <label className="block space-y-1.5">
          <span className="typo-label">Notes (optional)</span>
          <textarea name="notes" maxLength={1000} rows={2}
            className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-2.5 text-sm" />
        </label>
        <Button type="submit" disabled={!canSubmit || saving.isLoading}>
          {hold ? 'Hold seats' : 'Confirm booking'}
        </Button>
      </form>
    </Modal>
  );
}
