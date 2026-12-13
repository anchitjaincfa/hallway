"use client";

import Link from "next/link";
import { useState } from "react";
import type { ManagerDashboard } from "@/lib/hallway";
import { useOrigin } from "./useOrigin";
import styles from "./manager.module.css";

const COPY_FAILED = "Select the text and copy it.";

/** Ways a manager hands Hallway to residents: the lobby poster, the join code, a newsletter blurb. */
export function ShareBox({ building }: { building: ManagerDashboard["building"] }) {
  const origin = useOrigin();
  const [copyStatus, setCopyStatus] = useState("");
  const url = `${origin}/b/${building.slug}`;
  const blurb =
    `Hallway is now a free perk for ${building.name} residents. Local services post group rates for our building, ` +
    `and the price goes down as more neighbors join. When you join, your card gets a hold, not a charge. ` +
    `If enough units sign up before the deadline, everyone pays the group price. If not, nobody pays anything. ` +
    `Building staff only see how many units joined, never who. ` +
    `Sign up at ${url} with the building code ${building.joinCode}.`;

  const copy = () => {
    if (typeof navigator === "undefined" || !navigator.clipboard) {
      setCopyStatus(COPY_FAILED);
      return;
    }
    navigator.clipboard.writeText(blurb).then(
      () => setCopyStatus("Copied. Paste it into your next newsletter or building email."),
      () => setCopyStatus(COPY_FAILED),
    );
  };

  return (
    <section className={`card stack ${styles.share}`} aria-labelledby="share-title" data-testid="manager-share">
      <div>
        <h2 id="share-title">Share Hallway with residents</h2>
        <p className="muted">Hallway is free for residents. Most buildings put a poster in the lobby and mention it once in the newsletter.</p>
      </div>
      <div className={styles.shareGrid}>
        <div className="stack-sm">
          <h3>Lobby poster</h3>
          <p className="small">A letter-size page with a QR code that opens your building&apos;s page.</p>
          <div>
            <Link href="/manager/poster" className="btn btn-secondary" data-testid="manager-poster-link">
              Open the poster
            </Link>
          </div>
        </div>
        <div className="stack-sm">
          <h3>Building code</h3>
          <p className="small">Residents enter this when they sign up.</p>
          <p className={styles.code} data-testid="manager-join-code">
            {building.joinCode}
          </p>
        </div>
      </div>
      <div className="field">
        <label htmlFor="newsletter-blurb">Newsletter blurb</label>
        <textarea
          id="newsletter-blurb"
          className={`textarea ${styles.blurb}`}
          readOnly
          value={blurb}
          data-testid="manager-blurb"
          onFocus={(e) => e.currentTarget.select()}
        />
      </div>
      <div className="row">
        <button type="button" className="btn btn-secondary" onClick={copy} data-testid="manager-copy-blurb">
          Copy text
        </button>
        <span className="small" role="status" aria-live="polite" data-testid="manager-copy-status">
          {copyStatus}
        </span>
      </div>
    </section>
  );
}
