// The demo-bar banner after the clock moves: what closed, with counts and prices only (SPEC §9),
// plus the visitor's own charge.
import { formatCents } from "./money";
import { closedBetween } from "./project";
import { formatDateTime } from "./time";
import type { Ms, World } from "./types";

export function describeClosings(world: World, residentId: string, before: Ms): string | null {
  const closed = closedBetween(world, residentId, before);
  if (closed.length === 0) return null;
  return closed
    .map((c) => {
      const head = `${c.title} at ${c.buildingName} closed ${formatDateTime(c.closesAt)}.`;
      if (c.status === "expired") return `${head} It was never approved, so it never opened.`;
      if (c.status === "missed") return `${head} Goal missed with ${c.units} of ${c.goal} units, so nobody was charged.`;
      const price = formatCents(c.finalPriceCents!, { compact: true });
      const you = c.yourChargeCents === null ? "" : ` You were charged ${formatCents(c.yourChargeCents, { compact: true })} (simulated).`;
      return `${head} Goal reached: ${c.units} units at ${price} each.${you}`;
    })
    .join(" ");
}
