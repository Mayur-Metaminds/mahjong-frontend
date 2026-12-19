import { useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  Badge,
  Button,
  Dropdown,
  FormField,
  Input,
  Modal,
  PhoneInput,
  isValidTenDigitPhone,
} from '@/components';
import { CustomerPhoneAutocomplete } from '@/components/forms/CustomerPhoneAutocomplete';
import { useSubmissionKey } from '@/lib/http/submissionKey';
import { customersApi } from '@/modules/customers/api/customersApi';
import { bookingsApi } from '@/modules/bookings/api/bookingsApi';
import type { FoodPaymentStatus } from '@/utils/data/food/foodData';
import { toFoodMenuItem } from '@/utils/data/food/foodData';
import {
  foodApi,
  type FoodOrderAddOn,
  type FoodOrderInput,
} from '../api/foodApi';
import { useFoodScope } from '../hooks/useFoodScope';
import {
  createDefaultPaymentParts,
  PaymentPartsEditor,
  validateAndBuildPayments,
  type PaymentPartDraft,
} from '@/components/payments/PaymentPartsEditor';

interface FoodOrderPosModalProps {
  open: boolean;
  onClose: () => void;
  defaultTableId?: string;
  date?: string;
  slotId?: string;
}

type TableBookingContact = {
  bookingId: string;
  playerName: string;
  customerName: string;
  customerPhone: string;
  customerProfileId: string | null;
};

type FoodCartLine = {
  id: string;
  menuItemId: string;
  name: string;
  basePriceMinorUnits: number;
  quantity: number;
  addOns: FoodOrderAddOn[];
};

type FoodCartLineWithTotals = FoodCartLine & {
  unitPriceMinorUnits: number;
  lineTotalMinorUnits: number;
};

export function FoodOrderPosModal(props: FoodOrderPosModalProps) {
  const access = useFoodScope();

  if (!props.open) return null;

  const { sessionId, organizationId, storeId } = access.scope;

  return (
    <FoodOrderForm
      key={JSON.stringify([sessionId, organizationId, storeId])}
      {...props}
      access={access}
    />
  );
}

function FoodOrderForm({
  open,
  onClose,
  defaultTableId,
  date,
  slotId,
  access,
}: FoodOrderPosModalProps & {
  access: ReturnType<typeof useFoodScope>;
}) {
  const { scope, ready, allows } = access;

  const canCreate = ready && allows('create', 'FoodOrder');
  const canRecord = ready && allows('recordPayment', 'Payment');

  const catalog = foodApi.useFoodMenuQuery(
    { ...scope, availableOnly: true },
    { skip: !canCreate },
  );

  const categories = foodApi.useFoodCategoriesQuery(
    { ...scope, activeOnly: true },
    { skip: !canCreate },
  );

  const activeCategories = categories.currentData ?? [];

  const menuItems = useMemo(
    () => (catalog.currentData ?? []).map(toFoodMenuItem),
    [catalog.currentData],
  );

  const tablesQuery = foodApi.useFoodOrderTablesQuery(scope, {
    skip: !canCreate,
  });

  const [createOrder, ordering] = foodApi.useCreateFoodOrderMutation();
  const orderKey = useSubmissionKey();
  const customerKey = useSubmissionKey();

  const [lookup, lookingUp] = customersApi.useLazyCustomersQuery();
  const [createCustomer, creating] = customersApi.useCreateCustomerMutation();
  const [getBooking] = bookingsApi.useLazyBookingQuery();

  const lookupVersion = useRef(0);

  const tableOptions = [
    ...(tablesQuery.currentData ?? []).map((table) => ({
      label: table.name,
      value: table.id,
    })),
    { label: 'Counter / Walk-in', value: 'counter' },
  ];

  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [cartLines, setCartLines] = useState<FoodCartLine[]>([]);
  const [expandedAddOns, setExpandedAddOns] = useState<string | null>(null);

  const [tableId, setTableId] = useState(defaultTableId || 'counter');

  const [customerName, setCustomerName] = useState('');
  const [customerProfileId, setCustomerProfileId] = useState<string>();
  const [customerPhone, setCustomerPhone] = useState('');

  const [paymentChoice, setPaymentStatus] =
    useState<FoodPaymentStatus>('Paid');
  const paymentStatus = canRecord ? paymentChoice : 'To Be Paid';

  const [paymentParts, setPaymentParts] = useState<PaymentPartDraft[]>(
    () => createDefaultPaymentParts('Cash'),
  );

  const [customerPopupOpen, setCustomerPopupOpen] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustEmail, setNewCustEmail] = useState('');

  const [tableContacts, setTableContacts] = useState<TableBookingContact[]>([]);
  const [selectedContact, setSelectedContact] = useState('');
  const [contactsLoading, setContactsLoading] = useState(false);

  const tableBookingsQuery = bookingsApi.useTableSlotBookingsQuery(
    {
      ...scope,
      tableId,
      date: date ?? '',
      slotId: slotId ?? '',
    },
    {
      skip:
        !canCreate ||
        !open ||
        tableId === 'counter' ||
        !date ||
        !slotId,
    },
  );

  const dietaryTagLabels: Record<string, string> = {
    VEGETARIAN: 'Vegetarian',
    CONTAINS_EGG: 'Contains egg',
    MEAT_POULTRY: 'Meat / poultry',
    JAIN_FRIENDLY: 'Jain-friendly',
  };

  // Load full booking details and collect the contact numbers for this table slot.
  useEffect(() => {
    let cancelled = false;

    const loadTableContacts = async () => {
      setTableContacts([]);
      setSelectedContact('');

      if (
        !open ||
        !canCreate ||
        tableId === 'counter' ||
        !date ||
        !slotId
      ) {
        setContactsLoading(false);
        return;
      }

      const bookings = tableBookingsQuery.currentData?.bookings;

      if (!bookings) {
        setContactsLoading(tableBookingsQuery.isFetching);
        return;
      }

      if (bookings.length === 0) {
        setContactsLoading(false);
        return;
      }

      setContactsLoading(true);

      try {
        const results = await Promise.all(
          bookings.map(async (item) => {
            const booking = await getBooking({
              ...scope,
              bookingId: item.bookingId,
            }).unwrap();

            if (!booking.customerPhone) return null;

            return {
              bookingId: booking.id,
              playerName: item.playerName,
              customerName: booking.customerName,
              customerPhone: booking.customerPhone,
              customerProfileId: booking.customerProfileId,
            };
          }),
        );

        if (!cancelled) {
          setTableContacts(
            results.filter(
              (contact): contact is TableBookingContact => contact !== null,
            ),
          );
        }
      } catch (error) {
        if (!cancelled) {
          console.error('Unable to load table booking contacts:', error);
          toast.error('Could not load table booking contacts');
        }
      } finally {
        if (!cancelled) setContactsLoading(false);
      }
    };

    void loadTableContacts();

    return () => {
      cancelled = true;
    };
  }, [
    open,
    canCreate,
    tableId,
    date,
    slotId,
    tableBookingsQuery.currentData,
    tableBookingsQuery.isFetching,
    getBooking,
  ]);

  const filteredMenu = useMemo(() => {
    const query = search.trim().toLowerCase();

    return menuItems.filter((item) => {
      if (category !== 'All' && item.categoryId !== category) return false;
      if (!query) return true;

      return (
        item.name.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query)
      );
    });
  }, [menuItems, category, search]);

  const cartItems = useMemo<FoodCartLineWithTotals[]>(
    () =>
      cartLines.map((line) => {
        const addOnTotalMinorUnits = line.addOns.reduce(
          (sum, addOn) => sum + addOn.priceMinorUnits,
          0,
        );
        const unitPriceMinorUnits =
          line.basePriceMinorUnits + addOnTotalMinorUnits;

        return {
          ...line,
          unitPriceMinorUnits,
          lineTotalMinorUnits: unitPriceMinorUnits * line.quantity,
        };
      }),
    [cartLines],
  );

  const grandTotalMinorUnits = cartItems.reduce(
    (sum, item) => sum + item.lineTotalMinorUnits,
    0,
  );
  const grandTotal = grandTotalMinorUnits / 100;

  const availableMenuIds = useMemo(
    () => new Set(menuItems.map((item) => item.id)),
    [menuItems],
  );
  const hasUnavailableItems = cartLines.some(
    (line) => !availableMenuIds.has(line.menuItemId),
  );

  const addMenuItemToCart = (item: (typeof menuItems)[number]) => {
    const existing = cartLines.find((line) => line.menuItemId === item.id);

    if (existing && existing.quantity >= 100) {
      toast.error('Maximum quantity is 100');
      return;
    }

    if (!existing && cartLines.length >= 40) {
      toast.error('Maximum 40 order lines allowed');
      return;
    }

    setCartLines((previous) => {
      const current = previous.find((line) => line.menuItemId === item.id);

      if (current) {
        return previous.map((line) =>
          line.id === current.id
            ? { ...line, quantity: Math.min(100, line.quantity + 1) }
            : line,
        );
      }

      return [
        ...previous,
        {
          id: crypto.randomUUID(),
          menuItemId: item.id,
          name: item.name,
          basePriceMinorUnits: item.amountMinorUnits,
          quantity: 1,
          addOns: [],
        },
      ];
    });
  };

  const setLineQty = (lineId: string, delta: number) => {
    setCartLines((previous) =>
      previous.flatMap((line) => {
        if (line.id !== lineId) return [line];
        const nextQuantity = Math.min(100, Math.max(0, line.quantity + delta));
        return nextQuantity === 0 ? [] : [{ ...line, quantity: nextQuantity }];
      }),
    );
  };

  const addAddOnToLine = (
    lineId: string,
    name: string,
    priceMinorUnits: number,
  ) => {
    const line = cartLines.find((item) => item.id === lineId);

    if (!line) return;
    if (line.addOns.length >= 10) {
      toast.error('Maximum 10 add-ons per menu item');
      return;
    }

    setCartLines((previous) =>
      previous.map((item) =>
        item.id === lineId
          ? {
              ...item,
              addOns: [...item.addOns, { name, priceMinorUnits }],
            }
          : item,
      ),
    );
  };

  const removeAddOnFromLine = (lineId: string, addOnIndex: number) => {
    setCartLines((previous) =>
      previous.map((line) =>
        line.id === lineId
          ? {
              ...line,
              addOns: line.addOns.filter((_, index) => index !== addOnIndex),
            }
          : line,
      ),
    );
  };

  const openQuickCustomerPopup = (prefillPhone = customerPhone) => {
    setNewCustPhone(prefillPhone);
    setNewCustName(customerName);
    setNewCustEmail('');
    setCustomerPopupOpen(true);
  };

  const handlePhoneLookup = async (targetPhone = customerPhone) => {
    if (!ready || !allows('read', 'CustomerProfile')) return;

    const entered = targetPhone.trim();

    if (!entered) {
      openQuickCustomerPopup('');
      return;
    }

    if (!isValidTenDigitPhone(entered)) {
      toast.error('Enter a valid country code and 10-digit phone number');
      return;
    }

    const version = ++lookupVersion.current;

    try {
      const { items } = await lookup({
        ...scope,
        phone: entered,
        page: 1,
      }).unwrap();

      if (version !== lookupVersion.current) return;

      const found = items[0];

      if (!found) {
        openQuickCustomerPopup(entered);
        return;
      }

      setCustomerProfileId(found.id);
      setCustomerName(found.displayName);
      setCustomerPhone(found.phone);
      toast.success('Customer matched');
    } catch (error) {
      toast.error((error as { message?: string }).message ?? 'Lookup failed');
    }
  };

  const handleSaveQuickCustomer = async () => {
    if (
      !ready ||
      !allows('create', 'CustomerProfile') ||
      creating.isLoading
    ) {
      return;
    }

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
    };

    try {
      const created = await createCustomer({
        scope,
        data,
        key: customerKey.for(data),
      }).unwrap();

      ++lookupVersion.current;
      setCustomerProfileId(created.id);
      setCustomerName(created.displayName);
      setCustomerPhone(created.phone);
      setCustomerPopupOpen(false);
      customerKey.clear();
      toast.success('Customer added');
    } catch (error) {
      toast.error(
        (error as { message?: string }).message ?? 'Could not save customer',
      );
    }
  };

  const handleTableChange = (value: string) => {
    setTableId(value);
    setTableContacts([]);
    setSelectedContact('');
    setCustomerProfileId(undefined);
    setCustomerName('');
    setCustomerPhone('');
    ++lookupVersion.current;
  };

  const handleContactChange = (bookingId: string) => {
    setSelectedContact(bookingId);

    const contact = tableContacts.find((item) => item.bookingId === bookingId);
    if (!contact) return;

    ++lookupVersion.current;
    setCustomerName(contact.customerName);
    setCustomerPhone(contact.customerPhone);
    setCustomerProfileId(contact.customerProfileId ?? undefined);
    toast.success('Booking contact selected');
  };

  const resetAndClose = () => {
    if (!ordering.isLoading && !creating.isLoading) onClose();
  };

  const handlePlaceOrder = async () => {
    if (
      !canCreate ||
      ordering.isLoading ||
      cartItems.length === 0 ||
      hasUnavailableItems
    ) {
      return;
    }

    if (!tableOptions.some(({ value }) => value === tableId)) {
      toast.error('Select a table or Counter / Walk-in');
      return;
    }

    if (customerPhone && !isValidTenDigitPhone(customerPhone)) {
      toast.error('Enter a valid phone number or leave it blank');
      return;
    }

    let paymentPayload: Partial<
      Pick<FoodOrderInput, 'paymentMethod' | 'paymentRef' | 'payments'>
    > = {};

    if (paymentStatus === 'Paid') {
      const validated = validateAndBuildPayments(
        paymentParts,
        grandTotalMinorUnits,
      );

      if (!validated.ok) {
        toast.error(validated.error);
        return;
      }

      paymentPayload = validated.data;
    }

    const data: FoodOrderInput = {
      tableId: tableId === 'counter' ? undefined : tableId,
      customerProfileId,
      customerName: customerName.trim() || undefined,
      customerPhone: customerPhone || undefined,
      items: cartItems.map(({ menuItemId, quantity, addOns }) => ({
        menuItemId,
        quantity,
        addOns,
      })),
      paymentStatus: paymentStatus === 'Paid' ? 'paid' : 'to_be_paid',
      ...paymentPayload,
    };

    try {
      const order = await createOrder({
        scope,
        data,
        key: orderKey.for({ scope, data }),
      }).unwrap();

      toast.success(
        `Food order ${order.orderRef} placed • ₹${
          order.totalAmountMinorUnits / 100
        }`,
      );
      orderKey.clear();
      onClose();
    } catch (error) {
      toast.error(
        (error as { message?: string }).message ?? 'Could not place order',
      );
    }
  };

  return (
    <>
      <Modal
        open={open}
        onClose={resetAndClose}
        title="New Food Order"
        subtitle="Select menu items and assign a table (for reference only)."
        maxWidthClass="max-w-5xl"
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left pane: Menu */}
          <div className="space-y-3 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-44 flex-1">
                <Input
                  type="text"
                  leftIcon={<Search className="h-3.5 w-3.5" />}
                  placeholder="Search food or drinks..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[{ id: 'All', name: 'All' }, ...activeCategories].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`cursor-pointer rounded-[var(--radius-md)] border px-2.5 py-1 text-xs font-medium transition-colors ${
                    category === cat.id
                      ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                      : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            <div className="grid max-h-[55vh] grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
              {!filteredMenu.length && (
                <p className="typo-caption col-span-full">
                  {!canCreate
                    ? 'Food ordering is unavailable for this store or account.'
                    : catalog.isError
                      ? 'Could not load the menu.'
                      : catalog.isFetching
                        ? 'Loading menu…'
                        : 'No available items found.'}
                </p>
              )}

              {filteredMenu.map((item) => {
                const cartLine = cartLines.find(
                  (line) => line.menuItemId === item.id,
                );
                const quantity = cartLine?.quantity ?? 0;

                return (
                  <div
                    key={item.id}
                    className={`flex flex-col justify-between rounded-[var(--radius-md)] border p-3 transition-colors ${
                      quantity > 0
                        ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)]/25'
                        : 'border-[var(--border-default)] bg-[var(--bg-surface)]'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold text-[var(--text-primary)]">
                          {item.name}
                        </p>
                        <div className="shrink-0 [&_*]:whitespace-nowrap">
                          <Badge tone="neutral">{item.category}</Badge>
                        </div>
                      </div>

                      {item.dietaryTags.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {item.dietaryTags.map((tag) => (
                            <Badge key={tag} tone="neutral">
                              {dietaryTagLabels[tag] ?? tag}
                            </Badge>
                          ))}
                        </div>
                      )}

                      {item.description && (
                        <p className="typo-caption mt-1 line-clamp-2">
                          {item.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <span className="typo-mono text-xs font-semibold text-[var(--color-primary)]">
                        ₹{item.amountInr}
                      </span>

                      {quantity === 0 ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => addMenuItemToCart(item)}
                        >
                          <Plus className="h-3 w-3" />
                          Add
                        </Button>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              if (cartLine) setLineQty(cartLine.id, -1);
                            }}
                          >
                            <Minus className="h-3 w-3" />
                          </Button>

                          <span className="w-5 text-center typo-mono text-xs font-semibold">
                            {quantity}
                          </span>

                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => addMenuItemToCart(item)}
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {filteredMenu.length === 0 && menuItems.length > 0 && (
                <p className="typo-caption col-span-full py-6 text-center">
                  No available items match your filter.
                </p>
              )}
            </div>
          </div>

          {/* Right pane: Cart and checkout */}
          <div className="flex flex-col justify-between space-y-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-muted)]/35 p-3.5 lg:col-span-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <ShoppingBag className="h-4 w-4 text-[var(--icon-accent)]" />
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    Cart ({cartItems.reduce((sum, item) => sum + item.quantity, 0)} items)
                  </span>
                </div>

                {cartItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCartLines([]);
                      setExpandedAddOns(null);
                    }}
                    className="cursor-pointer text-xs text-[var(--color-danger)] hover:underline"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="max-h-64 space-y-2 overflow-y-auto rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-2.5">
                {cartItems.length === 0 ? (
                  <p className="typo-caption py-3 text-center">
                    Select items from the menu to add to cart.
                  </p>
                ) : (
                  cartItems.map((item) => {
                    const isAddOnsExpanded = expandedAddOns === item.menuItemId;

                    return (
                      <div
                        key={item.id}
                        className="rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-2.5 text-xs"
                      >
                        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                          <div className="min-w-0">
                            <p className="truncate font-medium">{item.name}</p>
                            <p className="typo-caption">
                              {item.quantity} × ₹{item.unitPriceMinorUnits / 100}
                              {item.addOns.length > 0 && (
  <div className="mt-1 space-y-0.5">
    {item.addOns.map((addOn, index) => (
      <p
        key={`${item.id}-addon-info-${index}`}
        className="typo-caption text-[var(--text-secondary)]"
      >
        Dip: {addOn.name} (+₹{(addOn.priceMinorUnits / 100).toFixed(2)})
      </p>
    ))}
  </div>
)}
                            </p>
                            <div className="mt-1.5 flex items-center gap-1.5">
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                onClick={() => setLineQty(item.id, -1)}
                              >
                                <Minus className="h-3 w-3" />
                              </Button>
                              <span className="w-5 text-center typo-mono text-xs font-semibold">
                                {item.quantity}
                              </span>
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                onClick={() => setLineQty(item.id, 1)}
                              >
                                <Plus className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>

                          <div className="flex min-w-[112px] flex-col items-end gap-2">
                            <div className="flex items-center gap-1.5">
                              <span className="typo-mono font-semibold">
                                ₹{item.lineTotalMinorUnits / 100}
                              </span>
                              <button
                                type="button"
                                onClick={() => setLineQty(item.id, -item.quantity)}
                                className="cursor-pointer text-[var(--text-muted)] hover:text-[var(--color-danger)]"
                                title="Remove item"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedAddOns((current) =>
                                  current === item.menuItemId ? null : item.menuItemId,
                                )
                              }
                              className="cursor-pointer rounded border border-[var(--border-default)] px-2 py-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            >
                              {isAddOnsExpanded
                                ? 'Hide add-ons'
                                : `Add-ons${item.addOns.length ? ` (${item.addOns.length})` : ''}`}
                            </button>
                          </div>
                        </div>

                        {isAddOnsExpanded && (
                          <div className="mt-2 ml-auto w-full max-w-[360px] space-y-2 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-muted)]/40 p-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-semibold">Add-ons</p>
                              <span className="typo-caption">
                                {item.addOns.length}/10
                              </span>
                            </div>
                            <p className="typo-caption">
                              Each add-on is charged per unit.
                            </p>

                            {item.addOns.length > 0 && (
                              <div className="space-y-1">
                                {item.addOns.map((addOn, index) => (
                                  <div
                                    key={`${item.id}-addon-${index}`}
                                    className="flex items-center justify-between gap-2 text-xs"
                                  >
                                    <span className="min-w-0 flex-1 truncate">
                                      {addOn.name} · ₹{addOn.priceMinorUnits / 100}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => removeAddOnFromLine(item.id, index)}
                                      className="cursor-pointer text-[var(--text-muted)] hover:text-[var(--color-danger)]"
                                      title="Remove add-on"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}

                            {item.addOns.length < 10 ? (
                              <InlineAddOnInput
                                onAdd={(name, priceMinorUnits) =>
                                  addAddOnToLine(item.id, name, priceMinorUnits)
                                }
                              />
                            ) : (
                              <p className="typo-caption">Maximum 10 add-ons reached.</p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Table selection */}
              <FormField label="Table (For Reference)">
                <Dropdown
                  fullWidth
                  searchable
                  value={tableId}
                  onChange={handleTableChange}
                  options={tableOptions}
                />
              </FormField>

              {/* Booking contact selection */}
              {tableId !== 'counter' && (
                <FormField label="Select Booking Contact">
                  {contactsLoading ? (
                    <p className="typo-caption">Loading table contacts...</p>
                  ) : tableBookingsQuery.isError ? (
                    <p className="typo-caption text-[var(--color-danger)]">
                      Could not load table bookings.
                    </p>
                  ) : tableContacts.length > 0 ? (
                    <Dropdown
                      fullWidth
                      searchable
                      value={selectedContact}
                      onChange={handleContactChange}
                      options={tableContacts.map((contact) => ({
                        label: `${contact.playerName} - ${contact.customerPhone}`,
                        value: contact.bookingId,
                      }))}
                    />
                  ) : (
                    <p className="typo-caption">
                      No booking contact numbers available for this table.
                    </p>
                  )}
                </FormField>
              )}

              <div className="space-y-2.5">
                <FormField label="Phone (Optional)">
                  <div className="flex min-w-0 items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <CustomerPhoneAutocomplete
                        scope={scope}
                        ready={ready}
                        value={customerPhone}
                        selectedCustomerId={customerProfileId}
                        onChange={(next) => {
                          ++lookupVersion.current;
                          setCustomerProfileId(undefined);
                          setCustomerPhone(next);
                          if (isValidTenDigitPhone(next)) {
                            void handlePhoneLookup(next);
                          }
                        }}
                        onSelectCustomer={(found) => {
                          ++lookupVersion.current;
                          setCustomerProfileId(found.id);
                          setCustomerPhone(found.phone);
                          setCustomerName(found.displayName);
                        }}
                      />
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="shrink-0"
                      disabled={
                        !allows('read', 'CustomerProfile') ||
                        !isValidTenDigitPhone(customerPhone) ||
                        lookingUp.isFetching
                      }
                      onClick={() => void handlePhoneLookup()}
                    >
                      Lookup
                    </Button>
                  </div>
                </FormField>

                <FormField label="Customer Name (Optional)">
                  <div className="flex min-w-0 items-center gap-2">
                    <Input
                      type="text"
                      placeholder="Optional name"
                      value={customerName}
                      maxLength={120}
                      onChange={(event) => setCustomerName(event.target.value)}
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="shrink-0"
                      disabled={!allows('create', 'CustomerProfile')}
                      onClick={() => openQuickCustomerPopup(customerPhone)}
                      title="Add new customer"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </FormField>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <FormField label="Payment Status">
                  <Dropdown
                    fullWidth
                    value={paymentStatus}
                    onChange={(value) =>
                      setPaymentStatus(value as FoodPaymentStatus)
                    }
                    options={[
                      ...(canRecord ? [{ label: 'Paid', value: 'Paid' }] : []),
                      { label: 'To Be Paid', value: 'To Be Paid' },
                    ]}
                  />
                </FormField>
              </div>

              {paymentStatus === 'Paid' && (
                <PaymentPartsEditor
                  totalInr={grandTotal}
                  parts={paymentParts}
                  onChange={setPaymentParts}
                  disabled={ordering.isLoading}
                  label="Paid By"
                />
              )}
            </div>

            <div className="space-y-2.5 border-t border-[var(--border-default)] pt-3">
              <div className="flex items-center justify-between text-sm font-semibold">
                <span>Total</span>
                <span className="typo-mono text-[var(--color-primary)]">
                  ₹{grandTotal}
                </span>
              </div>

              {hasUnavailableItems && !catalog.isFetching && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setCartLines((previous) =>
                      previous.filter((line) =>
                        availableMenuIds.has(line.menuItemId),
                      ),
                    );
                    setExpandedAddOns(null);
                  }}
                >
                  Remove unavailable items
                </Button>
              )}

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={resetAndClose}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  disabled={
                    !canCreate ||
                    ordering.isLoading ||
                    hasUnavailableItems ||
                    cartItems.length === 0
                  }
                  onClick={() => void handlePlaceOrder()}
                >
                  Place Order (₹{grandTotal})
                </Button>
              </div>
            </div>
          </div>
        </div>
      </Modal>

      {/* Quick-create customer modal */}
      <Modal
        open={customerPopupOpen}
        onClose={() => setCustomerPopupOpen(false)}
        title="Add Customer Details"
        subtitle="Customer not found — create a quick profile for this order."
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <FormField label="Customer Name" required>
            <Input
              type="text"
              placeholder="Full name"
              value={newCustName}
              onChange={(event) => setNewCustName(event.target.value)}
            />
          </FormField>

          <FormField label="Phone Number" required>
            <PhoneInput value={newCustPhone} onChange={setNewCustPhone} />
          </FormField>

          <FormField label="Email (Optional)">
            <Input
              type="email"
              placeholder="player@example.com"
              value={newCustEmail}
              onChange={(event) => setNewCustEmail(event.target.value)}
            />
          </FormField>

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
              onClick={() => void handleSaveQuickCustomer()}
              disabled={creating.isLoading}
            >
              Save &amp; Use Customer
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}

function InlineAddOnInput({
  onAdd,
}: {
  onAdd: (name: string, priceMinorUnits: number) => void;
}) {
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');

  const handleAdd = () => {
    const trimmedName = name.trim();
    const priceInr = Number(price);

    if (
      !trimmedName ||
      !price.trim() ||
      !Number.isFinite(priceInr) ||
      priceInr < 0
    ) {
      toast.error('Enter a valid add-on name and price');
      return;
    }

    const priceMinorUnits = Math.round(priceInr * 100);
    if (!Number.isSafeInteger(priceMinorUnits)) {
      toast.error('Enter a valid add-on price');
      return;
    }

    onAdd(trimmedName, priceMinorUnits);
    setName('');
    setPrice('');
  };

  return (
    <div className="space-y-2 border-t border-[var(--border-default)] pt-2">
      <div className="grid grid-cols-2 gap-2">
        <FormField label="Add-on name">
          <Input
            type="text"
            placeholder="e.g. Garlic Dip"
            value={name}
            maxLength={100}
            onChange={(event) => setName(event.target.value)}
          />
        </FormField>
        <FormField label="Price (₹)">
          <Input
            type="number"
            placeholder="100"
            value={price}
            onChange={(event) => setPrice(event.target.value)}
          />
        </FormField>
      </div>
      <Button
        type="button"
        size="sm"
        variant="secondary"
        onClick={handleAdd}
      >
        <Plus className="h-3 w-3" />
        Add add-on
      </Button>
    </div>
  );
}
