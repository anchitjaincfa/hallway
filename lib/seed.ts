// Deterministic demo world (SPEC §10). Every building, person and vendor is invented.
import type { Building, Catalog, Drop, HallwayEvent, Resident, Vendor } from "./engine/types";
import { pst } from "./engine/time";

export const SEED_VERSION = 1;
export const YOU_ID = "r-you";
export const YOU_UNIT = "4B";
export const DEMO_VENDOR_ID = "v-brightside";
export const DEFAULT_MANAGER_BUILDING_ID = "b-calloway";

export const BUILDINGS: Building[] = [
  {
    id: "b-calloway",
    slug: "calloway",
    name: "The Calloway",
    address: "410 Alder Street",
    city: "Oakland, CA",
    units: 212,
    managerName: "Marisol Ortega",
    joinCode: "CALLOWAY-410",
    signedUp: 143,
  },
  {
    id: "b-linden",
    slug: "linden-court",
    name: "Linden Court",
    address: "2215 Linden Street",
    city: "Berkeley, CA",
    units: 96,
    managerName: "Owen Park",
    joinCode: "LINDEN-2215",
    signedUp: 61,
  },
  {
    id: "b-harbor",
    slug: "harbor-pine",
    name: "Harbor & Pine",
    address: "1200 Pine Avenue",
    city: "Alameda, CA",
    units: 148,
    managerName: "Renee Achebe",
    joinCode: "HARBOR-1200",
    signedUp: 88,
  },
];

export const VENDORS: Vendor[] = [
  {
    id: "v-brightside",
    name: "Brightside Home Cleaning",
    category: "cleaning",
    serviceArea: "Oakland, Berkeley, Alameda",
    blurb: "Two-person crews, eco products, same team every visit.",
  },
  {
    id: "v-twocreeks",
    name: "Two Creeks Farm Box",
    category: "produce",
    serviceArea: "East Bay",
    blurb: "Seasonal produce from our own fields, delivered weekly.",
  },
  {
    id: "v-foldfetch",
    name: "Fold & Fetch Laundry",
    category: "laundry",
    serviceArea: "Oakland",
    blurb: "Door pickup, 48-hour wash and fold.",
  },
  {
    id: "v-spokedoctor",
    name: "Spoke Doctor Mobile Bike Repair",
    category: "repair",
    serviceArea: "East Bay",
    blurb: "A van-mounted shop that comes to your garage.",
  },
];

const SHORT: Record<string, string> = { "b-calloway": "cal", "b-linden": "lin", "b-harbor": "har" };

/** Unit labels: floors from 2 up, letters A–H, first `units` labels. Grammar ^\d{1,2}[A-H]$. */
export function unitLabels(units: number): string[] {
  const out: string[] = [];
  for (let floor = 2; out.length < units; floor++) {
    for (const letter of "ABCDEFGH") {
      if (out.length < units) out.push(`${floor}${letter}`);
    }
  }
  return out;
}

function buildResidents(): Resident[] {
  const residents: Resident[] = [];
  for (const b of BUILDINGS) {
    for (const unit of unitLabels(b.units)) {
      if (b.id === "b-calloway" && unit === YOU_UNIT) {
        residents.push({ id: YOU_ID, buildingId: b.id, unit });
      } else {
        residents.push({ id: `r-${SHORT[b.id]}-${unit}`, buildingId: b.id, unit });
      }
    }
  }
  return residents;
}

export const CATALOG: Catalog = { buildings: BUILDINGS, residents: buildResidents(), vendors: VENDORS };

// --- deterministic neighbor picking -------------------------------------------------------

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A deterministic shuffled list of a building's neighbors (never the demo user) for one drop. */
export function neighborsFor(dropId: string, buildingId: string): Resident[] {
  const pool = CATALOG.residents.filter((r) => r.buildingId === buildingId && r.id !== YOU_ID);
  const rand = mulberry32(hash(dropId));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
}

// --- drops ----------------------------------------------------------------------------------

export const DROPS: Drop[] = [
  {
    id: "d-deepclean",
    buildingId: "b-calloway",
    vendorId: "v-brightside",
    title: "Deep clean for your apartment",
    description:
      "A two-person crew for about two hours: kitchen, bathrooms, floors, baseboards and inside the fridge. Studios through two-bedrooms.",
    category: "cleaning",
    regularPriceCents: 12500,
    tiers: [
      { minUnits: 8, priceCents: 10900 },
      { minUnits: 15, priceCents: 8900 },
      { minUnits: 25, priceCents: 7900 },
    ],
    maxUnits: 30,
    closesAt: pst(2026, 12, 18, 23, 59),
    service: { startsAt: pst(2026, 12, 19, 8), endsAt: pst(2026, 12, 19, 18), slotMinutes: 120, crews: 8 },
    createdAt: pst(2026, 12, 12, 9),
  },
  {
    id: "d-producebox",
    buildingId: "b-calloway",
    vendorId: "v-twocreeks",
    title: "Four weeks of farm produce boxes",
    description:
      "Seasonal vegetables and fruit from our farm, left in the lobby every Thursday for four weeks. One box feeds two people for a week.",
    category: "produce",
    regularPriceCents: 15200,
    tiers: [
      { minUnits: 10, priceCents: 12800 },
      { minUnits: 20, priceCents: 11200 },
    ],
    maxUnits: 40,
    closesAt: pst(2026, 12, 16, 20),
    service: { startsAt: pst(2026, 12, 17, 16), endsAt: pst(2026, 12, 17, 20), slotMinutes: 5, crews: 1 },
    createdAt: pst(2026, 12, 10, 11),
  },
  {
    id: "d-laundry",
    buildingId: "b-calloway",
    vendorId: "v-foldfetch",
    title: "Wash and fold, two bags",
    description: "We pick up from your door, wash, fold and bring it back within 48 hours. Two standard bags.",
    category: "laundry",
    regularPriceCents: 6000,
    tiers: [
      { minUnits: 6, priceCents: 4800 },
      { minUnits: 12, priceCents: 4200 },
    ],
    maxUnits: 20,
    closesAt: pst(2026, 12, 19, 20),
    service: { startsAt: pst(2026, 12, 20, 9), endsAt: pst(2026, 12, 20, 17), slotMinutes: 15, crews: 2 },
    createdAt: pst(2026, 12, 14, 8, 30),
  },
  {
    id: "d-biketune",
    buildingId: "b-calloway",
    vendorId: "v-spokedoctor",
    title: "Bike tune-up in the garage",
    description: "Brakes, gears, chain and tires checked and adjusted while you wait in the parking garage.",
    category: "repair",
    regularPriceCents: 7000,
    tiers: [
      { minUnits: 6, priceCents: 5500 },
      { minUnits: 12, priceCents: 4500 },
    ],
    maxUnits: 25,
    closesAt: pst(2026, 12, 5, 20),
    service: { startsAt: pst(2026, 12, 6, 10), endsAt: pst(2026, 12, 6, 17), slotMinutes: 20, crews: 2 },
    createdAt: pst(2026, 11, 29, 10),
  },
  {
    id: "d-piebox",
    buildingId: "b-calloway",
    vendorId: "v-twocreeks",
    title: "Holiday pie box",
    description: "Two 9-inch pies, apple and pumpkin, baked the morning of delivery.",
    category: "produce",
    regularPriceCents: 4800,
    tiers: [{ minUnits: 12, priceCents: 3900 }],
    maxUnits: 30,
    closesAt: pst(2026, 12, 9, 20),
    service: { startsAt: pst(2026, 12, 12, 10), endsAt: pst(2026, 12, 12, 14), slotMinutes: 5, crews: 1 },
    createdAt: pst(2026, 12, 3, 10),
  },
  {
    id: "d-linden-clean",
    buildingId: "b-linden",
    vendorId: "v-brightside",
    title: "Deep clean for your apartment",
    description: "A two-person crew for about two hours: kitchen, bathrooms, floors and baseboards.",
    category: "cleaning",
    regularPriceCents: 12500,
    tiers: [
      { minUnits: 8, priceCents: 10900 },
      { minUnits: 15, priceCents: 8900 },
    ],
    maxUnits: 20,
    closesAt: pst(2026, 12, 17, 22),
    service: { startsAt: pst(2026, 12, 19, 9), endsAt: pst(2026, 12, 19, 17), slotMinutes: 120, crews: 5 },
    createdAt: pst(2026, 12, 11, 9),
  },
  {
    id: "d-harbor-windows",
    buildingId: "b-harbor",
    vendorId: "v-brightside",
    title: "Interior window wash",
    description: "Every interior window and track, plus sliding-door glass.",
    category: "cleaning",
    regularPriceCents: 9000,
    tiers: [{ minUnits: 10, priceCents: 6500 }],
    maxUnits: 16,
    closesAt: pst(2026, 12, 11, 20),
    service: { startsAt: pst(2026, 12, 13, 9), endsAt: pst(2026, 12, 13, 17), slotMinutes: 45, crews: 2 },
    createdAt: pst(2026, 12, 5, 10),
  },
];

const approvals: Record<string, number> = {
  "d-deepclean": pst(2026, 12, 12, 10),
  "d-producebox": pst(2026, 12, 10, 12),
  "d-biketune": pst(2026, 11, 29, 15),
  "d-piebox": pst(2026, 12, 3, 12),
  "d-linden-clean": pst(2026, 12, 11, 14),
  "d-harbor-windows": pst(2026, 12, 5, 13),
};

const H = 3_600_000;
const every = (start: number, stepHours: number, n: number) => Array.from({ length: n }, (_, i) => start + i * stepHours * H);

/** Neighbor join times per drop (the k-th time goes to the k-th neighbor in neighborsFor order). */
export const SCRIPTED_JOINS: Record<string, number[]> = {
  "d-deepclean": [
    pst(2026, 12, 12, 10, 20), pst(2026, 12, 12, 11, 5), pst(2026, 12, 12, 13, 40), pst(2026, 12, 12, 18, 15),
    pst(2026, 12, 12, 21, 30), pst(2026, 12, 13, 8, 10), pst(2026, 12, 13, 9, 45), pst(2026, 12, 13, 12, 30),
    pst(2026, 12, 13, 16, 20), pst(2026, 12, 13, 19, 5), pst(2026, 12, 14, 7, 50),
    // after demo start
    pst(2026, 12, 15, 12), pst(2026, 12, 16, 19, 30), pst(2026, 12, 17, 21, 15), pst(2026, 12, 18, 22, 40),
  ],
  "d-producebox": [
    pst(2026, 12, 10, 12, 30), pst(2026, 12, 11, 8), pst(2026, 12, 11, 19, 20), pst(2026, 12, 12, 9, 10),
    pst(2026, 12, 13, 11), pst(2026, 12, 13, 20, 45),
    // after demo start
    pst(2026, 12, 14, 18), pst(2026, 12, 15, 9, 30), pst(2026, 12, 16, 17, 45),
  ],
  "d-biketune": every(pst(2026, 11, 29, 16), 7, 17),
  "d-piebox": every(pst(2026, 12, 3, 13), 15, 6),
  "d-linden-clean": [...every(pst(2026, 12, 11, 15), 10, 4), pst(2026, 12, 15, 10), pst(2026, 12, 16, 15)],
  "d-harbor-windows": every(pst(2026, 12, 5, 14), 9, 12),
};

/** Scripted leaves: [dropId, index of the joiner in SCRIPTED_JOINS order, time]. */
export const SCRIPTED_LEAVES: [string, number, number][] = [["d-deepclean", 2, pst(2026, 12, 17, 8)]];

/** The demo user's own past joins. */
export const YOUR_PAST_JOINS: [string, number][] = [
  ["d-biketune", pst(2026, 12, 1, 19)],
  ["d-piebox", pst(2026, 12, 6, 12)],
];

export function seedEvents(): HallwayEvent[] {
  const events: HallwayEvent[] = [];
  for (const drop of DROPS) {
    events.push({ type: "drop_created", at: drop.createdAt, drop });
    const approvedAt = approvals[drop.id];
    if (approvedAt !== undefined) {
      events.push({ type: "drop_approved", at: approvedAt, dropId: drop.id, buildingId: drop.buildingId });
    }
    const neighbors = neighborsFor(drop.id, drop.buildingId);
    (SCRIPTED_JOINS[drop.id] ?? []).forEach((at, k) => {
      events.push({ type: "joined", at, dropId: drop.id, residentId: neighbors[k].id, cardLast4: "4242" });
    });
  }
  for (const [dropId, k, at] of SCRIPTED_LEAVES) {
    const drop = DROPS.find((d) => d.id === dropId)!;
    events.push({ type: "left", at, dropId, residentId: neighborsFor(dropId, drop.buildingId)[k].id });
  }
  for (const [dropId, at] of YOUR_PAST_JOINS) {
    events.push({ type: "joined", at, dropId, residentId: YOU_ID, cardLast4: "4242" });
  }
  return events.sort((a, b) => a.at - b.at);
}
