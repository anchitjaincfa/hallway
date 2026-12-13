import { describe, expect, it } from "vitest";
import { CATALOG, DROPS, YOU_ID, neighborsFor, seedEvents, unitLabels } from "@/lib/seed";
import { fold, statusOf } from "@/lib/engine/fold";
import { settle, stopSheet } from "@/lib/engine/settle";
import { approveCommand, createDropCommand, declineCommand, joinCommand, leaveCommand, simulateNeighborsCommand } from "@/lib/engine/commands";
import { validateDropDraft } from "@/lib/engine/validate";
import { managerDashboard, previewDraft, residentDrop, residentHome, vendorDashboard, vendorDrop } from "@/lib/engine/project";
import { feeCents, formatCents, parseDollars } from "@/lib/engine/money";
import { DAY, DEMO_START, HOUR, formatCountdown, formatTime, parsePacificLocal, pst, toPacificLocal } from "@/lib/engine/time";
import { reachedTier } from "@/lib/engine/pricing";
import { load, freshState, safeSnapshot, STORAGE_KEY } from "@/lib/store";
import { describeClosings } from "@/lib/engine/notices";
import type { DropDraft, HallwayEvent, World } from "@/lib/engine/types";

const SEED = seedEvents();
// SPEC §10.1, literal.
const DEEPCLEAN_UNITS = ["2H", "26G", "8G", "24A", "4H", "9B", "7A", "6E", "4A", "9F", "24H", "9A", "26C", "27E", "10F"];
const OK = "4242 4242 4242 4242";
const END = pst(2026, 12, 21, 0);
const world = (user: HallwayEvent[] = [], now = DEMO_START): World => fold(CATALOG, SEED, user, now);
const ev = <T,>(r: { ok: boolean; value?: T }) => {
  if (!r.ok) throw new Error(`expected ok: ${JSON.stringify(r)}`);
  return r.value as T;
};

describe("seed", () => {
  it("every seed drop is valid at its creation time", () => {
    for (const d of DROPS) {
      const b = CATALOG.buildings.find((x) => x.id === d.buildingId);
      expect(validateDropDraft(d, b, d.createdAt), d.id).toEqual({});
    }
  });
  it("the fold rejects no seed event, at any time", () => {
    for (const t of [DEMO_START, pst(2026, 12, 16, 21), END]) expect(world([], t).rejected).toEqual([]);
  });
  it("unit labels follow ^\\d{1,2}[A-H]$ and are unique per building", () => {
    for (const b of CATALOG.buildings) {
      const labels = unitLabels(b.units);
      expect(labels).toHaveLength(b.units);
      expect(new Set(labels).size).toBe(b.units);
      for (const l of labels) expect(l).toMatch(/^\d{1,2}[A-H]$/);
    }
  });
  it("demo start state matches SPEC §10", () => {
    const w = world();
    const at = (id: string) => [statusOf(w.drops.get(id)!, w.now), w.drops.get(id)!.commitments.size];
    expect(at("d-deepclean")).toEqual(["live", 11]);
    expect(at("d-producebox")).toEqual(["live", 6]);
    expect(at("d-laundry")).toEqual(["pending", 0]);
    expect(at("d-biketune")).toEqual(["succeeded", 18]);
    expect(at("d-piebox")).toEqual(["missed", 7]);
    expect(at("d-linden-clean")).toEqual(["live", 4]);
    expect(at("d-harbor-windows")).toEqual(["succeeded", 12]);
  });
});

describe("golden numbers (hand-checked in SPEC §10)", () => {
  const w0 = world();
  const youJoin = [ev<HallwayEvent>(joinCommand(w0, YOU_ID, "d-deepclean", OK)), ev<HallwayEvent>(joinCommand(w0, YOU_ID, "d-producebox", OK))];

  it("deep clean: 14 @ $109 without you, 15 @ $89 with you", () => {
    const without = settle(world([], END).drops.get("d-deepclean")!, END)!;
    expect([without.units, without.finalPriceCents, without.grossCents, without.feeCents, without.payoutCents]).toEqual([14, 10900, 152600, 12208, 140392]);
    const withYou = settle(world(youJoin, END).drops.get("d-deepclean")!, END)!;
    expect([withYou.units, withYou.finalPriceCents, withYou.grossCents, withYou.feeCents, withYou.payoutCents]).toEqual([15, 8900, 133500, 10680, 122820]);
    expect(withYou.charges.get(YOU_ID)).toBe(8900);
    expect(withYou.savingsPerUnitCents).toBe(3600);
  });

  it("produce box: missed at 9 without you, 10 @ $128 with you", () => {
    const without = settle(world([], END).drops.get("d-producebox")!, END)!;
    expect(without.kind).toBe("missed");
    expect(without.units).toBe(9);
    expect(without.charges.size).toBe(0);
    const withYou = settle(world(youJoin, END).drops.get("d-producebox")!, END)!;
    expect([withYou.units, withYou.grossCents, withYou.feeCents, withYou.payoutCents]).toEqual([10, 128000, 10240, 117760]);
  });

  it("bike tune-up and window wash statements", () => {
    const w = world([], END);
    const bike = settle(w.drops.get("d-biketune")!, END)!;
    expect([bike.units, bike.grossCents, bike.feeCents, bike.payoutCents, bike.residentSavingsCents]).toEqual([18, 81000, 6480, 74520, 45000]);
    expect(bike.charges.get(YOU_ID)).toBe(4500);
    const win = settle(w.drops.get("d-harbor-windows")!, END)!;
    expect([win.units, win.grossCents, win.feeCents, win.payoutCents]).toEqual([12, 78000, 6240, 71760]);
  });

  it("window-wash stop sheet (SPEC §10.3)", () => {
    const w = world([], END);
    const sheet = stopSheet(w.drops.get("d-harbor-windows")!, CATALOG.residents).map((s) => `${s.unit} c${s.crew} ${formatTime(s.startsAt)}`);
    expect(sheet).toEqual([
      "3B c1 9:00 AM", "7A c2 9:00 AM", "7F c1 9:45 AM", "7G c2 9:45 AM",
      "10C c1 10:30 AM", "13E c2 10:30 AM", "13H c1 11:15 AM", "14H c2 11:15 AM",
      "15B c1 12:00 PM", "16E c2 12:00 PM", "17B c1 12:45 PM", "17F c2 12:45 PM",
    ]);
  });

  it("the same number reads the same on all three surfaces", () => {
    const w = world(youJoin, END);
    const r = residentDrop(w, YOU_ID, "d-deepclean")!;
    const m = managerDashboard(w, "b-calloway")!.closed.find((d) => d.id === "d-deepclean")!;
    const v = vendorDrop(w, "v-brightside", "d-deepclean")!;
    expect(r.outcome).toMatchObject({ kind: "succeeded", finalPriceCents: 8900, units: 15, yourChargeCents: 8900, yourSavingsCents: 3600 });
    expect(m.outcome).toMatchObject({ finalPriceCents: 8900, units: 15, residentSavingsCents: 15 * 3600 });
    expect(v.statement).toEqual({ units: 15, priceCents: 8900, grossCents: 133500, feeCents: 10680, payoutCents: 122820 });
    expect(v.stopSheet).toHaveLength(15);
  });
});

describe("rules and boundaries", () => {
  it("rejects a join at exactly closesAt, accepts one millisecond before", () => {
    const close = DROPS.find((d) => d.id === "d-producebox")!.closesAt;
    expect(joinCommand(world([], close - 1), YOU_ID, "d-producebox", OK).ok).toBe(true);
    const r = joinCommand(world([], close), YOU_ID, "d-producebox", OK);
    expect(r).toMatchObject({ ok: false });
  });

  it("card rules: declined card and non-demo numbers never join", () => {
    const w = world();
    expect(joinCommand(w, YOU_ID, "d-deepclean", "4000 0000 0000 0002")).toMatchObject({ ok: false, field: "card" });
    expect(joinCommand(w, YOU_ID, "d-deepclean", "5555 5555 5555 4444")).toMatchObject({ ok: false, field: "card" });
  });

  it("join, duplicate join, leave, rejoin", () => {
    const j = ev<HallwayEvent>(joinCommand(world(), YOU_ID, "d-deepclean", OK));
    expect(joinCommand(world([j]), YOU_ID, "d-deepclean", OK)).toMatchObject({ ok: false, error: "You're already in." });
    const l = ev<HallwayEvent>(leaveCommand(world([j], DEMO_START + HOUR), YOU_ID, "d-deepclean"));
    expect(world([j, l], DEMO_START + HOUR).drops.get("d-deepclean")!.commitments.has(YOU_ID)).toBe(false);
    const j2 = ev<HallwayEvent>(joinCommand(world([j, l], DEMO_START + 2 * HOUR), YOU_ID, "d-deepclean", OK));
    expect(world([j, l, j2], DEMO_START + 2 * HOUR).drops.get("d-deepclean")!.commitments.size).toBe(12);
  });

  it("leaving lowers the count and can raise the final price, but never above the hold", () => {
    // You join, the scripted neighbors arrive, then you leave just before close: 14 @ $109.
    const j = ev<HallwayEvent>(joinCommand(world(), YOU_ID, "d-deepclean", OK));
    const late = pst(2026, 12, 18, 23, 30);
    const before = residentDrop(world([j], late), YOU_ID, "d-deepclean")!;
    expect([before.count, before.currentPriceCents]).toEqual([15, 8900]);
    const l = ev<HallwayEvent>(leaveCommand(world([j], late), YOU_ID, "d-deepclean"));
    const after = residentDrop(world([j, l], late), YOU_ID, "d-deepclean")!;
    expect([after.count, after.currentPriceCents, after.holdCents]).toEqual([14, 10900, 10900]);
  });

  it("a residents of another building cannot join; pending drops are invisible to residents", () => {
    expect(joinCommand(world(), YOU_ID, "d-linden-clean", OK)).toMatchObject({ ok: false });
    expect(residentDrop(world(), YOU_ID, "d-laundry")).toBeNull();
    expect(residentDrop(world(), YOU_ID, "d-linden-clean")).toBeNull();
  });

  it("approval: wrong building, too late, then decline needs a reason", () => {
    const w = world();
    expect(approveCommand(w, "b-linden", "d-laundry")).toMatchObject({ ok: false });
    const close = DROPS.find((d) => d.id === "d-laundry")!.closesAt;
    expect(approveCommand(world([], close - HOUR), "b-calloway", "d-laundry")).toMatchObject({
      ok: false,
      error: "Too close to the deadline. Ask the vendor to repost.",
    });
    expect(approveCommand(world([], close - HOUR - 1), "b-calloway", "d-laundry").ok).toBe(true);
    expect(declineCommand(w, "b-calloway", "d-laundry", "  ")).toMatchObject({ ok: false, field: "reason" });
    const d = ev<HallwayEvent>(declineCommand(w, "b-calloway", "d-laundry", "We already have a laundry partner."));
    expect(statusOf(world([d]).drops.get("d-laundry")!, DEMO_START)).toBe("declined");
    expect(world([], close).drops.get("d-laundry") && statusOf(world([], close).drops.get("d-laundry")!, close)).toBe("expired");
  });

  it("capacity: a scripted join beyond capacity is a recorded no-op, never an over-full drop", () => {
    // Fill the produce box (cap 40) with simulated neighbors, then let the scripted joins arrive.
    const w = world();
    const fill = ev<HallwayEvent[]>(simulateNeighborsCommand(w, SEED, "d-producebox", 100, [YOU_ID]));
    expect(fill).toHaveLength(34);
    const full = world(fill, END);
    expect(full.drops.get("d-producebox")!.commitments.size).toBe(40);
    expect(full.rejected.filter((r) => r.reason === "This drop is full.")).toHaveLength(3);
    expect(statusOf(world(fill).drops.get("d-producebox")!, DEMO_START)).toBe("full");
    expect(joinCommand(world(fill), YOU_ID, "d-producebox", OK)).toMatchObject({ ok: false, error: "This drop is full." });
  });
});

describe("vendor-created drop, end to end", () => {
  const draft = (over: Partial<DropDraft> = {}): DropDraft => ({
    buildingId: "b-calloway",
    title: "Window wash",
    description: "Interior windows.",
    category: "cleaning",
    regularPriceCents: 9000,
    tiers: [
      { minUnits: 5, priceCents: 7000 },
      { minUnits: 10, priceCents: 6000 },
    ],
    maxUnits: 16,
    closesAt: DEMO_START + 2 * DAY,
    service: { startsAt: DEMO_START + 3 * DAY, endsAt: DEMO_START + 3 * DAY + 8 * HOUR, slotMinutes: 45, crews: 2 },
    ...over,
  });

  it("validates each rule with a field error", () => {
    const w = world();
    const errs = (d: DropDraft) => Object.keys(previewDraft(w, d).errors);
    expect(errs(draft())).toEqual([]);
    expect(errs(draft({ title: "x" }))).toEqual(["title"]);
    expect(errs(draft({ tiers: [{ minUnits: 5, priceCents: 9500 }] }))).toEqual(["tiers"]);
    expect(errs(draft({ tiers: [{ minUnits: 10, priceCents: 7000 }, { minUnits: 5, priceCents: 6000 }] }))).toEqual(["tiers"]);
    expect(errs(draft({ tiers: [{ minUnits: 5, priceCents: 7000 }, { minUnits: 10, priceCents: 7000 }] }))).toEqual(["tiers"]);
    expect(errs(draft({ maxUnits: 8 }))).toEqual(["maxUnits"]);
    expect(errs(draft({ maxUnits: 500 }))).toContain("maxUnits");
    expect(errs(draft({ closesAt: DEMO_START + 30 * 60_000, service: { startsAt: DEMO_START + HOUR, endsAt: DEMO_START + 9 * HOUR, slotMinutes: 45, crews: 2 } }))).toEqual(["closesAt"]);
    expect(errs(draft({ closesAt: DEMO_START + 8 * DAY, service: { startsAt: DEMO_START + 8 * DAY, endsAt: DEMO_START + 8 * DAY + HOUR * 8, slotMinutes: 45, crews: 2 } }))).toEqual(["closesAt"]);
    expect(errs(draft({ service: { startsAt: DEMO_START + 3 * DAY, endsAt: DEMO_START + 3 * DAY + 2 * HOUR, slotMinutes: 45, crews: 2 } }))).toEqual(["service"]);
  });

  it("preview shows gross at each tier (the revenue cliff is visible before posting)", () => {
    const p = previewDraft(world(), draft());
    expect(p.atTiers.map((s) => s.grossCents)).toEqual([35000, 60000]);
    expect(p.atCapacity).toMatchObject({ units: 16, priceCents: 6000, grossCents: 96000, feeCents: 7680, payoutCents: 88320 });
    expect(p.belowTiers[0]).toBeNull();
    // 9 units @ $70 = $630 vs 10 @ $60 = $600: reaching tier 2 lowers gross.
    expect(p.belowTiers[1]).toEqual({ statement: { units: 9, priceCents: 7000, grossCents: 63000, feeCents: 5040, payoutCents: 57960 }, cliff: true });
  });

  it("create → approve → neighbors + you join → close → charge = receipt = payout line", () => {
    const created = createDropCommand(world(), "v-brightside", draft(), []);
    if (!created.ok) throw new Error(created.error);
    expect(created.value.type === "drop_created" && created.value.drop.id).toBe("d-u1");
    const e1 = [created.value];
    const t1 = DEMO_START + HOUR;
    const approved = ev<HallwayEvent>(approveCommand(world(e1, t1), "b-calloway", "d-u1"));
    const e2 = [...e1, approved];
    const t2 = DEMO_START + 2 * HOUR;
    const neighbors = ev<HallwayEvent[]>(simulateNeighborsCommand(world(e2, t2), SEED, "d-u1", 9, [YOU_ID]));
    const you = ev<HallwayEvent>(joinCommand(world([...e2, ...neighbors], t2), YOU_ID, "d-u1", OK));
    const events = [...e2, ...neighbors, you];
    const close = DEMO_START + 2 * DAY;
    const w = world(events, close);
    expect(w.rejected).toEqual([]);
    const r = residentDrop(w, YOU_ID, "d-u1")!;
    const v = vendorDrop(w, "v-brightside", "d-u1")!;
    expect(r.outcome).toMatchObject({ kind: "succeeded", units: 10, finalPriceCents: 6000, yourChargeCents: 6000 });
    expect(v.statement).toEqual({ units: 10, priceCents: 6000, grossCents: 60000, feeCents: 4800, payoutCents: 55200 });
    expect(v.stopSheet!.map((s) => s.unit)).toContain("4B");
  });
});

describe("invariants over many random schedules", () => {
  it("price never rises with more units, charges ≤ hold, Σ charges = gross, gross − fee = payout, missed ⇒ $0", () => {
    let seed = 7;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    for (const d of DROPS) {
      for (let n = 0; n <= d.maxUnits; n++) {
        const t = reachedTier(d.tiers, n);
        const t2 = reachedTier(d.tiers, n + 1);
        if (t && t2) expect(t2.priceCents).toBeLessThanOrEqual(t.priceCents);
      }
    }
    for (let trial = 0; trial < 40; trial++) {
      const w0 = world();
      const n = Math.floor(rand() * 30);
      const adds = simulateNeighborsCommand(w0, SEED, "d-deepclean", Math.max(1, n), [YOU_ID]);
      const events = adds.ok ? adds.value : [];
      const w = world(events, END);
      const state = w.drops.get("d-deepclean")!;
      const s = settle(state, END)!;
      const charged = [...s.charges.values()];
      expect(charged.reduce((a, b) => a + b, 0)).toBe(s.grossCents);
      expect(s.grossCents - s.feeCents).toBe(s.payoutCents);
      for (const c of charged) expect(c).toBeLessThanOrEqual(state.drop.tiers[0].priceCents);
      if (s.kind === "missed") expect(s.grossCents).toBe(0);
      expect(state.commitments.size).toBeLessThanOrEqual(state.drop.maxUnits);
    }
  });

  it("the fold is deterministic and independent of input order for the same event set", () => {
    const sets = (w: World) => Object.fromEntries([...w.drops].map(([k, v]) => [k, [...v.commitments.keys()].sort()]));
    expect(sets(fold(CATALOG, [...SEED].reverse(), [], END))).toEqual(sets(world([], END)));
    expect(sets(world([], END))).toEqual(sets(world([], END)));
  });
});

describe("privacy projections at demo start, while drops are live (SPEC §9)", () => {
  const w = world();
  const unitPattern = /"\d{1,2}[A-H]"/g;
  it("resident, manager and vendor live views leak nothing", () => {
    expect(JSON.stringify(residentHome(w, YOU_ID)).match(unitPattern)).toEqual(['"4B"']);
    expect(JSON.stringify(residentDrop(w, YOU_ID, "d-deepclean")).match(unitPattern)).toBeNull();
    for (const b of CATALOG.buildings) {
      const json = JSON.stringify(managerDashboard(w, b.id));
      expect(json.match(unitPattern)).toBeNull();
      expect(json).not.toMatch(/r-(you|cal|lin|har)|cardLast4/);
    }
    expect(JSON.stringify(vendorDashboard(w, "v-brightside")).match(unitPattern)).toBeNull();
  });
  it("closed drops carry no next-tier nudge", () => {
    expect(residentDrop(w, YOU_ID, "d-piebox")!.next).toBeNull();
    expect(residentDrop(w, YOU_ID, "d-deepclean")!.next).toEqual({ minUnits: 15, priceCents: 8900, unitsAway: 4 });
  });
});

describe("service window is one day (SPEC §4.6)", () => {
  it("rejects a window that crosses midnight and accepts one ending at midnight", () => {
    const w = world();
    const draft = (startsAt: number, endsAt: number): DropDraft => ({
      buildingId: "b-calloway", title: "Night shift", description: "Testing the service window rule.", category: "cleaning",
      regularPriceCents: 12500, tiers: [{ minUnits: 4, priceCents: 10000 }], maxUnits: 6, closesAt: pst(2026, 12, 17, 20, 0),
      service: { startsAt, endsAt, slotMinutes: 60, crews: 1 },
    });
    expect(validateDropDraft(draft(pst(2026, 12, 17, 21, 0), pst(2026, 12, 18, 9, 0)), CATALOG.buildings[0], w.now).service).toMatch(/same day/);
    expect(validateDropDraft(draft(pst(2026, 12, 18, 18, 0), pst(2026, 12, 19, 0, 0)), CATALOG.buildings[0], w.now).service).toBe(undefined);
  });
  it("vendor view says whether approval is still possible", () => {
    const at = (t: number) => fold(CATALOG, SEED, [], t);
    expect(vendorDrop(at(DEMO_START), "v-foldfetch", "d-laundry")?.approvalOpen).toBe(true);
  });
});

describe("demo clock banner", () => {
  it("names what closed, with counts, prices and only your own charge", () => {
    const joined = [{ type: "joined", at: DEMO_START, dropId: "d-deepclean", residentId: YOU_ID, cardLast4: "4242" } as const];
    const before = pst(2026, 12, 17, 20, 0);
    const w = fold(CATALOG, SEED, joined, pst(2026, 12, 18, 23, 59));
    const text = describeClosings(w, YOU_ID, before)!;
    expect(text).toContain("Deep clean");
    expect(text).toContain("Goal reached: 15 units at $89 each. You were charged $89 (simulated).");
    expect(text).toMatch(/Linden Court closed Thu, Dec 17, 10:00 PM\. Goal missed with \d+ of \d+ units, so nobody was charged\./);
    expect(text.match(/"?\b\d{1,2}[A-H]\b/g)).toBeNull();
    expect(describeClosings(w, YOU_ID, w.now)).toBeNull();
  });
});

describe("privacy projections (SPEC §9)", () => {
  const w = world([], END);
  const otherUnits = CATALOG.residents.filter((r) => r.id !== YOU_ID).map((r) => r.id);
  const unitPattern = /"\d{1,2}[A-H]"/g;

  it("resident projections contain no other resident ids or unit labels", () => {
    const json = JSON.stringify(residentHome(w, YOU_ID));
    for (const id of otherUnits.slice(0, 400)) expect(json).not.toContain(id);
    expect(json.match(unitPattern)).toEqual(['"4B"']); // only your own unit
  });

  it("manager sees signed-up households, not the unit count", () => {
    expect(managerDashboard(w, "b-calloway")!.residentsOnHallway).toBe(143);
  });
  it("manager projections contain counts only", () => {
    for (const b of CATALOG.buildings) {
      const json = JSON.stringify(managerDashboard(w, b.id));
      expect(json).not.toMatch(/r-(you|cal|lin|har)/);
      expect(json.match(unitPattern)).toBeNull();
      expect(json).not.toContain("cardLast4");
    }
  });

  it("vendor sees units only in the stop sheet of a succeeded drop", () => {
    const live = world();
    const dash = JSON.stringify(vendorDashboard(live, "v-brightside"));
    expect(dash.match(unitPattern)).toBeNull();
    expect(dash).not.toMatch(/r-(you|cal|lin|har)/);
    for (const id of ["d-deepclean", "d-linden-clean"]) {
      expect(JSON.stringify(vendorDrop(live, "v-brightside", id)).match(unitPattern)).toBeNull();
    }
    const missed = JSON.stringify(vendorDrop(w, "v-brightside", "d-linden-clean"));
    expect(missed.match(unitPattern)).toBeNull();
    expect(vendorDrop(w, "v-brightside", "d-harbor-windows")!.stopSheet).toHaveLength(12);
    expect(vendorDrop(w, "v-brightside", "d-producebox")).toBeNull(); // another vendor's drop
  });
});

describe("money, time and storage helpers", () => {
  it("formats and parses money", () => {
    expect(formatCents(122820)).toBe("$1,228.20");
    expect(formatCents(8900, { compact: true })).toBe("$89");
    expect(formatCents(8950, { compact: true })).toBe("$89.50");
    expect(parseDollars("$1,089.5")).toBe(108950);
    expect(parseDollars("12.345")).toBeNull();
    expect(feeCents(133500)).toBe(10680);
  });
  it("formats time in Pacific and round-trips datetime-local", () => {
    expect(formatCountdown(2 * DAY + 14 * HOUR + 59 * 60_000)).toBe("2d 14h left");
    expect(formatCountdown(0)).toBe("Closed");
    expect(toPacificLocal(DEMO_START)).toBe("2026-12-14T09:00");
    expect(parsePacificLocal("2026-12-14T09:00")).toBe(DEMO_START);
  });
  it("malformed events that would crash the fold reset the demo instead", () => {
    const bad = JSON.stringify({ ...freshState(), userEvents: [{ type: "drop_created", at: DEMO_START }] });
    const snap = safeSnapshot(bad);
    expect(snap.notice).toMatch(/unreadable/);
    expect(snap.state).toEqual(freshState());
    expect(snap.world.drops.size).toBe(7);
  });
  it("deep-clean scripted neighbors are the literal SPEC §10.1 units", () => {
    expect(neighborsFor("d-deepclean", "b-calloway").slice(0, 15).map((r) => r.unit)).toEqual(DEEPCLEAN_UNITS);
  });
  it("loads, rejects and resets stored state", () => {
    expect(load(null).state).toEqual(freshState());
    expect(load("{nope").notice).toMatch(/reset/);
    expect(load(JSON.stringify({ ...freshState(), seedVersion: 999 })).notice).toMatch(/updated/);
    const kept = { ...freshState(), nowMs: DEMO_START + DAY };
    expect(load(JSON.stringify(kept))).toEqual({ state: kept, notice: null });
    expect(STORAGE_KEY).toBe("hallway:v1");
  });
});
