import type { Catalog, DropState, DropStatus, HallwayEvent, Ms, World } from "./types";
import { APPROVAL_CUTOFF_MS, isValid, validateDropDraft } from "./validate";
import { goalOf } from "./pricing";

/**
 * SPEC §3. Events are applied in (at, source: seed before user, seq) order. Each event is
 * re-checked against the command rules at its own `at`; an invalid event is a no-op recorded
 * in `world.rejected`. Only events with at ≤ now are applied.
 */
export function orderEvents(seedEvents: HallwayEvent[], userEvents: HallwayEvent[]): HallwayEvent[] {
  const tagged = [
    ...seedEvents.map((e, i) => ({ e, src: 0, i })),
    ...userEvents.map((e, i) => ({ e, src: 1, i })),
  ];
  tagged.sort((a, b) => a.e.at - b.e.at || a.src - b.src || a.i - b.i);
  return tagged.map((t) => t.e);
}

export function emptyWorld(catalog: Catalog, now: Ms): World {
  return { now, catalog, drops: new Map(), rejected: [] };
}

export function fold(catalog: Catalog, seedEvents: HallwayEvent[], userEvents: HallwayEvent[], now: Ms): World {
  const world = emptyWorld(catalog, now);
  for (const event of orderEvents(seedEvents, userEvents)) {
    if (event.at > now) break;
    const reason = apply(world, event);
    if (reason) world.rejected.push({ event, reason });
  }
  return world;
}

/** Applies one event in place. Returns a rejection reason, or null if applied. */
export function apply(world: World, event: HallwayEvent): string | null {
  const reason = check(world, event);
  if (reason) return reason;
  switch (event.type) {
    case "drop_created":
      world.drops.set(event.drop.id, { drop: event.drop, approval: { state: "pending" }, commitments: new Map() });
      break;
    case "drop_approved":
      world.drops.get(event.dropId)!.approval = { state: "approved", at: event.at };
      break;
    case "drop_declined":
      world.drops.get(event.dropId)!.approval = { state: "declined", at: event.at, reason: event.reason };
      break;
    case "joined":
      world.drops.get(event.dropId)!.commitments.set(event.residentId, {
        residentId: event.residentId,
        joinedAt: event.at,
        cardLast4: event.cardLast4,
      });
      break;
    case "left":
      world.drops.get(event.dropId)!.commitments.delete(event.residentId);
      break;
  }
  return null;
}

/** The single rule check shared by the fold and by commands. */
export function check(world: World, event: HallwayEvent): string | null {
  const at = event.at;
  if (event.type === "drop_created") {
    if (world.drops.has(event.drop.id)) return "Duplicate drop id.";
    if (event.drop.createdAt !== at) return "createdAt must equal the event time.";
    const building = world.catalog.buildings.find((b) => b.id === event.drop.buildingId);
    const errors = validateDropDraft(event.drop, building, at);
    return isValid(errors) ? null : Object.values(errors)[0]!;
  }
  const state = world.drops.get(event.dropId);
  if (!state) return "No such drop.";
  const { drop, approval } = state;
  switch (event.type) {
    case "drop_approved":
      if (event.buildingId !== drop.buildingId) return "This drop belongs to another building.";
      if (approval.state !== "pending" || at >= drop.closesAt) return "This drop is no longer waiting for approval.";
      if (at >= drop.closesAt - APPROVAL_CUTOFF_MS) return "Too close to the deadline. Ask the vendor to repost.";
      return null;
    case "drop_declined":
      if (event.buildingId !== drop.buildingId) return "This drop belongs to another building.";
      if (approval.state !== "pending" || at >= drop.closesAt) return "This drop is no longer waiting for approval.";
      return null;
    case "joined": {
      const resident = world.catalog.residents.find((r) => r.id === event.residentId);
      if (!resident) return "Unknown resident.";
      if (resident.buildingId !== drop.buildingId) return "Only residents of this building can join.";
      if (approval.state !== "approved" || approval.at > at) return "This drop isn't open yet.";
      if (at >= drop.closesAt) return "This drop has closed.";
      if (state.commitments.has(event.residentId)) return "You're already in.";
      if (state.commitments.size >= drop.maxUnits) return "This drop is full.";
      return null;
    }
    case "left":
      if (!state.commitments.has(event.residentId)) return "You haven't joined this drop.";
      if (at >= drop.closesAt) return "This drop has closed.";
      return null;
  }
}

/** SPEC §5. */
export function statusOf(state: DropState, now: Ms): DropStatus {
  const { drop, approval } = state;
  const closed = now >= drop.closesAt;
  if (approval.state === "declined") return "declined";
  if (approval.state === "pending") return closed ? "expired" : "pending";
  if (closed) return state.commitments.size >= goalOf(drop.tiers) ? "succeeded" : "missed";
  return state.commitments.size >= drop.maxUnits ? "full" : "live";
}
