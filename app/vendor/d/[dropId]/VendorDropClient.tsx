"use client";

import Link from "next/link";
import { useState } from "react";
import { MountGate } from "@/components/MountGate";
import { PriceLadder } from "@/components/PriceLadder";
import { NotFoundState } from "@/components/States";
import { StatusPill } from "@/components/StatusPill";
import {
  CATEGORY_LABEL,
  PLATFORM_FEE_LABEL,
  formatCents,
  formatCountdown,
  formatDateTime,
  formatTime,
  formatWindow,
  type MoneyStatement,
  type Stop,
  type VendorDropView,
} from "@/lib/hallway";
import type { Hallway } from "@/lib/useHallway";
import { plural } from "../../plural";
import styles from "../../vendor.module.css";

// M3 owner: Agent C.
export default function VendorDropClient({ dropId }: { dropId: string }) {
  return (
    <MountGate>
      {(h) => {
        const drop = h.vendor.drop(dropId);
        if (!drop) {
          return (
            <NotFoundState title="We couldn't find that drop" backHref="/vendor" backLabel="Back to your drops">
              <p className="muted">It isn&apos;t one of your drops, or the demo was reset.</p>
            </NotFoundState>
          );
        }
        return <VendorDrop h={h} drop={drop} />;
      }}
    </MountGate>
  );
}

function ApprovalLine({ drop }: { drop: VendorDropView }) {
  if (drop.status === "expired") {
    return (
      <p className="callout" data-testid="vendor-approval">
        The property manager didn&apos;t approve this drop before its deadline, so it expired. Residents never saw it.
      </p>
    );
  }
  if (drop.approval === "pending") {
    return (
      <p className="callout callout-warn" data-testid="vendor-approval">
        {drop.approvalOpen
          ? `Waiting for the property manager at ${drop.buildingName} to approve it. Residents can't see it until then.`
          : "It's too close to the deadline for the property manager to approve it. Post it again with a later deadline."}
      </p>
    );
  }
  if (drop.approval === "declined") {
    return (
      <div className="callout callout-bad" data-testid="vendor-approval">
        <p style={{ margin: 0 }}>The property manager declined this drop.</p>
        {drop.declineReason && <p style={{ margin: "0.35rem 0 0" }}>Their reason: {drop.declineReason}</p>}
      </div>
    );
  }
  return (
    <p className="muted" data-testid="vendor-approval">
      Approved by the property manager at {drop.buildingName}. Residents there can join.
    </p>
  );
}

function Statement({ s, title, note }: { s: MoneyStatement; title: string; note: string }) {
  return (
    <section className="card stack-sm" aria-labelledby="statement-title">
      <h2 id="statement-title">{title}</h2>
      <table className={styles.statement}>
        <tbody>
          <tr>
            <th scope="row">
              {plural(s.units, "unit")} at {formatCents(s.priceCents, { compact: true })}
            </th>
            <td data-testid="vendor-gross">{formatCents(s.grossCents)}</td>
          </tr>
          <tr>
            <th scope="row">Hallway fee ({PLATFORM_FEE_LABEL})</th>
            <td data-testid="vendor-fee">{formatCents(s.feeCents)}</td>
          </tr>
          <tr>
            <th scope="row">You receive</th>
            <td data-testid="vendor-payout">{formatCents(s.payoutCents)}</td>
          </tr>
        </tbody>
      </table>
      <p className="muted small" style={{ margin: 0 }}>
        {note}
      </p>
    </section>
  );
}

function StopSheet({ stops, drop }: { stops: Stop[]; drop: VendorDropView }) {
  const crews = [...new Set(stops.map((s) => s.crew))].sort((a, b) => a - b);
  return (
    <section className="card stack" aria-labelledby="stop-sheet-title">
      <div className="spread">
        <div>
          <h2 id="stop-sheet-title">Stop sheet</h2>
          <p className="muted small" style={{ margin: 0 }}>
            {drop.buildingName} · {formatWindow(drop.service.startsAt, drop.service.endsAt)}
          </p>
        </div>
        <button type="button" className="btn btn-secondary no-print" onClick={() => window.print()}>
          Print stop sheet
        </button>
      </div>
      <p className="small" style={{ margin: 0 }}>
        Units are listed in floor order and split across crews. Each visit is {drop.service.slotMinutes} minutes, back to back.
      </p>
      <div className={styles.crews} data-testid="stop-sheet">
        {crews.map((crew) => (
          <div key={crew} className={styles.tableScroll}>
            <table className="table">
              <caption>Crew {crew}</caption>
              <thead>
                <tr>
                  <th scope="col">Unit</th>
                  <th scope="col">Arrive</th>
                  <th scope="col">Finish</th>
                </tr>
              </thead>
              <tbody>
                {stops
                  .filter((s) => s.crew === crew)
                  .map((s) => (
                    <tr key={s.unit}>
                      <td>
                        <strong>{s.unit}</strong>
                      </td>
                      <td>{formatTime(s.startsAt)}</td>
                      <td>{formatTime(s.endsAt)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </section>
  );
}

function AddNeighbors({ h, dropId }: { h: Hallway; dropId: string }) {
  const [message, setMessage] = useState<string | null>(null);
  return (
    <section className="callout stack-sm no-print" aria-label="Demo control">
      <p style={{ margin: 0 }}>
        <strong>Demo only.</strong> In real life neighbors join on their own. Here you can add three invented neighbors to
        watch your drop fill up.
      </p>
      <div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          data-testid="demo-add-neighbors"
          onClick={() => {
            const r = h.demo.addNeighbors(dropId, 3);
            setMessage(r.ok ? `${plural(r.value, "neighbor")} joined.` : r.error);
          }}
        >
          Add 3 neighbors (demo)
        </button>
      </div>
      <p className="small" role="status" aria-live="polite" style={{ margin: 0 }}>
        {message}
      </p>
    </section>
  );
}

function VendorDrop({ h, drop }: { h: Hallway; drop: VendorDropView }) {
  const open = drop.status === "live" || drop.status === "full";
  // Only when the demo resident can actually open it (their building, visible status).
  const residentView = h.resident.drop(drop.id) !== null;
  const category = CATEGORY_LABEL[drop.category as keyof typeof CATEGORY_LABEL] ?? drop.category;
  return (
    <div className="wrap page stack">
      <p className="small no-print">
        <Link href="/vendor">← Your drops</Link>
      </p>
      <header className="stack-sm">
        <div className="row">
          <StatusPill status={drop.status} testId="vendor-drop-status" />
          <span className="muted small">
            {category} · {drop.buildingName}
          </span>
        </div>
        <h1>{drop.title}</h1>
        {drop.description && <p className="lede">{drop.description}</p>}
        {residentView && (
          <p className="small no-print" style={{ margin: 0 }}>
            <Link href={`/b/${drop.buildingSlug}/d/${drop.id}`} data-testid="vendor-resident-link">
              See what residents see →
            </Link>
          </p>
        )}
      </header>

      <div className="no-print">
        <ApprovalLine drop={drop} />
      </div>

      <div className={styles.detail}>
        <div className="stack">
          <section className="card stack no-print" aria-labelledby="ladder-title">
            <h2 id="ladder-title">Price ladder</h2>
            <PriceLadder drop={drop} />
            <dl className={styles.facts}>
              <div>
                <dt>Joined</dt>
                <dd>
                  <span data-testid="vendor-count">{drop.count}</span> {drop.count === 1 ? "unit" : "units"}
                </dd>
              </div>
              <div>
                <dt>Goal</dt>
                <dd>{plural(drop.goal, "unit")}</dd>
              </div>
              <div>
                <dt>Capacity</dt>
                <dd>{plural(drop.maxUnits, "unit")}</dd>
              </div>
              <div>
                <dt>Deadline</dt>
                <dd>
                  {formatDateTime(drop.closesAt)}
                  {open && <span className="muted small"> · {formatCountdown(drop.msLeft)}</span>}
                </dd>
              </div>
              <div>
                <dt>Service day</dt>
                <dd>{formatWindow(drop.service.startsAt, drop.service.endsAt)}</dd>
              </div>
              <div>
                <dt>Crew plan</dt>
                <dd>
                  {drop.service.slotMinutes} min per unit · {plural(drop.service.crews, "crew")}
                </dd>
              </div>
            </dl>
          </section>

          {drop.status === "succeeded" && drop.stopSheet && <StopSheet stops={drop.stopSheet} drop={drop} />}
        </div>

        <aside className={`stack ${styles.moneyAside}`}>
          {open && drop.projected && (
            <Statement
              s={drop.projected}
              title="If it closed now"
              note="Final numbers are set at the deadline. Payouts in this demo are simulated."
            />
          )}
          {open && drop.status === "live" && drop.next && (
            <p className="callout" data-testid="vendor-next">
              {drop.currentPriceCents === null
                ? `${drop.next.unitsAway} more ${drop.next.unitsAway === 1 ? "unit reaches" : "units reach"} the goal of ${drop.goal}. Until then nobody is charged.`
                : `${drop.next.unitsAway} more ${drop.next.unitsAway === 1 ? "unit brings" : "units bring"} everyone to ${formatCents(drop.next.priceCents, { compact: true })}.`}
            </p>
          )}
          {drop.status === "full" && <p className="callout callout-good">Every spot is taken. It closes at the deadline.</p>}
          {drop.status === "succeeded" && drop.statement && (
            <Statement
              s={drop.statement}
              title="Final statement"
              note="Everyone who was in at the deadline paid the final price. This payout is simulated."
            />
          )}
          {drop.status === "missed" && (
            <p className="callout" data-testid="vendor-missed">
              Goal missed. No one was charged and there is no service visit. {drop.count} of {plural(drop.goal, "unit")}{" "}
              {drop.count === 1 ? "was" : "were"} in at the deadline.
            </p>
          )}
          {drop.status === "pending" && drop.approvalOpen && (
            <p className="callout no-print">
              Want to see it go live in the demo? Open the <Link href="/manager">Property manager</Link> view, pick{" "}
              {drop.buildingName} and approve it.
            </p>
          )}
          {drop.status === "live" && <AddNeighbors h={h} dropId={drop.id} />}
        </aside>
      </div>
    </div>
  );
}
