import Link from "next/link";
import { StatusPill } from "@/components/StatusPill";
import { formatCents, formatDateTime, type Cents, type ResidentDropView } from "@/lib/hallway";
import styles from "./resident.module.css";

/** Whole-dollar prices read as "$89"; anything else keeps its cents. */
export const money = (cents: Cents) => formatCents(cents, { compact: true });

/** "units" / "unit". Wording only; the number itself comes from the projection. */
export const unitWord = (n: number) => (n === 1 ? "unit" : "units");

/** One plain line describing how a closed drop ended, from the resident's point of view. */
export function outcomeLine(d: ResidentDropView): string | null {
  const o = d.outcome;
  if (!o) return null;
  if (o.kind === "succeeded") {
    if (o.youWereIn && o.yourChargeCents !== null && o.yourSavingsCents !== null) {
      return `You paid ${money(o.yourChargeCents)} (simulated) and saved ${money(o.yourSavingsCents)}.`;
    }
    return `Closed at ${money(o.finalPriceCents)} with ${o.units} ${unitWord(o.units)}.`;
  }
  return "Goal missed. No one was charged.";
}

/** A closed drop in a list: title, vendor, close date, status and the outcome line. */
export function PastDropItem({ drop, href }: { drop: ResidentDropView; href: string }) {
  return (
    <li className={`card ${styles.pastItem}`}>
      <div className="spread">
        <div>
          <h3 className={styles.pastTitle}>
            <Link href={href}>{drop.title}</Link>
          </h3>
          <p className="muted small">
            {drop.vendorName} · closed {formatDateTime(drop.closesAt)}
          </p>
        </div>
        <StatusPill status={drop.status} />
      </div>
      <p className={styles.outcome}>{outcomeLine(drop)}</p>
    </li>
  );
}
