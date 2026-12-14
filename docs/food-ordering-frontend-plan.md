# Food Menu & Table Orders — Frontend Execution Plan (`mahjong-frontend`)

The food screens use the store-scoped backend API through RTK Query. The existing sidebar, order list, and side-cart layout are used for the live flow.

## Phase 1 — API integration

- [x] Define typed RTK Query endpoints for categories, menu items, orders, and payment recording.
- [x] Use the selected organization and store headers for API calls and tenant-scoped cache keys.
- [x] Fetch available tables for the POS and support the counter as an order without a table ID.
- [x] Remove mock Redux food state and use the API results for the catalog and order history.

## Phase 2 — Catalog and orders

- [x] Connect create, edit, visibility, and delete actions to the category and menu item endpoints.
- [x] Use category IDs for assignment and filtering. Offer items in POS only if the item and its category are available.
- [x] Load food orders from the server with pagination and search. Staff with payment permission can settle unpaid orders.
- [x] Keep form inputs open on API errors and prevent repeated submissions while an order or payment is processing.

## Phase 3 — POS checkout

- [x] Connect the POS modal from Food Orders, the dashboard, and both booking screens.
- [x] Use optional table and customer references. Customer lookup and quick add attach the selected customer profile ID to the order.
- [x] Submit item IDs and quantities with the chosen payment mode. The server stores prices, line totals and the final order total.
- [x] Reuse idempotency keys when retrying the same order or settlement request.
- [ ] Connect automatic card terminal payments when the backend gains a terminal provider.

## Verification

The frontend build and lint checks run with `pnpm build` and `pnpm lint`. PostgreSQL tests verify availability rules, tenant isolation, pricing, idempotent checkout, and payment settlement. A local browser test verified category and menu creation, pay-later checkout, manual settlement, and paid history after reload.
