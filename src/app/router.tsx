import { lazy } from "react";
import { createBrowserRouter } from "react-router-dom";
import { DashboardLayout } from "@/layouts/DashboardLayout";
import { AuthLayout } from "@/layouts/AuthLayout";
import { StatusLayout } from "@/layouts/StatusLayout";
import { ErrorBoundary } from "@/components";

const OverviewScreen = lazy(() => import("@/screens/dashboard/OverviewScreen"));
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
const MembershipsScreen = lazy(
  () => import("@/screens/customers/MembershipsScreen"),
);
const CustomersScreen = lazy(
  () => import("@/screens/customers/CustomersScreen"),
);
const CustomerDetailScreen = lazy(
  () => import("@/screens/customers/CustomerDetailScreen"),
);
const UsersScreen = lazy(() => import("@/screens/access/UsersScreen"));
const RolesPermissionsScreen = lazy(
  () => import("@/screens/access/RolesPermissionsScreen"),
);
const SuperAdminOrganizationsScreen = lazy(
  () => import("@/screens/access/SuperAdminOrganizationsScreen"),
);
const ReportsScreen = lazy(() => import("@/screens/reports/ReportsScreen"));
const SettingsScreen = lazy(() => import("@/screens/settings/SettingsScreen"));
const AccountAccessScreen = lazy(
  () => import("@/screens/auth/AccountAccessScreen"),
);
const LoginScreen = lazy(() => import("@/screens/auth/LoginScreen"));
const RegisterScreen = lazy(() => import("@/screens/auth/RegisterScreen"));
const NotFoundScreen = lazy(() => import("@/screens/errors/NotFoundScreen"));

export const router = createBrowserRouter([
  {
    element: <DashboardLayout />,
    errorElement: <ErrorBoundary level="screen">{null}</ErrorBoundary>,
    children: [
      { index: true, element: <OverviewScreen /> },
      { path: "bookings", element: <BookingsScreen /> },
      { path: "bookings/:bookingId", element: <BookingDetailScreen /> },
      { path: "management/bookings", element: <ManagementBookingsScreen /> },
      { path: "tables", element: <TablesMapScreen /> },
      { path: "tables/manage", element: <ManageTablesScreen /> },
      { path: "tables/slots", element: <TimeSlotsScreen /> },
      { path: "tables/pricing", element: <TablePricingScreen /> },
      // { path: 'table-structures', element: <TableStructuresScreen /> },
      { path: "games/config", element: <GameConfigScreen /> },
      { path: "games/levels", element: <GameLevelsScreen /> },
      { path: "events", element: <EventsScreen /> },
      { path: "events/bookings", element: <EventBookingsScreen /> },
      { path: "events/create", element: <CreateEventScreen /> },
      { path: "food/menu", element: <FoodMenuScreen /> },
      { path: "food/categories", element: <FoodCategoriesScreen /> },
      { path: "food/orders", element: <FoodOrdersScreen /> },
      { path: "customers/memberships", element: <MembershipsScreen /> },
      { path: "customers", element: <CustomersScreen /> },
      { path: "customers/:customerId", element: <CustomerDetailScreen /> },
      { path: "access/users", element: <UsersScreen /> },
      { path: "access/roles", element: <RolesPermissionsScreen /> },
      {
        path: "super-admin/organizations",
        element: <SuperAdminOrganizationsScreen />,
      },
      { path: "reports", element: <ReportsScreen /> },
      { path: "settings", element: <SettingsScreen /> },
    ],
  },
  {
    element: <AuthLayout />,
    children: [
      { path: "login", element: <LoginScreen /> },
      { path: "register", element: <RegisterScreen /> },
      {
        path: "forgot-password",
        element: <AccountAccessScreen key="forgot" mode="forgot" />,
      },
      {
        path: "reset-password",
        element: <AccountAccessScreen key="reset" mode="reset" />,
      },
      {
        path: "owner-recovery",
        element: <AccountAccessScreen key="recovery" mode="recovery" />,
      },
      {
        path: "staff-invitation",
        element: (
          <AccountAccessScreen key="staff-invitation" mode="staffInvitation" />
        ),
      },
      {
        path: "owner-invitation",
        element: <AccountAccessScreen key="invitation" mode="invitation" />,
      },
    ],
  },
  {
    element: <StatusLayout />,
    children: [{ path: "*", element: <NotFoundScreen /> }],
  },
]);
