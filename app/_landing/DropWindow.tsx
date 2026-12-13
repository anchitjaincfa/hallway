import { formatCents } from "@/lib/hallway";
import styles from "./landing.module.css";

// A static picture of a drop card, drawn in HTML. Example values match the seeded deep clean
// at The Calloway as it closes with you in (SPEC §10: 15 units at $89, normally $125).
const MARKS = [
  { units: 8, left: "26.667%", reached: "true" },
  { units: 15, left: "50%", reached: "true" },
  { units: 25, left: "83.333%", reached: "false" },
];

export function DropWindow() {
  const label = `Example drop: Brightside Home Cleaning deep clean at The Calloway. 15 units joined, goal reached, ${formatCents(8900, { compact: true })} each, normally ${formatCents(12500, { compact: true })}.`;
  return (
    <div className={styles.window} role="img" aria-label={label}>
      <div className={styles.windowBar} aria-hidden="true">
        <span>The Calloway, Oakland</span>
        <span>212 units</span>
      </div>
      <div className={styles.windowBody} aria-hidden="true">
        <div className="spread">
          <div>
            <p className={styles.dropVendor}>Brightside Home Cleaning</p>
            <p className={styles.dropTitle}>Deep clean</p>
          </div>
          <span className="pill pill-succeeded">Goal reached</span>
        </div>
        <div className={styles.dropPrice}>
          <span className="figure">{formatCents(8900, { compact: true })}</span>
          <span className="strike">{formatCents(12500, { compact: true })}</span>
          <span className="muted small">per unit</span>
        </div>
        <div className="meter">
          <div className="meter-fill" style={{ width: "50%" }} />
          {MARKS.map((m) => (
            <span key={m.units}>
              <span className="meter-mark" data-reached={m.reached} style={{ left: m.left }} />
              <span className="meter-label" style={{ left: m.left }}>
                {m.units}
              </span>
            </span>
          ))}
        </div>
        <div className={styles.dropCaption}>
          <span>
            <strong>15 of 30</strong> units in
          </span>
          <span>{formatCents(7900, { compact: true })} at 25 units</span>
        </div>
        <div className={styles.windowFoot}>Closed Fri, Dec 18, 11:59 PM. Everyone pays {formatCents(8900, { compact: true })}.</div>
      </div>
    </div>
  );
}
