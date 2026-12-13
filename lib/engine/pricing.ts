import type { Cents, Tier } from "./types";

/** The goal is the first tier's unit count: below it, nobody is charged. */
export function goalOf(tiers: Tier[]): number {
  return tiers[0].minUnits;
}

/** The highest tier whose minUnits ≤ count, or null if the goal isn't reached. */
export function reachedTier(tiers: Tier[], count: number): Tier | null {
  let hit: Tier | null = null;
  for (const t of tiers) if (t.minUnits <= count) hit = t;
  return hit;
}

/** The next tier above `count` (the goal itself if none is reached), or null at the top. */
export function nextTier(tiers: Tier[], count: number): Tier | null {
  return tiers.find((t) => t.minUnits > count) ?? null;
}

/** The authorized maximum a resident can be charged: the first tier's price. */
export function holdCents(tiers: Tier[]): Cents {
  return tiers[0].priceCents;
}

export function currentPriceCents(tiers: Tier[], count: number): Cents | null {
  return reachedTier(tiers, count)?.priceCents ?? null;
}

/** Fraction of the meter filled, where the full meter is the top tier. 0..1. */
export function meterFraction(tiers: Tier[], count: number): number {
  const top = tiers[tiers.length - 1].minUnits;
  return Math.min(1, count / top);
}

/** Position of each tier marker on the meter, 0..1. */
export function tierMarkerFraction(tiers: Tier[], tier: Tier): number {
  const top = tiers[tiers.length - 1].minUnits;
  return tier.minUnits / top;
}
