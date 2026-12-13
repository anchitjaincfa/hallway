# Hallway — plan

Source: Ideabrowser "Idea of the Day", 2026-12-12, "Groupon for apartment buildings"
("Turn apartment buildings into private buying clubs").

> Hallway is an original brand. Nothing in the product names, copies or imitates Groupon,
> Costco or any real vendor. Every building, person and vendor in the demo is invented.

## 1. The idea in one paragraph

A 200-unit building has 200 households paying 200 delivery fees and 200 full-price cleaning
bills, one elevator ride apart. Hallway gives each building a private page. A local vendor
(cleaner, farm box, laundry) posts a **drop**: a bulk rate that gets cheaper as more units
join ("15 units by Friday midnight → $89 deep clean, normally $125"). Residents tap in with
their own card. If the goal is hit by the deadline, each resident is charged the final price
on their own card. If it misses, nobody is charged. No pooled cash, no chasing Venmos. The
property manager gets it as a free resident perk and puts a QR code in the lobby. Vendors get
15+ stops in one elevator bank.

## 2. What we are building (and not)

A working, deployable **demo** of the full loop for all three sides, runnable by one person in
one browser:

| Side | Can do in the demo |
|---|---|
| Resident | See their building's live drops, the price ladder and countdown; join with a simulated card; leave before close; see the final charge (or "not charged") after close; see past drops and savings. |
| Property manager | See building participation; approve or decline vendor drops before residents see them; print a lobby poster with a QR code; copy a newsletter blurb. |
| Vendor | Create a drop with a tiered price ladder (validated); see status across buildings; after a drop succeeds, get the stop sheet (units + time slots) and payout statement. |

**Not in scope (recorded in LEDGER as next steps):** real payments (Stripe), real accounts/auth,
a shared multi-device backend, SMS/email notifications, waitlists, vendor onboarding/KYC,
multiple vendors competing for one slot.

**Honesty rules:** every payment surface is labelled *simulated*; no real card data is accepted
(only the demo test numbers); no invented market statistics in the UI beyond the two cited in
the source email, and those are attributed.

## 3. Architecture (deliberately small)

- **Next.js 16 (App Router) + TypeScript + plain CSS tokens**, no Tailwind, no server routes, no
  server actions. Deployed on Vercel, auto-deploy from the private GitHub repo.
- **All state is client-side**: an append-only **event log** in `localStorage`
  (versioned key `hallway:v1`), plus a **demo clock**. World state = `fold(events, now)`.
  Reset restores the seed.
- **One engine, one facade.** `lib/engine/*` holds every rule and every number (pure,
  deterministic, integer cents, injected clock). `lib/hallway.ts` is the only module UI code may
  import; it exposes view-model selectors and commands. UI never does arithmetic on money,
  counts or time. This is enforced by an ESLint `no-restricted-imports` rule **with a planted
  tripwire test** that proves the rule fires.
- **Settlement is derived, not scheduled.** When `now ≥ closesAt`, the drop's outcome and every
  charge are a pure function of the commitments that stood at `closesAt`. No cron, no
  "settle" event, idempotent by construction.
- **Viewer-scoped projections.** Selectors take a viewer (`resident:<id>`, `manager:<buildingId>`,
  `vendor:<id>`) and return only what that viewer may see. Residents never see other units;
  vendors see unit numbers only for drops that succeeded (needed to do the job); managers see
  counts only, for their own building only. Non-resident projections never carry resident ids or
  card digits.

```
app/ (routes, client components)  ──imports──▶  lib/hallway.ts (facade: selectors + commands)
components/ (UI primitives)                         │
                                                    ▼
                                    lib/engine/* (pure rules, money, time, fold, settle, validate)
                                    lib/seed.ts  (deterministic demo world)
                                    lib/store.ts (localStorage + demo clock + React hook)
```

## 4. Domain model

See `docs/SPEC.md` for exact fields and rules. Entities: Building, Resident, Vendor, Drop
(tiers, window, capacity, approval), Commitment (join/leave events), Settlement (derived).

## 5. Build steps (each ends with an independent Claude review gate)

| Step | Owner | Output | Gate |
|---|---|---|---|
| M0 Plan | me | `docs/PLAN.md`, `docs/SPEC.md`, `docs/LEDGER.md` | Plan review |
| M1 Scaffold | me | Next app from proven pinned baseline, Quality CI (lint, typecheck, vitest, build, Playwright), import-boundary rule + tripwire, Vercel project linked | Scaffold review (CI green, preview URL renders) |
| M2 Foundation | me | Engine (validate, fold, price, settle, projections), seed world, store + clock, facade, design tokens + UI primitives (AppShell with demo bar, Money, PriceLadder, ProgressMeter, Countdown, Button, Card, Field), golden tests with hand-checked numbers | Foundation review (engine numbers re-derived by reviewer) |
| M3 Surfaces | 4 parallel agents, one branch + PR each | A Resident (building page, drop detail, join/leave, my drops). B Manager (dashboard, approvals, poster + QR, blurb). C Vendor (create drop, my drops, stop sheet, payout). D Landing + how-it-works (the cross-surface a11y pass moves to M4) | One review per PR, merge on green CI + APPROVE |
| M4 Integration | me | Cross-surface golden e2e (vendor creates → manager approves → resident joins → clock to close → charge = receipt = vendor payout line), fix seams | Adversarial review of the **deployed** app, asked for seam bugs (value on surface A = value on surface B) + a counter-review |
| M5 Release | me | README, final LEDGER, production URL | Release gate (GO / NO-GO) |

Agents in M3 import only the facade and primitives; they cannot compute a number two ways.
They do not run `npm install` locally — CI on their PR branch is their build machine.

## 6. Verification

- **Unit + golden (vitest):** validation table; price/tier math; fold determinism; settlement
  (success, miss, exactly-at-goal, leave drops below goal, join at `closesAt` is rejected,
  capacity); money rounding (fee in basis points); projections leak nothing (resident view has
  no unit list; vendor view of a live drop has no unit list).
- **Invariants (vitest, table-driven over seeds):** final price never exceeds the hold
  (`tiers[0].priceCents`, the authorized max shown at join); more units never raise the price; failed drop ⇒ zero charges;
  Σ charges = gross; gross − fee = payout.
- **Golden scenario:** seed world folded at fixed times → committed JSON, and the key numbers are
  also asserted literally (not just snapshot-vs-itself).
- **E2E (Playwright, in CI against `next start`):** per-surface flows + the cross-surface golden.
- **Tripwire:** a test plants a forbidden import and asserts the ESLint rule id appears.
- **Deploy smoke:** production URL returns 200 and renders the seeded building.

## 7. Risks

| Risk | Mitigation |
|---|---|
| Parallel agents compute the same number differently | Single engine + facade; boundary rule with tripwire; cross-surface e2e |
| Hydration mismatch (localStorage + clock) | Client-only store behind a mount gate; fixed display time zone (America/Los_Angeles) |
| "Charged only if goal hits" misread as real payments | Simulated-payment labels on every money surface; only demo card numbers accepted |
| Card holds expire (~7 days in real card networks) | Drop window capped at 7 days (validation rule) |
| No lockfile (no local install allowed) | Exact-pinned direct deps, proven set from a prior green repo; recorded in LEDGER |
