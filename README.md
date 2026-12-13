# Hallway

Group rates for one apartment building at a time. A local vendor posts a drop, neighbors tap in,
and the price drops for everyone once enough units join. If the goal misses, nobody is charged.

This is a demo: payments are simulated and every building, person and vendor is invented.

**Try it:** https://hallway-demo.vercel.app

1. Open the demo building (The Calloway). You are Unit 4B.
2. Open the deep clean and join with card `4242 4242 4242 4242` (`4000 0000 0000 0002` is always declined).
3. Press **Jump to next deadline** in the dark bar until the banner says the deep clean closed. With you it closes at 15 units, $89 each.
4. Switch to **Property manager** (approve the pending laundry drop) and **Vendor** (see the payout and stop sheet, or post a new drop).
5. **Reset demo** puts everything back.

## How it's built

- Next.js 16 App Router, React 19, TypeScript strict, plain CSS. No backend: an append-only event log and a demo clock live in `localStorage`; every page is a projection of `fold(seed, yourEvents, now)`.
- One engine (`lib/engine/*`), one facade (`lib/hallway.ts`, `lib/useHallway.ts`). An ESLint boundary rule (with planted tripwire tests) stops UI code from importing the engine, so no surface can compute a number a second way.
- CI (GitHub Actions): lint with zero warnings, typecheck, vitest (engine goldens, privacy, invariants), production build, Playwright (per-surface plus cross-surface golden e2e).
- Built without installing anything locally: CI and Vercel do all builds.

- Plan: [docs/PLAN.md](docs/PLAN.md)
- Spec (the rules): [docs/SPEC.md](docs/SPEC.md)
- Ledger (decisions, open questions): [docs/LEDGER.md](docs/LEDGER.md)
- Review log: [docs/review-log.md](docs/review-log.md)
