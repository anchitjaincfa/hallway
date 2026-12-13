import type { Result } from "./types";

/** Demo card numbers. Hallway never accepts real card numbers in this demo. */
export const DEMO_CARD_OK = "4242 4242 4242 4242";
export const DEMO_CARD_DECLINED = "4000 0000 0000 0002";

export const CARD_DECLINED_MESSAGE = "Your card was declined. No hold was placed.";
export const CARD_NOT_DEMO_MESSAGE = "Use a demo card number. Hallway never takes real cards in this demo.";

/** Returns the last four digits for an accepted demo card. */
export function checkDemoCard(input: string): Result<string> {
  const digits = input.replace(/[\s-]/g, "");
  if (digits === DEMO_CARD_OK.replace(/\s/g, "")) return { ok: true, value: digits.slice(-4) };
  if (digits === DEMO_CARD_DECLINED.replace(/\s/g, "")) {
    return { ok: false, error: CARD_DECLINED_MESSAGE, field: "card" };
  }
  return { ok: false, error: CARD_NOT_DEMO_MESSAGE, field: "card" };
}
