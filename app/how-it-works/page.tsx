import type { Metadata } from "next";
import Link from "next/link";
import {
  DEMO_CARD_DECLINED,
  DEMO_CARD_OK,
  formatCents,
  MAX_TIERS,
  MAX_WINDOW_DAYS,
  PLATFORM_FEE_LABEL,
} from "@/lib/hallway";
import styles from "../_landing/landing.module.css";

export const metadata: Metadata = { title: "How it works" };

// M3 owner: Agent D. Server-rendered explainer; example numbers are the seeded deep clean
// (SPEC §10) and its hand-checked statement (SPEC §10.4), written as literals.
const money = (cents: number) => formatCents(cents, { compact: true });

const PRIVACY_ROWS: { what: string; resident: string; manager: string; vendor: string }[] = [
  {
    what: "Units joined, goal, price tiers, current price and countdown",
    resident: "Yes, for their own building",
    manager: "Yes, for their own building",
    vendor: "Yes, for their own drops",
  },
  {
    what: "A resident's own commitment, hold and charge",
    resident: "Yes, their own only",
    manager: "No",
    vendor: "No",
  },
  {
    what: "Which units joined",
    resident: "Never",
    manager: "Never. Counts only",
    vendor: "Only after a drop succeeds, on the stop sheet",
  },
  {
    what: "Drops waiting for approval, and declined drops",
    resident: "No",
    manager: "Yes",
    vendor: "Yes, their own",
  },
  {
    what: "Gross sales, platform fee and payout",
    resident: "No",
    manager: "No. Total resident savings only",
    vendor: "Yes",
  },
];

export default function HowItWorks() {
  return (
    <>
      <div className={styles.pageHead}>
        <div className="wrap">
          <h1>How Hallway works</h1>
          <p className="lede">
            Hallway gives one apartment building a private page where local vendors post group prices and residents join
            with their own card. This page covers each step of a drop, where the money goes and who can see what.
          </p>
          <nav aria-label="On this page">
            <ul className={styles.toc}>
              <li>
                <a href="#lifecycle">The life of a drop</a>
              </li>
              <li>
                <a href="#money">The money</a>
              </li>
              <li>
                <a href="#privacy">Who sees what</a>
              </li>
              <li>
                <a href="#faq">Questions</a>
              </li>
              <li>
                <a href="#try">Try it</a>
              </li>
            </ul>
          </nav>
        </div>
      </div>

      <section id="lifecycle" className={styles.section} aria-labelledby="lifecycle-heading">
        <div className={`wrap ${styles.twoCol}`}>
          <div>
            <h2 id="lifecycle-heading">The life of a drop</h2>
            <p className="muted">
              A drop is one vendor&apos;s group offer for one building. It runs from the vendor&apos;s post to the
              service day in six steps.
            </p>
          </div>
          <ol className={styles.steps}>
            <li>
              <h3>A vendor posts a drop</h3>
              <p>
                The vendor picks a building and sets a regular price, up to {MAX_TIERS} price tiers for different
                numbers of units, a unit cap, a deadline and a service day.
              </p>
            </li>
            <li>
              <h3>The property manager approves it</h3>
              <p>
                Residents only see a drop after the manager approves it. The manager can also decline it and give the
                vendor a reason.
              </p>
            </li>
            <li>
              <h3>Neighbors join</h3>
              <p>
                Each resident joins with their own card, which places a hold. The page shows how many units are in, the
                current price and how many more units the next price needs. When the cap is reached, the drop is full.
              </p>
            </li>
            <li>
              <h3>The deadline passes</h3>
              <p>Hallway counts the units that are in at the deadline. Nobody can join or leave after that.</p>
            </li>
            <li>
              <h3>Cards are charged or released</h3>
              <p>
                If the goal was reached, each resident is charged the final price on their own card. If it was missed,
                every hold is released and nobody is charged.
              </p>
            </li>
            <li>
              <h3>Service day</h3>
              <p>
                The vendor gets a stop sheet with each unit and its time slot, split across their crews, and works
                through the building in one visit.
              </p>
            </li>
          </ol>
        </div>
      </section>

      <section id="money" className={styles.section} aria-labelledby="money-heading">
        <div className="wrap">
          <div className={styles.sectionHead}>
            <h2 id="money-heading">The money</h2>
            <p>
              The example is the deep clean at The Calloway. It normally costs {money(12500)}, and its price tiers are{" "}
              {money(10900)} at 8 units, {money(8900)} at 15 and {money(7900)} at 25.
            </p>
          </div>
          <div className={styles.facts}>
            <div className="card">
              <h3>The hold</h3>
              <p>
                When you join, Hallway places a hold on your card for the first price tier, {money(10900)} here.
                You are never charged more than the hold.
              </p>
            </div>
            <div className="card">
              <h3>The final price</h3>
              <p>
                The final price depends on how many units are in at the deadline. It can end up lower than the price you
                saw when you joined. If neighbors leave before the deadline, it can move back up the price tiers, but never
                above your hold.
              </p>
            </div>
            <div className="card">
              <h3>The vendor&apos;s fee</h3>
              <p>
                The vendor pays Hallway an {PLATFORM_FEE_LABEL} platform fee out of what residents paid. Residents and the
                building pay no fee. If the deep clean closes with 15 units:
              </p>
              <table className={`table ${styles.statement}`} data-testid="how-statement">
                <tbody>
                  <tr>
                    <th scope="row">Residents paid (15 × {money(8900)})</th>
                    <td className="num">{formatCents(133500)}</td>
                  </tr>
                  <tr>
                    <th scope="row">Platform fee ({PLATFORM_FEE_LABEL})</th>
                    <td className="num">{formatCents(10680)}</td>
                  </tr>
                  <tr>
                    <th scope="row">Vendor payout</th>
                    <td className="num">
                      <strong>{formatCents(122820)}</strong>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="card">
              <h3>Deadlines</h3>
              <p>
                A drop can stay open for at most {MAX_WINDOW_DAYS} days, because card holds expire after about a week.
                The service day starts at or after the deadline and fits within 12 hours.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section id="privacy" className={styles.section} aria-labelledby="privacy-heading">
        <div className="wrap">
          <div className={styles.sectionHead}>
            <h2 id="privacy-heading">Who sees what</h2>
            <p>
              Neighbors can see how many units joined a drop, but never which ones. A vendor learns unit numbers only
              when a drop succeeds and they need them to schedule visits.
            </p>
          </div>
          <div className={styles.tableScroll} role="region" aria-labelledby="privacy-caption" tabIndex={0}>
            <table className={`table ${styles.privacyTable}`} data-testid="privacy-table">
              <caption id="privacy-caption">What each side of Hallway can see</caption>
              <thead>
                <tr>
                  <th scope="col">Information</th>
                  <th scope="col">Resident</th>
                  <th scope="col">Property manager</th>
                  <th scope="col">Vendor</th>
                </tr>
              </thead>
              <tbody>
                {PRIVACY_ROWS.map((r) => (
                  <tr key={r.what}>
                    <th scope="row">{r.what}</th>
                    <td>{r.resident}</td>
                    <td>{r.manager}</td>
                    <td>{r.vendor}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section id="faq" className={styles.section} aria-labelledby="faq-heading">
        <div className="wrap">
          <div className={styles.sectionHead}>
            <h2 id="faq-heading">Questions</h2>
          </div>
          <div className={styles.faq}>
            <details>
              <summary>What if someone leaves?</summary>
              <p>
                Anyone can leave before the deadline, and their hold is released. If that takes the count below a price
                tier, the price moves back up the tiers for everyone, but never above the hold. If the count falls below
                the goal and stays there at the deadline, the drop misses and nobody is charged.
              </p>
            </details>
            <details>
              <summary>What if the drop fills up?</summary>
              <p>
                Each drop has a unit cap. The vendor sets it from how many visits their crews can fit into the service
                day. Once the cap is reached, nobody else can join. If someone leaves before the deadline, their spot
                opens again.
              </p>
            </details>
            <details>
              <summary>What if the goal is missed?</summary>
              <p>Every hold is released and nobody is charged. The vendor can post a new drop later.</p>
            </details>
            <details>
              <summary>Can I join the same drop twice?</summary>
              <p>
                No. Each resident has one spot per drop. If you leave, you can join again while the drop is still open.
              </p>
            </details>
            <details>
              <summary>Does the building pay anything?</summary>
              <p>
                No. The vendor pays the {PLATFORM_FEE_LABEL} platform fee. For the property manager it is a free perk
                for residents.
              </p>
            </details>
            <details>
              <summary>Are the payments real?</summary>
              <p>
                No. This is a demo. Holds and charges are simulated, only the two demo card numbers further down work, and
                one of them is always declined. Every building, resident and vendor is invented.
              </p>
            </details>
          </div>
        </div>
      </section>

      <section id="try" className={styles.section} aria-labelledby="try-heading">
        <div className={`wrap ${styles.twoCol}`}>
          <div>
            <h2 id="try-heading">Try it</h2>
            <p className="muted">
              The demo runs in your browser on a demo clock that starts on Monday, December 14 at 9:00 AM. The clock only
              moves forward. Reset demo, in the dark bar at the top, puts everything back.
            </p>
            <Link className="btn btn-primary" href="/b/calloway">
              Try the demo building
            </Link>
          </div>
          <ol className={styles.steps}>
            <li>
              <h3>Join a drop as a resident</h3>
              <p>
                Open <Link href="/b/calloway">The Calloway</Link>, choose the deep clean and join with{" "}
                <span className={styles.code}>{DEMO_CARD_OK}</span>.
              </p>
            </li>
            <li>
              <h3>See a declined card</h3>
              <p>
                Try <span className={styles.code}>{DEMO_CARD_DECLINED}</span> on another drop. No hold is placed. Any
                other number is refused.
              </p>
            </li>
            <li>
              <h3>Move the clock</h3>
              <p>
                Use +1 hour, +1 day or Jump to next deadline in the dark bar. After each move, a banner tells you which
                drops closed. Then open your drop again to see what you were charged.
              </p>
            </li>
            <li>
              <h3>Approve a vendor as the property manager</h3>
              <p>
                On the <Link href="/manager">manager dashboard</Link>, approve or decline the laundry drop that is
                waiting, then open the <Link href="/manager/poster">lobby poster</Link>.
              </p>
            </li>
            <li>
              <h3>Post a drop as the vendor</h3>
              <p>
                Create one from the <Link href="/vendor">vendor dashboard</Link>, or open the{" "}
                <Link href="/vendor/d/d-harbor-windows">finished window wash</Link> to see a stop sheet and payout
                statement.
              </p>
            </li>
          </ol>
        </div>
      </section>
    </>
  );
}
