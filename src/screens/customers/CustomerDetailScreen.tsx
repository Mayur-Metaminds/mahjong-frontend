import { useStorePath } from '@/modules/session/storePath';
import { BillList } from '@/modules/bills/BillList';
import { useStoreFeatures } from '@/modules/session/useStoreFeatures';
import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import {
  Badge,
  Button,
  DataTable,
  PageHeader,
  PageSkeleton,
  Tabs,
  type DataTableColumn,
} from '@/components';
import { formatPrice } from '@/lib/formatPrice';
import type { Page } from '@/lib/http/baseApi';
import { useTenantAccess } from '@/modules/access/hooks/useTenantAccess';
import { bookingsApi, type Booking } from '@/modules/bookings/api/bookingsApi';
import {
  customersApi,
  type Customer,
} from '@/modules/customers/api/customersApi';
import { foodApi, type FoodOrderRecord } from '@/modules/food/api/foodApi';
import { SettleOrderPaymentModal } from '@/modules/food/components/SettleOrderPaymentModal';
import { useFoodOrderPayment } from '@/modules/food/hooks/useFoodOrders';
import type { StoreScope } from '@/modules/session/tenantApi';
import { CustomerMembershipSection } from '@/modules/customers/components/memberships/CustomerMembershipSection';
import { toFoodOrder } from '@/utils/data/food/foodData';

const pageSize = 5;
const dateTime = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

const bookingColumns: DataTableColumn<Booking>[] = [
  {
    key: 'reference',
    header: 'Booking',
    render: (booking) => booking.ref ?? '—',
  },
  {
    key: 'startsAt',
    header: 'Starts',
    render: (booking) => dateTime.format(new Date(booking.startsAt)),
  },
  {
    key: 'status',
    header: 'Status',
    render: (booking) => (
      <Badge>
        <span className="capitalize">
          {booking.status.replace('checked-in', 'checked in')}
        </span>
      </Badge>
    ),
  },
  {
    key: 'total',
    header: 'Total',
    render: (booking) =>
      booking.amountMinorUnits === null
        ? '—'
        : formatPrice(booking.amountMinorUnits),
  },
];

const foodColumns: DataTableColumn<FoodOrderRecord>[] = [
  {
    key: 'reference',
    header: 'Order',
    render: (order) => (
      <div>
        <p>{order.orderRef}</p>
        <p className="typo-caption">{order.tableName}</p>
      </div>
    ),
  },
  {
    key: 'items',
    header: 'Items',
    render: (order) =>
      order.items
        .map((item) => `${item.quantity} × ${item.itemName}`)
        .join(', '),
  },
  {
    key: 'createdAt',
    header: 'Ordered',
    render: (order) => dateTime.format(new Date(order.createdAt)),
  },
  {
    key: 'payment',
    header: 'Payment',
    render: (order) => (
      <Badge tone={order.paymentStatus === 'paid' ? 'success' : 'warning'}>
        {order.paymentStatus === 'paid'
          ? 'Paid'
          : order.paymentStatus === 'partially_paid'
            ? `Partially paid · ${formatPrice(order.paidAmountMinorUnits ?? 0)}`
            : order.paymentStatus === 'refunded'
              ? 'Refunded'
              : 'To be paid'}
      </Badge>
    ),
  },
  {
    key: 'total',
    header: 'Total',
    render: (order) => formatPrice(order.totalAmountMinorUnits),
  },
];

interface HistoryProps<T> {
  title: string;
  columns: DataTableColumn<T>[];
  allowed: boolean;
  result: Page<T> | undefined;
  failed: boolean;
  page: number;
  onPageChange: (page: number) => void;
  onView: (row: T) => void;
}

function CustomerHistory<T extends { id: string }>({
  title,
  columns,
  allowed,
  result,
  failed,
  page,
  onPageChange,
  onView,
}: HistoryProps<T>) {
  return (
    <section className="space-y-2">
      <h2 className="sr-only">{title}</h2>
      {!allowed ? (
        <p className="typo-caption">
          You don’t have permission to view this history.
        </p>
      ) : failed ? (
        <p className="typo-caption" role="alert">
          Could not load {title.toLowerCase()}.
        </p>
      ) : !result ? (
        <p className="typo-caption" role="status">
          Loading {title.toLowerCase()}…
        </p>
      ) : (
        <DataTable
          columns={[
            ...columns,
            {
              key: 'actions',
              header: 'Actions',
              render: (row) => (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={(event) => {
                    event.stopPropagation();
                    onView(row);
                  }}
                >
                  View
                </Button>
              ),
            },
          ]}
          data={result.items}
          rowKey={(row) => row.id}
          onRowClick={onView}
          dense
          emptyTitle={`No ${title.toLowerCase()} found`}
          emptyDescription="No records are linked to this customer at the selected store."
          serverPagination={{
            page,
            totalPages: result.meta.totalPages,
            totalItems: result.meta.total,
            onPageChange,
          }}
        />
      )}
    </section>
  );
}

interface CustomerHistoryTabsProps {
  customer: Customer;
  scope: StoreScope;
  canReadBookings: boolean;
  canReadBills: boolean;
  canReadFoodOrders: boolean;
  canRecordPayment: boolean;
  canReadMemberships: boolean;
  canCreateMembership: boolean;
  canEditMembership: boolean;
}

function CustomerHistoryTabs({
  customer,
  scope,
  canReadBookings,
  canReadBills,
  canReadFoodOrders,
  canRecordPayment,
  canReadMemberships,
  canCreateMembership,
  canEditMembership,
}: CustomerHistoryTabsProps) {
  const navigate = useNavigate();
  const path = useStorePath();
  const [params, setParams] = useSearchParams();
  const [selectedOrderId, setSelectedOrderId] = useState<string>();
  const storeFeatures = useStoreFeatures();
  const foodEnabled = storeFeatures.enabled('food_pos_enabled');
  const membershipsEnabled =
    storeFeatures.enabled('memberships_enabled') && canReadMemberships;
  const tab =
    membershipsEnabled && params.get('tab') === 'membership'
      ? 'membership'
      : canReadBills && params.get('tab') === 'bills'
        ? 'bills'
        : foodEnabled && params.get('tab') === 'food'
          ? 'food'
          : 'bookings';
  const bookingsPage = historyPage(params.get('bookingsPage'));
  const foodOrdersPage = historyPage(params.get('foodPage'));
  const history = { ...scope, customerProfileId: customer.id, limit: pageSize };
  const bookings = bookingsApi.useBookingsQuery(
    { ...history, page: bookingsPage, view: 'table' },
    { skip: tab !== 'bookings' || !canReadBookings },
  );
  const foodOrders = foodApi.useFoodOrdersQuery(
    { ...history, page: foodOrdersPage },
    { skip: !foodEnabled || tab !== 'food' || !canReadFoodOrders },
  );
  const recordPayment = useFoodOrderPayment(
    scope,
    canReadFoodOrders && canRecordPayment,
  );
  const selectedOrder =
    tab === 'food' && selectedOrderId
      ? foodOrders.currentData?.items.find(({ id }) => id === selectedOrderId)
      : undefined;

  function setHistoryPage(name: 'bookingsPage' | 'foodPage', page: number) {
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.set(name, String(page));
        return next;
      },
      { replace: true },
    );
  }

  return (
    <div className="space-y-4">
      <Tabs
        options={[
          { id: 'bookings', label: 'Bookings' },
          ...(canReadBills ? [{ id: 'bills', label: 'Bills' }] as const : []),
          ...(foodEnabled ? [{ id: 'food', label: 'Food Orders' }] as const : []),
          ...(membershipsEnabled
            ? ([{ id: 'membership', label: 'Membership' }] as const)
            : []),
        ]}
        value={tab}
        onChange={(value) => {
          setSelectedOrderId(undefined);
          setParams(
            (previous) => {
              const next = new URLSearchParams(previous);
              next.set('tab', value);
              return next;
            },
            { replace: true },
          );
        }}
      />
      {tab === 'bookings' ? (
        <CustomerHistory
          key="bookings"
          title="Bookings"
          columns={bookingColumns}
          allowed={canReadBookings}
          result={bookings.currentData}
          failed={bookings.isError}
          page={bookingsPage}
          onPageChange={(page) => setHistoryPage('bookingsPage', page)}
          onView={(booking) => navigate(path(`bookings/${booking.id}`))}
        />
      ) : tab === 'bills' ? (
        <BillList scope={scope} customerProfileId={customer.id} />
      ) : tab === 'membership' ? (
        <CustomerMembershipSection
          scope={scope}
          storeId={scope.storeId}
          customer={customer}
          canCreate={canCreateMembership}
          canEdit={canEditMembership}
        />
      ) : (
        <CustomerHistory
          key="food"
          title="Food Orders"
          columns={foodColumns}
          allowed={canReadFoodOrders}
          result={foodOrders.currentData}
          failed={foodOrders.isError}
          page={foodOrdersPage}
          onPageChange={(page) => setHistoryPage('foodPage', page)}
          onView={(order) => setSelectedOrderId(order.id)}
        />
      )}
      {selectedOrder && (
        <SettleOrderPaymentModal
          key={selectedOrder.id}
          order={toFoodOrder(selectedOrder)}
          busy={recordPayment.busy}
          canSettle={recordPayment.canSettle}
          onConfirm={recordPayment.settleOrder}
          onClose={() => setSelectedOrderId(undefined)}
        />
      )}
    </div>
  );
}

function historyPage(value: string | null) {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 && page <= 1_000_000 ? page : 1;
}

export default function CustomerDetailScreen() {
  const navigate = useNavigate();
  const path = useStorePath();
  const { customerId = '' } = useParams<{ customerId: string }>();
  const access = useTenantAccess();
  const scope = { ...access.scope, storeId: access.storeId ?? '' };
  const canReadProfile =
    !!scope.storeId && access.allows('read', 'CustomerProfile', 'store');
  const profile = customersApi.useCustomerQuery(
    { ...scope, customerId },
    { skip: !customerId || !canReadProfile },
  );
  const customer = profile.currentData;
  const notFound =
    profile.error &&
    'statusCode' in profile.error &&
    profile.error.statusCode === 404;

  return (
    <div className="space-y-6">
      <PageHeader
        title={customer?.displayName ?? 'Customer Details'}
        subtitle={
          customer &&
          [customer.customerRef, customer.phone, customer.email]
            .filter(Boolean)
            .join(' · ')
        }
        actions={
          <Button
            size="sm"
            variant="secondary"
            onClick={() => navigate(path('customers'))}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Customers
          </Button>
        }
      />
      {customer ? (
        <CustomerHistoryTabs
          key={JSON.stringify([scope, customer.id])}
          customer={customer}
          scope={scope}
          canReadBookings={access.allows('read', 'Booking', 'store')}
          canReadBills={access.allows('read', 'Booking', 'store', 'customerProfileId')}
          canReadFoodOrders={access.allows('read', 'FoodOrder', 'store')}
          canRecordPayment={access.allows('recordPayment', 'Payment', 'store')}
          canReadMemberships={access.allows('read', 'Membership', 'organization')}
          canCreateMembership={access.allows('create', 'Membership', 'organization')}
          canEditMembership={access.allows('update', 'Membership', 'organization')}
        />
      ) : access.loading || profile.isFetching ? (
        <PageSkeleton />
      ) : (
        <p className="typo-caption" role="status">
          {notFound
            ? 'Customer not found.'
            : !scope.storeId
              ? 'Select a store to view this customer.'
              : !canReadProfile
                ? 'You don’t have permission to view customers.'
                : 'Could not load this customer.'}
        </p>
      )}
    </div>
  );
}
