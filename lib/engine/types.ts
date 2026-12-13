// Domain types. Money is integer cents; time is epoch milliseconds.

export type Cents = number;
export type Ms = number;

export type Category = "cleaning" | "produce" | "laundry" | "repair" | "other";

export interface Building {
  id: string;
  slug: string;
  name: string;
  address: string;
  city: string;
  units: number;
  managerName: string;
  /** Code printed on the lobby poster; residents use it to find their building page. */
  joinCode: string;
  /** Households that have signed up on Hallway (the demo models every unit, but not every unit signs up). */
  signedUp: number;
}

export interface Resident {
  id: string;
  buildingId: string;
  unit: string;
}

export interface Vendor {
  id: string;
  name: string;
  category: Category;
  serviceArea: string;
  blurb: string;
}

export interface Tier {
  minUnits: number;
  priceCents: Cents;
}

export interface ServiceWindow {
  startsAt: Ms;
  endsAt: Ms;
  /** Minutes one crew spends per unit. */
  slotMinutes: number;
  crews: number;
}

export interface DropDraft {
  buildingId: string;
  title: string;
  description: string;
  category: Category;
  regularPriceCents: Cents;
  tiers: Tier[];
  maxUnits: number;
  closesAt: Ms;
  service: ServiceWindow;
}

export interface Drop extends DropDraft {
  id: string;
  vendorId: string;
  createdAt: Ms;
}

export type HallwayEvent =
  | { type: "drop_created"; at: Ms; drop: Drop }
  | { type: "drop_approved"; at: Ms; dropId: string; buildingId: string }
  | { type: "drop_declined"; at: Ms; dropId: string; buildingId: string; reason: string }
  | { type: "joined"; at: Ms; dropId: string; residentId: string; cardLast4: string }
  | { type: "left"; at: Ms; dropId: string; residentId: string };

export type Approval =
  | { state: "pending" }
  | { state: "approved"; at: Ms }
  | { state: "declined"; at: Ms; reason: string };

export interface Commitment {
  residentId: string;
  joinedAt: Ms;
  cardLast4: string;
}

export interface DropState {
  drop: Drop;
  approval: Approval;
  /** Active commitments as of min(now, closesAt). Insertion order = join order. */
  commitments: Map<string, Commitment>;
}

export interface Catalog {
  buildings: Building[];
  residents: Resident[];
  vendors: Vendor[];
}

export interface World {
  now: Ms;
  catalog: Catalog;
  drops: Map<string, DropState>;
  /** Events that the fold rejected (invalid at their time). Kept for tests and debugging. */
  rejected: { event: HallwayEvent; reason: string }[];
}

export type DropStatus = "pending" | "declined" | "expired" | "live" | "full" | "succeeded" | "missed";

export type Result<T> = { ok: true; value: T } | { ok: false; error: string; field?: string };

export type Viewer =
  | { kind: "resident"; residentId: string }
  | { kind: "manager"; buildingId: string }
  | { kind: "vendor"; vendorId: string };
