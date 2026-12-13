"use client";

import { MountGate } from "@/components/MountGate";
import { NotFoundState } from "@/components/States";

// M3 owner: Agent C.
export default function VendorDropClient({ dropId }: { dropId: string }) {
  return (
    <MountGate>
      {(h) => {
        const drop = h.vendor.drop(dropId);
        if (!drop) return <NotFoundState backHref="/vendor" backLabel="Back to your drops" />;
        return (
          <div className="wrap page">
            <h1>{drop.title}</h1>
          </div>
        );
      }}
    </MountGate>
  );
}
