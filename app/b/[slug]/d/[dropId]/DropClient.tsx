"use client";

import { MountGate } from "@/components/MountGate";
import { PriceLadder } from "@/components/PriceLadder";
import { NotFoundState } from "@/components/States";

// M3 owner: Agent A. Stub: drop detail with the price ladder.
export default function DropClient({ slug, dropId }: { slug: string; dropId: string }) {
  return (
    <MountGate>
      {(h) => {
        const drop = h.resident.drop(dropId);
        if (!drop || drop.buildingSlug !== slug) return <NotFoundState backHref={`/b/${slug}`} backLabel="Back to the building" />;
        return (
          <div className="wrap page stack">
            <h1>{drop.title}</h1>
            <PriceLadder drop={drop} />
          </div>
        );
      }}
    </MountGate>
  );
}
