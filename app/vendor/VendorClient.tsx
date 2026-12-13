"use client";

import { MountGate } from "@/components/MountGate";

// M3 owner: Agent C.
export default function VendorClient() {
  return (
    <MountGate>
      {(h) => (
        <div className="wrap page">
          <h1>{h.vendor.dashboard()?.vendor.name}</h1>
        </div>
      )}
    </MountGate>
  );
}
