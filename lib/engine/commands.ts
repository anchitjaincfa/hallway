import type { DropDraft, HallwayEvent, Result, World } from "./types";
import { apply, check } from "./fold";
import { checkDemoCard } from "./cards";
import { isValid, validateDropDraft, type FieldErrors } from "./validate";

/**
 * SPEC §7. Every command builds an event at world.now and runs the same `check` the fold uses,
 * so a command can never produce an event the fold would reject.
 */
function finish(world: World, event: HallwayEvent): Result<HallwayEvent> {
  const reason = check(world, event);
  return reason ? { ok: false, error: reason } : { ok: true, value: event };
}

export function joinCommand(world: World, residentId: string, dropId: string, cardInput: string): Result<HallwayEvent> {
  // Rule check first, so a closed or full drop says so before we look at the card.
  const probe: HallwayEvent = { type: "joined", at: world.now, dropId, residentId, cardLast4: "0000" };
  const reason = check(world, probe);
  if (reason) return { ok: false, error: reason };
  const card = checkDemoCard(cardInput);
  if (!card.ok) return card;
  return finish(world, { ...probe, cardLast4: card.value });
}

export function leaveCommand(world: World, residentId: string, dropId: string): Result<HallwayEvent> {
  return finish(world, { type: "left", at: world.now, dropId, residentId });
}

export type CreateDropResult = { ok: true; value: HallwayEvent } | { ok: false; error: string; fields: FieldErrors };

export function createDropCommand(
  world: World,
  vendorId: string,
  draft: DropDraft,
  existingUserEvents: HallwayEvent[],
): CreateDropResult {
  if (!world.catalog.vendors.some((v) => v.id === vendorId)) {
    return { ok: false, error: "Unknown vendor.", fields: {} };
  }
  const building = world.catalog.buildings.find((b) => b.id === draft.buildingId);
  const fields = validateDropDraft(draft, building, world.now);
  if (!isValid(fields)) return { ok: false, error: "Fix the highlighted fields.", fields };
  // Deterministic id: d-u<n>, n = 1 + number of drops the user has created.
  let n = existingUserEvents.filter((e) => e.type === "drop_created").length + 1;
  while (world.drops.has(`d-u${n}`)) n++;
  const event: HallwayEvent = {
    type: "drop_created",
    at: world.now,
    drop: { ...draft, title: draft.title.trim(), id: `d-u${n}`, vendorId, createdAt: world.now },
  };
  const reason = check(world, event);
  return reason ? { ok: false, error: reason, fields: {} } : { ok: true, value: event };
}

export function approveCommand(world: World, buildingId: string, dropId: string): Result<HallwayEvent> {
  return finish(world, { type: "drop_approved", at: world.now, dropId, buildingId });
}

export function declineCommand(world: World, buildingId: string, dropId: string, reason: string): Result<HallwayEvent> {
  const trimmed = reason.trim();
  if (trimmed.length < 3 || trimmed.length > 200) {
    return { ok: false, error: "Give the vendor a short reason (3–200 characters).", field: "reason" };
  }
  return finish(world, { type: "drop_declined", at: world.now, dropId, buildingId, reason: trimmed });
}

/**
 * Demo control: n synthetic neighbors join now, under the normal join rules (stops at capacity).
 * Picks residents of the drop's building in id order, skipping the demo user, anyone already in,
 * and anyone the seed script references for this drop (so scripted events stay meaningful).
 */
export function simulateNeighborsCommand(
  world: World,
  seedEvents: HallwayEvent[],
  dropId: string,
  n: number,
  excludeResidentIds: string[],
): Result<HallwayEvent[]> {
  const state = world.drops.get(dropId);
  if (!state) return { ok: false, error: "No such drop." };
  const scripted = new Set(
    seedEvents.filter((e) => (e.type === "joined" || e.type === "left") && e.dropId === dropId).map((e) => (e as { residentId: string }).residentId),
  );
  const exclude = new Set(excludeResidentIds);
  const candidates = world.catalog.residents
    .filter((r) => r.buildingId === state.drop.buildingId && !exclude.has(r.id) && !scripted.has(r.id) && !state.commitments.has(r.id))
    .sort((a, b) => a.id.localeCompare(b.id));
  // Work on a private copy of this drop's state so each join sees the previous ones.
  const scratch: World = {
    ...world,
    drops: new Map(world.drops),
    rejected: [],
  };
  scratch.drops.set(dropId, { ...state, commitments: new Map(state.commitments) });
  const events: HallwayEvent[] = [];
  for (const r of candidates) {
    if (events.length >= n) break;
    const event: HallwayEvent = { type: "joined", at: world.now, dropId, residentId: r.id, cardLast4: "4242" };
    const reason = apply(scratch, event);
    if (reason) {
      if (events.length === 0) return { ok: false, error: reason };
      break;
    }
    events.push(event);
  }
  if (events.length === 0) return { ok: false, error: "No more neighbors available to join." };
  return { ok: true, value: events };
}
