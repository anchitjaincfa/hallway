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
(`localStorage["hallway:v1"] = { version: 1, seedVersion, nowMs, userEvents }`). A seedVersion
mismatch resets the demo and says so.

## 4. Drop validation (`validateDropDraft(draft, building, now)`)

Errors are returned per field; all must pass.

1. `title` 3–80 chars; `description` ≤ 400 chars.
2. `regularPriceCents` integer, 100 ≤ x ≤ 500,000.
3. 1–4 tiers. Each `minUnits` integer ≥ 2, strictly increasing. Each `priceCents` integer ≥ 100,
   strictly decreasing, and **every tier price < regular price**.
4. `maxUnits` integer, ≥ last tier's `minUnits`, ≤ `building.units`.
5. `closesAt` > now + 1 hour and ≤ now + 7 days (card holds expire after about 7 days).
6. Service window: `startsAt ≥ closesAt`, `endsAt > startsAt`, window ≤ 3 days.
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
  charge is **never more than the hold**.
- `nextTier`, `unitsToNextTier` = the next tier above the current count (or the goal if none reached).
- More units never raise the price. Leaving can lower the count; the price then moves up the
  ladder, but never above the hold.

## 7. Commands

| Command | Fails when |
|---|---|
| `join(residentId, dropId, cardNumber)` | drop not `live` (full, closed, pending…); resident not in the drop's building; already joined; card is not a demo card. `4242 4242 4242 4242` succeeds; `4000 0000 0000 0002` is declined ("Your card was declined. No hold was placed."); anything else → "Use a demo card number. Hallway never takes real cards in this demo." |
| `leave(residentId, dropId)` | no active commitment; now ≥ closesAt |
| `createDrop(vendorId, draft)` | validation fails |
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

**Hand-checked golden numbers** (asserted literally in tests):

- deep clean with you: 15 × $89 = **$1,335.00** gross, fee **$106.80**, payout **$1,228.20**; you save $36.
- deep clean without you: 14 × $109 = $1,526.00 gross, fee $122.08, payout $1,403.92.
- produce box with you: 10 × $128 = **$1,280.00**, fee **$102.40**, payout **$1,177.60**.
- bike tune-up: 18 × $45 = **$810.00**, fee **$64.80**, payout **$745.20**; residents saved $450.00.
- window wash: 12 × $65 = **$780.00**, fee **$62.40**, payout **$717.60**.

## 11. Shared test ids (cross-surface e2e depends on these; do not rename)

`role-switch`, `clock-now`, `clock-plus-hour`, `clock-plus-day`, `clock-jump-close`, `demo-reset`,
`drop-card-<dropId>`, `drop-count`, `drop-goal`, `drop-price`, `drop-status`, `join-button`,
`card-input`, `join-submit`, `join-error`, `leave-button`, `my-charge-<dropId>`,
`approve-<dropId>`, `decline-<dropId>`, `vendor-new-drop`, `vendor-drop-<dropId>`,
`vendor-gross`, `vendor-fee`, `vendor-payout`, `stop-sheet`.
