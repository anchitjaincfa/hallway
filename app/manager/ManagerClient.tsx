"use client";

import { useState } from "react";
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
  const [status, setStatus] = useState("");
  const dash = h.manager.dashboard();
  const buildings = h.manager.buildings();

  const onBuildingChange = (id: string) => {
    setStatus("");
    h.manager.setBuilding(id);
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
            onChange={(e) => onBuildingChange(e.target.value)}
          >
            {buildings.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}, {b.city}
              </option>
            ))}
          </select>
          <span className="field-hint">The demo lets you manage any of the three buildings.</span>
        </div>
      </section>

      <p className="callout small">
        You see how many units joined each drop, never who joined or which apartment they live in. Residents
        only see a drop after you approve it.
      </p>

      <p role="status" aria-live="polite" className={status ? "callout callout-good" : "visually-hidden"} data-testid="manager-status">
        {status}
      </p>

      {dash ? <DashboardBody h={h} dash={dash} onStatus={setStatus} /> : <EmptyState title="That building isn't in this demo" />}
    </div>
  );
}

function DashboardBody({ h, dash, onStatus }: { h: Hallway; dash: ManagerDashboard; onStatus: (s: string) => void }) {
  const { stats } = dash;
  return (
    <>
      <section aria-labelledby="stats-title">
        <h2 id="stats-title" className="visually-hidden">
          Building numbers
        </h2>
        <div className={`card ${styles.stats}`}>
          <Stat label="Residents on Hallway" value={dash.residentsOnHallway} testId="manager-stat-residents" />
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
          <h2 id="pending-title">Waiting for your approval</h2>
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
              <DropCard key={d.id} drop={d} />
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
              </DropCard>
            ))}
          </div>
        )}
      </section>

      <ShareBox building={dash.building} />
    </>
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
    text = `Reached goal: ${drop.outcome.units} units at ${formatCents(drop.outcome.finalPriceCents, { compact: true })}. Residents saved ${formatCents(drop.outcome.residentSavingsCents, { compact: true })}.`;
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
