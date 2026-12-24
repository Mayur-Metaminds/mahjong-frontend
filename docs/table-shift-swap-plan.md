# Table Shift, Swap & Hold — Detailed Execution Plan

## 1. Overview & Goals
Upgrade the existing single-table, free-only `reassign-table` flow into a complete **Table Shift & Swap** system supporting:
- **Normal slot bookings**, **custom-time bookings**, and **multi-table group bookings** (`bookingOrderId`).
- **Time shifting with locked duration:** Changing `startsAt` automatically sets `endsAt = newStartsAt + originalDurationMs` (e.g., a 2-hour `3:00–5:00 PM` booking can shift to `4:00–6:00 PM`, preserving duration).
- **Conflict detection & resolution** when the target table/window is busy:
  1. **Swap (`A ↔ B`)** with the conflicting booking (checking **before and after** turnaround windows on *both* tables).
  2. **Chain Shift** (move the conflicting booking to a free table first, then move this booking in — atomically).
  3. **Override & Cancel** the reviewed conflicting bookings and mark any paid balance as **Refund pending** for manual processing.
  4. **Hold for Later** to save the proposed shift and keep the existing seat assignments until staff resume it.
  5. **Cancel** the operation cleanly.
- **Hold protection** includes row locking during execution and an optional **Hold Vacated Table** action for staff who need to keep the freed table reserved after the shift.
- **Food order safety:** Table shifting is primarily used before food orders/settlement; settled food orders are never modified, and any linked open `FoodOrder` keeps its `bookingId` intact for the Unified Bill.

---

## 2. Core Business Rules & Edge-Case Guards

### 2.1 Duration & Store Hours
- **Locked duration:** `durationMs = currentEndsAt.getTime() - currentStartsAt.getTime()`. If `newStartsAt` is provided, `newEndsAt = new Date(newStartsAt.getTime() + durationMs)`.
- Validate `newStartsAt` and `newEndsAt` against the store's operating hours. Reject shifts outside the operating window for the destination date. Keep a standard slot only when both shifted times match an effective slot. Private bookings can shift to custom time.
- Only active bookings (`confirmed`, `checked-in`, or `held`) can be shifted; `cancelled`, `completed`, and `no-show` bookings are rejected.

### 2.2 Turnaround Buffer (Before & After)
- Every overlap check uses the store's turnaround padding (`tables.turnaroundMs`):
  `[candidateStartsAt - turnaroundMs, candidateEndsAt + turnaroundMs]`.
- Checks apply **both before and after** the target window on every affected table.

### 2.3 Swapping (`Table A ↔ Table B`)
- Eligible only when there is **exactly 1** conflicting booking on `Table B` (cannot 1-to-1 swap if 2+ separate bookings overlap a long custom window).
- **Customer times stay with each customer:**
  - Booking 1 moves `Table A → Table B` at `T1` (or `newT1`).
  - Booking 2 moves `Table B → Table A` at `T2` (its original promised time).
- **Both directions checked:**
  - `Table B` must have no *other* conflicts around `T1` (padded) and `targetB.maxPlayers >= booking1.seats`.
  - `Table A` must have no *other* conflicts around `T2` (padded) and `tableA.maxPlayers >= booking2.seats`.
  - Table mode compatibility (`open` vs `private`) must hold for both.

### 2.4 Seat Mapping & Table Type Differences
- Reject if `targetTable.maxPlayers < booking.bookedSeatCount`.
- For a compatible open/shared session, check the requested `seatPositions` against active held and booked seats. Return `hasSeatConflict` and the conflicting positions. For example, if staff request `N/E` and those two seats are booked, flag `N/E` and show `S/W` as available if both are free and fit the booking. Recheck after remapping. Bookings on seats outside the request do not block the move.
- For a one-booking move between shared sessions, transfer only that booking and its seat roster. Updating the source `TableSession.tableId` would move every booking in the session through the existing foreign key.
- If `targetTable.configurationId !== sourceTable.configurationId`, surface a clear price-difference notice in the preview; keep existing paid amount intact unless an explicit adjustment is requested.

### 2.5 Group Bookings (`bookingOrderId`)
- Allow shifting an individual table inside a `bookingOrder` (removing the current `'A table in a booking order cannot be reassigned individually'` blocker).
- Time shifts on a group booking can optionally apply to the single table or all tables in the group (`applyTimeToGroup?: boolean`).

### 2.6 Override & Refund
- Requires booking cancel and override permissions, a non-empty `overrideNote`, and explicit confirmation of the exact affected bookings. Show all affected lines when an override would cancel a group order. Checked-in bookings are ineligible for cancellation.
- Cancel the reviewed conflicts and apply the existing cancellation payment statuses in the same transaction as the shift. Paid bookings or orders with a refundable balance enter `refund_pending`. Unpaid cancellations enter `cancelled`.
- Staff process the payment manually through the existing refund workflow. For an online payment, staff use the payment provider. Automated refund initiation is a later feature.

### 2.7 Hold Option
- **During shift/swap:** Lock all involved `GameTable` rows in **sorted UUID order** (`FOR UPDATE`) inside one transaction to eliminate double-booking races.
- **Hold for Later:** Save the booking, proposed table, window, and requested seats as a pending shift. The source booking and any conflicting bookings keep their existing table, seats, and payment status. The occupied target remains reserved by its existing bookings. Staff can reopen the saved shift after refreshing or signing back in, change the destination or seats, get a fresh preview, and confirm or release the pending shift. A failed confirmation leaves it available to resume.
- **Hold Vacated Table (`holdVacatedTable?: boolean`):** A successful shift can create a staff reservation for the freed source table and its original booking window. The hold stays until staff use it or release it. The reservation applies only to that window and uses no checkout hold TTL. Offer it only when the entire source table is free in that window after the move. If a swap or another booking would occupy the source, explain why the hold is unavailable.
- Use or release a staff hold explicitly. When using it for a booking or shift, consume it in the same transaction as the move or allocation. The floor and availability views show the held window, and other requests cannot allocate it.

**Example.** Staff want to move a two-seat booking to `N/E` on Table 02, but another customer has already booked those seats. Staff can select free `S/W`, save the shift and resume it later, or confirm an authorized cancellation that moves the other customer's paid balance to **Refund pending**. If the original table becomes empty after the move, staff can keep its freed booking window on hold for a later allocation.

---

## 3. Backend Changes (`mahjong-backend`)

### 3.1 DTOs (`src/modules/bookings/controllers/bookings.v1.dto.ts`)
1. `ShiftBookingPreviewV1Dto`:
   - `targetTableId: string` (`@IsUUID()`)
   - `startsAt?: string` (`@IsISO8601()`, optional — `endsAt` computed from original duration)
   - `seatPositions?: SeatPosition[]` (optional)
2. `ShiftBookingV1Dto extends ShiftBookingPreviewV1Dto`:
   - `mode: 'move' | 'swap' | 'chain_move' | 'override'`
   - `chainMovements?: Array<{ bookingId: string; targetTableId: string }>` (required when `mode === 'chain_move'`)
   - `reviewedConflictIds?: string[]` (required when `mode === 'override'`)
   - `overrideNote?: string` (required when `mode === 'override'`)
   - `holdVacatedTable?: boolean`
   - `applyTimeToGroup?: boolean`
   - `shiftHoldId?: string` (when resuming a saved shift)
   - `tableHoldId?: string` (when using a staff hold on the destination window)

### 3.2 Controller (`src/modules/bookings/controllers/bookings.v1.controller.ts`)
- `POST /store/bookings/:bookingId/shift/preview` (`@RequirePermission({ scope: 'store', action: 'update', resource: 'Booking' })`)
- `POST /store/bookings/:bookingId/shift` (requires booking update permission and additionally checks cancel and override permissions in override mode)
- Add save, read, and release operations for a pending shift scoped to its booking and store. Expose staff table holds in the table availability response with an ID for later use or release.

### 3.3 Repository & Service (`bookings.repository.ts`, `bookings.service.ts`)
- **Preview (`previewShift`):**
  - Loads source booking + session + table + turnaroundMs.
  - Finds overlapping active bookings/sessions on `targetTableId` in `[startsAt - turnaroundMs, endsAt + turnaroundMs]`.
  - If 1 conflicting booking exists, checks `swapEligible` (checks `Table A` around conflicting booking's `[startsAt - turnaroundMs, endsAt + turnaroundMs]` excluding source booking, plus capacity/mode).
  - Finds `freeTablesForConflicting` (other active tables free during conflicting booking's padded window with sufficient capacity) for `chain_move`.
  - Warns if open/unsettled `FoodOrder` rows are linked to the booking.
  - Returns `{ canShiftDirectly, targetEndsAt, hasSeatConflict, conflictingSeatPositions, availableSeatPositions, conflicts, swapEligible, swapBlockReason, freeTablesForConflicting, linkedOpenFoodOrderCount, priceDifferenceMinorUnits }`. Each override preview includes the full set of booking IDs staff would cancel.
- **Execute (`executeShift`):**
  - Locks all involved table IDs in sorted order inside `this.write(...)` transaction.
  - Revalidates the chosen `mode` (`move` / `swap` / `chain_move` / `override`) against live locked rows. Return a conflict and require a new preview if the reviewed bookings changed.
  - Updates `TableBooking` / `TableSession` table references, seat positions, and `startsAt` / `endsAt` (preserving `FoodOrder.bookingId` and optionally updating `tableId`/`tableName` on open food orders).
  - If `holdVacatedTable`, creates a staff shift hold using the existing table block inventory in the same transaction. Creating a vacated-table hold uses the existing table block permission.
  - Writes structured domain audit entries (`booking.shift`, `booking.swap`, `booking.chainShift`, `booking.overrideShift`).

---

## 4. Frontend Changes (`mahjong-frontend`)

### 4.1 API (`src/modules/bookings/api/bookingsApi.ts`)
- Add `previewBookingShift` mutation (`POST /store/bookings/:id/shift/preview`).
- Add `shiftBooking` mutation (`POST /store/bookings/:id/shift`) and hold operations. Invalidate the existing store `Bookings` and `Availability` tags when a shift or hold changes them.

### 4.2 UI (`src/screens/bookings/BookingDetailScreen.tsx`)
Add **Shift / Swap Table** to the active booking detail screen.
1. **Inputs:**
   - **Target Table** dropdown (shows all active tables, including cross-type with badge).
   - **Shift Time (optional):** Start time picker; displays auto-calculated **End Time** (`+ original duration`, read-only).
   - **Seats** selector (when target seats differ or open seats collide).
   - **Hold vacated table** checkbox.
2. **Live Preview & Conflict Alert:**
   - Call `previewBookingShift` when the target table, start time, or selected seats change. Confirm with the latest matching preview.
   - If **free**: shows green confirmation + **"Confirm Shift"**.
   - If the requested seats are occupied, show **Already booked** on those seats and let staff choose available seats. For other conflicts, show the affected bookings and fields the staff member has permission to read. Offer the applicable resolution options:
     - **Swap Tables (`A ↔ B`)** (shown when `swapEligible`, or shows `swapBlockReason` e.g. *"Table A has another booking at 5:00 PM"*).
     - **Move Conflicting Booking First** (select free table from `freeTablesForConflicting` and execute `chain_move`).
     - **Override & Cancel Conflicting Bookings** shows the full affected set for review and states which paid balances will move to **Refund pending**. Require an override note and confirmation.
     - **Hold for Later** saves the shift without cancelling bookings or changing payment statuses. Show **Resume Shift** and **Release Hold** when staff return.
     - **Cancel** button.
3. Show a held vacated table in the floor view with its reserved window and actions to use or release it.

---

## 5. Verification Plan
- **Backend Unit & E2E Tests:**
  - Free move (same time & shifted time with locked duration).
  - Turnaround buffer rejection (before & after).
  - Swap `A ↔ B` success and rejection when `Table A` has an adjacent booking.
  - Chain shift `B → C` then `A → B` atomicity (rollback on failure).
  - Two requested seats already booked. Verify the conflict flag, remap to free seats, and confirm that unrelated seats and bookings stay assigned.
  - Override with paid and unpaid bookings. Check permissions, require a fresh review when the affected IDs change, and verify that a paid cancellation enters `refund_pending` without a refund transaction.
  - Save a pending shift, reload, and resume after changing seats or table. Verify that holding alone changes no booking or payment status and that a failed resume keeps the saved shift.
  - Hold a vacated table and verify that only its reserved window is blocked. Verify manual release and atomic use by a later booking or shift.
  - Group booking single-table shift.
- **Frontend:** `tsc -b && vite build` + manual verification on normal, custom, and group bookings.

---

## 6. Permutations & Combinations Matrix

| Scenario | Condition / Check | Behavior |
|---|---|---|
| **A. Shift to Free Table (Same Time)** | Target table has no overlap in `[startsAt - turnaround, endsAt + turnaround]`, seats fit | Moves booking (or one table inside a group `bookingOrder`) atomically. Old table is freed (or held if requested). |
| **B. Shift Time (Same or New Table)** | New `startsAt` with locked duration (`endsAt = newStartsAt + originalDuration`) | Checks conflicts in the new padded window on the target table (works for moving earlier/later on the *same* table too). |
| **C. Seat Change During Shift** | Target has different capacity or partially occupied open seats | Remaps seat positions (`N/E/S/W`). Rejects if `target.maxPlayers < bookedSeats`. Shows price difference notice if table types differ. |
| **D. Busy Target → Swap (`A ↔ B`)** | Booking 1 (`Table A`, `T1`) ↔ Booking 2 (`Table B`, `T2`) | Checks **before & after** bookings + turnaround on **both** `Table A` and `Table B`, plus seat/mode compatibility for both. Swaps atomically in one transaction. |
| **E. Busy Target → Chain Shift** | Conflicting Booking 2 (`Table B`) → Free `Table C`, then Booking 1 (`Table A`) → `Table B` | Runs both moves in **one atomic DB transaction** (if step 2 fails, step 1 rolls back automatically). |
| **F. Busy Target → Override & Cancel** | Staff have cancel and override permissions and confirm the affected bookings | Cancels the reviewed conflicts and marks paid balances **Refund pending** for manual processing. |
| **G. Hold for Later** | Staff choose to defer the move | Saves the proposed shift. The existing bookings stay assigned. Staff can edit and resume the shift or release it later. |
| **H. Multiple Overlapping Bookings** | Long custom window overlaps 2+ separate bookings on target | Offer chain shift, override, or hold when eligible. A one-to-one swap is unavailable. |
| **I. Hold Vacated Table** | A completed shift frees the source table for the original booking window | Reserves the freed window until staff use or release the hold. |

---

## 7. Known Issues & Edge Cases
1. **Store Hours & Midnight Crossing:** Shifting `3:00–5:00` to `10:00 PM–12:00 AM` could cross closing time or midnight (`slotDate` changes); validate against store hours.
2. **Turnaround Buffer (Before & After):** An earlier booking ending at `3:50` or later booking starting at `6:10` can still conflict with a `4:00–6:00` shift if turnaround buffer applies.
3. **Swap (`A ↔ B`) When Times Differ:** Booking 1 (`Table A`, `3:00–5:00`) ↔ Booking 2 (`Table B`, `4:00–6:00`) keeps each customer's promised time (`Booking 1` → `Table B` at `3:00–5:00`; `Booking 2` → `Table A` at `4:00–6:00`), requiring checks on `Table B` before `4:00` and `Table A` after `5:00`.
4. **Shared / Open Tables:** If a table has 2 separate bookings (e.g., `N/E` = Customer 1, `S/W` = Customer 2), shifting targets a specific booking without moving the other customer.
5. **Price Difference:** Shifting from off-peak to peak or `Grand Salon` ↔ `Isprava Lounge` may have a different rate; keep paid amount intact and show a notice.
6. **Linked Food Orders:** Table shifting happens mostly before food orders/settlement; settled food orders are never modified, and any open linked `FoodOrder` keeps `bookingId` intact for the Unified Bill.
7. **Concurrent Booking Race:** Locking all involved table rows in sorted UUID order inside one transaction prevents double-booking between preview and confirmation.

---

## 8. Examples

- Moving a two-hour booking from 3 PM to 4 PM gives it a 6 PM end time. A shift from 9:30 PM to 11:30 PM is rejected if the store closes at 11 PM.
- With a 15-minute turnaround, an earlier booking ending at 3:50 PM conflicts with a 4 PM start. Staff review it using the same conflict options as an overlapping booking.
- Compatible cross-type moves show a rate notice and preserve the current bill. Staff select available seats explicitly when changing positions on a shared table.
- Staff can shift one table in an order or choose to shift all its active booking lines to the new start time. In a swap, each booking keeps its promised time unless staff explicitly change the initiating booking's start.
- Open food orders follow the moved booking through its existing `bookingId`. Updates to the food order's table fields apply to unpaid and partially paid orders.
