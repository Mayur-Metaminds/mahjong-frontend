import { Suspense, lazy } from "react";
import { createBrowserRouter } from "react-router-dom";
import { DashboardLayout } from "@/layouts/DashboardLayout";
import { AuthLayout } from "@/layouts/AuthLayout";
import { StatusLayout } from "@/layouts/StatusLayout";
import { ErrorBoundary, PageSkeleton } from "@/components";
import { GuestGuard, RequireStoreMember, RequireSuperAdmin, RootRedirect, SessionGate } from '@/modules/session/PortalGuards';
import { RequireStoreFeature } from '@/modules/session/RequireStoreFeature';


const OverviewScreen = lazy(() => import("@/screens/dashboard/OverviewScreen"));
const BillsScreen = lazy(() => import("@/screens/bills/BillsScreen"));
const BillDetailScreen = lazy(() => import("@/screens/bills/BillDetailScreen"));
const BookingsScreen = lazy(() => import("@/screens/bookings/BookingsScreen"));
const BookingDetailScreen = lazy(
  () => import("@/screens/bookings/BookingDetailScreen"),
);
const ManagementBookingsScreen = lazy(
  () => import("@/screens/bookings/ManagementBookingsScreen"),
);
const TablesMapScreen = lazy(() => import("@/screens/tables/TablesMapScreen"));
const ManageTablesScreen = lazy(
  () => import("@/screens/tables/ManageTablesScreen"),
);
const TimeSlotsScreen = lazy(() => import("@/screens/tables/TimeSlotsScreen"));
const TablePricingScreen = lazy(
  () => import("@/screens/tables/TablePricingScreen"),
);
// const TableStructuresScreen = lazy(
//   () => import('@/screens/tableStructures/TableStructuresScreen'),
// );
const GameConfigScreen = lazy(() => import("@/screens/games/GameConfigScreen"));
const GameLevelsScreen = lazy(() => import("@/screens/games/GameLevelsScreen"));
const EventsScreen = lazy(() => import("@/screens/events/EventsScreen"));
const EventBookingsScreen = lazy(
  () => import("@/screens/events/EventBookingsScreen"),
);
const CreateEventScreen = lazy(
  () => import("@/screens/events/CreateEventScreen"),
);
const FoodMenuScreen = lazy(() => import("@/screens/food/FoodMenuScreen"));
const FoodCategoriesScreen = lazy(
  () => import("@/screens/food/FoodCategoriesScreen"),
);
const FoodOrdersScreen = lazy(
  () => import("@/screens/food/FoodOrdersScreen"),
);

const FoodReportsScreen = lazy(
  () => import("@/screens/food/FoodReportsScreen"),
);

const FoodOrderDetailScreen = lazy(
  () => import("@/screens/food/FoodOrderDetailScreen"),
);
const MembershipsScreen = lazy(
  () => import("@/screens/customers/MembershipsScreen"),
);
const MembershipDetailScreen = lazy(
  () => import("@/screens/customers/MembershipDetailScreen"),
);
const CustomersScreen = lazy(
  () => import("@/screens/customers/CustomersScreen"),
);
const CustomerDetailScreen = lazy(
  () => import("@/screens/customers/CustomerDetailScreen"),
);
const StaffProfileScreen = lazy(() => import("@/screens/access/StaffProfileScreen"));
const UsersScreen = lazy(() => import("@/screens/access/UsersScreen"));
const RolesPermissionsScreen = lazy(
  () => import("@/screens/access/RolesPermissionsScreen"),
);
const SuperAdminOrganizationsScreen = lazy(
  () => import("@/screens/access/SuperAdminOrganizationsScreen"),
);
const ReportsScreen = lazy(() => import("@/screens/reports/ReportsScreen"));
const SettingsScreen = lazy(() => import("@/screens/settings/SettingsScreen"));
const NotificationsSettingsScreen = lazy(
  () => import("@/screens/settings/NotificationsSettingsScreen"),
);
const NotificationTemplateDetailScreen = lazy(
  () => import("@/screens/settings/NotificationTemplateDetailScreen"),
);
const AccountAccessScreen = lazy(
  () => import("@/screens/auth/AccountAccessScreen"),
);
const LoginScreen = lazy(() => import("@/screens/auth/LoginScreen"));
const RegisterScreen = lazy(() => import("@/screens/auth/RegisterScreen"));
const NotFoundScreen = lazy(() => import("@/screens/errors/NotFoundScreen"));

const PlatformLayout = lazy(() => import('@/layouts/PlatformLayout'));
const PlatformOverviewScreen = lazy(() => import('@/screens/platform/PlatformOverviewScreen'));
const PlatformOrgDetailScreen = lazy(() => import('@/screens/platform/PlatformOrgDetailScreen'));
const PlatformStoreDetailScreen = lazy(() => import('@/screens/platform/PlatformStoreDetailScreen'));
const PlatformOrgNotificationsScreen = lazy(() => import('@/screens/platform/PlatformOrgNotificationsScreen'));
const PlatformWebhooksScreen = lazy(() => import('@/screens/platform/PlatformMonitoringScreen').then((module) => ({ default: module.PlatformWebhooksScreen })));
const PlatformAuditScreen = lazy(() => import('@/screens/platform/PlatformMonitoringScreen').then((module) => ({ default: module.PlatformAuditScreen })));
const PlatformNotificationLogsScreen = lazy(() => import('@/screens/platform/PlatformMonitoringScreen').then((module) => ({ default: module.PlatformNotificationLogsScreen })));
const ForbiddenScreen = lazy(() => import('@/screens/errors/ForbiddenScreen'));
const StoreSelectionScreen = lazy(() => import('@/screens/settings/StoreSelectionScreen'));

export const router = createBrowserRouter([
  {
    element: <SessionGate />,
    errorElement: <ErrorBoundary level="screen">{null}</ErrorBoundary>,
    children: [
      { index: true, element: <RootRedirect /> },
      {
        element: <GuestGuard />,
        children: [{
          element: <AuthLayout />,
          children: [
            { path: "login", element: <LoginScreen /> },
            { path: "register", element: <RegisterScreen /> },
          ],
        }],
      },
      {
        path: "platform-portal",
        element: <RequireSuperAdmin />,
        children: [{
          element: <Suspense fallback={<PageSkeleton />}><PlatformLayout /></Suspense>,
          children: [
            { index: true, element: <PlatformOverviewScreen /> },
            { path: "organizations", element: <SuperAdminOrganizationsScreen /> },
            { path: "organizations/:orgId", element: <PlatformOrgDetailScreen /> },
            { path: "organizations/:orgId/stores/:storeId", element: <PlatformStoreDetailScreen /> },
            { path: "organizations/:orgId/notifications", element: <PlatformOrgNotificationsScreen /> },
            { path: "monitoring/notifications", element: <PlatformNotificationLogsScreen /> },
            { path: "monitoring/webhooks", element: <PlatformWebhooksScreen /> },
            { path: "audit-logs", element: <PlatformAuditScreen /> },
            { path: "*", element: <NotFoundScreen /> },
          ],
        }],
      },
      {
        path: ":storeSlug",
        element: <RequireStoreMember />,
        children: [{
          element: <DashboardLayout />,
          children: [
            { index: true, element: <OverviewScreen /> },
            { path: "bookings", element: <BookingsScreen /> },
            { path: "bookings/:bookingId", element: <BookingDetailScreen /> },
            { path: "bills", element: <BillsScreen /> },
            { path: "bills/:billId", element: <BillDetailScreen /> },
            { path: "bills/booking/:bookingId", element: <BillDetailScreen /> },
            { path: "management/bookings", element: <ManagementBookingsScreen /> },
            { path: "management/bookings/:bookingId", element: <BookingDetailScreen management /> },
            { path: "tables", element: <TablesMapScreen /> },
            { path: "tables/manage", element: <ManageTablesScreen /> },
            { path: "tables/slots", element: <TimeSlotsScreen /> },
            { path: "tables/pricing", element: <TablePricingScreen /> },
            { path: "games/config", element: <GameConfigScreen /> },
            { path: "games/levels", element: <GameLevelsScreen /> },
            { path: "events", element: <EventsScreen /> },
            { path: "events/bookings", element: <EventBookingsScreen /> },
            { path: "events/create", element: <CreateEventScreen /> },
            {
              element: <RequireStoreFeature feature="food_pos_enabled" />,
              children: [
                { path: "food/menu", element: <FoodMenuScreen /> },
                { path: "food/categories", element: <FoodCategoriesScreen /> },
                { path: "food/orders", element: <FoodOrdersScreen /> },
                { path: "food/orders/:orderId", element: <FoodOrderDetailScreen /> },
                { path: "food/reports", element: <FoodReportsScreen /> },

              ],
            },
            {
              element: <RequireStoreFeature feature="memberships_enabled" />,
              children: [
                { path: "customers/memberships", element: <MembershipsScreen /> },
                {
                  path: "customers/memberships/:membershipId",
                  element: <MembershipDetailScreen />,
                },
              ],
            },
            { path: "customers", element: <CustomersScreen /> },
            { path: "customers/:customerId", element: <CustomerDetailScreen /> },
            { path: "access/users", element: <UsersScreen /> },
            { path: "access/users/:userId", element: <StaffProfileScreen /> },
            { path: "access/roles", element: <RolesPermissionsScreen /> },
            { path: "reports", element: <ReportsScreen /> },
            { path: "settings", element: <SettingsScreen /> },
            {
              path: "settings/notifications",
              element: <NotificationsSettingsScreen />,
            },
            {
              path: "settings/notifications/templates/new",
              element: <NotificationTemplateDetailScreen />,
            },
            {
              path: "settings/notifications/templates/:templateId",
              element: <NotificationTemplateDetailScreen />,
            },
            { path: "*", element: <NotFoundScreen /> },
          ],
        }],
      },
      {
        element: <StatusLayout />,
        children: [
          { path: "select-store", element: <StoreSelectionScreen /> },
          { path: "403", element: <ForbiddenScreen /> },
          { path: "404", element: <NotFoundScreen /> },
          { path: "api/*", element: <NotFoundScreen /> },
          { path: "*", element: <NotFoundScreen /> },
        ],
      },
    ],
  },
  {
    element: <AuthLayout />,
    children: [
      { path: "forgot-password", element: <AccountAccessScreen key="forgot" mode="forgot" /> },
      { path: "reset-password", element: <AccountAccessScreen key="reset" mode="reset" /> },
      { path: "owner-recovery", element: <AccountAccessScreen key="recovery" mode="recovery" /> },
      { path: "staff-invitation", element: <AccountAccessScreen key="staff-invitation" mode="staffInvitation" /> },
      { path: "owner-invitation", element: <AccountAccessScreen key="invitation" mode="invitation" /> },
    ],
  },
]);
