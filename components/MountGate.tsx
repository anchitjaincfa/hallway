"use client";

import type { ReactNode } from "react";
import { useHallway, type Hallway } from "@/lib/useHallway";

/**
 * The demo lives in this browser's storage, so data pages render after mount. Children receive
 * the bound Hallway API. Never read `useHallway()` and branch on null yourself.
 */
export function MountGate({ children }: { children: (h: Hallway) => ReactNode }) {
  const h = useHallway();
  if (!h) {
    return (
      <div className="wrap page" aria-busy="true" aria-live="polite">
        <span className="visually-hidden">Loading the demo building…</span>
        <div className="skeleton" style={{ height: 36, width: "40%", marginBottom: 16 }} />
        <div className="skeleton" style={{ height: 160 }} />
      </div>
    );
  }
  return <>{children(h)}</>;
}
