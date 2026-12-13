import { formatCents } from "@/lib/hallway";
import styles from "./landing.module.css";

// The seeded deep clean's ladder (SPEC §10), written out as literals. Bar widths are each price
// as a share of the $125 regular price, precomputed so the page does no money arithmetic.
const ROWS = [
  { units: "8 to 14", price: 10900, save: 1600, width: "87.2%" },
  { units: "15 to 24", price: 8900, save: 3600, width: "71.2%" },
  { units: "25 to 30", price: 7900, save: 4600, width: "63.2%" },
];

const money = (cents: number) => formatCents(cents, { compact: true });

export function LadderTable() {
  return (
    <table className={`table ${styles.ladderTable}`} data-testid="landing-ladder">
      <caption className="visually-hidden">Deep clean price by number of units in at the deadline, normally {money(12500)}</caption>
      <thead>
        <tr>
          <th scope="col">Units in at the deadline</th>
          <th scope="col" className="num">
            Price per unit
          </th>
          <th scope="col" className="num">
            You save
          </th>
          <th scope="col" className={styles.barCell}>
            <span className="visually-hidden">Price compared with {money(12500)}</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>1 to 7</td>
          <td className={`num ${styles.noDeal}`} colSpan={2}>
            Goal missed, nobody is charged
          </td>
          <td className={styles.barCell} aria-hidden="true" />
        </tr>
        {ROWS.map((r) => (
          <tr key={r.units}>
            <td>{r.units}</td>
            <td className="num">
              <strong>{money(r.price)}</strong>
            </td>
            <td className="num">{money(r.save)}</td>
            <td className={styles.barCell} aria-hidden="true">
              <span className={styles.barTrack}>
                <span className={styles.bar} style={{ width: r.width }} />
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
