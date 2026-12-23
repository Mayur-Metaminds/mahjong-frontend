# Unified Customer Bill — Plan

## Goal
Provide a single unified bill per customer session combining **Table Booking(s)**, **Food Order(s)**, and **All Payments & Refunds**, with a summary table on the Dashboard and a dedicated **Bills** section (plus a **Bill Detail** view).

---

## 1. Strict Matching Rules (No Schema Changes Needed)
A `FoodOrder` is unified into a `TableBooking` (or group `BookingOrder`) session bill **only when**:
1. `foodOrder.bookingId` directly references a booking in that session, **OR**
2. **All 3 conditions match together:**
   - **Same table:** `foodOrder.tableId === booking.tableId`
   - **Same session window:** `foodOrder.createdAt` is within `booking.startsAt` .. `booking.endsAt`
   - **Same customer (ID or mobile):**
     - `foodOrder.customerProfileId === booking.customerProfileId` (when set), **OR**
     - normalized `foodOrder.customerPhone` matches the booking's customer phone (`customer.phone` / `guestPhone`).

*(Food orders from a different customer/mobile, a different table, or outside that session window remain separate.)*

---

## 2. Backend (`mahjong-backend`)
- **Unified Bills Query (`GET /api/v1/store/bills` & `GET /api/v1/store/bills/:id`):**
  - Guarded by `@RequirePermission({ scope: 'store', action: 'read', resource: 'Booking' })` (or `Payment`).
  - Loads store `TableBooking`s (grouped by `bookingOrderId` when part of a multi-table group booking), matches eligible `FoodOrder`s using the strict rule above, and aggregates `PaymentTransaction`s (`bookingId`, `bookingOrderId`, `foodOrderId`).
  - Returns per-bill totals: `tableTotal`, `foodTotal`, `taxTotal`, `grandTotal`, `paidAmount`, `balanceDue`, `paymentStatus`, plus itemized breakdown for the detail view.

---

## 3. Frontend (`mahjong-frontend`)
- **Dummy / Preview First (optional before wiring API):**
  - Add a compact **Unified Bills** preview table on `OverviewScreen` (Dashboard).
  - Add a **Bills** page (`/:storeSlug/bills` in Sidebar + `router.tsx`) with search/filter and a **Bill Detail** view (`/:storeSlug/bills/:billId`) containing 3 sections:
    1. **Table Booking(s):** Table(s), slot/date/time, seats, table charge, status.
    2. **Food Order(s):** Order ref(s), itemized dishes + add-ons, food charge, status.
    3. **All Payments & Refunds:** Combined payment timeline (UPI, Cash, Card, NetBanking, Razorpay) across table and food.
- **API Integration:**
  - Replace dummy data with RTK Query endpoints (`billsApi.ts`) once the backend endpoints are ready.
