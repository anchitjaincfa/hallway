"use client";

import Link from "next/link";
import { useRef, useState, type RefObject } from "react";
import { MountGate } from "@/components/MountGate";
import { DropCard } from "@/components/DropCard";
import { EmptyState, Stat } from "@/components/States";
import { formatCents, type ManagerDashboard, type ManagerDropView } from "@/lib/hallway";
import type { Hallway } from "@/lib/useHallway";
import { PendingDropCard } from "./PendingDropCard";
import { ShareBox } from "./ShareBox";
import styles from "./manager.module.css";

// M3 owner: Agent B. Property manager dashboard: approvals, building stats, sharing.
export default function ManagerClient() {
  return <MountGate>{(h) => <Dashboard h={h} />}</MountGate>;
}

function Dashboard({ h }: { h: Hallway }) {
  // A result message belongs to the moment it was produced: it hides once the clock moves or the
  // building changes, so it can never describe a state that is no longer on screen.
  const [status, setStatus] = useState<{ text: string; at: number; buildingId: string } | null>(null);
  const pendingHeading = useRef<HTMLHeadingElement>(null);
  const dash = h.manager.dashboard();
  const buildings = h.manager.buildings();
  const statusText = status && status.at === h.now && status.buildingId === h.manager.buildingId ? status.text : "";

  const onStatus = (text: string) => {
    setStatus({ text, at: h.now, buildingId: h.manager.buildingId });
    pendingHeading.current?.focus();
  };

  return (
    <div className="wrap page stack">
      <section className={styles.header} aria-labelledby="manager-title">
        <div className="stack-sm">
          <p className="eyebrow">Property manager view</p>
          <h1 id="manager-title">{dash ? dash.building.name : "Choose a building"}</h1>
          {dash && (
            <p className="muted">
              {dash.building.address}, {dash.building.city} · {dash.building.units} units · Managed by {dash.building.managerName}
            </p>
          )}
        </div>
        <div className={`field ${styles.picker}`}>
          <label htmlFor="manager-building">Building</label>
          <select
            id="manager-building"
            className="select"
            data-testid="manager-building-select"
            value={h.manager.buildingId}
            onChange={(e) => {
              setStatus(null);
              h.manager.setBuilding(e.target.value);
            }}
          >
            {buildings.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}, {b.city}
              </option>
            ))}
          </select>
          <span className="field-hint">You can manage any building in the demo.</span>
        </div>
      </section>

      <p className="callout small">
        Staff see how many units joined. They don&apos;t see which units. Residents only see a drop after you approve it.
      </p>

      <p role="status" aria-live="polite" className={statusText ? "callout callout-good" : "visually-hidden"} data-testid="manager-status">
        {statusText}
      </p>

      {dash ? <DashboardBody h={h} dash={dash} onStatus={onStatus} pendingHeading={pendingHeading} /> : <EmptyState title="That building isn't in this demo" />}
    </div>
  );
}

function DashboardBody({
  h,
  dash,
  onStatus,
  pendingHeading,
}: {
  h: Hallway;
  dash: ManagerDashboard;
  onStatus: (s: string) => void;
  pendingHeading: RefObject<HTMLHeadingElement | null>;
}) {
  const { stats } = dash;
  // The resident pages only exist for the demo resident's own building.
  const residentSlug = h.resident.home()?.building.slug ?? null;
  return (
    <>
      <section aria-labelledby="stats-title">
        <h2 id="stats-title" className="visually-hidden">
          Building numbers
        </h2>
        <div className={`card ${styles.stats}`}>
          <Stat label="Units signed up" value={dash.residentsOnHallway} testId="manager-stat-residents" />
          <Stat label="Open drops" value={stats.liveDrops} testId="manager-stat-live" />
          <Stat label="Units joined in open drops" value={stats.unitsInLiveDrops} testId="manager-stat-units" />
          <Stat
            label="Resident savings to date"
            value={formatCents(stats.residentSavingsCents, { compact: true })}
            testId="manager-stat-savings"
          />
          <Stat label="Drops that reached their goal" value={stats.succeeded} testId="manager-stat-succeeded" />
          <Stat label="Drops that missed" value={stats.missed} testId="manager-stat-missed" />
        </div>
      </section>

      <section className="stack" aria-labelledby="pending-title" data-testid="manager-pending">
        <div>
          <h2 id="pending-title" ref={pendingHeading} tabIndex={-1} data-testid="manager-pending-title">
            Waiting for your approval
          </h2>
          <p className="muted">
            Vendors post a drop for your building, and it stays hidden from residents until you approve it. You can
            approve until an hour before the deadline.
          </p>
        </div>
        {dash.pending.length === 0 ? (
          <EmptyState title="Nothing to review">New drops from vendors will show up here.</EmptyState>
        ) : (
          dash.pending.map((d) => <PendingDropCard key={d.id} h={h} drop={d} onStatus={onStatus} />)
        )}
      </section>

      <section className="stack" aria-labelledby="open-title" data-testid="manager-open">
        <h2 id="open-title">Open now</h2>
        {dash.live.length === 0 ? (
          <EmptyState title="No open drops">Approved drops show here while residents can join.</EmptyState>
        ) : (
          <div className="grid">
            {dash.live.map((d) => (
              <DropCard key={d.id} drop={d}>
                <ResidentViewLink drop={d} residentSlug={residentSlug} />
              </DropCard>
            ))}
          </div>
        )}
      </section>

      <section className="stack" aria-labelledby="closed-title" data-testid="manager-closed">
        <h2 id="closed-title">Closed</h2>
        {dash.closed.length === 0 ? (
          <EmptyState title="Nothing closed yet">Finished, declined and expired drops end up here.</EmptyState>
        ) : (
          <div className="grid">
            {dash.closed.map((d) => (
              <DropCard key={d.id} drop={d}>
                <ClosedOutcome drop={d} />
                <ResidentViewLink drop={d} residentSlug={residentSlug} />
              </DropCard>
            ))}
          </div>
        )}
      </section>

      <ShareBox building={dash.building} />
    </>
  );
}

const RESIDENT_VISIBLE = new Set(["live", "full", "succeeded", "missed"]);

/** "See what residents see": only for drops residents can see, in the building the demo resident lives in. */
function ResidentViewLink({ drop, residentSlug }: { drop: ManagerDropView; residentSlug: string | null }) {
  if (!residentSlug || drop.buildingSlug !== residentSlug || !RESIDENT_VISIBLE.has(drop.status)) return null;
  return (
    <p className={`small ${styles.residentLink}`}>
      <Link href={`/b/${drop.buildingSlug}/d/${drop.id}`} data-testid={`manager-resident-link-${drop.id}`}>
        See what residents see →
      </Link>
    </p>
  );
}

function ClosedOutcome({ drop }: { drop: ManagerDropView }) {
  let text: string;
  let detail: string | null = null;
  if (drop.status === "declined") {
    text = `You declined this drop. Reason you gave: ${drop.declineReason ?? "none"}`;
  } else if (drop.status === "expired") {
    text = "Expired before anyone approved it. Residents never saw it.";
  } else if (drop.outcome?.kind === "succeeded" && drop.outcome.finalPriceCents !== null) {
    text = `Reached its goal. ${drop.outcome.units} units paid ${formatCents(drop.outcome.finalPriceCents, { compact: true })} each (simulated).`;
    detail = `Residents saved ${formatCents(drop.outcome.residentSavingsCents, { compact: true })} together (simulated).`;
  } else if (drop.outcome?.kind === "missed") {
    text = "Goal missed. No one was charged.";
    detail = `${drop.outcome.units} of ${drop.goal} units joined.`;
  } else {
    text = "This drop has closed.";
  }
  return (
    <div className={styles.outcome} data-testid={`manager-outcome-${drop.id}`}>
      <p>{text}</p>
      {detail && <p className="muted small">{detail}</p>}
    </div>
  );
}
