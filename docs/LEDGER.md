# Ledger

Decisions, defaults, open questions and the build log. Non-blocking questions are answered at the end.

## Decisions (made on defaults; each is a one-line change)

| # | Decision | Default used | Where to change |
|---|---|---|---|
| D1 | Brand | **Hallway** (original; does not reference Groupon/Costco) | `lib/brand.ts` |
| D2 | Payments | Simulated holds; demo cards only (4242… ok, 4000…0002 declined) | `lib/engine/cards.ts` |
| D3 | Platform fee | 8% of gross, paid by vendor | `PLATFORM_FEE_BPS` in `lib/engine/money.ts` |
| D4 | Persistence | Browser-only event log + demo clock, no backend | `lib/store.ts` |
| D5 | Max drop window | 7 days (card-hold lifetime) | `MAX_WINDOW_MS` in `lib/engine/validate.ts` |
| D6 | Privacy | Residents and managers see counts only; vendors see units only after success | `lib/engine/project.ts` |
| D7 | Lockfile | None; exact-pinned direct deps (proven set from a prior green repo), because nothing may be installed locally | `package.json` |
| D8 | Styling | Plain CSS tokens, no Tailwind | `app/globals.css` |

## Open questions (for the end)

1. Real payments: Stripe Connect with manual capture (auth at join, capture at close) is the obvious path. Do you want that next?
2. Who pays the platform fee: vendor (default), resident convenience fee, or the property manager as a paid perk?
3. Should residents be able to leave after the goal is hit? (Default: yes, until the deadline.)
4. Waitlist when a drop is full? (Default: no waitlist in v1.)

## Placeholders

- All buildings, residents, managers and vendors are invented.
- The two market statistics on the landing page come from the source email and are attributed to it.

## Risks

See `docs/PLAN.md` §7.

## Build log

- 2026-12-12 M0: repo created (private), plan/spec/ledger written.
