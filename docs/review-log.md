# Review log

Every step ends with an independent Claude review. Verdicts and what changed are recorded here.

| Gate | Date | Commit | Verdict | Notes |
|---|---|---|---|---|
| M0 plan | 2026-12-12 | ab61f31 | CONDITIONAL GO | Goldens re-derived exactly. 6 blockers, all fixed in spec: simulateNeighbors command (vendor drops could never succeed), literal seed timing + stop sheet, fold conflict rules, hold ≠ shown price, manager privacy = counts only, facade contract + routes + file ownership. Adopted: deterministic ids, server shell + client child, scoped test ids, unit grammar, 12-hour service window, tier gross preview, storage listener. |
| M1 scaffold | 2026-12-12 | 29b4420 | REQUEST CHANGES | "use server" grep could never fail (missing dir → exit 2); dynamic import() bypassed the boundary; no lockfile; Node below a dependency's engine. Fixed: architecture check is now a vitest test with planted tripwires; `no-restricted-syntax` on ImportExpression + tripwires; boundary scope inverted to all non-lib code; runner-generated lockfile + `npm ci`; Node 22 latest. |
| M2 foundation | 2026-12-12 | e5e00e4 → 1920b31 | REQUEST CHANGES → APPROVE | Engine confirmed by execution (goldens, §10.1 units, boundaries, simulateNeighbors). Blockers fixed: malformed saved events crashed every page (safeSnapshot reset); DropCard showed the hold as price on missed/expired/declined drops. Also: commands read live state, next=null when closed, addNeighbors validation, meter/card-link/Field a11y, live-state privacy tests. Added preview.belowTiers for the vendor cliff line. |
