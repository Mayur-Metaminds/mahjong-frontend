# Frontend Development Plan (`mahjong-frontend`)

> **Scope:** Frontend-only implementation using **dummy data** (`src/utils/data/<page>/<screen>/<section>.ts`), **Redux Toolkit**, **module controller hooks**, and **custom Tailwind UI components**. Sign-in, sign-out, and tenant discovery use the backend. The application screens in this phase still use fixture data.

---

## 1. Development Principles
- **Architecture:** Follows [frontend-architecture.md](file:///Users/metamac/margaery/mahjong-frontend/docs/frontend-architecture.md) (`screens/` → `modules/` → `components/` + `utils/data/`).
- **Dummy Data First:** Feature screens read from `src/utils/data/<page>/<screen>/<section>.ts` (and local Redux slices for interactive create/edit/filter/seat-hold simulation) so all flows work end-to-end without a server.
- **Permission-Ready:** All routes and sidebar items carry `permission` metadata in `src/config/navigation.ts` for future RBAC/CASL wiring.
- **Theme & Components:** Uses global Warm Amber / Dusty Rose / Espresso tokens (`src/styles/theme.css`), custom `DataTable`, custom `BookingCalendarView` / cinema seat map, `react-hook-form`, `react-hot-toast`, and `apexcharts`.

---

## 2. Target Modules & Screens

| Module (`src/modules/`) | Screens (`src/screens/`) | Key Frontend Deliverables |
| :--- | :--- | :--- |
| **`analytics`** | `dashboard/OverviewScreen.tsx` | KPI cards (bookings, revenue, collections, refunds, capacity, cancellations), ApexCharts occupancy & revenue trends, date-range filters |
| **`bookings`** | `bookings/BookingCalendarScreen.tsx`<br>`bookings/BookingsListScreen.tsx`<br>`bookings/BookingFlowScreen.tsx` | 4-slot daily schedule, 3 booking flows (Private, Host Open, Join Open), format & skill selectors, WhatsApp invite link modal, waitlist drawer |
| **`tables`** | `tables/TablesMapScreen.tsx`<br>`tables/TablesInventoryScreen.tsx` | Cinema-style visual seat & table map (`free`, `booked`, `held`, `blocked`), staff physical table allotment, playing areas, turnaround & maintenance blocks |
| **`events`** | `events/EventsListScreen.tsx`<br>`events/EventDetailScreen.tsx` | Browse events/workshops, ticket checkout & confirmation reference, staff create/edit/publish/cancel & attendee list table |
| **`customers`** | `customers/CustomersListScreen.tsx`<br>`customers/CustomerDetailScreen.tsx` | Player directory, booking history, wallet credit balance & validity, staff add/remove credits modal (with mandatory reason) |
| **`wallet`** | `wallet/TransactionsScreen.tsx` | Wallet ledger, refund-to-wallet status, payment gateway transaction states (Success / Pending / Failed) |
| **`reports`** | `reports/ReportsScreen.tsx` | Date-filtered operational & financial reports with client-side CSV / Excel export |
| **`settings`** | `settings/VenueSettingsScreen.tsx`<br>`settings/RolesMatrixScreen.tsx` | Pricing rules, 4 predefined 3-hour slots & operating hours, cancellation deadlines, booking limits, RBAC permission matrix UI |

---

## 3. Phased Build Order (Frontend Only)

### Phase 1 — Foundation & Shell *(Completed)*
- [x] Vite + React + TypeScript + Tailwind v4 + `pnpm`
- [x] Light/Dark Warm Amber & Espresso theme tokens (`src/styles/theme.css`)
- [x] Collapsible glassmorphic `Sidebar` (`src/components/global/sidebar/Sidebar.tsx`) + `DashboardLayout` + `AuthLayout` + `ErrorBoundary`
- [x] Dummy data pattern (`src/utils/data/<page>/<screen>/<section>.ts`)

### Phase 2 — Common UI Kit
- [ ] Custom `DataTable` (`src/components/data-display/DataTable.tsx`) with sorting, pagination, and search
- [ ] Custom `Modal`, `Drawer`, `Select`, `DatePicker`, `Tabs`, `EmptyState` (`src/components/ui/`)
- [ ] `FormField` wrapper for `react-hook-form` (`src/components/forms/`)

### Phase 3 — Inventory, Slots & Cinema Seat Map (`tables`) *(Implemented)*
- [x] Playing areas (with Create Area modal) & 4 predefined 3-hour slots configuration UI
- [x] Cinema-style visual seat/table map (`Free`, `Booked`, `Held`, `Blocked`) + Create Table modal
- [x] Staff physical table allotment (Private 4-seat, Host Open with Wind seat-position picker, Join Open seats, Full-table lock check) & turnaround/maintenance block drawer

### Phase 4 — Table Booking & Matchmaking (`bookings`) *(Implemented)*
- [x] Shared Venue + Date + 3-Hour Slot + Format (`American`, `Singaporean`, `Hong Kong`) + Skill (`Beginner`, `Intermediate`, `Advanced`) selector
- [x] **Flow A:** Private Table (full-table lock, all 4 seats blocked)
- [x] **Flow B:** Host Open Table (set open seats, generate WhatsApp share link preview)
- [x] **Flow C:** Join Open Table (live seat counter from Redux state, blocks when full)
- [x] Filter bar + Waitlist join/manage UI for full slots

### Phase 5 — Events & Ticketing (`events`)
- [ ] Events & workshops catalog + ticket purchase & confirmation reference card
- [ ] Staff event builder (create/edit/publish/cancel) + attendee list table

### Phase 6 — Customers, Wallet, Refunds & Checkout (`customers`, `wallet`)
- [ ] Customer profile & wallet credit ledger (with validity dates)
- [ ] Staff credit adjustment modal (add/remove + required reason)
- [ ] Checkout redemption rules & simulated Razorpay/Cashfree payment states (`Success`, `Pending`, `Failed`) + refund-to-wallet toggle

### Phase 7 — Admin Dashboard, Reports & Settings (`analytics`, `reports`, `settings`)
- [ ] Full `OverviewScreen` with ApexCharts (revenue, occupancy, cancellations)
- [ ] Date-filtered Reports screen with CSV/Excel download
- [ ] Venue settings (pricing, operating hours, cancellation deadlines, booking limits) & Role-based access matrix UI

---

## Custom Group Booking Flow (Step 2 — Custom Mode Only)

*Applies only when Step 2 (`2. Schedule & Table`) is toggled to **Custom**; Normal booking flow remains unchanged.*

- [x] **Always show active bookable tables:** In `BookingFlowModal.tsx`, when `useCustomTime` is `true` and `Start Time` / `End Time` are not yet selected (or `availability` is empty), fall back to `workspace.tables` (active, bookable, sufficient capacity, not `out-of-service` / maintenance) with a prompt to pick Start & End Time rather than hiding tables.
- [x] **Render occupied seat marks across overlapping sessions:** Once Start & End Time are selected, `GroupTablePicker.tsx` renders each table's occupied seat dots and `free/4 free` count from the custom-time availability response (even when the custom window spans 2 standard sessions), while keeping overlapped tables selectable.
- [x] **Override checkbox with affected customer names:** When `CUSTOM_TIME_CONFLICT` is returned, display the conflict alert and override checkbox listing **every overlapping customer's name** (`playerName`), table, seat count, and payment status whose booking will be cancelled (moving paid bookings to `refund_pending`), requiring a confirmation check and `Override Note`.
