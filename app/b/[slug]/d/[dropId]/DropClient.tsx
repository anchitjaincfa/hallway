"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { MountGate } from "@/components/MountGate";
import { PriceLadder } from "@/components/PriceLadder";
import { StatusPill } from "@/components/StatusPill";
import { NotFoundState } from "@/components/States";
import {
  CATEGORY_LABEL,
  DEMO_CARD_DECLINED,
  DEMO_CARD_OK,
  formatCountdown,
  formatDateTime,
  formatWindow,
  type ResidentDropView,
  type ResidentOutcome,
  type Result,
} from "@/lib/hallway";
import type { Hallway } from "@/lib/useHallway";
import { money, unitWord } from "../../ResidentBits";
import styles from "../../resident.module.css";

// Resident drop detail (SPEC §12.2): price ladder, join with a simulated hold, leave, outcome.
export default function DropClient({ slug, dropId }: { slug: string; dropId: string }) {
  return (
    <MountGate>
      {(h) => {
        const drop = h.resident.drop(dropId);
        if (!drop || drop.buildingSlug !== slug) {
          const homeSlug = h.resident.home()?.building.slug ?? slug;
          return (
            <NotFoundState title="We couldn’t find that drop" backHref={`/b/${homeSlug}`} backLabel="Back to your building">
              <p className="muted">It may belong to another building, it may not be open yet, or the demo was reset.</p>
            </NotFoundState>
          );
        }
        return <DropDetail key={drop.id} h={h} drop={drop} />;
      }}
    </MountGate>
  );
}

/** Focus a panel heading when it mounts, but only right after the resident acted (never on page load). */
function useFocusOnMount<T extends HTMLElement>(enabled: boolean) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (enabled) ref.current?.focus();
  }, [enabled]);
  return ref;
}

function DropDetail({ h, drop }: { h: Hallway; drop: ResidentDropView }) {
  // Screen-reader announcement for join/leave results (the panels swap, so announce separately).
  const [announcement, setAnnouncement] = useState("");
  // Which panel should take focus after a join or leave; null on first load.
  const [focusAfter, setFocusAfter] = useState<"in" | "join" | null>(null);
  const isOpen = drop.status === "live" || drop.status === "full";
  const closedText = `Closed ${formatDateTime(drop.closesAt)}`;
  const category = CATEGORY_LABEL[drop.category as keyof typeof CATEGORY_LABEL] ?? drop.category;
  const noDeal = drop.status === "missed";

  const announce = (text: string) => {
    // Clear first so the same sentence is announced again on a repeat action.
    setAnnouncement("");
    window.setTimeout(() => setAnnouncement(text), 60);
  };
  const join = (card: string): Result<null> => {
    const r = h.resident.join(drop.id, card);
    if (r.ok) {
      setFocusAfter("in");
      announce(`You’re in. A simulated hold of up to ${money(drop.holdCents)} is on your card.`);
    }
    return r;
  };
  const leave = (): Result<null> => {
    const r = h.resident.leave(drop.id);
    if (r.ok) {
      setFocusAfter("join");
      announce("You left the drop. Your simulated hold was released.");
    }
    return r;
  };

  return (
    <div className="wrap page stack">
      <p className={styles.back}>
        <Link href={`/b/${drop.buildingSlug}`}>Back to {drop.buildingName}</Link>
      </p>

      <section className={`card ${styles.hero}`} data-testid={`drop-card-${drop.id}`} aria-labelledby="drop-title">
        <div className="spread">
          <p className="eyebrow">
            {category} · {drop.vendorName}
          </p>
          <StatusPill status={drop.status} testId="drop-status" />
        </div>
        <h1 id="drop-title">{drop.title}</h1>
        {drop.description && <p className="muted">{drop.description}</p>}
        <div className={styles.priceRow}>
          <span className={`figure ${styles.bigPrice}`} data-testid="drop-price">
            {noDeal ? "No charge" : money(drop.currentPriceCents ?? drop.holdCents)}
          </span>
          {!noDeal && <span className="strike">{money(drop.regularPriceCents)}</span>}
          <span className="muted">{priceLabel(drop)}</span>
        </div>
        <PriceLadder drop={drop} />
        <p className={styles.counts}>
          <strong data-testid="drop-count">{drop.count}</strong> {unitWord(drop.count)} in · goal{" "}
          <span data-testid="drop-goal">{drop.goal}</span>
          {isOpen && ` · ${drop.spotsLeft} ${drop.spotsLeft === 1 ? "spot" : "spots"} left`}
        </p>
        {isOpen && <Nudge drop={drop} />}
        <dl className={styles.facts}>
          <div>
            <dt>Deadline</dt>
            <dd>
              {isOpen ? (
                <>
                  <span data-testid="drop-countdown">{formatCountdown(drop.msLeft)}</span> · {formatDateTime(drop.closesAt)}
                </>
              ) : (
                <span data-testid="drop-countdown">{closedText}</span>
              )}
            </dd>
          </div>
          <div>
            <dt>Service window</dt>
            <dd>{formatWindow(drop.service.startsAt, drop.service.endsAt)}</dd>
          </div>
        </dl>
      </section>

      <p className="visually-hidden" aria-live="polite">
        {announcement}
      </p>

      <div className={styles.layout}>
        <div className={styles.aside}>
          {drop.outcome ? (
            <OutcomePanel drop={drop} outcome={drop.outcome} />
          ) : drop.mine ? (
            <YoureInPanel drop={drop} mine={drop.mine} onLeave={leave} focusHeading={focusAfter === "in"} />
          ) : (
            <JoinPanel drop={drop} onJoin={join} focusHeading={focusAfter === "join"} />
          )}
          {drop.status === "live" && <DemoPanel h={h} dropId={drop.id} />}
        </div>
        <div className={styles.main}>
          <HowCharging drop={drop} />
        </div>
      </div>
    </div>
  );
}

function priceLabel(drop: ResidentDropView): string {
  if (drop.status === "missed") return "goal missed";
  if (drop.status === "succeeded") return "final price";
  if (drop.currentPriceCents === null) return "if the goal is reached";
  return "current price";
}

function Nudge({ drop }: { drop: ResidentDropView }) {
  const next = drop.next;
  if (!next) return <p className={styles.nudge}>This drop is at its lowest price.</p>;
  const more = `${next.unitsAway} more ${unitWord(next.unitsAway)}`;
  return (
    <p className={styles.nudge}>
      {drop.currentPriceCents === null
        ? `With ${more}, the drop reaches its goal and everyone pays ${money(next.priceCents)}.`
        : `With ${more}, the price drops to ${money(next.priceCents)}.`}
    </p>
  );
}

/**
 * SPEC §6: the sentence a resident reads before placing the hold. Once the count has already
 * passed a cheaper tier, say today's price and the next step; the "or less" clause only appears
 * when the ladder actually has a price below the hold.
 */
function holdSentence(drop: ResidentDropView): string {
  const hold = money(drop.holdCents);
  const current = drop.tiers.find((t) => t.current);
  const lower = drop.tiers.find((t) => t.priceCents < drop.holdCents);
  let pay = `You pay ${hold}.`;
  if (current && current.priceCents < drop.holdCents) {
    pay = `At today's count you'd pay ${money(current.priceCents)}, never more than ${hold}.`;
    if (drop.next) {
      pay += ` With ${drop.next.unitsAway} more ${unitWord(drop.next.unitsAway)} the price drops to ${money(drop.next.priceCents)}.`;
    }
  } else if (lower) {
    pay = `You pay ${hold}, or less if more neighbors are in at the deadline (${money(lower.priceCents)} at ${lower.minUnits}+).`;
  }
  return `We place a simulated hold of up to ${hold}. ${pay} If fewer than ${drop.goal} units are in at the deadline, nobody is charged.`;
}

function JoinPanel({
  drop,
  onJoin,
  focusHeading,
}: {
  drop: ResidentDropView;
  onJoin: (card: string) => Result<null>;
  focusHeading: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [card, setCard] = useState("");
  const [error, setError] = useState<string | null>(null);
  const headingRef = useFocusOnMount<HTMLHeadingElement>(focusHeading);
  const joinButtonRef = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);

  // After Cancel, the join button re-mounts; hand focus back to it.
  useEffect(() => {
    if (!open && restoreFocus.current) {
      restoreFocus.current = false;
      joinButtonRef.current?.focus();
    }
  }, [open]);

  const heading = (
    <h2 id="join-title" ref={headingRef} tabIndex={-1}>
      Join this drop
    </h2>
  );

  if (!drop.canJoin.ok) {
    return (
      <section className={`card ${styles.panel}`} aria-labelledby="join-title">
        {heading}
        <p className="muted">{drop.canJoin.reason}</p>
      </section>
    );
  }

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const r = onJoin(card);
    if (!r.ok) setError(r.error);
  };

  return (
    <section className={`card ${styles.panel}`} aria-labelledby="join-title">
      {heading}
      <p>
        Joining places a simulated hold of up to {money(drop.holdCents)} on your card. You can leave any time before{" "}
        {formatDateTime(drop.closesAt)}.
      </p>
      {!open ? (
        <div>
          <button
            ref={joinButtonRef}
            type="button"
            className="btn btn-primary"
            data-testid="join-button"
            onClick={() => setOpen(true)}
          >
            Join this drop
          </button>
        </div>
      ) : (
        <form className="stack-sm" onSubmit={submit} noValidate>
          {/* Hand-built field (same classes as <Field>) so the error can carry the shared join-error test id. */}
          <div className="field">
            <label htmlFor="card">Card number</label>
            <input
              id="card"
              name="card"
              className="input"
              data-testid="card-input"
              inputMode="numeric"
              autoComplete="off"
              autoFocus
              placeholder={`Demo card: ${DEMO_CARD_OK}`}
              value={card}
              onChange={(e) => {
                setCard(e.target.value);
                setError(null);
              }}
              aria-describedby={error ? "card-error card-hint" : "card-hint"}
              aria-invalid={error ? true : undefined}
            />
            <span className="field-hint" id="card-hint">
              Demo card: {DEMO_CARD_OK}. Use {DEMO_CARD_DECLINED} to see a decline.
            </span>
            {error && (
              <span className="field-error" id="card-error" role="alert" data-testid="join-error">
                {error}
              </span>
            )}
          </div>
          <p className="small">{holdSentence(drop)}</p>
          <div className="row">
            <button type="submit" className="btn btn-primary" data-testid="join-submit">
              Place simulated hold and join
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                restoreFocus.current = true;
                setOpen(false);
                setError(null);
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

function YoureInPanel({
  drop,
  mine,
  onLeave,
  focusHeading,
}: {
  drop: ResidentDropView;
  mine: NonNullable<ResidentDropView["mine"]>;
  onLeave: () => Result<null>;
  focusHeading: boolean;
}) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const headingRef = useFocusOnMount<HTMLHeadingElement>(focusHeading);
  const leaveButtonRef = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);

  // After "Stay in", the leave button re-mounts; hand focus back to it.
  useEffect(() => {
    if (!confirming && restoreFocus.current) {
      restoreFocus.current = false;
      leaveButtonRef.current?.focus();
    }
  }, [confirming]);

  return (
    <section className={`card callout-good ${styles.panel}`} aria-labelledby="in-title">
      <h2 id="in-title" ref={headingRef} tabIndex={-1}>
        You’re in
      </h2>
      <p>
        Simulated hold of up to {money(drop.holdCents)} on your card ending {mine.cardLast4}. You joined{" "}
        {formatDateTime(mine.joinedAt)}.
      </p>
      <p>
        {drop.currentPriceCents === null
          ? "The goal isn’t reached yet. If it stays that way at the deadline, you won’t be charged."
          : `If the deadline were now, you’d pay ${money(drop.currentPriceCents)} (simulated).`}
      </p>
      <p className="small">To see how this ends, press Jump to next deadline in the dark bar at the top.</p>
      {drop.canLeave.ok ? (
        !confirming ? (
          <div>
            <button
              ref={leaveButtonRef}
              type="button"
              className="btn btn-danger"
              data-testid="leave-button"
              onClick={() => setConfirming(true)}
            >
              Leave this drop
            </button>
          </div>
        ) : (
          <div className="callout callout-warn stack-sm" role="group" aria-labelledby="leave-question">
            <p id="leave-question">
              Leave this drop? Your simulated hold is released right away. You can rejoin before the deadline if there’s room.
            </p>
            <div className="row">
              <button
                type="button"
                className="btn btn-danger"
                data-testid="leave-confirm"
                autoFocus
                onClick={() => {
                  const r = onLeave();
                  if (!r.ok) setError(r.error);
                }}
              >
                Yes, leave
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  restoreFocus.current = true;
                  setConfirming(false);
                  setError(null);
                }}
              >
                Stay in
              </button>
            </div>
          </div>
        )
      ) : (
        <p className="muted small">{drop.canLeave.reason}</p>
      )}
      {error && (
        <p className="callout callout-bad" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

function OutcomePanel({ drop, outcome: o }: { drop: ResidentDropView; outcome: ResidentOutcome }) {
  let title: string;
  let detail: string;
  if (o.kind === "succeeded" && o.youWereIn && o.yourChargeCents !== null && o.yourSavingsCents !== null) {
    title = `Charged ${money(o.yourChargeCents)} (simulated). You saved ${money(o.yourSavingsCents)}.`;
    detail = `The goal was reached with ${o.units} ${unitWord(o.units)}, so everyone paid ${money(o.finalPriceCents)}.${
      drop.mine ? ` Your card ending ${drop.mine.cardLast4} was charged.` : ""
    } Service: ${formatWindow(drop.service.startsAt, drop.service.endsAt)}.`;
  } else if (o.kind === "succeeded") {
    title = `This drop closed at ${money(o.finalPriceCents)} with ${o.units} ${unitWord(o.units)}.`;
    detail = "You weren’t in this one, so nothing was charged to you.";
  } else if (o.youWereIn) {
    title = "Goal missed. No one was charged.";
    detail = `Your simulated hold was released. ${o.units} of ${o.goal} units joined by the deadline.`;
  } else {
    title = "Goal missed. No one was charged.";
    detail = `${o.units} of ${o.goal} units joined by the deadline, so every hold was released.`;
  }
  const tone = o.kind === "succeeded" && o.youWereIn ? "callout-good" : "";
  return (
    <section className={`card ${tone} ${styles.panel}`} data-testid={`my-charge-${drop.id}`} aria-labelledby="outcome-title">
      <h2 id="outcome-title">{title}</h2>
      <p>{detail}</p>
      <p className="muted small">Payments in this demo are simulated. No real card was charged.</p>
    </section>
  );
}

function DemoPanel({ h, dropId }: { h: Hallway; dropId: string }) {
  const [message, setMessage] = useState("");
  return (
    <section className={`card ${styles.panel} ${styles.demo}`} aria-labelledby="demo-title">
      <h2 id="demo-title" className={styles.demoTitle}>
        Demo control
      </h2>
      <p className="small muted">
        In a real building neighbors join on their own. This adds three invented neighbors right now so you can watch the count
        and price move.
      </p>
      <div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          data-testid="demo-add-neighbors"
          onClick={() => {
            const r = h.demo.addNeighbors(dropId, 3);
            setMessage(r.ok ? `${r.value} ${r.value === 1 ? "neighbor" : "neighbors"} joined (demo).` : r.error);
          }}
        >
          Add 3 neighbors (demo)
        </button>
      </div>
      <p className="small" aria-live="polite">
        {message}
      </p>
    </section>
  );
}

function HowCharging({ drop }: { drop: ResidentDropView }) {
  return (
    <section className={`card ${styles.panel}`} aria-labelledby="how-title">
      <h2 id="how-title">How charging works</h2>
      <ul className={styles.rules}>
        <li>Joining places a simulated hold of up to {money(drop.holdCents)} on your card. Payments in this demo are simulated.</li>
        <li>
          You pay the final price only if at least {drop.goal} units are in by the deadline, {formatDateTime(drop.closesAt)}.
        </li>
        <li>If the goal is missed, nobody is charged and every hold is released.</li>
        <li>You can leave any time before the deadline.</li>
        <li>
          The final price is never above your hold. It can drop as more neighbors join, and move back up the ladder if neighbors
          leave.
        </li>
      </ul>
    </section>
  );
}
