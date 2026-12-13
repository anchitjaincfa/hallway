"use client";

import Link from "next/link";
import { MountGate } from "@/components/MountGate";
import { DropCard } from "@/components/DropCard";
import { EmptyState, Stat } from "@/components/States";
import type { ResidentHome } from "@/lib/hallway";
import { money, outcomeLine } from "./ResidentBits";
import styles from "./resident.module.css";

// Resident building page (SPEC §12.2). Only the demo resident's own building is visible.
export default function BuildingClient({ slug }: { slug: string }) {
  return (
    <MountGate>
      {(h) => {
        const home = h.resident.home();
        if (!home || home.building.slug !== slug) {
          return (
            <PrivateBuilding
              requested={h.resident.buildingBySlug(slug)?.name ?? null}
              home={home ? { name: home.building.name, slug: home.building.slug } : null}
            />
          );
        }
        return <BuildingHome home={home} />;
      }}
    </MountGate>
  );
}

function PrivateBuilding({ requested, home }: { requested: string | null; home: { name: string; slug: string } | null }) {
  return (
    <div className="wrap page" data-testid="private-building">
      <div className="card stack" style={{ maxWidth: 620 }}>
        <h1>{requested ? `${requested} has a private page` : "We couldn’t find that building"}</h1>
        <p>
          Each building on Hallway has its own page, and only the people who live there can open it. Residents get to theirs by
          scanning the QR code on the poster in their lobby.
        </p>
        {home && (
          <>
            <p className="muted">In this demo you live in {home.name}, so that’s the page you can see.</p>
            <div>
              <Link className="btn btn-primary" href={`/b/${home.slug}`}>
                Go to {home.name}
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function BuildingHome({ home }: { home: ResidentHome }) {
  const base = `/b/${home.building.slug}`;
  return (
    <div className="wrap page stack">
      <header className={styles.header}>
        <div className="stack-sm">
          <p className="eyebrow">
            {home.building.address}, {home.building.city}
          </p>
          <h1>{home.building.name}</h1>
          <p className={`muted ${styles.identity}`}>
            You’re signed in as Unit {home.unit}. Neighbors only ever see how many units are in a drop, never who.
          </p>
        </div>
        <div className={`card ${styles.summary}`}>
          <Stat label="Saved so far" value={money(home.totals.savedCents)} />
          <Stat label="Open drops you’re in" value={home.totals.openJoined} />
          <Link href="/me" className="small">
            Your drops and receipts
          </Link>
        </div>
      </header>

      <section className="stack" aria-labelledby="open-now">
        <div className="stack-sm">
          <h2 id="open-now" className={styles.sectionHead}>
            Open now
          </h2>
          <p className="muted" style={{ margin: 0 }}>
            Join with a simulated card hold. If enough neighbors join by the deadline, everyone pays the group price. If not, nobody
            is charged. Payments in this demo are simulated.
          </p>
        </div>
        {home.open.length === 0 ? (
          <EmptyState title="Nothing open right now">
            When your property manager approves a new offer from a local vendor, it shows up here.
          </EmptyState>
        ) : (
          <div className="grid">
            {home.open.map((d) => (
              <DropCard key={d.id} drop={d} href={`${base}/d/${d.id}`}>
                {d.mine && <p className={styles.inMarker}>You’re in · simulated hold up to {money(d.holdCents)}</p>}
              </DropCard>
            ))}
          </div>
        )}
      </section>

      <section className="stack" aria-labelledby="past-drops">
        <h2 id="past-drops" className={styles.sectionHead}>
          Past drops
        </h2>
        {home.past.length === 0 ? (
          <EmptyState title="No past drops yet">Once a drop reaches its deadline, you’ll see how it ended here.</EmptyState>
        ) : (
          <div className="grid">
            {home.past.map((d) => (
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
