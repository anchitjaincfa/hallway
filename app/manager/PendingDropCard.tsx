"use client";

import { useState } from "react";
import { Field } from "@/components/Field";
import { PriceLadder } from "@/components/PriceLadder";
import { StatusPill } from "@/components/StatusPill";
import { CATEGORY_LABEL, formatCents, formatCountdown, formatDateTime, formatWindow, type ManagerDropView } from "@/lib/hallway";
import type { Hallway } from "@/lib/useHallway";
import styles from "./manager.module.css";

/** One drop waiting for the manager's decision: details, approve, and a decline form with a reason. */
export function PendingDropCard({ h, drop, onStatus }: { h: Hallway; drop: ManagerDropView; onStatus: (s: string) => void }) {
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [declineError, setDeclineError] = useState<string | null>(null);
  const reasonId = `decline-reason-${drop.id}`;
  const approveHintId = `approve-hint-${drop.id}`;

  const approve = () => {
    const r = h.manager.approve(drop.id);
    if (r.ok) {
      onStatus(`Approved "${drop.title}". Residents can see it now and join until ${formatDateTime(drop.closesAt)}.`);
    } else {
      setError(r.error);
    }
  };

  const submitDecline = (e: React.FormEvent) => {
    e.preventDefault();
    const r = h.manager.decline(drop.id, reason);
    if (r.ok) {
      onStatus(`Declined "${drop.title}". ${drop.vendorName} will see the reason you gave.`);
    } else {
      setDeclineError(r.error);
    }
  };

  const category = CATEGORY_LABEL[drop.category as keyof typeof CATEGORY_LABEL] ?? drop.category;

  return (
    <article className={`card ${styles.pending}`} data-testid={`pending-${drop.id}`} aria-labelledby={`pending-title-${drop.id}`}>
      <div className={styles.pendingMain}>
        <div className="spread">
          <p className="eyebrow">
            {category} · {drop.vendorName}
          </p>
          <StatusPill status={drop.status} />
        </div>
        <h3 id={`pending-title-${drop.id}`}>{drop.title}</h3>
        {drop.description && <p>{drop.description}</p>}
        <dl className={styles.facts}>
          <div>
            <dt>Regular price</dt>
            <dd>{formatCents(drop.regularPriceCents, { compact: true })}</dd>
          </div>
          <div>
            <dt>Capacity</dt>
            <dd>Up to {drop.maxUnits} units</dd>
          </div>
          <div>
            <dt>Deadline to join</dt>
            <dd>
              {formatDateTime(drop.closesAt)} <span className="muted">({formatCountdown(drop.msLeft)})</span>
            </dd>
          </div>
          <div>
            <dt>Service</dt>
            <dd>{formatWindow(drop.service.startsAt, drop.service.endsAt)}</dd>
          </div>
        </dl>
      </div>

      <div className={styles.pendingSide}>
        <PriceLadder drop={drop} />

        <div className="row">
          <button
            type="button"
            className="btn btn-primary"
            data-testid={`approve-${drop.id}`}
            disabled={!drop.canApprove.ok}
            aria-describedby={drop.canApprove.ok ? undefined : approveHintId}
            onClick={approve}
          >
            Approve
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            data-testid={`decline-${drop.id}`}
            disabled={!drop.canDecline.ok}
            aria-expanded={declining}
            aria-controls={`decline-form-${drop.id}`}
            onClick={() => {
              setDeclining((v) => !v);
              setDeclineError(null);
            }}
          >
            Decline
          </button>
        </div>
        {!drop.canApprove.ok && (
          <p className="small muted" id={approveHintId} data-testid={`approve-reason-${drop.id}`}>
            {drop.canApprove.reason}
          </p>
        )}
        {error && (
          <p className="callout callout-bad small" role="alert">
            {error}
          </p>
        )}

        {declining && (
          <form id={`decline-form-${drop.id}`} className="stack-sm" onSubmit={submitDecline} noValidate>
            <Field
              name={reasonId}
              label="Reason for the vendor"
              hint="A sentence is enough. The vendor sees it; residents don't."
              error={declineError ?? undefined}
            >
              <textarea
                id={reasonId}
                className="textarea"
                data-testid="decline-reason"
                value={reason}
                maxLength={200}
                aria-invalid={declineError ? true : undefined}
                aria-describedby={declineError ? `${reasonId}-error` : `${reasonId}-hint`}
                onChange={(e) => setReason(e.target.value)}
              />
            </Field>
            <div className="row">
              <button type="submit" className="btn btn-danger" data-testid="decline-submit">
                Decline this drop
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setDeclining(false)}>
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </article>
  );
}
