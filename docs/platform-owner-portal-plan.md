# Route-Separated Platform Owner & Store Portal Plan

**Status:** Implemented for live platform and store APIs. Notification delivery history and retries await the delivery worker.  
**Scope:** `mahjong-frontend` (Single Vite + React Router App)  
**URL Structure:**
- **Platform Owner Portal:** `yourdomain.com/platform-portal/...`
- **Tenant Store App:** `yourdomain.com/:storeSlug/...` (e.g. `/:storeSlug/bookings`, `/:storeSlug/tables`, `/:storeSlug/food/orders`)
- **Clean Dev Rewrite:** No legacy non-prefixed routes (`/bookings`, `/tables`) kept; switch straight to `/:storeSlug/*` and `/platform-portal/*`.
- **Aligned Backend Plans:** Connects to [`platform-owner-and-store-flags-backend-plan.md`](../../mahjong-backend/docs/execution-plans/platform-owner-and-store-flags-backend-plan.md), [`notifications-decorator-and-tenant-flags-plan.md`](../../mahjong-backend/docs/execution-plans/notifications-decorator-and-tenant-flags-plan.md), and [`unified-payments-and-provider-links-plan.md`](../../mahjong-backend/docs/execution-plans/unified-payments-and-provider-links-plan.md).

---

## 1. Core Architecture & Mutual Isolation

Instead of deploying two separate frontend apps, both portals live in `mahjong-frontend` with **strict route-level and layout-level separation**:

| User Type | Allowed Base Route | Post-Login Landing | Blocked From |
| --- | --- | --- | --- |
| **Super Admin (Platform Owner)** | `/platform-portal/*` | `/platform-portal` | `/:storeSlug/*` (cannot open tenant store screens) |
| **Tenant User (`OrgAdmin`, `StoreManager`, `StoreStaff`)** | `/:storeSlug/*` *(only stores they belong to)* | `/:storeSlug/bookings` (or `/:storeSlug`) | `/platform-portal/*` (redirected to `/403`) |
| **Unauthenticated** | `/login`, `/register` | — | Both `/platform-portal/*` and `/:storeSlug/*` → `/login` |

---

## 2. What to Do in Frontend *Before* Implementing

1. **Decide Store URL Param (`:storeSlug`):**
   - Use the unique store slug returned by `/auth/me`. Tenant API headers continue to carry organization and store UUIDs.
   - **Reserve top-level route names** (`platform-portal`, `login`, `register`, `403`, `404`, `api`) on both backend validation and frontend router so a store can never collide with `/platform-portal`.
2. **Make `storeSlug` the Source of Truth for Active Store:**
   - Inside `/:storeSlug/*`, derive the active `storeId` / `organizationId` from `:storeSlug` matched against the user's authorized stores in Redux/RTK Query, rather than relying only on a hidden `localStorage` store selection.
   - Switching stores in the topbar navigates to `/:newStoreSlug/<current-subpath>`.
3. **Separate Layouts & Lazy Chunks:**
   - `PlatformLayout` (`/platform-portal/*`): own sidebar (Organizations, Feature Flags & Notifications, Monitoring, Audit Logs) with **no** store switcher or POS quick-action buttons.
   - `DashboardLayout` (`/:storeSlug/*`): existing parlor sidebar & store switcher with **no** Super Admin links.
   - Keep all `/platform-portal/*` screens lazy-loaded inside the Super Admin guard so tenant users never execute or load admin UI.
4. **Verify Backend Enforcement & Feature Flags:**
   - Every `/api/v1/super-admin/*` endpoint enforces `@RequirePermission({ scope: 'platform', ... })` via `PoliciesGuard` + `baseline-roles.ts` (`403` for tenant users).
   - Every `/api/v1/store/*` endpoint enforces tenant store membership (`403` if a user or Super Admin without store membership tries to access it).
   - `DashboardLayout` reads `GET /api/v1/store/feature-flags` for the active store so disabled modules (e.g. Food POS, Online Payment Links, Memberships) are hidden in the sidebar and routes.

---

## 3. What `/platform-portal` Should Include

- **`/platform-portal` (Overview):** Total active/suspended organizations, stores, failed webhook alerts, failed notification alerts.
- **`/platform-portal/organizations` (Tenants):** Search, create, suspend/reactivate organizations.
- **`/platform-portal/organizations/:orgId` (Org Detail):**
  - Organization metadata, status, and Owner invitation / access link management.
  - **Stores List:** Clickable table of all stores belonging to the organization (status, time zone, and flag indicators) linking to each store's detail page.
- **`/platform-portal/organizations/:orgId/stores/:storeId` (Store Detail):**
  - **Employees / Staff:** Read-only directory of assigned staff (`StoreManager`, `StoreStaff`, `OrgAdmin`) and pending invitations for that store. Organization admins are shown with their organization-wide role.
  - **Customers / Players:** Store customer directory (search, membership status, total bookings/orders count).
  - **Store-Level Notification Toggles (`NotifyConfiguration`):** Inherit org defaults or override at the store level (`notificationsEnabled`, `Email` / `SMS` / `WhatsApp` toggles, and per-service matrix for `booking.*`, `food_order.*`, `payment.*`, `event.*`).
  - **Store-Level Feature Flags:** Toggle capabilities per store (e.g., `foodPosEnabled`, `onlinePaymentLinksEnabled`, `clientWebBookingEnabled`, `membershipsEnabled`).
- **`/platform-portal/organizations/:orgId/notifications` (Org-Level Defaults & `NotifyConfiguration`):**
  - Master tenant opt-in toggle (`notificationsEnabled`), default channel toggles (`Email`, `SMS`, `WhatsApp`), and per-service defaults inherited by stores unless overridden.
- **`/platform-portal/monitoring/notifications`:** Delivery availability screen. Delivery logs and BullMQ retries remain pending in the notification delivery plan.
- **`/platform-portal/monitoring/webhooks`:** Payment provider webhook events & signature status.
- **`/platform-portal/audit-logs`:** Read-only audit entries for organization status and store configuration changes.

---

## 4. Secure Frontend Routing & Guards

### 4.1 Route Map
```text
/                                              -> RootRedirect (Super Admin -> /platform-portal; Tenant -> /:defaultStoreSlug/bookings; Guest -> /login)
/login                                         -> GuestGuard -> LoginScreen
/register                                      -> GuestGuard -> RegisterScreen

/platform-portal/*                             -> RequireSuperAdminGuard -> PlatformLayout
  ├── (index)                                  -> PlatformOverviewScreen
  ├── organizations                            -> SuperAdminOrganizationsScreen
  ├── organizations/:orgId                     -> PlatformOrgDetailScreen (includes Stores list & Owner invites)
  ├── organizations/:orgId/stores/:storeId     -> PlatformStoreDetailScreen (Employees, Customers, Store Notification & Feature Flag toggles)
  ├── organizations/:orgId/notifications       -> PlatformOrgNotificationsScreen
  ├── monitoring/notifications                 -> PlatformNotificationLogsScreen
  ├── monitoring/webhooks                      -> PlatformWebhookEventsScreen
  └── audit-logs                               -> PlatformAuditLogsScreen

/:storeSlug/*                                  -> RequireStoreMemberGuard -> DashboardLayout
  ├── (index)                                  -> OverviewScreen
  ├── bookings                                 -> BookingsScreen
  ├── bookings/:bookingId                      -> BookingDetailScreen
  ├── management/bookings                      -> ManagementBookingsScreen
  ├── tables                                   -> TablesMapScreen
  ├── tables/manage                            -> ManageTablesScreen
  ├── tables/slots                             -> TimeSlotsScreen
  ├── tables/pricing                           -> TablePricingScreen
  ├── games/config                             -> GameConfigScreen
  ├── games/levels                             -> GameLevelsScreen
  ├── events                                   -> EventsScreen
  ├── events/bookings                          -> EventBookingsScreen
  ├── events/create                            -> CreateEventScreen
  ├── food/menu                                -> FoodMenuScreen
  ├── food/categories                          -> FoodCategoriesScreen
  ├── food/orders                              -> FoodOrdersScreen
  ├── customers                                -> CustomersScreen
  ├── customers/:customerId                    -> CustomerDetailScreen
  ├── customers/memberships                    -> MembershipsScreen
  ├── access/users                             -> UsersScreen
  ├── access/roles                             -> RolesPermissionsScreen
  ├── reports                                  -> ReportsScreen
  └── settings                                 -> SettingsScreen

/403                                           -> ForbiddenScreen ("Access Denied" + back to own home)
*                                              -> NotFoundScreen
```

### 4.2 Guard Behavior (How Security Works)
1. **Auth Bootstrap First:** On page load/refresh, wait for `/auth/me` (or session hydration) before evaluating route guards so users don't flicker onto `/login` or `/403`.
2. **`RequireSuperAdminGuard` (`/platform-portal/*`):**
   - If not logged in → `<Navigate to="/login" replace />`.
   - If logged in without the platform permission `read:PlatformOperations` → `<Navigate to="/403" replace />` (tenant users can never open `/platform-portal/*`).
   - If the account has `read:PlatformOperations`, render the lazy `PlatformLayout`.
3. **`RequireStoreMemberGuard` (`/:storeSlug/*`):**
   - If not logged in → `<Navigate to="/login" replace />`.
   - If the account is a SuperAdmin → `<Navigate to="/platform-portal" replace />` (Super Admin cannot open tenant store routes).
   - Look up `:storeSlug` in the user's authorized stores list from `/auth/me`:
     - If not found / not authorized → `<Navigate to="/403" replace />`.
     - If valid → sync active `storeId` / `organizationId` in Redux and render `<DashboardLayout />`.
4. **Never Trust Client Storage Alone:** Read authorized stores from `/auth/me` and platform permissions from a tenant-free `/me/permissions` request. Backend guards enforce both scopes.
5. **Relative Links Inside `/:storeSlug/*`:** All sidebar & in-page links inside `DashboardLayout` use relative paths (`to="bookings"`, `to="tables"`, or a `useStorePath()` helper returning `/${storeSlug}/bookings`) instead of hardcoded `/bookings`.

---

## 5. Phase-by-Phase Execution Checklist

- [x] **Phase 1 — Auth bootstrap.** Read the platform permission and authorized store slugs from the API. Resolve tenant links through `useStorePath()`.
- [x] **Phase 2 — Route Guards & Root Redirect:** Implement `RootRedirect`, `RequireSuperAdminGuard`, `RequireStoreMemberGuard`, and `/403` screen.
- [x] **Phase 3 — Router & Navigation Rewrite:** Move all tenant routes under `/:storeSlug/*`, update Sidebar/topbar links to use `storeSlug`, and sync active store from URL params.
- [x] **Phase 4 — Platform screens.** Integrate the overview, organization directory, invitation and recovery actions, suspension and reactivation, store drill-down, flags and notification overrides, payment webhooks, and configuration audit history.
- [ ] **Notification delivery history and retries.** Connect the monitoring screen when the delivery worker and job log APIs are implemented.
- [x] **Phase 5 — Verification.** Verified authenticated and unauthenticated routes, refresh, both role boundaries, store creation and switching, and feature enforcement in Chrome.

## 6. Verification results

- Chrome verified deep-link restoration, authorization headers matching the URL, tenant rejection from the platform portal, and SuperAdmin redirection away from tenant routes.
- Chrome exercised store creation, switching with the same subpath and query, organization and store drill-down, store feature updates, notification override and reset, and audit and webhook screens. It verified that turning off Food POS for one store still allows Food POS in another.
- Both production builds passed. Frontend lint completed with warnings. Backend lint, the full TypeScript check, 69 unit tests, and 56 end-to-end tests passed. Browser testing used a disposable PostgreSQL database. The integration uses the existing schema.
- Static frontend hosting must serve the app entry point for direct portal and store URLs so that React Router can restore the route after a refresh.
