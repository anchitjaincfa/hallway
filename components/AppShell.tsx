"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BRAND, formatDateTime } from "@/lib/hallway";
import { useHallway } from "@/lib/useHallway";

const NAV = [
  { href: "/b/calloway", label: "Resident", testId: "nav-resident", match: (p: string) => p.startsWith("/b/") || p === "/me" },
  { href: "/manager", label: "Property manager", testId: "nav-manager", match: (p: string) => p.startsWith("/manager") },
  { href: "/vendor", label: "Vendor", testId: "nav-vendor", match: (p: string) => p.startsWith("/vendor") },
  { href: "/how-it-works", label: "How it works", testId: "nav-how", match: (p: string) => p === "/how-it-works" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <header className="shell-header">
        <div className="wrap">
          <Link href="/" className="brand">
            {BRAND.name}
          </Link>
          <nav className="nav" aria-label="Main">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} data-testid={n.testId} aria-current={n.match(pathname) ? "page" : undefined}>
                {n.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <DemoBar />
      <main id="main">{children}</main>
      <footer className="shell-footer">
        <div className="wrap">
          {BRAND.name} is a demo. Payments are simulated and every building, resident and vendor is invented.
        </div>
      </footer>
    </>
  );
}

function DemoBar() {
  const h = useHallway();
  return (
    <>
      <div className="demobar" role="region" aria-label="Demo controls">
        <div className="wrap">
          <span className="tag">Demo</span>
          <span>
            Demo clock: <strong data-testid="clock-now">{h ? formatDateTime(h.now) : "…"}</strong>
          </span>
          {h && (
            <>
              <button type="button" data-testid="clock-plus-hour" onClick={() => h.demo.advance("hour")}>
                +1 hour
              </button>
              <button type="button" data-testid="clock-plus-day" onClick={() => h.demo.advance("day")}>
                +1 day
              </button>
              <button
                type="button"
                data-testid="clock-jump-close"
                disabled={h.demo.nextClose === null}
                onClick={() => h.demo.jumpToNextClose()}
              >
                {h.demo.nextClose === null ? "No deadlines ahead" : `Jump to next deadline: ${h.demo.nextCloseLabel} (${formatDateTime(h.demo.nextClose)})`}
              </button>
              <button type="button" data-testid="demo-reset" onClick={() => h.demo.reset()}>
                Reset demo
              </button>
            </>
          )}
          <span className="demobar-note">Payments are simulated.</span>
        </div>
      </div>
      {h?.notice && (
        <div className="notice" role="status" data-testid="demo-notice">
          <div className="wrap">
            <span>{h.notice}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => h.demo.dismissNotice()}>
              Dismiss
            </button>
          </div>
        </div>
      )}
    </>
  );
}
