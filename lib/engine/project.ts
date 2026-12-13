// Viewer-scoped projections (SPEC §9). Every number the UI shows comes from here.
// Residents and managers never receive other residents' ids, units or card digits. Vendors
// receive unit labels only inside the stop sheet of a succeeded drop.
import type { Cents, DropDraft, DropState, DropStatus, HallwayEvent, Ms, World } from "./types";
import { check, statusOf } from "./fold";
import { currentPriceCents, goalOf, holdCents, meterFraction, nextTier, reachedTier, tierMarkerFraction } from "./pricing";
import { settle, stopSheet, type Stop } from "./settle";
import { statement } from "./money";
import { APPROVAL_CUTOFF_MS, validateDropDraft, type FieldErrors } from "./validate";

export type Check = { ok: true } | { ok: false; reason: string };

export interface TierView {
  minUnits: number;
  priceCents: Cents;
  /** Regular price minus this tier's price. */
  savingsCents: Cents;
  reached: boolean;
  current: boolean;
  /** Marker position on the meter, 0..1. */
  atFraction: number;
}

export interface DropCore {
  id: string;
  title: string;
  description: string;
  category: string;
  vendorName: string;
  buildingName: string;
  buildingSlug: string;
  regularPriceCents: Cents;
  tiers: TierView[];
  goal: number;
  count: number;
  maxUnits: number;
  spotsLeft: number;
  status: DropStatus;
  /** null until the goal is reached. */
  currentPriceCents: Cents | null;
  /** The most anyone can be charged: the first tier's price. */
  holdCents: Cents;
  next: { minUnits: number; priceCents: Cents; unitsAway: number } | null;
  closesAt: Ms;
  msLeft: Ms;
  service: { startsAt: Ms; endsAt: Ms };
  meterFraction: number;
}

function core(world: World, state: DropState): DropCore {
  const { drop } = state;
  const now = world.now;
  const status = statusOf(state, now);
  const count = state.commitments.size;
  const reached = reachedTier(drop.tiers, count);
  const nxt = nextTier(drop.tiers, count);
  const vendor = world.catalog.vendors.find((v) => v.id === drop.vendorId)!;
  const building = world.catalog.buildings.find((b) => b.id === drop.buildingId)!;
  return {
    id: drop.id,
    title: drop.title,
    description: drop.description,
    category: drop.category,
    vendorName: vendor.name,
    buildingName: building.name,
    buildingSlug: building.slug,
    regularPriceCents: drop.regularPriceCents,
    tiers: drop.tiers.map((t) => ({
      minUnits: t.minUnits,
      priceCents: t.priceCents,
      savingsCents: drop.regularPriceCents - t.priceCents,
      reached: t.minUnits <= count,
      current: reached === t,
      atFraction: tierMarkerFraction(drop.tiers, t),
    })),
    goal: goalOf(drop.tiers),
    count,
    maxUnits: drop.maxUnits,
    spotsLeft: drop.maxUnits - count,
    status,
    currentPriceCents: currentPriceCents(drop.tiers, count),
    holdCents: holdCents(drop.tiers),
    next: nxt && (status === "live" || status === "pending") ? { minUnits: nxt.minUnits, priceCents: nxt.priceCents, unitsAway: nxt.minUnits - count } : null,
    closesAt: drop.closesAt,
    msLeft: Math.max(0, drop.closesAt - now),
    service: { startsAt: drop.service.startsAt, endsAt: drop.service.endsAt },
    meterFraction: meterFraction(drop.tiers, count),
  };
}

const asCheck = (reason: string | null): Check => (reason ? { ok: false, reason } : { ok: true });

// --- resident --------------------------------------------------------------------------------

export type ResidentOutcome =
  | {
      kind: "succeeded";
      units: number;
      finalPriceCents: Cents;
      youWereIn: boolean;
      yourChargeCents: Cents | null;
      yourSavingsCents: Cents | null;
    }
  | { kind: "missed"; units: number; goal: number; youWereIn: boolean };

export interface ResidentDropView extends DropCore {
  mine: { joinedAt: Ms; cardLast4: string } | null;
  canJoin: Check;
  canLeave: Check;
  outcome: ResidentOutcome | null;
}

const RESIDENT_VISIBLE: DropStatus[] = ["live", "full", "succeeded", "missed"];

export function residentDrop(world: World, residentId: string, dropId: string): ResidentDropView | null {
  const resident = world.catalog.residents.find((r) => r.id === residentId);
  const state = world.drops.get(dropId);
  if (!resident || !state || state.drop.buildingId !== resident.buildingId) return null;
  const c = core(world, state);
  if (!RESIDENT_VISIBLE.includes(c.status)) return null;
  const mineRaw = state.commitments.get(residentId);
  const probeJoin: HallwayEvent = { type: "joined", at: world.now, dropId, residentId, cardLast4: "0000" };
  const probeLeave: HallwayEvent = { type: "left", at: world.now, dropId, residentId };
  const s = settle(state, world.now);
  let outcome: ResidentOutcome | null = null;
  if (s?.kind === "succeeded") {
    const charge = s.charges.get(residentId) ?? null;
    outcome = {
      kind: "succeeded",
      units: s.units,
      finalPriceCents: s.finalPriceCents!,
      youWereIn: charge !== null,
      yourChargeCents: charge,
      yourSavingsCents: charge === null ? null : s.savingsPerUnitCents,
    };
  } else if (s?.kind === "missed") {
    outcome = { kind: "missed", units: s.units, goal: c.goal, youWereIn: Boolean(mineRaw) };
  }
  return {
    ...c,
    mine: mineRaw ? { joinedAt: mineRaw.joinedAt, cardLast4: mineRaw.cardLast4 } : null,
    canJoin: asCheck(check(world, probeJoin)),
    canLeave: asCheck(check(world, probeLeave)),
    outcome,
  };
}

export interface ResidentHome {
  unit: string;
  building: { name: string; slug: string; address: string; city: string; units: number; managerName: string };
  open: ResidentDropView[];
  past: ResidentDropView[];
  totals: { savedCents: Cents; chargedCents: Cents; dropsJoined: number; openJoined: number };
}

export function residentHome(world: World, residentId: string): ResidentHome | null {
  const resident = world.catalog.residents.find((r) => r.id === residentId);
  if (!resident) return null;
  const b = world.catalog.buildings.find((x) => x.id === resident.buildingId)!;
  const views = [...world.drops.keys()]
    .map((id) => residentDrop(world, residentId, id))
    .filter((v): v is ResidentDropView => v !== null);
  const open = views.filter((v) => v.status === "live" || v.status === "full").sort((a, b2) => a.closesAt - b2.closesAt);
  const past = views.filter((v) => v.outcome !== null).sort((a, b2) => b2.closesAt - a.closesAt);
  let savedCents = 0;
  let chargedCents = 0;
  let dropsJoined = 0;
  for (const v of past) {
    if (v.outcome?.kind === "succeeded" && v.outcome.youWereIn) {
      savedCents += v.outcome.yourSavingsCents!;
      chargedCents += v.outcome.yourChargeCents!;
    }
    if (v.outcome?.youWereIn) dropsJoined++;
  }
  const openJoined = open.filter((v) => v.mine).length;
  return {
    unit: resident.unit,
    building: { name: b.name, slug: b.slug, address: b.address, city: b.city, units: b.units, managerName: b.managerName },
    open,
    past,
    totals: { savedCents, chargedCents, dropsJoined: dropsJoined + openJoined, openJoined },
  };
}

/** Public, non-private facts about a building (for the "this page is private" screen). */
export interface ClosedDrop {
  id: string;
  title: string;
  buildingName: string;
  closesAt: Ms;
  status: "succeeded" | "missed" | "expired";
  units: number;
  goal: number;
  finalPriceCents: Cents | null;
  /** The visitor's own charge, or null if they weren't in (or nobody was charged). */
  yourChargeCents: Cents | null;
}

/** Drops whose deadline fell in (fromMs, world.now], oldest first. Counts and prices only (SPEC §9). */
export function closedBetween(world: World, residentId: string, fromMs: Ms): ClosedDrop[] {
  const out: ClosedDrop[] = [];
  for (const state of world.drops.values()) {
    const { drop } = state;
    if (drop.closesAt <= fromMs || drop.closesAt > world.now) continue;
    const status = statusOf(state, world.now);
    if (status !== "succeeded" && status !== "missed" && status !== "expired") continue;
    const s = settle(state, world.now);
    const building = world.catalog.buildings.find((b) => b.id === drop.buildingId)!;
    out.push({
      id: drop.id,
      title: drop.title,
      buildingName: building.name,
      closesAt: drop.closesAt,
      status,
      units: state.commitments.size,
      goal: goalOf(drop.tiers),
      finalPriceCents: s?.kind === "succeeded" ? s.finalPriceCents! : null,
      yourChargeCents: s?.kind === "succeeded" ? (s.charges.get(residentId) ?? null) : null,
    });
  }
  return out.sort((a, b) => a.closesAt - b.closesAt || a.id.localeCompare(b.id));
}

export function buildingBySlug(world: World, slug: string) {
  const b = world.catalog.buildings.find((x) => x.slug === slug);
  return b ? { name: b.name, slug: b.slug, city: b.city, units: b.units } : null;
}

// --- manager ---------------------------------------------------------------------------------

export interface ManagerDropView extends DropCore {
  canApprove: Check;
  canDecline: Check;
  declineReason: string | null;
  outcome: { kind: "succeeded" | "missed"; units: number; finalPriceCents: Cents | null; residentSavingsCents: Cents } | null;
}

export interface ManagerDashboard {
  building: { id: string; name: string; slug: string; address: string; city: string; units: number; managerName: string; joinCode: string };
  residentsOnHallway: number;
  pending: ManagerDropView[];
  live: ManagerDropView[];
  closed: ManagerDropView[];
  stats: {
    liveDrops: number;
    unitsInLiveDrops: number;
    residentSavingsCents: Cents;
    succeeded: number;
    missed: number;
    participatingUnits: number;
  };
}

export function managerDashboard(world: World, buildingId: string): ManagerDashboard | null {
  const b = world.catalog.buildings.find((x) => x.id === buildingId);
  if (!b) return null;
  const pending: ManagerDropView[] = [];
  const live: ManagerDropView[] = [];
  const closed: ManagerDropView[] = [];
  const participants = new Set<string>();
  let residentSavingsCents = 0;
  let succeeded = 0;
  let missed = 0;
  let unitsInLiveDrops = 0;
  for (const state of world.drops.values()) {
    if (state.drop.buildingId !== buildingId) continue;
    const c = core(world, state);
    const s = settle(state, world.now);
    const view: ManagerDropView = {
      ...c,
      canApprove: asCheck(check(world, { type: "drop_approved", at: world.now, dropId: c.id, buildingId })),
      canDecline: asCheck(check(world, { type: "drop_declined", at: world.now, dropId: c.id, buildingId, reason: "x" })),
      declineReason: state.approval.state === "declined" ? state.approval.reason : null,
      outcome: s ? { kind: s.kind, units: s.units, finalPriceCents: s.finalPriceCents, residentSavingsCents: s.residentSavingsCents } : null,
    };
    if (c.status === "pending") pending.push(view);
    else if (c.status === "live" || c.status === "full") {
      live.push(view);
      unitsInLiveDrops += c.count;
    } else closed.push(view);
    if (s?.kind === "succeeded") {
      residentSavingsCents += s.residentSavingsCents;
      succeeded++;
    }
    if (s?.kind === "missed") missed++;
    if (c.status === "live" || c.status === "full" || c.status === "succeeded") {
      for (const id of state.commitments.keys()) participants.add(id);
    }
  }
  pending.sort((a, x) => a.closesAt - x.closesAt);
  live.sort((a, x) => a.closesAt - x.closesAt);
  closed.sort((a, x) => x.closesAt - a.closesAt);
  return {
    building: { id: b.id, name: b.name, slug: b.slug, address: b.address, city: b.city, units: b.units, managerName: b.managerName, joinCode: b.joinCode },
    residentsOnHallway: b.signedUp,
    pending,
    live,
    closed,
    stats: { liveDrops: live.length, unitsInLiveDrops, residentSavingsCents, succeeded, missed, participatingUnits: participants.size },
  };
}

export function buildingOptions(world: World) {
  return world.catalog.buildings.map((b) => ({ id: b.id, name: b.name, slug: b.slug, units: b.units, city: b.city }));
}

// --- vendor ----------------------------------------------------------------------------------

export interface MoneyStatement {
  units: number;
  priceCents: Cents;
  grossCents: Cents;
  feeCents: Cents;
  payoutCents: Cents;
}

export interface VendorDropView extends DropCore {
  approval: "pending" | "approved" | "declined";
  /** Pending and still more than the approval cutoff before the deadline (SPEC §4). */
  approvalOpen: boolean;
  declineReason: string | null;
  /** If the drop closed right now at the current count (live/full only, null below goal). */
  projected: MoneyStatement | null;
  /** Final statement (succeeded only). */
  statement: MoneyStatement | null;
  /** Unit-level stop sheet (succeeded only). */
  stopSheet: Stop[] | null;
  service: { startsAt: Ms; endsAt: Ms; slotMinutes: number; crews: number };
}

function vendorView(world: World, state: DropState, withStops: boolean): VendorDropView {
  const c = core(world, state);
  const s = settle(state, world.now);
  const projected =
    (c.status === "live" || c.status === "full") && c.currentPriceCents !== null ? statement(c.count, c.currentPriceCents) : null;
  return {
    ...c,
    service: { ...state.drop.service },
    approval: state.approval.state,
    approvalOpen: state.approval.state === "pending" && world.now < state.drop.closesAt - APPROVAL_CUTOFF_MS,
    declineReason: state.approval.state === "declined" ? state.approval.reason : null,
    projected,
    statement: s?.kind === "succeeded" ? statement(s.units, s.finalPriceCents!) : null,
    stopSheet: withStops && s?.kind === "succeeded" ? stopSheet(state, world.catalog.residents) : null,
  };
}

export interface VendorDashboard {
  vendor: { id: string; name: string; category: string; serviceArea: string; blurb: string };
  drops: VendorDropView[];
  totals: { payoutCents: Cents; grossCents: Cents; live: number; pending: number; succeeded: number; missed: number };
}

export function vendorDashboard(world: World, vendorId: string): VendorDashboard | null {
  const v = world.catalog.vendors.find((x) => x.id === vendorId);
  if (!v) return null;
  const drops = [...world.drops.values()]
    .filter((s) => s.drop.vendorId === vendorId)
    .map((s) => vendorView(world, s, false))
    .sort((a, b) => b.closesAt - a.closesAt);
  const totals = { payoutCents: 0, grossCents: 0, live: 0, pending: 0, succeeded: 0, missed: 0 };
  for (const d of drops) {
    if (d.statement) {
      totals.payoutCents += d.statement.payoutCents;
      totals.grossCents += d.statement.grossCents;
    }
    if (d.status === "live" || d.status === "full") totals.live++;
    if (d.status === "pending") totals.pending++;
    if (d.status === "succeeded") totals.succeeded++;
    if (d.status === "missed") totals.missed++;
  }
  return { vendor: { ...v }, drops, totals };
}

export function vendorDrop(world: World, vendorId: string, dropId: string): VendorDropView | null {
  const state = world.drops.get(dropId);
  if (!state || state.drop.vendorId !== vendorId) return null;
  return vendorView(world, state, true);
}

export interface DraftPreview {
  errors: FieldErrors;
  /** What the vendor would earn if the drop closed exactly at each tier threshold, and at capacity. */
  atTiers: MoneyStatement[];
  atCapacity: MoneyStatement | null;
  /**
   * Aligned with atTiers: the statement one unit short of each tier above the goal (priced at the
   * tier below), and whether reaching the tier lowers gross (the "revenue cliff"). null for the
   * goal tier, or when one unit short is itself the previous tier's threshold.
   */
  belowTiers: ({ statement: MoneyStatement; cliff: boolean } | null)[];
}

export function previewDraft(world: World, draft: DropDraft): DraftPreview {
  const building = world.catalog.buildings.find((b) => b.id === draft.buildingId);
  const errors = validateDropDraft(draft, building, world.now);
  const tiersOk = !errors.tiers && !errors.regularPriceCents && draft.tiers.length > 0;
  const atTiers = tiersOk ? draft.tiers.map((t) => statement(t.minUnits, t.priceCents)) : [];
  const atCapacity =
    tiersOk && !errors.maxUnits ? statement(draft.maxUnits, reachedTier(draft.tiers, draft.maxUnits)!.priceCents) : null;
  const belowTiers = atTiers.map((at, i) => {
    if (i === 0) return null;
    const units = draft.tiers[i].minUnits - 1;
    if (units === draft.tiers[i - 1].minUnits) return null;
    const below = statement(units, draft.tiers[i - 1].priceCents);
    return { statement: below, cliff: below.grossCents > at.grossCents };
  });
  return { errors, atTiers, atCapacity, belowTiers };
}
