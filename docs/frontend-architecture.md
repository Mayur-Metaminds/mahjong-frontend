# Frontend Architecture (`frontend`)

`frontend` is a **React + TypeScript** management and booking dashboard for a multi-tenant **Mahjong parlor/club booking platform**, designed to pair with the NestJS `backend` (`backend/docs/backend-architecture.md`).

---

## 1. Tech Stack & Libraries

| Layer | Library | Purpose |
| :--- | :--- | :--- |
| **Build & Core** | Vite, React 19, TypeScript, `pnpm` | Fast dev server, ESM bundling, strict type safety, and `pnpm` package management |
| **Routing** | `react-router-dom` | Nested route layouts and auth/tenant/CASL route guards |
| **State Management** | `@reduxjs/toolkit`, `react-redux` | Global client state (auth session, active Org/Store, UI/filter state, derived selectors) |
| **API & Caching** | `axios` + **RTK Query** (custom Axios `baseQuery`) | REST communication and automatic tenant headers. RTK Query caches scoped data, and Axios rotates expired access tokens. |
| **UI & Styling** | Tailwind CSS, `lucide-react` | Utility-first styling for custom UI primitives (`Button`, `Drawer`, `Modal`, `Badge`) and icons |
| **Data Tables** | Custom `DataTable` component | Server-paginated, sortable, filterable tables (bookings, customers, staff, audit logs) |
| **Booking Calendar** | Custom `BookingCalendarView` component | Visual table/room time-slot scheduling and drag-and-drop rescheduling |
| **Forms & Validation** | `react-hook-form` | Form state and built-in validation rules |
| **RBAC / Permissions** | `@casl/ability`, `@casl/react` | Mirrors backend CASL permissions for UI elements (`<Can>`) and route guards |
| **Date & Time** | `dayjs` | Slot duration math, formatting, and timezone handling |
| **Charts & Notifications** | `apexcharts`, `react-apexcharts`, `react-hot-toast` | Store occupancy/revenue charts and toast feedback |
| **Testing & Linting** | `vitest`, `@testing-library/react`, `eslint` / `oxlint`, `prettier` | Unit/component testing and code quality |

---

## 2. Unidirectional Layering (Business Logic vs. UI)

Every feature enforces a strict separation between **presentational UI** and **business logic / data fetching**:

```text
Screen (src/screens/<feature>/*Screen.tsx)
   │  Thin route-level page: composes Layout + Module components + Module hook
   ▼
UI Component (src/modules/<feature>/components/* & src/components/*)
   │  Purely presentational: receives props & callbacks only (zero Axios, zero validation logic)
   ▼
Module Controller Hook (src/modules/<feature>/hooks/use*.ts)
   │  Connects UI to Redux state, RTK Query / Axios mutations, & form validation
   ▼
Module Store & API (src/modules/<feature>/store/* & api/*)
   │  RTK slices, memoized selectors, and RTK Query / Axios endpoint definitions
   ▼
Core Axios Client (src/lib/http/axiosClient.ts)
   Attaches the access token and tenant headers to requests for the configured API
```

### Layer Rules
1. **Screens (`src/screens/`)**:
   - Map **1-to-1 to routes** and stay flat and thin (~20–50 lines).
   - Read route params (`useParams`), render `<PageHeader />`, and compose module components + common components.
   - **Never** contain `axios` calls, `useEffect` data fetching, or validation rules.
2. **Common Components (`src/components/`)**:
   - Domain-agnostic, reusable across all modules (`DataTable`, `Drawer`, `Button`, `FormField`, `Can`).
   - **Never** import from `src/modules/`.
3. **Module Components (`src/modules/<feature>/components/`)**:
   - UI specific to one domain (e.g., `BookingCalendarView`, `BookingFormDrawer`, `BookingStatusBadge`).
   - Props-driven; avoid direct API calls inside JSX.
4. **Module Hooks (`src/modules/<feature>/hooks/`)**:
   - Hold the component-facing business logic: combining Redux selectors, RTK Query hooks, `react-hook-form` validation, and formatting data for the UI.
5. **Module Store & API (`store/`, `api/`)**:
   - Manage Redux slices (filters, active modal/drawer state, draft selections) and API endpoints.

---

## 3. Layout Architecture & Configuration (`src/layouts/`)

React Router composes each portal from a session gate, a route guard, and its own layout.

```text
/                       SessionGate → RootRedirect
/login, /register       SessionGate → GuestGuard → AuthLayout
/platform-portal/*      SessionGate → RequireSuperAdmin → PlatformLayout
/:storeSlug/*           SessionGate → RequireStoreMember → DashboardLayout
/select-store           SessionGate → StoreSelectionScreen
/403, /404              StatusLayout
```

The dashboard keeps the existing store sidebar, topbar, and quick actions. The platform layout has its own navigation for organizations, webhook monitoring, notification delivery status, and audit history. Both layouts load screens behind the matching guard and use a screen error boundary and a loading fallback. Account recovery and invitation links use `AuthLayout`.


---

## 4. Folder Structure (`frontend/src/`)

```text
src/
├── app/                          # App bootstrap, store, router, global providers
│   ├── store.ts                  # configureStore + RTK Query + rtkErrorMiddleware
│   ├── rootReducer.ts            # Combines module slices + api reducers
│   ├── router.tsx                # Lazy-loaded routes + Layout wrappers + errorElement
│   └── providers.tsx             # GlobalErrorBoundary, Redux, CASL, react-hot-toast
│
├── layouts/                      # Route shell components
│   ├── AuthLayout.tsx
│   ├── DashboardLayout.tsx
│   ├── OperationsLayout.tsx
│   └── StatusLayout.tsx
│
├── components/                   # Common, domain-agnostic UI components
│   ├── global/                   # Global shell components (sidebar/)
│   ├── ui/                       # Button, Input, Modal, Drawer, Badge, PageHeader, ThemeToggle
│   ├── data-display/             # Custom DataTable, StatCard, EmptyState
│   ├── forms/                    # FormField, DateTimePicker, SelectField (RHF wrappers)
│   ├── guards/                   # <Can> (CASL), <RequireTenant>, <RequireStore>
│   └── feedback/                 # GlobalErrorBoundary, ScreenErrorBoundary, WidgetErrorBoundary, ErrorState
│
├── lib/                          # Core infrastructure & shared utilities
│   ├── http/
│   │   └── axiosClient.ts        # Shared Axios client, auth and tenant headers, error normalization
│   ├── casl/
│   │   ├── ability.ts            # Builds AppAbility from backend permissions payload
│   │   └── AbilityContext.ts     # React context for @casl/react <Can>
│   ├── theme/                    # themeSlice.ts (light | dark | system) + DOM sync helper
│   ├── utils/                    # dayjs helpers, currency formatters, cn()
│   └── constants/                # Role enums, booking statuses, storage keys
├── styles/                       # Global Tailwind entry + CSS theme variables (light & dark)
├── utils/
│   └── data/                     # Dummy API data: data/<page>/<screen>/<section>.ts
│
├── modules/                      # Feature/domain modules (business logic + feature UI)
│   ├── auth/                     # Login, token refresh, current user & abilities
│   ├── organizations/            # Org profile, switching, org-level settings
│   ├── stores/                   # Store/parlor CRUD, opening hours, store switching
│   ├── tables/                   # Mahjong tables/rooms, hourly rates, availability
│   ├── bookings/                 # Calendar, list, check-in/out, rescheduling, pricing
│   ├── customers/                # Player/member directory & booking history
│   ├── staff/                    # Staff invites, role & store assignments
│   ├── analytics/                # Occupancy & revenue dashboard metrics
│   └── audit-logs/               # Tenant-scoped audit trail viewer
│
└── screens/                      # Thin route-level pages (compose Layouts + Module views)
    ├── auth/
    │   ├── LoginScreen.tsx
    │   └── AcceptInviteScreen.tsx
    ├── dashboard/
    │   └── OverviewScreen.tsx
    ├── bookings/
    │   ├── BookingCalendarScreen.tsx
    │   └── BookingsListScreen.tsx
    ├── tables/
    │   └── TablesManagementScreen.tsx
    ├── settings/
    │   ├── OrganizationSettingsScreen.tsx
    │   ├── StoreSettingsScreen.tsx
    │   ├── StaffRolesScreen.tsx
    │   └── AuditLogsScreen.tsx
    └── errors/
        ├── ForbiddenScreen.tsx
        └── NotFoundScreen.tsx
```

---

## 5. Module Anatomy & End-to-End Example (`bookings`)

Every module under `src/modules/<feature>/` follows the same predictable structure (smaller modules only include the folders they need):

```text
src/modules/bookings/
├── api/
│   └── bookingsApi.ts            # RTK Query endpoints (getBookings, createBooking, reschedule)
├── store/
│   ├── bookingsSlice.ts          # UI/filter state (selectedDate, statusFilter, drawerState)
│   └── bookingsSelectors.ts      # Memoized selectors (createSelector)
├── hooks/
│   ├── useBookingCalendar.ts     # Orchestrates calendar events, slot selection, drag-and-drop
│   ├── useBookingsList.ts        # Orchestrates table pagination, filters, & drawer state
│   └── useBookingForm.ts         # Connects react-hook-form + validation rules + create/update mutation
├── validators/
│   └── bookingValidators.ts      # Reusable react-hook-form validation rules (e.g., startTime < endTime)
├── components/                   # Presentational UI only needed by bookings
│   ├── BookingCalendarView.tsx   # Custom booking calendar component (props-only)
│   ├── BookingFormDrawer.tsx     # Uses common <Drawer /> + <FormField />
│   ├── BookingStatusBadge.tsx    # Maps status enum -> common <Badge />
│   └── BookingTableColumns.tsx   # Column config for custom <DataTable />
├── types/
│   └── booking.types.ts          # API DTOs & domain types
└── index.ts                      # Public barrel exports for screens & other modules
```

### How a Screen Uses a Module & Common Components
- `BookingCalendarScreen.tsx` imports `PageHeader`, `Button`, `Can` from `@/components` and `BookingCalendarView`, `BookingFormDrawer`, `useBookingCalendar` from `@/modules/bookings`.
- `BookingsListScreen.tsx` imports `PageHeader`, `DataTable`, `Button` from `@/components` and `BookingFormDrawer`, `bookingTableColumns`, `useBookingsList` from `@/modules/bookings`.
- All API calls, Redux dispatches, and form validations stay inside `modules/bookings/`—never in `screens/` or `components/`.

---

## 6. Multi-Tenancy, Auth & RBAC Alignment with Backend

1. **Verified account identity and store choice**
   - At sign-in and when restoring a session, the frontend reads authorized stores and slugs from `GET /auth/me` and platform permissions from a tenant-free `GET /me/permissions`. Private screens wait for these calls before rendering.
   - The URL slug determines the active organization and store. The guard matches it against the account’s authorized stores and sets both UUIDs in Redux before it mounts a store screen. Session storage holds the token pair and last store as a landing preference.
   - The store switcher preserves the current subpath and query when navigating to another authorized slug. New stores are checked through `/auth/me` before they become selectable. Accounts without stores land on `/select-store` for first-store setup.
2. **API scope and capability checks**
   - Axios sends bearer authentication and both tenant headers for store operations. Organization operations use the organization header. Platform operations omit both tenant headers. Scoped RTK Query keys include organization and store UUIDs.
   - Store feature flags control Food POS routes and actions, the membership entry point, and payment-link creation. Existing payment links remain visible to staff with payment access. The backend enforces permissions and store feature restrictions independently.
   - The platform portal uses platform APIs to inspect organizations, stores, staff, customers, webhook processing, and configuration audit history. Notification configuration is live. Delivery history and retry actions depend on the notification worker.


---

## 7. Performance, Lazy Loading & Prioritized Loading

To keep initial load fast and the dashboard responsive, performance optimizations are built into the routing, bundling, and data-fetching layers:

1. **Route-Level Code Splitting (`React.lazy` + `Suspense`)**
   - All feature screens in `src/screens/` (bookings, tables, analytics, settings, audit logs) are lazy-loaded in `src/app/router.tsx`.
   - Route outlets are wrapped in `<Suspense fallback={<PageSkeleton />}>` so the layout shell renders immediately while the screen chunk loads.
   - `AuthLayout` / `LoginScreen` and error fallbacks stay lightweight for instant first paint.

2. **Heavy Module & Component Lazy Loading**
   - **Charts (`apexcharts` / `react-apexcharts`)**: Always lazy-loaded inside `src/modules/analytics/components/` so the charting bundle is only fetched when visiting analytics/overview screens.
   - **Modals & Drawers**: Heavy interactive overlays (e.g., `BookingFormDrawer`) can be lazy-loaded on first open.

3. **Prioritized Loading & Prefetching**
   - **Critical-Path First**: Boot sequence prioritizes **Auth session → Active Org/Store context → CASL abilities** before mounting protected routes. Secondary data (charts, audit logs, notifications) loads after the main view is interactive.
   - **Intent-Based Prefetching**: Preload screen chunks and RTK Query data (`api.util.prefetch`) on sidebar link hover/focus (`onMouseEnter`) for instant tab switching.
   - **Vite Vendor Chunking (`vite.config.ts`)**: Split stable vendor bundles (`react-vendor`, `redux-vendor`, `charts-vendor`) via `build.rollupOptions.output.manualChunks` to maximize browser caching.

4. **Render & Asset Optimization**
   - Use memoized Redux selectors (`createSelector`) so calendar/table updates only re-render affected rows or slots.
   - Use `loading="lazy"` on non-critical images and named imports for `lucide-react` to ensure full tree-shaking.

---

## 8. Error Handling Architecture (Component, Screen & Global)

Errors are handled in **three isolated tiers** so failures degrade gracefully without crashing the entire app:

| Level | Scope | Mechanism | User Experience |
| :--- | :--- | :--- | :--- |
| **1. Component Level** | Single form, table, or widget | `react-hook-form` field errors, `<WidgetErrorBoundary>`, inline `<ErrorState onRetry />` | Only that field or widget shows an error + retry; the rest of the screen stays usable |
| **2. Page / Screen Level** | Active route inside `<Outlet />` | `<ScreenErrorBoundary>` + React Router `errorElement` + RTK Query `isError` | Screen shows `<ScreenErrorState />` (Retry / Go Back) while **Sidebar & Topbar stay intact** |
| **3. Global Level** | Entire app & network layer | `<GlobalErrorBoundary>`, Axios interceptor, Redux `rtkErrorMiddleware` + `react-hot-toast` | Displays request errors and handles unrecoverable root crashes |

### How Each Level Works
1. **Component-Level Errors**
   - **Form Validation & Backend `400`/`422` Errors:** Module form hooks (`useBookingForm`) map backend field validation messages into `react-hook-form`'s `setError()`, displaying inline messages under `<FormField />`.
   - **Isolated Widgets:** Independent widgets (e.g., an ApexCharts card or side panel) are wrapped in `<WidgetErrorBoundary>` so a chart render failure doesn't crash the whole page.
2. **Page / Screen-Level Errors**
   - **`<ScreenErrorBoundary>` & `errorElement`:** Placed inside `DashboardLayout` / `OperationsLayout` around `<Outlet />`. Catches unexpected JS render errors or failed lazy-loaded route chunks (`React.lazy`) and offers a **Retry** button.
   - **Screen Data Failures:** When a screen's primary query fails (`403`, `404`, `500`, `503`), the module hook exposes `error` and `refetch`, and the screen renders `<ErrorState />` (or redirects `403` to `ForbiddenScreen`).
3. **Global Error Handling**
   - **Axios error handling (`src/lib/http/axiosClient.ts`):**
     - Normalizes backend `HttpErrorFilter` payloads (`statusCode`, `message`, `requestId`) into a typed `ApiError`.
     - Sign-in and tenant discovery display normalized request errors. Axios coalesces concurrent protected requests that need token refresh.
   - **Redux Error Middleware (`rtkErrorMiddleware.ts`):** Catches unhandled RTK Query rejections (e.g., `500`, `503 Service Unavailable`, network timeout) and triggers `react-hot-toast` (`toast.error(message)`) unless the caller handles it inline.
   - **`<GlobalErrorBoundary>` (`src/app/providers.tsx`):** Wraps the entire app above `<RouterProvider>` as a final safety net, rendering a `StatusLayout` recovery page with a full reload action.

---

## 9. Theming (Light Mode & Dark Mode)

Both **Light Mode** and **Dark Mode** are first-class citizens across all layouts, custom components, charts, and toasts:

1. **Tailwind CSS Class Strategy + CSS Variables (`src/styles/theme.css`)**
   - Uses Tailwind's `.dark` class strategy on `<html>` (`document.documentElement`) paired with semantic CSS variables (`--bg-surface`, `--bg-card`, `--text-primary`, `--border-default`) so custom components stay consistent without repeating long color lists.
2. **Theme State (`src/lib/theme/themeSlice.ts`)**
   - Redux `themeSlice` stores `mode: 'light' | 'dark' | 'system'`, persisted in `localStorage`.
   - When set to `'system'`, a `matchMedia('(prefers-color-scheme: dark)')` listener keeps the `.dark` class synced with OS preferences.
   - An early boot script in `index.html` applies `.dark` before React mounts to prevent a flash of the wrong theme.
3. **Third-Party Sync**
   - **ApexCharts (`react-apexcharts`):** Reads the resolved theme from Redux (`theme: { mode: resolvedTheme }`) so chart axes, tooltips, and backgrounds switch cleanly.
   - **`react-hot-toast`:** Styled via CSS variables / Tailwind classes so toast notifications match the active theme.
4. **Navbar Integration**
   - `<ThemeToggle />` (`Sun` / `Moon` from `lucide-react`) lives in the `DashboardLayout` and `OperationsLayout` top navbar (and `AuthLayout` corner).

---

## 10. Architectural Rules & Conventions

1. **No raw `axios` inside `.tsx` files**: All HTTP traffic flows through `src/lib/http/axiosClient.ts` → `modules/<name>/api/`.
2. **No cross-module deep imports**: Modules and screens only import from another module's public `index.ts` (e.g., `@/modules/bookings`), never `@/modules/bookings/store/bookingsSlice`.
3. **Keep `screens/` thin**: If a screen file grows beyond ~60 lines or adds `useEffect` / validation logic, extract that logic into a module hook (`use*.ts`).
4. **Keep `src/components/` domain-free**: Common components accept generic props and callbacks; domain-specific formatting/badges live in `src/modules/<feature>/components/`.
