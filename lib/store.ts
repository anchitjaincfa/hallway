// Browser-only persistence: user events + demo clock in localStorage. Seed events are regenerated
// deterministically, so only what the visitor did is stored (SPEC §3).
import type { HallwayEvent, Ms, World } from "./engine/types";
import { fold } from "./engine/fold";
import { DAY, DEMO_START, HOUR } from "./engine/time";
import { CATALOG, DEFAULT_MANAGER_BUILDING_ID, SEED_VERSION, seedEvents } from "./seed";

export const STORAGE_KEY = "hallway:v1";

export interface Persisted {
  version: 1;
  seedVersion: number;
  nowMs: Ms;
  userEvents: HallwayEvent[];
  managerBuildingId: string;
}

export interface Snapshot {
  persisted: Persisted;
  world: World;
  notice: string | null;
}

const SEED = seedEvents();

export function freshState(): Persisted {
  return { version: 1, seedVersion: SEED_VERSION, nowMs: DEMO_START, userEvents: [], managerBuildingId: DEFAULT_MANAGER_BUILDING_ID };
}

function isPersisted(x: unknown): x is Persisted {
  if (!x || typeof x !== "object") return false;
  const p = x as Partial<Persisted>;
  return (
    p.version === 1 &&
    typeof p.seedVersion === "number" &&
    typeof p.nowMs === "number" &&
    Number.isFinite(p.nowMs) &&
    Array.isArray(p.userEvents) &&
    p.userEvents.every((e) => e && typeof e === "object" && typeof (e as HallwayEvent).type === "string" && typeof (e as HallwayEvent).at === "number") &&
    typeof p.managerBuildingId === "string"
  );
}

/** Parse stored JSON. Returns a fresh state plus a notice when the stored data is unusable. */
export function load(raw: string | null): { state: Persisted; notice: string | null } {
  if (!raw) return { state: freshState(), notice: null };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isPersisted(parsed)) return { state: freshState(), notice: "Saved demo data was unreadable, so the demo was reset." };
    if (parsed.seedVersion !== SEED_VERSION) return { state: freshState(), notice: "The demo building was updated, so your demo was reset." };
    if (parsed.nowMs < DEMO_START) return { state: freshState(), notice: "Saved demo clock was invalid, so the demo was reset." };
    return { state: parsed, notice: null };
  } catch {
    return { state: freshState(), notice: "Saved demo data was unreadable, so the demo was reset." };
  }
}

export function worldOf(state: Persisted): World {
  return fold(CATALOG, SEED, state.userEvents, state.nowMs);
}

const UNREADABLE = "Saved demo data was unreadable, so the demo was reset.";

/** Load + fold, never throwing: malformed events that crash the fold reset the demo (SPEC §3). */
export function safeSnapshot(raw: string | null): { state: Persisted; world: World; notice: string | null; rewrite: boolean } {
  const { state, notice } = load(raw);
  try {
    return { state, world: worldOf(state), notice, rewrite: notice !== null };
  } catch {
    const fresh = freshState();
    return { state: fresh, world: worldOf(fresh), notice: UNREADABLE, rewrite: true };
  }
}

export function seed(): HallwayEvent[] {
  return SEED;
}

type Listener = () => void;

/** A tiny external store for useSyncExternalStore. One instance per browser tab. */
export class HallwayStore {
  private snapshot: Snapshot;
  private listeners = new Set<Listener>();
  private storage: Storage | null;

  constructor(storage: Storage | null) {
    this.storage = storage;
    let raw: string | null = null;
    try {
      raw = storage?.getItem(STORAGE_KEY) ?? null;
    } catch {
      this.storage = null;
    }
    const { state, world, notice, rewrite } = safeSnapshot(raw);
    this.snapshot = { persisted: state, world, notice };
    if (rewrite) this.write(state);
  }

  subscribe = (l: Listener) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };

  getSnapshot = (): Snapshot => this.snapshot;

  /** Another tab changed the demo: adopt its state instead of overwriting it later. */
  reloadFromStorage(raw: string | null) {
    const { state, world, notice } = safeSnapshot(raw);
    this.snapshot = { persisted: state, world, notice };
    this.emit();
  }

  set(next: Persisted, notice: string | null = null) {
    this.snapshot = { persisted: next, world: worldOf(next), notice };
    this.write(next);
    this.emit();
  }

  appendEvents(events: HallwayEvent[]) {
    const p = this.snapshot.persisted;
    this.set({ ...p, userEvents: [...p.userEvents, ...events] });
  }

  advance(kind: "hour" | "day", describe?: (before: Ms, world: World) => string | null) {
    const p = this.snapshot.persisted;
    this.moveTo(p.nowMs + (kind === "hour" ? HOUR : DAY), describe);
  }

  jumpTo(ms: Ms, describe?: (before: Ms, world: World) => string | null) {
    if (ms <= this.snapshot.persisted.nowMs) return; // the clock only moves forward
    this.moveTo(ms, describe);
  }

  private moveTo(ms: Ms, describe?: (before: Ms, world: World) => string | null) {
    const p = this.snapshot.persisted;
    const next = { ...p, nowMs: ms };
    this.set(next, describe ? describe(p.nowMs, worldOf(next)) : null);
  }

  setManagerBuilding(id: string) {
    this.set({ ...this.snapshot.persisted, managerBuildingId: id });
  }

  reset() {
    this.set(freshState(), "Demo reset to Monday, Dec 14, 9:00 AM.");
  }

  dismissNotice() {
    this.snapshot = { ...this.snapshot, notice: null };
    this.emit();
  }

  private write(state: Persisted) {
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage full or blocked: keep working in memory */
    }
  }

  private emit() {
    for (const l of this.listeners) l();
  }
}

let singleton: HallwayStore | null = null;

export function browserStore(): HallwayStore {
  if (!singleton) {
    let storage: Storage | null = null;
    try {
      storage = window.localStorage;
    } catch {
      storage = null;
    }
    singleton = new HallwayStore(storage);
    window.addEventListener("storage", (e) => {
      if (e.key === STORAGE_KEY) singleton?.reloadFromStorage(e.newValue);
    });
  }
  return singleton;
}
