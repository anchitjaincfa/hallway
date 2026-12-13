"use client";

import Link from "next/link";
import { DropCard } from "@/components/DropCard";
import { MountGate } from "@/components/MountGate";
import { EmptyState, Stat } from "@/components/States";
import { formatCents, type VendorDropView } from "@/lib/hallway";
import styles from "./vendor.module.css";

function approvalLine(d: VendorDropView): string {
  if (d.status === "expired") return "Never approved before the deadline, so it expired.";
  if (d.approval === "pending") {
    return d.approvalOpen
      ? "Waiting for the property manager to approve."
      : "Too close to the deadline to be approved. Post it again with a later deadline.";
  }
  if (d.approval === "declined") return d.declineReason ? `Declined by the property manager: ${d.declineReason}` : "Declined by the property manager.";
  return "Approved by the property manager.";
}

// M3 owner: Agent C.
export default function VendorClient() {
  return (
    <MountGate>
      {(h) => {
        const dash = h.vendor.dashboard();
        if (!dash) {
          return (
            <div className="wrap page">
              <EmptyState title="Vendor account not found">Reset the demo to bring it back.</EmptyState>
            </div>
          );
        }
        const { vendor, drops, totals } = dash;
        return (
          <div className="wrap page stack">
            <header className={styles.header}>
              <div>
                <p className="eyebrow">Vendor view · {vendor.serviceArea}</p>
                <h1>{vendor.name}</h1>
                <p className="lede">{vendor.blurb}</p>
              </div>
              <Link href="/vendor/new" className="btn btn-primary" data-testid="vendor-new-drop">
                Post a drop
              </Link>
            </header>

            <section className={`card ${styles.totals}`} aria-label="Your totals">
              <Stat label="Paid out to you so far (simulated)" value={formatCents(totals.payoutCents)} testId="vendor-total-payout" />
              <Stat label="Open drops" value={totals.live} testId="vendor-total-live" />
              <Stat label="Waiting for approval" value={totals.pending} testId="vendor-total-pending" />
            </section>

            <p className="muted small">
              You set the price ladder for one building at a time. Residents only see a drop after their property manager
              approves it, and nobody is charged unless the goal is reached. Payouts in this demo are simulated.
            </p>

            <section className="stack" aria-labelledby="your-drops">
              <h2 id="your-drops">Your drops</h2>
              {drops.length === 0 ? (
                <EmptyState title="No drops yet">
                  Post your first drop for a building and it will show up here while the manager reviews it.
                </EmptyState>
              ) : (
                <ul className={`grid ${styles.list}`}>
                  {drops.map((d) => (
                    <li key={d.id} data-testid={`vendor-drop-${d.id}`}>
                      <DropCard drop={d} href={`/vendor/d/${d.id}`}>
                        <p className={`small ${styles.cardMeta}`}>
                          <strong>{d.buildingName}</strong>
                          <span className="muted"> · {approvalLine(d)}</span>
                        </p>
                      </DropCard>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        );
      }}
    </MountGate>
  );
}
