import type { Ms } from "./types";

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

export const DISPLAY_TIME_ZONE = "America/Los_Angeles";

/** Pacific Standard Time wall clock → epoch ms. The demo lives entirely in December (PST, UTC−8). */
export function pst(year: number, month: number, day: number, hour = 0, minute = 0): Ms {
  return Date.UTC(year, month - 1, day, hour + 8, minute);
}

/** The demo clock starts Monday 2026-12-14 09:00 PST. */
export const DEMO_START: Ms = pst(2026, 12, 14, 9, 0);

const dateTime = new Intl.DateTimeFormat("en-US", {
  timeZone: DISPLAY_TIME_ZONE,
  weekday: "short",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});
const dateOnly = new Intl.DateTimeFormat("en-US", {
  timeZone: DISPLAY_TIME_ZONE,
  weekday: "short",
  month: "short",
  day: "numeric",
});
const timeOnly = new Intl.DateTimeFormat("en-US", {
  timeZone: DISPLAY_TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
});

/** "Fri, Dec 18, 11:59 PM" */
export function formatDateTime(ms: Ms): string {
  return dateTime.format(ms);
}
/** "Fri, Dec 18" */
export function formatDate(ms: Ms): string {
  return dateOnly.format(ms);
}
/** "11:59 PM" */
export function formatTime(ms: Ms): string {
  return timeOnly.format(ms);
}

/** "Sat, Dec 19, 8:00 AM – Sun, Dec 20, 6:00 PM" (date repeated only when it changes). */
export function formatWindow(startsAt: Ms, endsAt: Ms): string {
  const sameDay = formatDate(startsAt) === formatDate(endsAt);
  return sameDay
    ? `${formatDateTime(startsAt)} – ${formatTime(endsAt)}`
    : `${formatDateTime(startsAt)} – ${formatDateTime(endsAt)}`;
}

/** "2d 14h left", "5h 20m left", "12m left", "Closed". Rounds down. */
export function formatCountdown(msLeft: Ms): string {
  if (msLeft <= 0) return "Closed";
  const d = Math.floor(msLeft / DAY);
  const h = Math.floor((msLeft % DAY) / HOUR);
  const m = Math.floor((msLeft % HOUR) / MINUTE);
  if (d > 0) return `${d}d ${h}h left`;
  if (h > 0) return `${h}h ${m}m left`;
  return `${Math.max(m, 1)}m left`;
}

/** Convert a `datetime-local` input value (interpreted as Pacific time) to epoch ms. */
export function parsePacificLocal(value: string): Ms | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!m) return null;
  const [, y, mo, d, h, mi] = m.map(Number);
  // December demo → PST. For other months use the offset Intl reports for that instant.
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const offset = pacificOffsetMinutes(guess);
  return guess - offset * MINUTE;
}

/** Inverse of parsePacificLocal: epoch ms → "YYYY-MM-DDTHH:MM" in Pacific time. */
export function toPacificLocal(ms: Ms): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: DISPLAY_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(ms);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

function pacificOffsetMinutes(utcMs: Ms): number {
  const local = toPacificLocal(utcMs);
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local)!;
  const [, y, mo, d, h, mi] = m.map(Number);
  return (Date.UTC(y, mo - 1, d, h, mi) - utcMs) / MINUTE;
}
