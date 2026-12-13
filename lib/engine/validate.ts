import type { Building, DropDraft, Ms } from "./types";
import { DAY, HOUR, MINUTE, formatDate } from "./time";

export const MAX_WINDOW_MS = 7 * DAY;
export const MIN_WINDOW_MS = HOUR;
export const MAX_SERVICE_MS = 12 * HOUR;
export const APPROVAL_CUTOFF_MS = HOUR;
export const MAX_TIERS = 4;

export type FieldErrors = Partial<Record<DraftField, string>>;
export type DraftField =
  | "buildingId"
  | "title"
  | "description"
  | "category"
  | "regularPriceCents"
  | "tiers"
  | "maxUnits"
  | "closesAt"
  | "service";

const isInt = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n);

/**
 * SPEC §4. Returns field errors; an empty object means the draft is valid.
 * `now` is the creation time (the window is measured from it).
 */
export function validateDropDraft(draft: DropDraft, building: Building | undefined, now: Ms): FieldErrors {
  const e: FieldErrors = {};
  if (!building || building.id !== draft.buildingId) e.buildingId = "Pick a building.";

  const title = draft.title.trim();
  if (title.length < 3 || title.length > 80) e.title = "Title must be 3–80 characters.";
  if (draft.description.length > 400) e.description = "Description must be 400 characters or fewer.";

  const regular = draft.regularPriceCents;
  if (!isInt(regular) || regular < 100 || regular > 500_000) {
    e.regularPriceCents = "Regular price must be between $1 and $5,000.";
  }

  const tiers = draft.tiers;
  if (tiers.length < 1 || tiers.length > MAX_TIERS) {
    e.tiers = `Add between 1 and ${MAX_TIERS} price tiers.`;
  } else {
    for (let i = 0; i < tiers.length; i++) {
      const t = tiers[i];
      const prev = tiers[i - 1];
      if (!isInt(t.minUnits) || t.minUnits < 2) {
        e.tiers = `Tier ${i + 1}: needs at least 2 units.`;
        break;
      }
      if (!isInt(t.priceCents) || t.priceCents < 100) {
        e.tiers = `Tier ${i + 1}: price must be at least $1.`;
        break;
      }
      if (isInt(regular) && t.priceCents >= regular) {
        e.tiers = `Tier ${i + 1}: price must be below the regular price.`;
        break;
      }
      if (prev && t.minUnits <= prev.minUnits) {
        e.tiers = `Tier ${i + 1}: needs more units than tier ${i}.`;
        break;
      }
      if (prev && t.priceCents >= prev.priceCents) {
        e.tiers = `Tier ${i + 1}: price must be lower than tier ${i}.`;
        break;
      }
    }
  }

  const top = tiers.length ? tiers[tiers.length - 1].minUnits : 0;
  if (!isInt(draft.maxUnits) || draft.maxUnits < top) {
    e.maxUnits = "Capacity must cover your top tier.";
  } else if (building && draft.maxUnits > building.units) {
    e.maxUnits = `Capacity can't exceed the building's ${building.units} units.`;
  }

  if (!isInt(draft.closesAt) || draft.closesAt <= now + MIN_WINDOW_MS) {
    e.closesAt = "The deadline must be at least an hour away.";
  } else if (draft.closesAt > now + MAX_WINDOW_MS) {
    e.closesAt = "The deadline can be at most 7 days away (card holds expire after that).";
  }

  const s = draft.service;
  if (!isInt(s.startsAt) || !isInt(s.endsAt) || s.startsAt < draft.closesAt) {
    e.service = "Service must start after the deadline.";
  } else if (s.endsAt <= s.startsAt) {
    e.service = "Service must end after it starts.";
  } else if (formatDate(s.startsAt) !== formatDate(s.endsAt - 1)) {
    // SPEC §4.6: one service day, so the stop sheet never schedules a 2am visit.
    e.service = "Service has to start and end on the same day (Pacific time).";
  } else if (s.endsAt - s.startsAt > MAX_SERVICE_MS) {
    e.service = "Keep the service window to one day (12 hours or less).";
  } else if (!isInt(s.slotMinutes) || s.slotMinutes < 5 || s.slotMinutes > 240) {
    e.service = "Time per unit must be 5–240 minutes.";
  } else if (!isInt(s.crews) || s.crews < 1 || s.crews > 10) {
    e.service = "Crews must be 1–10.";
  } else if (isInt(draft.maxUnits) && draft.maxUnits > 0) {
    const needed = Math.ceil(draft.maxUnits / s.crews) * s.slotMinutes;
    const available = (s.endsAt - s.startsAt) / MINUTE;
    if (needed > available) {
      e.service = `At full capacity you need ${needed} minutes per crew; the window has ${available}. Add crews, widen the window or lower capacity.`;
    }
  }
  return e;
}

export function isValid(errors: FieldErrors): boolean {
  return Object.keys(errors).length === 0;
}

/** For copy: "7 days". */
export const MAX_WINDOW_DAYS = MAX_WINDOW_MS / (24 * 60 * 60 * 1000);
