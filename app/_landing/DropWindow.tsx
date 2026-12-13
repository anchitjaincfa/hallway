import { formatCents } from "@/lib/hallway";
import styles from "./landing.module.css";

// A static picture of a drop card, drawn in HTML. It shows the seeded deep clean at The Calloway
// as the demo opens (SPEC §10: Mon Dec 14, 11 of 30 units in, $109 now, $89 at 15).
const MARKS = [
  { units: 8, left: "26.667%", reached: "true" },
  { units: 15, left: "50%", reached: "false" },
  { units: 25, left: "83.333%", reached: "false" },
];

const money = (cents: number) => formatCents(cents, { compact: true });

export function DropWindow() {
  const label = `Example drop: Brightside Home Cleaning deep clean at The Calloway. Open, 11 of 30 units in, ${money(10900)} now, normally ${money(12500)}. With 4 more units, the price drops to ${money(8900)}.`;
  return (
    <div className={styles.window} role="img" aria-label={label} data-testid="landing-drop-window">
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
          <span className="pill pill-live">Open</span>
        </div>
        <div className={styles.dropPrice}>
          <span className="figure">{money(10900)}</span>
          <span className="strike">{money(12500)}</span>
          <span className="muted small">current price</span>
        </div>
        <div className="meter">
          <div className="meter-fill" style={{ width: "36.667%" }} />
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
            <strong>11 of 30</strong> units in
          </span>
          <span>With 4 more units, the price drops to {money(8900)}.</span>
        </div>
        <div className={styles.windowFoot}>Closes Fri, Dec 18, 11:59 PM</div>
      </div>
    </div>
  );
}
