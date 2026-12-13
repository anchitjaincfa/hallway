"use client";

import Link from "next/link";
import { MountGate } from "@/components/MountGate";
import { DropCard } from "@/components/DropCard";
import { EmptyState, Stat } from "@/components/States";
import { formatDateTime, type ResidentHome } from "@/lib/hallway";
import { money, outcomeLine } from "../b/[slug]/ResidentBits";
import styles from "../b/[slug]/resident.module.css";

// "Your drops": open drops you're in, receipts for closed ones, and running totals.
export default function MeClient() {
  return (
    <MountGate>
      {(h) => {
        const home = h.resident.home();
        if (!home) {
          return (
            <div className="wrap page">
              <EmptyState title="We couldn’t load your drops">Try resetting the demo from the bar at the top.</EmptyState>
            </div>
          );
        }
        return <YourDrops home={home} />;
      }}
    </MountGate>
  );
}

function YourDrops({ home }: { home: ResidentHome }) {
  const base = `/b/${home.building.slug}`;
  const joinedOpen = home.open.filter((d) => d.mine);
  const receipts = home.past.filter((d) => d.outcome?.youWereIn);
  return (
    <div className="wrap page stack">
      <p className={styles.back}>
        <Link href={base}>Back to {home.building.name}</Link>
      </p>
      <div className="stack-sm">
        <h1>Your drops</h1>
        <p className="lede" style={{ margin: 0 }}>
          Unit {home.unit}, {home.building.name}. Payments in this demo are simulated.
        </p>
      </div>

      <div className={`card ${styles.stats}`}>
        <Stat label="Saved so far" value={money(home.totals.savedCents)} />
        <Stat label="Paid so far (simulated)" value={money(home.totals.chargedCents)} />
        <Stat label="Drops you’ve joined" value={home.totals.dropsJoined} />
        <Stat label="Open drops you’re in" value={home.totals.openJoined} />
      </div>

      <section className="stack" aria-labelledby="me-open">
        <h2 id="me-open" className={styles.sectionHead}>
          Open drops you’re in
        </h2>
        {joinedOpen.length === 0 ? (
          <EmptyState title="You’re not in any open drops">
            <Link href={base}>See what’s open in {home.building.name}</Link>
          </EmptyState>
        ) : (
          <div className="grid">
            {joinedOpen.map((d) => (
              <DropCard key={d.id} drop={d} href={`${base}/d/${d.id}`}>
                {d.mine && (
                  <p className={styles.inMarker}>
                    Simulated hold up to {money(d.holdCents)} on card ending {d.mine.cardLast4} · joined{" "}
                    {formatDateTime(d.mine.joinedAt)}
                  </p>
                )}
              </DropCard>
            ))}
          </div>
        )}
      </section>

      <section className="stack" aria-labelledby="me-receipts">
        <div className="stack-sm">
          <h2 id="me-receipts" className={styles.sectionHead}>
            Receipts
          </h2>
          <p className="muted" style={{ margin: 0 }}>
            Closed drops you were in. If a goal was missed, nothing was charged.
          </p>
        </div>
        {receipts.length === 0 ? (
          <EmptyState title="No receipts yet">When a drop you’re in reaches its deadline, the result shows up here.</EmptyState>
        ) : (
          <div className="grid">
            {receipts.map((d) => (
              <DropCard key={d.id} drop={d} href={`${base}/d/${d.id}`}>
                <p className={styles.outcome}>{outcomeLine(d)}</p>
              </DropCard>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
