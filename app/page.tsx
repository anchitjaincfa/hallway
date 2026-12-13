import Link from "next/link";
import { BRAND, DEMO_CARD_OK, formatCents, PLATFORM_FEE_LABEL } from "@/lib/hallway";
import { DropWindow } from "./_landing/DropWindow";
import { LadderTable } from "./_landing/LadderTable";
import styles from "./_landing/landing.module.css";

// M3 owner: Agent D (landing). Server-rendered; no demo state needed here.
const money = (cents: number) => formatCents(cents, { compact: true });

const HERO_HEADLINE = "Hallway gets your apartment building group rates from local services.";

export default function Home() {
  return (
    <>
      <h1 className="visually-hidden">{BRAND.name}</h1>

      <section className={styles.hero} aria-labelledby="hero-headline">
        <div className={`wrap ${styles.heroInner}`}>
          <div>
            <p id="hero-headline" role="heading" aria-level={2} className={styles.headline}>
              {HERO_HEADLINE}
            </p>
            <p className={styles.support}>
              A cleaner or farm box posts a price for your building. Once enough neighbors join, it gets cheaper for
              everyone, and if not enough join, nobody pays.
            </p>
            <div className={styles.actions}>
              <Link className="btn btn-primary" href="/b/calloway" data-testid="landing-cta">
                Try the demo building
              </Link>
              <Link className={styles.textLink} href="/how-it-works">
                How it works
              </Link>
            </div>
          </div>
          <DropWindow />
        </div>
      </section>

      <section className={styles.section} aria-labelledby="ladder-heading">
        <div className={`wrap ${styles.twoCol}`}>
          <div>
            <h2 id="ladder-heading">The price goes down as more units join</h2>
            <p className="muted">
              Here is the deep clean in our demo building. Brightside Home Cleaning normally charges {money(12500)}. For
              The Calloway they posted a ladder of three prices, open to 30 units, with a deadline of Friday at 11:59 PM.
            </p>
            <p className="muted">
              The goal is the first step: 8 units. Below that, the drop misses and nobody is charged. Above it, every
              unit pays the same price, set by how many units are in when the deadline passes.
            </p>
          </div>
          <div className="card">
            <LadderTable />
          </div>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="sides-heading">
        <div className="wrap">
          <div className={styles.sectionHead}>
            <h2 id="sides-heading">Who uses Hallway</h2>
            <p>The demo lets you play each part from the menu at the top of the page.</p>
          </div>
          <div className={styles.threeCol}>
            <div className={`card ${styles.side}`}>
              <h3>For residents</h3>
              <p>
                You see the offers your property manager has approved, with the price ladder and a countdown. You join
                with your own card and can leave any time before the deadline. Other residents never see your unit
                number.
              </p>
              <Link href="/b/calloway">Open The Calloway as a resident</Link>
            </div>
            <div className={`card ${styles.side}`}>
              <h3>For property managers</h3>
              <p>
                You decide which vendors can post to your building, and residents only see drops you approve. It costs
                the building nothing, and you get a lobby poster with a QR code that opens the building&apos;s page.
              </p>
              <Link href="/manager">Open the manager dashboard</Link>
            </div>
            <div className={`card ${styles.side}`}>
              <h3>For vendors</h3>
              <p>
                You post one price ladder for one building. If the goal is reached, you get a stop sheet with units and
                time slots, so one crew can work a full day in a single building. Hallway keeps a {PLATFORM_FEE_LABEL}{" "}
                platform fee.
              </p>
              <Link href="/vendor">Open the vendor dashboard</Link>
            </div>
          </div>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="card-heading">
        <div className={`wrap ${styles.twoCol}`}>
          <div>
            <h2 id="card-heading">What happens to your card</h2>
            <p className="muted">
              Nobody collects money from neighbors. Each resident pays on their own card, and only if the drop reaches
              its goal.
            </p>
            <p className="muted small">
              In this demo the card, the hold and the charge are all simulated. Use the test number{" "}
              <span className={styles.code}>{DEMO_CARD_OK}</span>. Real card numbers are refused.
            </p>
          </div>
          <ol className={styles.steps}>
            <li>
              <h3>You join and we place a hold</h3>
              <p>
                The hold is for the first price on the ladder, {money(10900)} for the deep clean. That is the most you
                can be charged.
              </p>
            </li>
            <li>
              <h3>The goal is reached by the deadline</h3>
              <p>
                You are charged the final price on your own card. If 15 units are in, that is {money(8900)}, and the rest
                of the hold is released.
              </p>
            </li>
            <li>
              <h3>The goal is missed</h3>
              <p>The hold is released and nobody is charged.</p>
            </li>
          </ol>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="demo-heading">
        <div className={`wrap ${styles.twoCol}`}>
          <div>
            <h2 id="demo-heading">Try it in two minutes</h2>
            <p className="muted">
              Everything runs in your browser on a demo clock that starts on Monday, December 14. Payments are simulated
              and every building, resident and vendor is invented. Reset demo, in the dark bar at the top, starts over.
            </p>
            <Link className="btn btn-primary" href="/b/calloway">
              Try the demo building
            </Link>
          </div>
          <ol className={styles.steps}>
            <li>
              <p>
                Open The Calloway and choose the Brightside deep clean. Eleven units are in, so the price is{" "}
                {money(10900)}.
              </p>
            </li>
            <li>
              <p>
                Join with the demo card <span className={styles.code}>{DEMO_CARD_OK}</span>.
              </p>
            </li>
            <li>
              <p>
                Press Jump to next deadline in the demo bar until the deep clean has closed. Neighbors join, and one
                leaves, along the way.
              </p>
            </li>
            <li>
              <p>
                Open the drop again. With you, 15 units were in at the deadline, so everyone pays {money(8900)}. Without
                you it would have closed at 14 units and {money(10900)}.
              </p>
            </li>
            <li>
              <p>Switch to Property manager or Vendor in the menu to see the same drop from their side.</p>
            </li>
          </ol>
        </div>
      </section>
    </>
  );
}
