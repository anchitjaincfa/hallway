import Link from "next/link";
import type { ReactNode } from "react";
import { CATEGORY_LABEL, formatCents, formatCountdown, formatDateTime, type DropCore } from "@/lib/hallway";
import { PriceLadder } from "./PriceLadder";
import { StatusPill } from "./StatusPill";

/**
 * The one drop summary card, shared by all surfaces so a drop reads the same everywhere.
 * Scoped test ids (SPEC §11): drop-count, drop-goal, drop-price, drop-status, drop-countdown.
 */
export function DropCard({ drop, href, children }: { drop: DropCore; href?: string; children?: ReactNode }) {
  const closed = drop.status === "succeeded" || drop.status === "missed" || drop.status === "expired" || drop.status === "declined";
  const body = (
    <>
      <div className="spread">
        <p className="eyebrow">
          {CATEGORY_LABEL[drop.category as keyof typeof CATEGORY_LABEL] ?? drop.category} · {drop.vendorName}
        </p>
        <StatusPill status={drop.status} testId="drop-status" />
      </div>
      <h3>{drop.title}</h3>
      <div className="row" style={{ alignItems: "baseline" }}>
        <span className="figure" data-testid="drop-price">
          {drop.currentPriceCents === null ? formatCents(drop.holdCents, { compact: true }) : formatCents(drop.currentPriceCents, { compact: true })}
        </span>
        <span className="strike">{formatCents(drop.regularPriceCents, { compact: true })}</span>
        <span className="muted small">{drop.currentPriceCents === null ? "if the goal is reached" : closed ? "final price" : "current price"}</span>
      </div>
      <PriceLadder drop={drop} showList={false} />
      <div className="spread small">
        <span>
          <strong data-testid="drop-count">{drop.count}</strong> units in · goal <span data-testid="drop-goal">{drop.goal}</span>
        </span>
        <span className="muted" data-testid="drop-countdown">
          {closed ? `Closed ${formatDateTime(drop.closesAt)}` : formatCountdown(drop.msLeft)}
        </span>
      </div>
      {children}
    </>
  );
  return (
    <article className="card" data-testid={`drop-card-${drop.id}`}>
      {href ? (
        <Link href={href} className="card-link" aria-label={`${drop.title}, ${drop.vendorName}`}>
          {body}
        </Link>
      ) : (
        body
      )}
    </article>
  );
}
