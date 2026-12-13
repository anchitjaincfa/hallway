"use client";

import { MountGate } from "@/components/MountGate";
import { DropCard } from "@/components/DropCard";

// M3 owner: Agent A. Stub: lists open drops for the demo resident.
export default function BuildingClient({ slug }: { slug: string }) {
  return (
    <MountGate>
      {(h) => {
        const home = h.resident.home();
        if (!home || home.building.slug !== slug) {
          return (
            <div className="wrap page" data-testid="private-building">
              <h1>This building page is private</h1>
            </div>
          );
        }
        return (
          <div className="wrap page stack">
            <h1>{home.building.name}</h1>
            <div className="grid">
              {home.open.map((d) => (
                <DropCard key={d.id} drop={d} href={`/b/${slug}/d/${d.id}`} />
              ))}
            </div>
          </div>
        );
      }}
    </MountGate>
  );
}
