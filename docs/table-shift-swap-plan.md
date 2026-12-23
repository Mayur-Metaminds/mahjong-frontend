# Table Shift, Swap & Hold — Detailed Execution Plan

## 1. Overview & Goals
Upgrade the existing single-table, free-only `reassign-table` flow into a complete **Table Shift & Swap** system supporting:
- **Normal slot bookings**, **custom-time bookings**, and **multi-table group bookings** (`bookingOrderId`).
- **Time shifting with locked duration:** Changing `startsAt` automatically sets `endsAt = newStartsAt + originalDurationMs` (e.g., a 2-hour `3:00–5:00 PM` booking can shift to `4:00–6:00 PM`, preserving duration).
- **Conflict detection & resolution** when the target table/window is busy:
  1. **Swap (`A ↔ B`)** with the conflicting booking (checking **before and after** turnaround windows on *both* tables).
  2. **Chain Shift** (move the conflicting booking to a free table first, then move this booking in — atomically).
  3. **Override & Cancel** the conflicting booking(s) with an explicit **Refund** or **Do Not Refund** choice.
  4. **Cancel** the operation cleanly.
- **Hold protection:** Atomic row locking during shift/swap plus an optional **"Hold vacated table"** option so the vacated/target table is not cancelled or grabbed by someone else mid-shift.
- **Food order safety:** Table shifting is primarily used before food orders/settlement; settled food orders are never modified, and any linked open `FoodOrder` keeps its `bookingId` intact for the Unified Bill.

---

## 2. Core Business Rules & Edge-Case Guards

### 2.1 Duration & Store Hours
- **Locked duration:** `durationMs = currentEndsAt.getTime() - currentStartsAt.getTime()`. If `newStartsAt` is provided, `newEndsAt = new Date(newStartsAt.getTime() + durationMs)`.
- Validate `newStartsAt` / `newEndsAt` against store operating hours (and reject or require override if crossing closing time / midnight).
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
- For open/shared tables, allow remapping `seatPositions` (`N`, `E`, `S`, `W`) if the same seat letters are occupied on the target table.
- If `targetTable.configurationId !== sourceTable.configurationId`, surface a clear price-difference notice in the preview; keep existing paid amount intact unless an explicit adjustment is requested.

### 2.5 Group Bookings (`bookingOrderId`)
- Allow shifting an individual table inside a `bookingOrder` (removing the current `'A table in a booking order cannot be reassigned individually'` blocker).
- Time shifts on a group booking can optionally apply to the single table or all tables in the group (`applyTimeToGroup?: boolean`).

### 2.6 Override & Refund
- Requires `override:Booking` permission + non-empty `overrideNote`.
- `refundConflicting: boolean`:
  - `true`: Cancels conflicting booking(s) and records/initiates refund for paid amounts.
  - `false`: Cancels conflicting booking(s) without issuing an automatic refund (logged in audit).

### 2.7 Hold Option
- **During shift/swap:** Lock all involved `GameTable` rows in **sorted UUID order** (`FOR UPDATE`) inside one transaction to eliminate double-booking races.
- **After shift (`holdVacatedTable?: boolean`):** Optionally create/keep a short hold on the vacated table (using store `holdTtlMinutes` or explicit duration) so no one books it immediately while staff completes table adjustments.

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
   - `refundConflicting?: boolean` (used when `mode === 'override'`)
   - `overrideNote?: string` (required when `mode === 'override'`)
   - `holdVacatedTable?: boolean`
   - `applyTimeToGroup?: boolean`

### 3.2 Controller (`src/modules/bookings/controllers/bookings.v1.controller.ts`)
- `POST /store/bookings/:bookingId/shift/preview` (`@RequirePermission({ scope: 'store', action: 'update', resource: 'Booking' })`)
- `POST /store/bookings/:bookingId/shift` (`@RequirePermission({ scope: 'store', action: 'update', resource: 'Booking' })`; additionally asserts `override:Booking` in service when `mode === 'override'`)

### 3.3 Repository & Service (`bookings.repository.ts`, `bookings.service.ts`)
- **Preview (`previewShift`):**
  - Loads source booking + session + table + turnaroundMs.
  - Finds overlapping active bookings/sessions on `targetTableId` in `[startsAt - turnaroundMs, endsAt + turnaroundMs]`.
  - If 1 conflicting booking exists, checks `swapEligible` (checks `Table A` around conflicting booking's `[startsAt - turnaroundMs, endsAt + turnaroundMs]` excluding source booking, plus capacity/mode).
  - Finds `freeTablesForConflicting` (other active tables free during conflicting booking's padded window with sufficient capacity) for `chain_move`.
  - Warns if open/unsettled `FoodOrder` rows are linked to the booking.
  - Returns `{ canShiftDirectly, targetEndsAt, conflicts, swapEligible, swapBlockReason, freeTablesForConflicting, linkedOpenFoodOrderCount, priceDifferenceMinorUnits }`.
- **Execute (`executeShift`):**
  - Locks all involved table IDs in sorted order inside `this.write(...)` transaction.
  - Re-validates the chosen `mode` (`move` / `swap` / `chain_move` / `override`) against live locked rows.
  - Updates `TableBooking` / `TableSession` table references, seat positions, and `startsAt` / `endsAt` (preserving `FoodOrder.bookingId` and optionally updating `tableId`/`tableName` on open food orders).
  - If `holdVacatedTable`, creates/applies hold on the vacated table.
  - Writes structured domain audit entries (`booking.shift`, `booking.swap`, `booking.chainShift`, `booking.overrideShift`).

---

## 4. Frontend Changes (`mahjong-frontend`)

### 4.1 API (`src/modules/bookings/api/bookingsApi.ts`)
- Add `previewBookingShift` mutation (`POST /store/bookings/:id/shift/preview`).
- Add `shiftBooking` mutation (`POST /store/bookings/:id/shift`), invalidating `Bookings`, `Tables`, and `TimeSlots` tags.

### 4.2 UI (`src/modules/bookings/components/BookingOperations.tsx` & `BookingDetailScreen.tsx`)
Replace/upgrade the **Reassign Table** modal with **Shift / Swap Table**:
1. **Inputs:**
   - **Target Table** dropdown (shows all active tables, including cross-type with badge).
   - **Shift Time (optional):** Start time picker; displays auto-calculated **End Time** (`+ original duration`, read-only).
   - **Seats** selector (when target seats differ or open seats collide).
   - **Hold vacated table** checkbox.
2. **Live Preview & Conflict Alert:**
   - Debounced/automatic call to `previewBookingShift` when target table or start time changes.
   - If **free**: shows green confirmation + **"Confirm Shift"**.
   - If **busy**: shows Conflict Alert listing conflicting customer name(s), phone, time, and paid status, plus resolution options:
     - **Swap Tables (`A ↔ B`)** (shown when `swapEligible`, or shows `swapBlockReason` e.g. *"Table A has another booking at 5:00 PM"*).
     - **Move Conflicting Booking First** (select free table from `freeTablesForConflicting` and execute `chain_move`).
     - **Override & Cancel Conflicting Booking(s)** (requires override note + **Refund now** / **Do not refund** radio toggle).
     - **Cancel** button.

---

## 5. Verification Plan
- **Backend Unit & E2E Tests:**
  - Free move (same time & shifted time with locked duration).
  - Turnaround buffer rejection (before & after).
  - Swap `A ↔ B` success and rejection when `Table A` has an adjacent booking.
  - Chain shift `B → C` then `A → B` atomicity (rollback on failure).
  - Override with `refundConflicting: true` vs `false` + permission check.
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
| **F. Busy Target → Override & Cancel** | Requires `override:Booking` permission + `overrideNote` | Cancels conflicting booking(s) on target table; admin chooses **Refund now** vs **Do not refund**. |
| **G. Hold Option** | Checkbox: *"Hold vacated table"* / *"Hold during shift"* | Locks tables `FOR UPDATE` during the transaction so no one grabs them mid-shift; optionally places a temporary hold on the vacated table. |
| **H. Multiple Overlapping Bookings** | Long custom window overlaps 2+ separate bookings on target | Swap is disabled (cannot 1-to-1 swap); must use **Chain Shift** or **Override & Cancel**. |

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

## 8. Decision Questions & Examples (To Finalize Rules)
1. **Duration lock:** *Example:* Vishal booked `Table 03` for 2 hours (`3:00–5:00 PM`). Shifting to `4:00 PM` auto-locks `endsAt` to `6:00 PM` — confirm if staff should never extend/shorten during a shift.
2. **Store hours / midnight:** *Example:* Store closes at `11:00 PM`; shifting `9:30–11:30 PM` — block or allow with override?
3. **Turnaround buffer:** *Example:* `15 min` buffer, `Table 04` ends at `3:50 PM` — block `4:00–6:00 PM` or allow override?
4. **Cross-type shifts & pricing:** *Example:* `Grand Salon` (₹6,000) → `Isprava Lounge` (₹10,000) — allow cross-type? Keep paid ₹6,000 or prompt for difference?
5. **Open/shared seat remapping:** *Example:* `Table 01` (`N, E`) → `Table 02` where `N` is taken — auto-remap to `S, W`, manual pick, or block?
6. **Group bookings (`bookingOrderId`):** *Example:* `Table 03` + `Table 04` (`3:00–5:00 PM`) — allow shifting `Table 03` alone, or require time shifts to move all tables in the group?
7. **Swap time handling:** *Example:* `Table 03` (`3:00–5:00`) ↔ `Table 04` (`4:00–6:00`) — keep each customer's time (recommended) or only swap identical slots?
8. **2+ overlapping bookings:** Confirm disabling **Swap** and offering only **Chain Shift** or **Override & Cancel**.
9. **Override without refund:** Who can choose *"Do not refund"* (all override-permitted staff or only `OrgOwner`/`OrgAdmin`/`StoreManager`), and should Razorpay refunds trigger automatically when *"Refund now"* is chosen?
10. **Hold vacated table duration:** Should holding `Table 03` after shifting use store `holdTtlMinutes` (e.g. 15 min), session end, or manual release?
11. **Open food orders in between:** Confirm whether to warn staff when open food orders exist and update `tableId`/`tableName` on open orders while leaving settled orders untouched.
