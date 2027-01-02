# Frontend execution plan

The staff and platform portals use live APIs for the workflows listed under **Implemented**. The rollout checklist records browser and environment checks that remain open.

[Backend execution plan](../../mahjong-backend/docs/execution-plans/backend-execution-plan.md) · [Booking, food and billing execution plan](../../mahjong-backend/docs/execution-plans/booking-and-billing-execution-plan.md) · [Backend HTTP API](../../mahjong-backend/docs/schema/api.md) · [Frontend architecture](frontend-architecture.md) · [Project flow](project-flow.md)

[Completed plans across both repositories](../../mahjong-backend/docs/execution-plans/completed-plans.md)

## Implemented

### App foundation and tenant access

- The Vite, React, TypeScript and Tailwind app has shared layouts, light and dark themes, sidebar, error boundary and reusable controls. The original floor and booking UI was migrated from fixtures to scoped APIs. Any fixture-backed preview still used by a future feature needs a live contract before release.
- Axios and RTK Query handle typed API requests, token refresh, response envelopes, errors and scoped server state. The session stores tokens and selected scope for the current browser tab. Sign-in, sign-out, registration when enabled, and password recovery are available.
- The platform portal lives under `/platform-portal/*` and is gated by platform permissions. Tenant routes use `/:storeSlug/*` and match the slug against the user's authorized stores. Switching stores preserves the subpath and query where applicable. Direct access, reload, unauthenticated redirects and `/403` are handled by the guards. Static hosting must serve the app entry point for direct portal and store URLs.
- Owners can accept an invitation as a new or existing user. Assisted recovery restores access to the same account. The platform portal supports organization status changes, store drill-down, staff and customer directories, feature flags, notification defaults and overrides, payment webhook monitoring and configuration audit.
- Tenant staff manage stores, users, invitations, custom roles and grants within their permission scope. Store flags apply to navigation and route visibility. Delivery monitoring awaits the backend notification worker and logs.

### Store configuration, customers and memberships

- Store screens manage tables, areas, maintenance, operating hours, slots, booking policies, formats, skill levels, pricing plans and tax rules. Forms use scoped IDs, store-local dates and server-derived constraints. Table type, sharing and plan selection are separate, and a table without a valid rate is shown as unpriced.
- Staff can find or quick-add a customer by full international phone number, attach the returned profile to the booking or cart, and manage permitted profile fields. Tenant changes invalidate the previous scope's selection and pending work must remain tied to its original scope.
- Staff manage membership plans and assignments in the customer area where enabled. Assignment uses an idempotency key and shows the captured discount and membership state. Staff membership screens have build and lint evidence. Browser checks for assignment changes and overlapping periods remain open.

### Floor, bookings, food and payment

- The floor uses scoped availability, HTTP polling and refetch after committed mutations. Booking screens support private, host and join, Wind positions, timed holds, real quotes and staff lifecycle operations. The booking response supplies saved pricing and payment state.
- Group checkout uses one order for the selected tables with per-table charges, one payment history and one cancellation and refund workflow. Custom time displays overlapping seat occupancy and affected customers before override. Day slots can be disabled or replaced from Time Slots.
- Booking detail supports shift, swap, chain moves, pending shifts, vacated-table holds and partial seat cancellation. Booking and food details show the record's audit history. Pricing controls expose server quotes, discounts, allowed overrides and itemized taxes before payment.
- Food POS uses the scoped catalog and order APIs from the food, dashboard and booking screens. Staff can take table or counter orders, attach a customer, edit orders and record payment. Prices and order totals come from the server. The catalog shows sell prices and tax.
- Booking, group and food payment screens support manual settlement, split legs and payment history. Eligible stores can create, copy or show a QR for a Razorpay link. Store reports use daily data and expose summary CSV and booking XLSX export. Food reports use their scoped food API. [Shared booking and billing details](../../mahjong-backend/docs/execution-plans/booking-and-billing-execution-plan.md)

- [x] **Unified Bills.** Booking links, a table bill modal with a totals panel, a Customer Detail tab, a dashboard preview, and a searchable list showing the customer, table, and booking time. POS orders carry the selected booking ID, and staff can attach eligible earlier orders from the modal. [Phase 1 checklist](../../mahjong-backend/docs/execution-plans/unified-customer-bill-plan.md#5-delivery-and-acceptance)

## Integration rules

All API examples below are relative to `/api/v1`. Use captured scope for requests, cache keys, callbacks and invalidation.

| Request scope | Headers and examples |
| --- | --- |
| Public | Omit tenant headers for login, refresh, account recovery and invitation acceptance |
| Account or platform | Bearer token with `tenantScope: 'none'` for `/auth/me`, bare `/me/permissions`, `/organizations` and platform operations |
| Organization | Bearer token and `X-Organization-Id` for `/organization/*` and `/stores` |
| Store | Bearer token, `X-Organization-Id` and `X-Store-Id` for `/store/*` |
| Customer | Bearer token and `X-Organization-Id` for linked customer profile, history and `/me/permissions?audience=customer` |

- Keep server records in RTK Query and use component or client state for drafts, filters and selections. Include scope and applicable paging, sorting and filters in query identity. Skip queries until the scope resolves, abort obsolete work, and clear cached data and drafts on logout or account change.
- Coalesce concurrent protected refresh requests for one session. Use the current token on a safe replay and preserve the captured tenant. Discard refresh results from an ended session. A retryable mutation keeps its body and original idempotency key until the same action resolves. When the API offers no key, re-read the result before repeating an ambiguous action.
- Use the API response for permissions, availability, prices, seat transitions and settlement. Keep the draft on conflict, refetch affected availability and let staff reselect. Display an expired hold or missing price as an actionable state. Refetch on reconnect and pause floor polling when the required scope or network is unavailable. Keep payment and seat allocation tied to committed server results.
- Preserve validation messages, error codes and request IDs. Handle `204`, pagination and snapshot timestamps. Use the store time zone for dates and convert INR minor units at the input and display boundaries. Keep one-time links and credentials out of logs and long-lived state.

## Verification and rollout

| Recorded evidence | Follow-up |
| --- | --- |
| 2026-12-11 Chrome checks covered signed-out redirects, sign-in, invitations with public registration disabled, tenant navigation, first-store setup, customer quick-add and confirmed private booking | Live SMTP, assisted recovery, role mutations and session-refresh concurrency |
| 2026-12-11 membership screens built and linted | Membership mutations, overlap rejection and captured discounts after plan edits |
| Later platform checks in Chrome covered deep links, refresh, route boundaries, store switching, organization and store detail, store flags, notification override and reset, audit and webhook views | Delivery history and retry UI await the notification APIs |
| Food browser checks covered catalog setup, pay-later checkout, manual settlement and paid history after reload | Provider test-mode and combined booking and food workflows |
| Group checkout and tax settings passed build and lint in the recorded work. Group and custom-window PostgreSQL checks passed | Signed-in multi-table walkthrough and target data rollout |

- [ ] Run against a disposable seeded backend and verify target API URL, allowed origins, migrations, access seeds and mail delivery. For code changes, run frontend lint and build and the affected backend suites.
- [ ] Repeat SuperAdmin invite, owner acceptance, first-store setup, staff invite and first staff booking in separate sessions. Verify store-role mutation, revocation, sibling-store denial, and recovery on the same account.
- [ ] Switch organizations while a read and an ambiguous mutation are in flight. Verify that old data cannot populate the new scope, mixed headers are rejected, cached requests are isolated, and retries keep the original key and tenant. Test concurrent refresh, late refresh after logout, a different login in the same tab and unsafe replay prevention.
- [ ] Test store-hours and policy edits, maintenance, missing rates, rate precedence, inactive format and slot entries, duplicate or linked customer profile errors, and two organizations with the same verified phone.
- [ ] Walk through private, host and join, including competing requests for the same seat, expired holds, check-in and completion, no-show, cancellation, payment and refunds. Verify reload and reconnection during floor polling and uses of the same key after a lost response.
- [ ] Run the [shared workflow acceptance checks](../../mahjong-backend/docs/execution-plans/booking-and-billing-execution-plan.md#verification-and-rollout) for group checkout, day slots, shifts, partial seat cancellation, discounts and provider links. Verify report exports and audit details with real data.
- [ ] Check that disabled and future features have appropriate route, navigation and empty states. Verify direct URLs on the deployed frontend and record browser and environment evidence.

## Future scope

- [ ] **Customer self-service.** Choose the customer web or mobile surface and organization discovery. Wire the account profile and scoped profile, booking and membership history. Verify one account linked to separate organizations. Public studio discovery, self-booking, waitlists, invite links and OTP depend on backend rollout.
- [ ] **Notification monitoring.** Connect the platform's delivery log and retry controls when the backend worker and monitoring endpoints are available. Keep organization defaults and store overrides in the existing screens.
- [ ] **Live floor transport.** Integrate authorized Socket.IO broadcasts if needed. Keep the initial HTTP snapshot, reconnect refetch and visible-tab fallback polling. [Backend live update requirements](../../mahjong-backend/docs/execution-plans/backend-execution-plan.md#live-table-updates)
- [ ] **Later staff and customer workflows.** Event and workshop catalog, publishing and attendee check-in, wallet credits and audited adjustments, coaching and recurring bookings, membership checkout pricing and automatic card settlement. Add operational KPI views and further reports as the corresponding APIs become available.
