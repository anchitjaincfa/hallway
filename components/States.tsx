import Link from "next/link";
import type { ReactNode } from "react";

export function NotFoundState({ title = "We couldn't find that", children, backHref = "/", backLabel = "Go home" }: { title?: string; children?: ReactNode; backHref?: string; backLabel?: string }) {
  return (
    <div className="wrap page" data-testid="not-found">
      <div className="card stack" style={{ maxWidth: 560 }}>
        <h1>{title}</h1>
        {children ?? <p className="muted">It may have been removed, or the demo was reset.</p>}
        <div>
          <Link className="btn btn-secondary" href={backHref}>
            {backLabel}
          </Link>
        </div>
      </div>
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="card" style={{ textAlign: "center", padding: "2rem" }}>
      <h3>{title}</h3>
      {children && <div className="muted">{children}</div>}
    </div>
  );
}

export function Stat({ label, value, testId }: { label: string; value: ReactNode; testId?: string }) {
  return (
    <div className="stat">
      <span className="stat-value" data-testid={testId}>
        {value}
      </span>
      <span className="stat-label">{label}</span>
    </div>
  );
}
