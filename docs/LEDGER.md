# Ledger

Decisions, defaults, open questions and the build log. Non-blocking questions are answered at the end.

## Decisions (made on defaults; each is a one-line change)

| # | Decision | Default used | Where to change |
|---|---|---|---|
| D1 | Brand | **Hallway** (original name; no real companies named anywhere) | `BRAND` in `lib/hallway.ts` |
| D2 | Payments | Simulated holds; demo cards only (4242… ok, 4000…0002 declined) | `lib/engine/cards.ts` |
| D3 | Platform fee | 8% of gross, paid by vendor | `PLATFORM_FEE_BPS` in `lib/engine/money.ts` |
| D4 | Persistence | Browser-only event log + demo clock, no backend | `lib/store.ts` |
| D5 | Max drop window | 7 days (card-hold lifetime) | `MAX_WINDOW_MS` in `lib/engine/validate.ts` |
| D6 | Privacy | Residents and managers see counts only; vendors see units only after success | `lib/engine/project.ts` |
| D7 | Lockfile | Generated on a GitHub Actions runner (nothing installed locally), committed, `npm ci` in CI | `.github/workflows/lockfile.yml` |
| D8 | Styling | Plain CSS tokens, no Tailwind; institutional slate/white/green, Public Sans | `app/globals.css` |
| D9 | Demo clock | Starts Mon Dec 14 2026, 9:00 AM Pacific; only moves forward; reset restores the seed | `DEMO_START` in `lib/engine/time.ts` |
| D10 | Approval cutoff | Manager must approve more than 1 hour before the deadline | `APPROVAL_CUTOFF_MS` in `lib/engine/validate.ts` |
| D11 | Service window | One Pacific day, at most 12 hours, starting at or after the deadline | `validateDropDraft` |
| D12 | Who you are | The visitor is Unit 4B at The Calloway; the manager and vendor views are one click away in the header | `lib/seed.ts` |

## Open questions (for the end)

1. Real payments: Stripe Connect with manual capture (auth at join, capture at close) is the obvious path. Do you want that next?
2. Who pays the platform fee: vendor (default), resident convenience fee, or the property manager as a paid perk?
3. Should residents be able to leave after the goal is hit? (Default: yes, until the deadline.)
4. Waitlist when a drop is full? (Default: no waitlist in v1.)

## Placeholders

- All buildings, residents, managers and vendors are invented.
- No market statistics, testimonials or logos appear anywhere.
- "Units signed up" per building (143 / 61 / 88) is invented seed data.

## Risks

See `docs/PLAN.md` §7.

## Build log

- 2026-12-12 M0: repo created (private), plan/spec/ledger written; plan review CONDITIONAL GO, 6 blockers fixed in spec.
- 2026-12-12 M1: Next.js 16 scaffold, CI (lint, typecheck, vitest, build, Playwright), import-boundary rule with tripwires; Vercel project linked; production at hallway-demo.vercel.app.
- 2026-12-12 M2: engine (fold, settle, pricing, validation, commands, projections), seed (3 buildings, 4 vendors, 7 drops), store, facade, UI kit, route stubs. Merged as PR #2.
- 2026-12-12 M3: four agents built resident (#6), manager (#4), vendor (#5) and landing (#3) in parallel against the facade; each PR independently reviewed, fixed, merged.
- 2026-12-12 M4: cross-surface golden e2e (same numbers on every surface), adversarial seam review with CI-run probes (4 confirmed bugs, all fixed), whole-app product review (all must-fix items fixed). PRs #7, #9–#12.
