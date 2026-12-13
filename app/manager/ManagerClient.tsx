"use client";

import { MountGate } from "@/components/MountGate";

// M3 owner: Agent B.
export default function ManagerClient() {
  return (
    <MountGate>
      {(h) => (
        <div className="wrap page">
          <h1>{h.manager.dashboard()?.building.name}</h1>
        </div>
      )}
    </MountGate>
  );
}
