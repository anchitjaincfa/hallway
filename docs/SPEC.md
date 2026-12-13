# Hallway — product and engine spec

Every rule here is implemented once, in `lib/engine/*`, and exposed only through `lib/hallway.ts`.
If the UI and this file disagree, this file wins and the UI has a bug.

## 1. Units and conventions

- Money: integer **cents** everywhere. Display via `formatCents` only (`$1,228.20`; whole-dollar
  amounts may render as `$89`).
- Fees: basis points. `PLATFORM_FEE_BPS = 800` (8%, paid by the vendor out of gross).
  `fee = Math.round(gross * PLATFORM_FEE_BPS / 10000)`, `payout = gross − fee`.
- Time: epoch milliseconds in the engine. Display in `America/Los_Angeles` only.
- Demo clock starts at **Mon 2026-12-14 09:00 PST** (`2026-12-14T17:00:00Z`). It only moves forward
  (+1 hour, +1 day, jump to next close). Reset returns to the seed.

## 2. Entities

- **Building** `{ id, slug, name, address, city, units, managerName }`
- **Resident** `{ id, buildingId, unit }` — the demo user is `r-you`, Unit 4B, The Calloway.
- **Vendor** `{ id, name, category, serviceArea }` — the demo vendor is Brightside Home Cleaning.
- **Drop** (a vendor's group offer for one building)
  `{ id, buildingId, vendorId, title, description, category, regularPriceCents,
     tiers: {minUnits, priceCents}[], maxUnits, closesAt, service: {startsAt, endsAt,
     slotMinutes, crews}, createdAt }`
  plus approval state from events: `pending | approved(at) | declined(at, reason)`.
  `opensAt = approval time`.
- **Commitment**: derived from `join`/`leave` events; a resident has at most one active
  commitment per drop. Rejoining after leaving is allowed.

## 3. Events (append-only; world = fold(events with at ≤ now))

`drop_created`, `drop_approved`, `drop_declined {reason}`, `joined {residentId, dropId, cardLast4}`,
`left {residentId, dropId}`. Seed events (including scripted *future* neighbor joins/leaves) are
regenerated deterministically from `lib/seed.ts`; only user events and the clock are persisted
(`localStorage["hallway:v1"] = { version: 1, seedVersion, nowMs, userEvents, managerBuildingId }`).
A seedVersion mismatch or unreadable data resets the demo and says so. A `storage` listener adopts
changes made in another tab instead of overwriting them.

**Fold order and conflicts.** Events are applied in (`at`, source: seed before user, sequence)
order. Each event is re-checked against the §7 rules at its own `at` by the same `check` function
the commands use. An invalid event (a join to a full or closed drop, a duplicate join, a leave with
no commitment, a late approval) is a no-op recorded in `world.rejected`. Scripted *future* events
reference invented neighbors only, never `r-you` (the visitor's own seeded joins are all in the past). This settles every collision between the visitor's actions
and scripted neighbors deterministically (e.g. a scripted join that would exceed capacity after
the visitor filled the drop is simply dropped).

## 4. Drop validation (`validateDropDraft(draft, building, now)`)

Errors are returned per field; all must pass.

1. `title` 3–80 chars; `description` ≤ 400 chars.
2. `regularPriceCents` integer, 100 ≤ x ≤ 500,000.
3. 1–4 tiers. Each `minUnits` integer ≥ 2, strictly increasing. Each `priceCents` integer ≥ 100,
   strictly decreasing, and **every tier price < regular price**.
4. `maxUnits` integer, ≥ last tier's `minUnits`, ≤ `building.units`.
5. `closesAt` > now + 1 hour and ≤ now + 7 days (card holds expire after about 7 days).
6. Service window: `startsAt ≥ closesAt`, `endsAt > startsAt`, window ≤ 12 hours (one service
   day, so the stop sheet never schedules a 2am visit).
   `slotMinutes` integer 5–240, `crews` integer 1–10, and the capacity must fit:
   `ceil(maxUnits / crews) × slotMinutes ≤ window minutes`.

Approval: the manager may approve only while `now < closesAt − 1 hour`; otherwise the approve
command fails with "Too close to the deadline. Ask the vendor to repost." A pending drop whose
`closesAt` passes becomes `expired`.

## 5. Status (derived at `now`)

| Status | Condition |
|---|---|
| `pending` | not yet approved/declined, now < closesAt |
| `declined` | declined |
| `expired` | never approved, now ≥ closesAt |
| `live` | approved, now < closesAt, active count < maxUnits |
| `full` | approved, now < closesAt, active count = maxUnits |
| `succeeded` | approved, now ≥ closesAt, count at close ≥ goal |
| `missed` | approved, now ≥ closesAt, count at close < goal |

Residents see only `live`, `full`, `succeeded`, `missed` drops of their own building.

## 6. Pricing

- `goal = tiers[0].minUnits`.
- `reachedTier(count)` = the highest tier with `minUnits ≤ count`, else none.
- `currentPriceCents` = reached tier's price, or `null` if the goal isn't reached yet.
- `holdCents` (the authorized maximum shown before joining) = `tiers[0].priceCents`. The final
  charge is **never more than the hold**. It is *not* guaranteed to equal the price shown when you
  joined, because neighbors can leave. The join sheet says so plainly: "We place a simulated hold of
  up to $109. You pay $109, or less if more neighbors are in at the deadline ($89 at 15+)." The
  "or less" clause appears only when a lower tier exists (never on a single-tier drop). 
- `nextTier`, `unitsToNextTier` = the next tier above the current count (or the goal if none reached).
- More units never raise the price. Leaving can lower the count; the price then moves up the
  ladder, but never above the hold.

## 7. Commands

| Command | Fails when |
|---|---|
| `join(residentId, dropId, cardNumber)` | drop not `live` (full, closed, pending…); resident not in the drop's building; already joined; card is not a demo card. `4242 4242 4242 4242` succeeds; `4000 0000 0000 0002` is declined ("Your card was declined. No hold was placed."); anything else → "Use a demo card number. Hallway never takes real cards in this demo." |
| `leave(residentId, dropId)` | no active commitment; now ≥ closesAt |
| `createDrop(vendorId, draft)` | validation fails. New ids are deterministic: `d-u<n>`, n = 1 + drops the visitor has created |
| `simulateNeighbors(dropId, n)` (demo bar, `demo-add-neighbors`) | drop not joinable. Appends `joined` events, at now, for the next unused invented residents of the drop's building (id order; never `r-you`, never anyone the seed script references for that drop), under the normal join rules; stops at capacity. Without this a vendor-created drop could never reach its goal in a one-person demo. |
| `approveDrop(buildingId, dropId)` / `declineDrop(…, reason)` | wrong building; not pending; approval too late (see §4) |

Boundary: a join at exactly `closesAt` is rejected. Commitments counted at close are those whose
active state stood at `closesAt` (events with `at < closesAt`).

## 8. Settlement (pure, derived when now ≥ closesAt)

- `succeeded`: every commitment active at close is charged `finalPriceCents = reachedTier(countAtClose).priceCents`.
  `gross = n × finalPrice`, `fee`, `payout`. Each resident saves `regular − final`.
- `missed`: no charges. Every hold is released. The UI says "Goal missed. No one was charged."
- Stop sheet (vendor, `succeeded` only): commitments sorted by unit (floor number, then letter),
  assigned round-robin to crews 1..k; each crew's stops run back-to-back from `service.startsAt`
  in `slotMinutes` steps.

## 9. Viewer-scoped projections (what each side may see)

| Field | Resident (own building) | Manager (own building) | Vendor (own drops) |
|---|---|---|---|
| Count, goal, tiers, price, countdown | yes | yes | yes |
| Own commitment, hold, own charge | yes | — | — |
| Other residents' units | **never** | **never** (counts only) | only for `succeeded` drops (stop sheet) |
| Pending/declined drops | no | yes | yes |
| Gross, fee, payout | no | totals of resident savings only | yes |

These are tested: serialising a resident projection must not contain any other unit label.

## 10. Seed world (deterministic)

Buildings: **The Calloway** (212 units, Oakland, slug `calloway`), **Linden Court** (96, Berkeley,
`linden-court`), **Harbor & Pine** (148, Alameda, `harbor-pine`).
Vendors: Brightside Home Cleaning, Two Creeks Farm Box, Fold & Fetch Laundry, Spoke Doctor Mobile
Bike Repair. All invented.

| Drop | Building | Regular | Tiers | Cap | Closes (PT) | State at demo start | Scripted until close | Outcome without you → with you |
|---|---|---|---|---|---|---|---|---|
| `d-deepclean` Brightside deep clean | Calloway | $125 | 8→$109, 15→$89, 25→$79 | 30 | Fri Dec 18 23:59 | live, 11 joined | +4 joins, −1 leave | 14 @ $109 → **15 @ $89** |
| `d-producebox` Two Creeks 4-week box | Calloway | $152 | 10→$128, 20→$112 | 40 | Wed Dec 16 20:00 | live, 6 joined | +3 joins | 9, missed → **10 @ $128** |
| `d-laundry` Fold & Fetch wash & fold | Calloway | $60 | 6→$48, 12→$42 | 20 | Sat Dec 19 20:00 | pending approval | — | — |
| `d-biketune` Spoke Doctor tune-up | Calloway | $70 | 6→$55, 12→$45 | 25 | Sat Dec 5 (past) | succeeded, 18, you joined | — | you paid $45, saved $25 |
| `d-piebox` Two Creeks holiday pies | Calloway | $48 | 12→$39 | 30 | Wed Dec 9 (past) | missed, 7, you joined | — | not charged |
| `d-linden-clean` Brightside deep clean | Linden Court | $125 | 8→$109, 15→$89 | 20 | Thu Dec 17 22:00 | live, 4 joined | +2 | 6, missed |
| `d-harbor-windows` Brightside window wash | Harbor & Pine | $90 | 10→$65 | 16 | Fri Dec 11 (past) | succeeded, 12 | — | stop sheet + statement |

### 10.1 Seed timing (literal; all valid under §4 at their creation time — tested)

| Drop | Created (PT) | Approved (PT) | Closes (PT) / UTC | Service window (PT) | Slot × crews |
|---|---|---|---|---|---|
| `d-deepclean` | Sat, Dec 12, 9:00 AM | Sat, Dec 12, 10:00 AM | Fri, Dec 18, 11:59 PM / `2026-12-19T07:59Z` | Sat, Dec 19, 8:00 AM – 6:00 PM | 120 min × 8 |
| `d-producebox` | Thu, Dec 10, 11:00 AM | Thu, Dec 10, 12:00 PM | Wed, Dec 16, 8:00 PM / `2026-12-17T04:00Z` | Thu, Dec 17, 4:00 PM – 8:00 PM | 5 min × 1 |
| `d-laundry` | Mon, Dec 14, 8:30 AM | — (pending) | Sat, Dec 19, 8:00 PM / `2026-12-20T04:00Z` | Sun, Dec 20, 9:00 AM – 5:00 PM | 15 min × 2 |
| `d-biketune` | Sun, Nov 29, 10:00 AM | Sun, Nov 29, 3:00 PM | Sat, Dec 5, 8:00 PM / `2026-12-06T04:00Z` | Sun, Dec 6, 10:00 AM – 5:00 PM | 20 min × 2 |
| `d-piebox` | Thu, Dec 3, 10:00 AM | Thu, Dec 3, 12:00 PM | Wed, Dec 9, 8:00 PM / `2026-12-10T04:00Z` | Sat, Dec 12, 10:00 AM – 2:00 PM | 5 min × 1 |
| `d-linden-clean` | Fri, Dec 11, 9:00 AM | Fri, Dec 11, 2:00 PM | Thu, Dec 17, 10:00 PM / `2026-12-18T06:00Z` | Sat, Dec 19, 9:00 AM – 5:00 PM | 120 min × 5 |
| `d-harbor-windows` | Sat, Dec 5, 10:00 AM | Sat, Dec 5, 1:00 PM | Fri, Dec 11, 8:00 PM / `2026-12-12T04:00Z` | Sun, Dec 13, 9:00 AM – 5:00 PM | 45 min × 2 |

Scripted neighbor events (resident = k-th entry of the deterministic shuffle `neighborsFor(dropId)`; times PT; † = after demo start):

- `d-deepclean` joins (15): 2H Sat, Dec 12, 10:20 AM; 26G Sat, Dec 12, 11:05 AM; 8G Sat, Dec 12, 1:40 PM; 24A Sat, Dec 12, 6:15 PM; 4H Sat, Dec 12, 9:30 PM; 9B Sun, Dec 13, 8:10 AM; 7A Sun, Dec 13, 9:45 AM; 6E Sun, Dec 13, 12:30 PM; 4A Sun, Dec 13, 4:20 PM; 9F Sun, Dec 13, 7:05 PM; 24H Mon, Dec 14, 7:50 AM; 9A Tue, Dec 15, 12:00 PM†; 26C Wed, Dec 16, 7:30 PM†; 27E Thu, Dec 17, 9:15 PM†; 10F Fri, Dec 18, 10:40 PM†
- `d-producebox` joins (9): 26F Thu, Dec 10, 12:30 PM; 9H Fri, Dec 11, 8:00 AM; 28C Fri, Dec 11, 7:20 PM; 17G Sat, Dec 12, 9:10 AM; 26D Sun, Dec 13, 11:00 AM; 12E Sun, Dec 13, 8:45 PM; 15B Mon, Dec 14, 6:00 PM†; 16C Tue, Dec 15, 9:30 AM†; 8B Wed, Dec 16, 5:45 PM†
- `d-biketune` joins (17): 27G Sun, Nov 29, 4:00 PM; 17B Sun, Nov 29, 11:00 PM; 27D Mon, Nov 30, 6:00 AM; 20F Mon, Nov 30, 1:00 PM; 19B Mon, Nov 30, 8:00 PM; 6F Tue, Dec 1, 3:00 AM; 17H Tue, Dec 1, 10:00 AM; 6C Tue, Dec 1, 5:00 PM; 14A Wed, Dec 2, 12:00 AM; 3A Wed, Dec 2, 7:00 AM; 12D Wed, Dec 2, 2:00 PM; 9A Wed, Dec 2, 9:00 PM; 10H Thu, Dec 3, 4:00 AM; 25A Thu, Dec 3, 11:00 AM; 9H Thu, Dec 3, 6:00 PM; 17A Fri, Dec 4, 1:00 AM; 6G Fri, Dec 4, 8:00 AM
- `d-piebox` joins (6): 8D Thu, Dec 3, 1:00 PM; 16H Fri, Dec 4, 4:00 AM; 19E Fri, Dec 4, 7:00 PM; 6B Sat, Dec 5, 10:00 AM; 5G Sun, Dec 6, 1:00 AM; 9D Sun, Dec 6, 4:00 PM
- `d-linden-clean` joins (6): 13E Fri, Dec 11, 3:00 PM; 6B Sat, Dec 12, 1:00 AM; 3E Sat, Dec 12, 11:00 AM; 13G Sat, Dec 12, 9:00 PM; 3G Tue, Dec 15, 10:00 AM†; 12C Wed, Dec 16, 3:00 PM†
- `d-harbor-windows` joins (12): 7F Sat, Dec 5, 2:00 PM; 10C Sat, Dec 5, 11:00 PM; 13H Sun, Dec 6, 8:00 AM; 7A Sun, Dec 6, 5:00 PM; 14H Mon, Dec 7, 2:00 AM; 3B Mon, Dec 7, 11:00 AM; 16E Mon, Dec 7, 8:00 PM; 17F Tue, Dec 8, 5:00 AM; 17B Tue, Dec 8, 2:00 PM; 15B Tue, Dec 8, 11:00 PM; 13E Wed, Dec 9, 8:00 AM; 7G Wed, Dec 9, 5:00 PM
- `d-deepclean` leave: 8G at Thu, Dec 17, 8:00 AM†
- You (Unit 4B) joined: `d-biketune` Tue, Dec 1, 7:00 PM; `d-piebox` Sun, Dec 6, 12:00 PM


### 10.3 Window-wash stop sheet (literal; 12 stops, 45 min, 2 crews, Sun Dec 13)

| Crew 1 | Crew 2 |
|---|---|
| 3B 9:00 AM | 7A 9:00 AM |
| 7F 9:45 AM | 7G 9:45 AM |
| 10C 10:30 AM | 13E 10:30 AM |
| 13H 11:15 AM | 14H 11:15 AM |
| 15B 12:00 PM | 16E 12:00 PM |
| 17B 12:45 PM | 17F 12:45 PM |

Unit labels follow `^\d{1,2}[A-H]$`: floors from 2 upward, letters A–H, first *N* labels for an
*N*-unit building. Every unit has an (invented) resident record.

### 10.4 Hand-checked golden numbers (asserted literally in tests)

- deep clean with you: 15 × $89 = **$1,335.00** gross, fee **$106.80**, payout **$1,228.20**; you save $36.
- deep clean without you: 14 × $109 = $1,526.00 gross, fee $122.08, payout $1,403.92.
- produce box with you: 10 × $128 = **$1,280.00**, fee **$102.40**, payout **$1,177.60**.
- bike tune-up: 18 × $45 = **$810.00**, fee **$64.80**, payout **$745.20**; residents saved $450.00.
- window wash: 12 × $65 = **$780.00**, fee **$62.40**, payout **$717.60**.

## 11. Shared test ids (cross-surface e2e depends on these; do not rename)

List-scoped ids must be looked up *inside* their card (`drop-card-<dropId>`), because they repeat on
list pages.

- Shell and demo bar: `nav-resident`, `nav-manager`, `nav-vendor`, `clock-now`, `clock-plus-hour`,
  `clock-plus-day`, `clock-jump-close`, `demo-reset`, `demo-notice`.
- Drops (resident and shared): `drop-card-<dropId>`, inside it `drop-count`, `drop-goal`,
  `drop-price`, `drop-status`, `drop-countdown`; detail page `join-button`, `card-input`,
  `join-submit`, `join-error`, `leave-button`, `my-charge-<dropId>`, `demo-add-neighbors`,
  `not-found`, `private-building`.
- Manager: `approve-<dropId>`, `decline-<dropId>`, `decline-reason`, `decline-submit`,
  `manager-building-select`, `poster-qr`, `manager-stat-savings`.
- Vendor: `vendor-new-drop`, `vendor-drop-<dropId>`, `vendor-gross`, `vendor-fee`, `vendor-payout`,
  `stop-sheet`, `field-error-<field>`, `create-submit`.

## 12. Facade contract, routes and file ownership

### 12.1 Facade (`lib/hallway.ts` + `lib/useHallway.ts`): the only domain imports allowed in UI code

```ts
// lib/useHallway.ts (client hook)
useHallway(): Hallway | null        // null on the server and first client render; use <MountGate>
Hallway = {
  now: Ms; notice: string | null;
  resident: { home(): ResidentHome | null; drop(id): ResidentDropView | null;
              buildingBySlug(slug): {name, slug, city, units} | null;
              join(id, cardNumber): Result<null>; leave(id): Result<null> };
  manager:  { buildingId; buildings(); dashboard(): ManagerDashboard | null; setBuilding(id);
              approve(id): Result<null>; decline(id, reason): Result<null> };
  vendor:   { dashboard(): VendorDashboard | null; drop(id): VendorDropView | null; buildings();
              preview(draft): DraftPreview; create(draft): {ok:true, dropId} | {ok:false, error, fields} };
  demo:     { nextClose: Ms | null; advance("hour" | "day"); jumpToNextClose();
              addNeighbors(id, n): Result<number>; reset(); dismissNotice() };
}
// lib/hallway.ts (pure, server-safe): formatCents, parseDollars, formatDateTime, formatDate, formatTime, formatWindow,
// formatCountdown, toPacificLocal, parsePacificLocal, STATUS_LABEL, CATEGORY_LABEL, BRAND,
// DEMO_CARD_OK, DEMO_CARD_DECLINED, MAX_TIERS, PLATFORM_FEE_BPS, DAY, HOUR, MINUTE + view types.
```

Identities are fixed per surface: resident = you (Unit 4B, The Calloway); vendor = Brightside Home
Cleaning; manager = the building chosen in the manager's selector (default The Calloway). The
facade never exports the world, the event log or the store.

### 12.2 Routes

| Route | Surface | Owner (M3) |
|---|---|---|
| `/` | Landing | D |
| `/how-it-works` | Explainer for all three sides | D |
| `/b/[slug]` | Resident building page (other buildings show `private-building`) | A |
| `/b/[slug]/d/[dropId]` | Drop detail, join/leave, outcome | A |
| `/me` | Your drops and receipts | A |
| `/manager` | Manager dashboard + approvals | B |
| `/manager/poster` | Printable lobby poster with QR | B |
| `/vendor` | Vendor dashboard | C |
| `/vendor/new` | Create a drop | C |
| `/vendor/d/[dropId]` | Vendor drop detail, stop sheet, statement | C |

Dynamic routes are a server `page.tsx` that renders a client child; unknown ids render an in-page
`not-found` state (never `notFound()`, since drops created in the browser don't exist on the server).

### 12.3 File ownership

- **M2 (foundation) owns and freezes:** `lib/**`, `components/**` (shared primitives), `app/layout.tsx`,
  `app/globals.css`, every route stub, `package.json`, configs, CI. Agents may not edit these. A needed
  facade or primitive change is reported back and made centrally.
- **M3 agents edit only:** their own route folders (table above), `*.module.css` files inside them, and
  `tests/e2e/<surface>.e2e.spec.ts`.
- The cross-surface a11y pass and the cross-surface golden e2e belong to M4.
