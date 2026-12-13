import type { Cents } from "./types";

/** Platform fee in basis points, paid by the vendor out of gross. 800 = 8%. */
export const PLATFORM_FEE_BPS = 800;

export function feeCents(grossCents: Cents): Cents {
  return Math.round((grossCents * PLATFORM_FEE_BPS) / 10000);
}

export function statement(units: number, priceCents: Cents) {
  const grossCents = units * priceCents;
  const fee = feeCents(grossCents);
  return { units, priceCents, grossCents, feeCents: fee, payoutCents: grossCents - fee };
}

const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const wholeDollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/**
 * `$1,228.20`, or `$89` for whole-dollar amounts when `compact` is true.
 * The only money formatter in the app.
 */
export function formatCents(cents: Cents, opts: { compact?: boolean } = {}): string {
  if (!Number.isInteger(cents)) throw new Error(`formatCents expects integer cents, got ${cents}`);
  if (opts.compact && cents % 100 === 0) return wholeDollars.format(cents / 100);
  return dollars.format(cents / 100);
}

/** Parse a user-typed dollar amount ("89", "89.5", "$1,089.00") into cents, or null. */
export function parseDollars(input: string): Cents | null {
  const cleaned = input.replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole, frac = ""] = cleaned.split(".");
  return Number(whole) * 100 + Number(frac.padEnd(2, "0"));
}

/** "8%", for copy. Derived from PLATFORM_FEE_BPS so the text can never drift from the math. */
export const PLATFORM_FEE_LABEL = `${PLATFORM_FEE_BPS / 100}%`;
