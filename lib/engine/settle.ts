import type { Cents, Commitment, DropState, Ms, Resident } from "./types";
import { reachedTier } from "./pricing";
import { statement } from "./money";
import { MINUTE } from "./time";
import { statusOf } from "./fold";

export interface Settlement {
  kind: "succeeded" | "missed";
  units: number;
  finalPriceCents: Cents | null;
  /** residentId → charged cents (empty when missed). */
  charges: Map<string, Cents>;
  grossCents: Cents;
  feeCents: Cents;
  payoutCents: Cents;
  savingsPerUnitCents: Cents;
  residentSavingsCents: Cents;
}

/**
 * SPEC §8. Pure; defined only once now ≥ closesAt for an approved drop. Commitments in the
 * state are, by construction of the fold, exactly those active at closesAt.
 */
export function settle(state: DropState, now: Ms): Settlement | null {
  const status = statusOf(state, now);
  if (status !== "succeeded" && status !== "missed") return null;
  const { drop } = state;
  const units = state.commitments.size;
  if (status === "missed") {
    return {
      kind: "missed",
      units,
      finalPriceCents: null,
      charges: new Map(),
      grossCents: 0,
      feeCents: 0,
      payoutCents: 0,
      savingsPerUnitCents: 0,
      residentSavingsCents: 0,
    };
  }
  const final = reachedTier(drop.tiers, units)!.priceCents;
  const s = statement(units, final);
  const charges = new Map<string, Cents>();
  for (const c of state.commitments.values()) charges.set(c.residentId, final);
  const perUnit = drop.regularPriceCents - final;
  return {
    kind: "succeeded",
    units,
    finalPriceCents: final,
    charges,
    grossCents: s.grossCents,
    feeCents: s.feeCents,
    payoutCents: s.payoutCents,
    savingsPerUnitCents: perUnit,
    residentSavingsCents: perUnit * units,
  };
}

/** "12F" → [12, "F"]. Unit grammar: ^\d{1,2}[A-H]$. */
export function parseUnit(unit: string): [number, string] {
  const m = /^(\d{1,2})([A-H])$/.exec(unit);
  if (!m) throw new Error(`Bad unit label: ${unit}`);
  return [Number(m[1]), m[2]];
}

export function compareUnits(a: string, b: string): number {
  const [fa, la] = parseUnit(a);
  const [fb, lb] = parseUnit(b);
  return fa - fb || la.localeCompare(lb);
}

export interface Stop {
  unit: string;
  crew: number;
  startsAt: Ms;
  endsAt: Ms;
}

/** SPEC §8 stop sheet: sorted by unit, round-robin to crews, back-to-back from service start. */
export function stopSheet(state: DropState, residents: Resident[]): Stop[] {
  const { service } = state.drop;
  const byId = new Map(residents.map((r) => [r.id, r]));
  const units = [...state.commitments.values()]
    .map((c: Commitment) => byId.get(c.residentId)!.unit)
    .sort(compareUnits);
  const slot = service.slotMinutes * MINUTE;
  return units.map((unit, i) => {
    const crew = (i % service.crews) + 1;
    const position = Math.floor(i / service.crews);
    const startsAt = service.startsAt + position * slot;
    return { unit, crew, startsAt, endsAt: startsAt + slot };
  });
}
