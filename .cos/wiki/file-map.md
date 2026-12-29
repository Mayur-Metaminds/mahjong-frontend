<!-- cos:generated -->
# File Map (By Responsibility)

## api/routes (12)
- `src/lib/http/axiosClient.ts`
- `src/lib/http/baseApi.ts`
- `src/lib/http/submissionKey.ts`
- `src/modules/access/api/accessApi.ts`
- `src/modules/access/api/organizationsApi.ts`
- `src/modules/bookings/api/bookingsApi.ts`
- `src/modules/customers/api/customersApi.ts`
- `src/modules/customers/api/membershipApi.ts`
- `src/modules/food/api/foodApi.ts`
- `src/modules/reports/api/reportsApi.ts`
- `src/modules/tables/api/setupApi.ts`
- `src/modules/tables/api/storeSettingsApi.ts`

## config (7)
- `src/config/navigation.ts`
- `src/screens/settings/SettingsScreen.tsx`
- `src/screens/settings/StoreBookingPolicyPanel.tsx`
- `src/screens/settings/StoreSelectionScreen.tsx`
- `src/screens/settings/StoreSettings.tsx`
- `src/utils/data/games/config/gamesData.ts`
- `src/utils/data/settings/venue/venueSettingsData.ts`

## data/infra (4)
- `src/modules/bookings/store/bookingsSlice.ts`
- `src/modules/events/store/eventsSlice.ts`
- `src/modules/games/store/gamesSlice.ts`
- `src/modules/tables/store/tablesSlice.ts`

## docs/memory (9)
- `docs/backend-integration-plan.md`
- `docs/food-ordering-frontend-plan.md`
- `docs/frontend-architecture.md`
- `docs/frontend-changes-before-pull.md`
- `docs/frontend-development-plan.md`
- `docs/platform-owner-portal-plan.md`
- `docs/project-flow.md`
- `docs/table-shift-swap-plan.md`
- `docs/unified-customer-bill-plan.md`

## module (50)
- `src/app/hooks.ts`
- `src/app/providers.tsx`
- `src/app/router.tsx`
- `src/app/store.ts`
- `src/layouts/AuthLayout.tsx`
- `src/layouts/DashboardLayout.tsx`
- `src/layouts/PlatformLayout.tsx`
- `src/layouts/StatusLayout.tsx`
- `src/main.tsx`
- `src/modules/access/hooks/useAccess.ts`
- `src/modules/access/hooks/useOrganizations.ts`
- `src/modules/access/hooks/useTenantAccess.ts`
- `src/modules/access/index.ts`
- `src/modules/bookings/groupBooking.ts`
- `src/modules/bookings/hooks/useBookingFormHold.ts`
- `src/modules/bookings/hooks/useBookings.ts`
- `src/modules/bookings/hooks/useCustomDaySlots.ts`
- `src/modules/bookings/hooks/useGroupCheckout.ts`
- `src/modules/bookings/index.ts`
- `src/modules/bookings/quickFloor.ts`
- `src/modules/events/hooks/useEvents.ts`
- `src/modules/events/index.ts`
- `src/modules/food/hooks/useFoodCategories.ts`
- `src/modules/food/hooks/useFoodMenu.ts`
- `src/modules/food/hooks/useFoodOrders.ts`
- `src/modules/food/hooks/useFoodScope.ts`
- `src/modules/food/index.ts`
- `src/modules/platform/NotificationEditor.tsx`
- `src/modules/platform/OwnerAccessModal.tsx`
- `src/modules/platform/PlatformDataTable.tsx`
- `src/modules/platform/platformApi.ts`
- `src/modules/session/PortalGuards.tsx`
- `src/modules/session/RequireStoreFeature.tsx`
- `src/modules/session/TenantStoreStatus.tsx`
- `src/modules/session/TenantSwitcher.tsx`
- `src/modules/session/browserSession.ts`
- `src/modules/session/portalSession.ts`
- `src/modules/session/sessionApi.ts`
- `src/modules/session/sessionSlice.ts`
- `src/modules/session/storePath.ts`
- ... (+10 more)

## root (4)
- `AGENTS.md`
- `CLAUDE.md`
- `README.md`
- `vite.config.ts`

## shared/util (17)
- `src/lib/confirmation.ts`
- `src/lib/formatPrice.ts`
- `src/lib/formatTime.ts`
- `src/lib/theme/chartPalette.ts`
- `src/lib/theme/themeSlice.ts`
- `src/utils/data/access/organizations/organizationsData.ts`
- `src/utils/data/access/users/accessData.ts`
- `src/utils/data/bookings/list/bookingsData.ts`
- `src/utils/data/customers/list/customersData.ts`
- `src/utils/data/dashboard/overview/chartsData.ts`
- `src/utils/data/dashboard/overview/summaryCards.ts`
- `src/utils/data/events/list/eventsData.ts`
- `src/utils/data/food/foodData.ts`
- `src/utils/data/reports/summary/reportsData.ts`
- `src/utils/data/tableStructures/trial/tableStructuresData.ts`
- `src/utils/data/tables/inventory/tablesInventory.ts`
- `src/utils/data/tables/pricing/pricingData.ts`

## tests (2)
- `test/groupBooking.test.ts`
- `test/quickFloor.test.ts`

## ui/frontend (110)
- `src/components/SplashTransition.tsx`
- `src/components/animation/PageEntrance.tsx`
- `src/components/data-display/AuditHistory.tsx`
- `src/components/data-display/DataTable.tsx`
- `src/components/data-display/EmptyState.tsx`
- `src/components/feedback/ConfirmationProvider.tsx`
- `src/components/feedback/ErrorBoundary.tsx`
- `src/components/feedback/PageSkeleton.tsx`
- `src/components/forms/CustomerPhoneAutocomplete.tsx`
- `src/components/forms/FormField.tsx`
- `src/components/forms/PhoneInput.tsx`
- `src/components/global/sidebar/Sidebar.tsx`
- `src/components/index.ts`
- `src/components/payments/PaymentPartsEditor.tsx`
- `src/components/payments/PaymentSettlement.tsx`
- `src/components/payments/PaymentTimeline.tsx`
- `src/components/payments/PriceAdjustmentFields.tsx`
- `src/components/payments/RecordManualPaymentDialog.tsx`
- `src/components/payments/paymentLinksApi.ts`
- `src/components/payments/paymentTypes.ts`
- `src/components/payments/priceAdjustment.ts`
- `src/components/ui/Badge.tsx`
- `src/components/ui/Button.tsx`
- `src/components/ui/Card.tsx`
- `src/components/ui/Checkbox.tsx`
- `src/components/ui/DateTimeButton.tsx`
- `src/components/ui/Drawer.tsx`
- `src/components/ui/Dropdown.tsx`
- `src/components/ui/FutureScopeBox.tsx`
- `src/components/ui/Input.tsx`
- `src/components/ui/Modal.tsx`
- `src/components/ui/PageHeader.tsx`
- `src/components/ui/Tabs.tsx`
- `src/components/ui/ThemeToggle.tsx`
- `src/modules/access/components/ManageCustomRoleModal.tsx`
- `src/modules/analytics/components/RevenueOccupancyChart.tsx`
- `src/modules/bookings/components/BookingExportButton.tsx`
- `src/modules/bookings/components/BookingFlowModal.tsx`
- `src/modules/bookings/components/BookingForm.tsx`
- `src/modules/bookings/components/BookingOperations.tsx`
- ... (+70 more)

