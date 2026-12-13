// The facade, part 1 (SPEC §12): pure, server-safe exports — view types, formatters, labels.
// Part 2 is `lib/useHallway.ts` (the client hook with viewer-scoped selectors and commands).
// UI code may import domain logic only from these two modules. Neither exposes the raw world,
// the event log or the store, so no surface can compute a number a second way.
import { DEMO_VENDOR_ID, YOU_ID } from "./seed";

export type {
  Check,
  DraftPreview,
  DropCore,
  ManagerDashboard,
  ManagerDropView,
  MoneyStatement,
  ResidentDropView,
  ResidentHome,
  ResidentOutcome,
  TierView,
  VendorDashboard,
  VendorDropView,
} from "./engine/project";
export type { Stop } from "./engine/settle";
export type { Category, Cents, DropDraft, DropStatus, Ms, Result, ServiceWindow, Tier } from "./engine/types";
export type { FieldErrors, DraftField } from "./engine/validate";
export type { CreateDropResult } from "./engine/commands";

export { formatCents, parseDollars, PLATFORM_FEE_BPS, PLATFORM_FEE_LABEL } from "./engine/money";
export {
  DAY,
  DEMO_START,
  HOUR,
  MINUTE,
  formatCountdown,
  formatDate,
  formatDateTime,
  formatTime,
  formatWindow,
  parsePacificLocal,
  toPacificLocal,
} from "./engine/time";
export { DEMO_CARD_DECLINED, DEMO_CARD_OK } from "./engine/cards";
export { MAX_TIERS, MAX_WINDOW_DAYS } from "./engine/validate";

export const BRAND = { name: "Hallway", tagline: "Group rates for the people down the hall." } as const;

/** Human labels for statuses, one place. */
export const STATUS_LABEL = {
  pending: "Waiting for approval",
  declined: "Declined",
  expired: "Expired",
  live: "Open",
  full: "Full",
  succeeded: "Goal reached",
  missed: "Goal missed",
} as const;

export const CATEGORY_LABEL = {
  cleaning: "Cleaning",
  produce: "Produce",
  laundry: "Laundry",
  repair: "Repair",
  other: "Other",
} as const;

export const DEMO_IDENTITY = { residentId: YOU_ID, vendorId: DEMO_VENDOR_ID } as const;

