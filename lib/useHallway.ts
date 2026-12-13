"use client";
// The facade, part 2 (SPEC §12): the one client hook. Pure helpers live in `lib/hallway.ts`.
import { useMemo, useSyncExternalStore } from "react";
import type { DropDraft, HallwayEvent, Ms, Result, World } from "./engine/types";
import {
  buildingBySlug,
  buildingOptions,
  managerDashboard,
  previewDraft,
  residentDrop,
  residentHome,
  vendorDashboard,
  vendorDrop,
} from "./engine/project";
import { approveCommand, createDropCommand, declineCommand, joinCommand, leaveCommand, simulateNeighborsCommand } from "./engine/commands";
import { statusOf } from "./engine/fold";
import { browserStore, seed, type Snapshot } from "./store";
import { DEMO_VENDOR_ID, YOU_ID } from "./seed";
import { describeClosings } from "./engine/notices";

const closings = (before: Ms, world: World) => describeClosings(world, YOU_ID, before);

function bind(snap: Snapshot) {
  const store = browserStore();
  const { world, persisted } = snap;
  const managerBuildingId = persisted.managerBuildingId;
  const next = (() => {
    let best: { at: Ms; title: string; buildingName: string } | null = null;
    for (const s of world.drops.values()) {
      const st = statusOf(s, world.now);
      if ((st === "live" || st === "full" || st === "pending") && (best === null || s.drop.closesAt < best.at)) {
        const b = world.catalog.buildings.find((x) => x.id === s.drop.buildingId)!;
        best = { at: s.drop.closesAt, title: s.drop.title, buildingName: b.name };
      }
    }
    return best;
  })();
  const nextClose = next?.at ?? null;
  /** Commands always run against the latest state, not the snapshot this render was bound to. */
  const live = () => store.getSnapshot();
  const commit = (r: Result<HallwayEvent>): Result<null> => {
    if (!r.ok) return r;
    store.appendEvents([r.value]);
    return { ok: true, value: null };
  };

  return {
    now: world.now,
    notice: snap.notice,
    resident: {
      home: () => residentHome(world, YOU_ID),
      drop: (dropId: string) => residentDrop(world, YOU_ID, dropId),
      buildingBySlug: (slug: string) => buildingBySlug(world, slug),
      join: (dropId: string, cardNumber: string) => commit(joinCommand(live().world, YOU_ID, dropId, cardNumber)),
      leave: (dropId: string) => commit(leaveCommand(live().world, YOU_ID, dropId)),
    },
    manager: {
      buildingId: managerBuildingId,
      buildings: () => buildingOptions(world),
      dashboard: () => managerDashboard(world, managerBuildingId),
      setBuilding: (id: string) => store.setManagerBuilding(id),
      approve: (dropId: string) => commit(approveCommand(live().world, live().persisted.managerBuildingId, dropId)),
      decline: (dropId: string, reason: string) => commit(declineCommand(live().world, live().persisted.managerBuildingId, dropId, reason)),
    },
    vendor: {
      dashboard: () => vendorDashboard(world, DEMO_VENDOR_ID),
      drop: (dropId: string) => vendorDrop(world, DEMO_VENDOR_ID, dropId),
      buildings: () => buildingOptions(world),
      preview: (draft: DropDraft) => previewDraft(world, draft),
      create: (draft: DropDraft) => {
        const cur = live();
        const r = createDropCommand(cur.world, DEMO_VENDOR_ID, draft, cur.persisted.userEvents);
        if (r.ok) {
          store.appendEvents([r.value]);
          return { ok: true as const, dropId: r.value.type === "drop_created" ? r.value.drop.id : "" };
        }
        return r;
      },
    },
    demo: {
      nextClose,
      /** e.g. "Deep clean, The Calloway" — which drop the next jump will close. */
      nextCloseLabel: next ? `${next.title}, ${next.buildingName}` : null,
      advance: (kind: "hour" | "day") => store.advance(kind, closings),
      jumpToNextClose: () => {
        if (nextClose !== null) store.jumpTo(nextClose, closings);
      },
      /** Demo control: n invented neighbors join a drop now (normal join rules apply). */
      addNeighbors: (dropId: string, n: number): Result<number> => {
        if (!Number.isInteger(n) || n < 1 || n > 50) return { ok: false, error: "Add between 1 and 50 neighbors." };
        const r = simulateNeighborsCommand(live().world, seed(), dropId, n, [YOU_ID]);
        if (!r.ok) return r;
        store.appendEvents(r.value);
        return { ok: true, value: r.value.length };
      },
      reset: () => store.reset(),
      dismissNotice: () => store.dismissNotice(),
    },
  };
}

export type Hallway = ReturnType<typeof bind>;

const noopSubscribe = () => () => {};
const subscribeBrowser = (l: () => void) => browserStore().subscribe(l);
const getBrowserSnapshot = () => browserStore().getSnapshot();
const getServerSnapshot = () => null;

/**
 * The one hook. Returns null on the server and during the first client render (the demo lives in
 * localStorage), then the bound API. Wrap pages in <MountGate> rather than checking null yourself.
 */
export function useHallway(): Hallway | null {
  const snap = useSyncExternalStore(
    typeof window === "undefined" ? noopSubscribe : subscribeBrowser,
    getBrowserSnapshot,
    getServerSnapshot,
  );
  return useMemo(() => (snap ? bind(snap) : null), [snap]);
}
