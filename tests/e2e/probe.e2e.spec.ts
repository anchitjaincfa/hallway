import { expect, test, type Page } from "@playwright/test";

// M4 adversarial seam probes. Each assertion states CORRECT behaviour: a failure is a bug.
test.describe.configure({ retries: 0 });

const OK = "4242 4242 4242 4242";
const DECLINED = "4000 0000 0000 0002";

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`console: ${m.text()}`);
  });
  return errors;
}

async function jumps(page: Page, stops: string[]) {
  for (const t of stops) {
    await page.getByTestId("clock-jump-close").click();
    await expect(page.getByTestId("clock-now")).toHaveText(t);
  }
}

async function join(page: Page, card: string) {
  await page.getByTestId("join-button").click();
  await page.getByTestId("card-input").fill(card);
  await page.getByTestId("join-submit").click();
}

const stat = (page: Page, label: string) =>
  page.locator(".stat", { has: page.locator(".stat-label", { hasText: label }) }).locator(".stat-value");

interface DraftInput {
  building?: string;
  regular?: string;
  tiers?: [string, string][];
  maxUnits?: string;
  closesAt?: string;
  start?: string;
  end?: string;
  slot?: string;
  crews?: string;
}

async function fillDraft(page: Page, d: DraftInput) {
  await page.goto("/vendor/new");
  await expect(page.getByTestId("create-submit")).toBeVisible();
  if (d.building) await page.locator("#buildingId").selectOption(d.building);
  if (d.regular) await page.locator("#regularPriceCents").fill(d.regular);
  if (d.tiers) {
    const units = page.locator('input[id^="tier-"][id$="-units"]');
    while ((await units.count()) > d.tiers.length) {
      const n = await units.count();
      await page.getByRole("button", { name: `Remove tier ${n}` }).click();
    }
    for (const [i, [u, p]] of d.tiers.entries()) {
      await page.locator(`#tier-${i}-units`).fill(u);
      await page.locator(`#tier-${i}-price`).fill(p);
    }
  }
  if (d.maxUnits) await page.locator("#maxUnits").fill(d.maxUnits);
  if (d.closesAt) await page.locator("#closesAt").fill(d.closesAt);
  if (d.start) await page.locator("#serviceStart").fill(d.start);
  if (d.end) await page.locator("#serviceEnd").fill(d.end);
  if (d.slot) await page.locator("#slotMinutes").fill(d.slot);
  if (d.crews) await page.locator("#crews").fill(d.crews);
}

test("probe A: 1-tier vendor drop, cap == tier, deadline exactly 7 days, same numbers on every surface", async ({ page }) => {
  const errors = trackErrors(page);
  await fillDraft(page, {
    regular: "125",
    tiers: [["4", "100"]],
    maxUnits: "4",
    closesAt: "2026-12-21T09:01",
    start: "2026-12-21T10:00",
    end: "2026-12-21T18:00",
    slot: "120",
    crews: "1",
  });
  await page.getByTestId("create-submit").click();
  await expect(page.getByTestId("field-error-closesAt")).toBeVisible(); // 7 days + 1 minute
  await page.locator("#closesAt").fill("2026-12-21T09:00"); // exactly 7 days
  await page.getByTestId("create-submit").click();
  await expect(page).toHaveURL(/\/vendor\/d\/d-u1$/);

  await page.goto("/manager");
  await page.getByTestId("approve-d-u1").click();
  await expect(page.getByTestId("manager-open").getByTestId("drop-card-d-u1")).toBeVisible();

  await page.goto("/b/calloway/d/d-u1");
  const card = page.getByTestId("drop-card-d-u1");
  await expect(card.getByTestId("drop-count")).toHaveText("0");
  await page.getByTestId("demo-add-neighbors").click();
  await expect(card.getByTestId("drop-count")).toHaveText("3");
  await join(page, OK);
  await expect(card.getByTestId("drop-count")).toHaveText("4");
  await expect(card.getByTestId("drop-status")).toHaveText("Full");
  await jumps(page, ["Wed, Dec 16, 8:00 PM", "Thu, Dec 17, 10:00 PM", "Fri, Dec 18, 11:59 PM", "Sat, Dec 19, 8:00 PM", "Mon, Dec 21, 9:00 AM"]);
  await expect(page.getByTestId("my-charge-d-u1")).toContainText("Charged $100 (simulated). You saved $25.");

  await page.goto("/me");
  await expect(stat(page, "Saved so far")).toHaveText("$50");
  await expect(stat(page, "Paid so far")).toHaveText("$145");
  await page.goto("/b/calloway");
  await expect(stat(page, "Saved so far")).toHaveText("$50");
  await expect(page.getByTestId("drop-card-d-u1").getByTestId("drop-status")).toHaveText("Goal reached");

  await page.goto("/manager");
  await expect(page.getByTestId("manager-stat-savings")).toHaveText("$774");
  await expect(page.getByTestId("manager-outcome-d-u1")).toContainText("Reached its goal. 4 units paid $100 each.");
  await expect(page.getByTestId("manager-outcome-d-u1")).toContainText("Residents saved $100 together.");

  await page.goto("/vendor/d/d-u1");
  await expect(page.getByTestId("vendor-gross")).toHaveText("$400.00");
  await expect(page.getByTestId("vendor-fee")).toHaveText("$32.00");
  await expect(page.getByTestId("vendor-payout")).toHaveText("$368.00");
  const sheet = page.getByTestId("stop-sheet");
  await expect(sheet.locator("tbody tr")).toHaveCount(4);
  await expect(sheet).toContainText("4B");
  await expect(sheet.locator("tbody tr td:nth-child(2)")).toHaveText(["10:00 AM", "12:00 PM", "2:00 PM", "4:00 PM"]);
  await page.goto("/vendor");
  await expect(page.getByTestId("vendor-total-payout")).toHaveText("$2,489.52");
  expect(errors).toEqual([]);
});

test("probe B1: a service window that crosses midnight is refused (SPEC 4.6: never a 2am visit)", async ({ page }) => {
  await fillDraft(page, {
    tiers: [["4", "100"]],
    maxUnits: "6",
    closesAt: "2026-12-17T20:00",
    start: "2026-12-17T21:00",
    end: "2026-12-18T09:00",
    slot: "120",
    crews: "1",
  });
  await page.getByTestId("create-submit").click();
  await page.waitForTimeout(1500);
  const created = /\/vendor\/d\/d-u1$/.test(page.url());
  const fieldErrors = await page.locator('[data-testid^="field-error-"]').allInnerTexts();
  expect(created, `created=${created} url=${page.url()} errors=${fieldErrors.join(" | ")}`).toBe(false);
});

test("probe B2: a succeeded drop's stop sheet never schedules visits between midnight and 6 AM", async ({ page }) => {
  await fillDraft(page, {
    tiers: [["4", "100"]],
    maxUnits: "6",
    closesAt: "2026-12-17T20:00",
    start: "2026-12-17T21:00",
    end: "2026-12-18T09:00",
    slot: "120",
    crews: "1",
  });
  await page.getByTestId("create-submit").click();
  await expect(page).toHaveURL(/\/vendor\/d\/d-u1$/);
  await page.goto("/manager");
  await page.getByTestId("approve-d-u1").click();
  await page.goto("/vendor/d/d-u1");
  await page.getByTestId("demo-add-neighbors").click();
  await page.getByTestId("demo-add-neighbors").click();
  await expect(page.getByTestId("vendor-count")).toHaveText("6");
  await jumps(page, ["Wed, Dec 16, 8:00 PM", "Thu, Dec 17, 8:00 PM"]);
  await expect(page.getByTestId("vendor-drop-status")).toHaveText("Goal reached");
  const arrivals = await page.getByTestId("stop-sheet").locator("tbody tr td:nth-child(2)").allInnerTexts();
  expect(arrivals.length).toBe(6);
  expect(arrivals.filter((t) => /^(12|[1-5]):\d\d AM$/.test(t)), `arrivals=${arrivals.join(", ")}`).toEqual([]);
});

test("probe J: the join sheet's 'You pay' figure matches the current price once a lower tier is reached", async ({ page }) => {
  await page.goto("/b/calloway/d/d-deepclean");
  await page.getByTestId("demo-add-neighbors").click();
  await page.getByTestId("demo-add-neighbors").click();
  const card = page.getByTestId("drop-card-d-deepclean");
  await expect(card.getByTestId("drop-count")).toHaveText("17");
  await expect(card.getByTestId("drop-price")).toHaveText("$89");
  await page.getByTestId("join-button").click();
  const sheet = page.locator("form p.small");
  await expect(sheet).toContainText("We place a simulated hold of up to $109.");
  await expect(sheet, `sheet=${await sheet.innerText()}`).not.toContainText("You pay $109,");
});

test("probe C: service inputs are marked invalid and point at the service error", async ({ page }) => {
  await page.goto("/vendor/new");
  const start = await page.locator("#serviceStart").inputValue();
  await page.locator("#serviceEnd").fill(`${start.slice(0, 10)}T08:00`);
  await page.getByTestId("create-submit").click();
  await expect(page.getByTestId("field-error-service")).toBeVisible();
  await expect(page.locator("#serviceStart")).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#serviceStart")).toHaveAttribute("aria-describedby", /service-error/);
  await expect(page.locator("#crews")).toHaveAttribute("aria-invalid", "true");
});

test("probe D: vendor page does not invite approval once the manager can no longer approve", async ({ page }) => {
  await page.goto("/vendor/new");
  await expect(page.locator("#closesAt")).toHaveValue("2026-12-17T20:00");
  await page.getByTestId("create-submit").click();
  await expect(page).toHaveURL(/\/vendor\/d\/d-u1$/);
  for (let i = 0; i < 3; i++) await page.getByTestId("clock-plus-day").click();
  for (let i = 0; i < 10; i++) await page.getByTestId("clock-plus-hour").click();
  await expect(page.getByTestId("clock-now")).toHaveText("Thu, Dec 17, 7:00 PM");
  await page.goto("/manager");
  await expect(page.getByTestId("approve-d-u1")).toBeDisabled();
  await page.goto("/vendor/d/d-u1");
  await expect(page.getByTestId("vendor-drop-status")).toHaveText("Waiting for approval");
  await expect(page.getByText("Want to see it go live in the demo?")).toHaveCount(0);
});

test("probe E: deep clean reads the same on all surfaces before and after the deadline", async ({ page }) => {
  const errors = trackErrors(page);
  const pages: [string, string][] = [
    ["/b/calloway", "drop-card-d-deepclean"],
    ["/b/calloway/d/d-deepclean", "drop-card-d-deepclean"],
    ["/manager", "drop-card-d-deepclean"],
    ["/vendor", "drop-card-d-deepclean"],
  ];
  for (const [path, id] of pages) {
    await page.goto(path);
    const c = page.getByTestId(id);
    await expect(c.getByTestId("drop-countdown"), path).toHaveText("4d 14h left");
    await expect(c.getByTestId("drop-count"), path).toHaveText("11");
    await expect(c.getByTestId("drop-price"), path).toHaveText("$109");
  }
  await page.goto("/b/calloway/d/d-deepclean");
  await join(page, OK);
  await expect(page.getByTestId("drop-card-d-deepclean").getByTestId("drop-count")).toHaveText("12");
  await jumps(page, ["Wed, Dec 16, 8:00 PM", "Thu, Dec 17, 10:00 PM", "Fri, Dec 18, 11:59 PM"]);
  for (const [path, id] of [...pages, ["/me", "drop-card-d-deepclean"] as [string, string]]) {
    await page.goto(path);
    const c = page.getByTestId(id);
    await expect(c.getByTestId("drop-countdown"), path).toHaveText("Closed Fri, Dec 18, 11:59 PM");
    await expect(c.getByTestId("drop-count"), path).toHaveText("15");
    await expect(c.getByTestId("drop-price"), path).toHaveText("$89");
    await expect(c.getByTestId("drop-status"), path).toHaveText("Goal reached");
  }
  await page.goto("/me");
  await expect(stat(page, "Saved so far")).toHaveText("$61");
  await expect(stat(page, "Paid so far")).toHaveText("$134");
  await page.goto("/manager");
  await expect(page.getByTestId("manager-stat-savings")).toHaveText("$990");
  await expect(page.getByTestId("manager-outcome-d-deepclean")).toContainText("15 units paid $89 each.");
  await page.goto("/vendor/d/d-deepclean");
  await expect(page.getByTestId("vendor-count")).toHaveText("15");
  await expect(page.getByTestId("vendor-gross")).toHaveText("$1,335.00");
  await expect(page.getByTestId("vendor-fee")).toHaveText("$106.80");
  await expect(page.getByTestId("vendor-payout")).toHaveText("$1,228.20");
  await expect(page.getByTestId("stop-sheet").locator("tbody tr")).toHaveCount(15);
  expect(errors).toEqual([]);
});

test("probe F: two tabs stay in sync (storage event)", async ({ context }) => {
  const p1 = await context.newPage();
  const p2 = await context.newPage();
  await p1.goto("/b/calloway/d/d-deepclean");
  await p2.goto("/manager");
  await expect(p2.getByTestId("manager-stat-units")).toHaveText("17");
  await join(p1, OK);
  await expect(p1.getByTestId("drop-card-d-deepclean").getByTestId("drop-count")).toHaveText("12");
  await expect(p2.getByTestId("manager-open").getByTestId("drop-card-d-deepclean").getByTestId("drop-count")).toHaveText("12");
  await expect(p2.getByTestId("manager-stat-units")).toHaveText("18");
  await p2.getByTestId("clock-plus-hour").click();
  await expect(p1.getByTestId("clock-now")).toHaveText("Mon, Dec 14, 10:00 AM");
  await p2.getByTestId("demo-reset").click();
  await expect(p1.getByTestId("clock-now")).toHaveText("Mon, Dec 14, 9:00 AM");
  await expect(p1.getByTestId("drop-card-d-deepclean").getByTestId("drop-count")).toHaveText("11");
  await expect(p1.getByTestId("leave-button")).toHaveCount(0);
  // A command issued in tab 1 after the other tab's reset must build on the reset state.
  await join(p1, OK);
  await expect(p2.getByTestId("manager-stat-units")).toHaveText("18");
});

test("probe G: reset while on a vendor-created drop's pages shows not-found, never a crash", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/vendor/d/d-u1");
  await expect(page.getByTestId("not-found")).toBeVisible();
  await page.goto("/b/calloway/d/d-u1");
  await expect(page.getByTestId("not-found")).toBeVisible();
  await page.goto("/vendor/new");
  await page.getByTestId("create-submit").click();
  await expect(page).toHaveURL(/\/vendor\/d\/d-u1$/);
  await page.goto("/manager");
  await page.getByTestId("approve-d-u1").click();
  await page.goto("/b/calloway/d/d-u1");
  await expect(page.getByTestId("drop-card-d-u1")).toBeVisible();
  await page.getByTestId("demo-reset").click();
  await expect(page.getByTestId("not-found")).toBeVisible();
  await page.goto("/vendor/d/d-u1");
  await expect(page.getByTestId("not-found")).toBeVisible();
  expect(errors).toEqual([]);
});

test("probe H: declined then OK card, leave, rejoin an hour later", async ({ page }) => {
  await page.goto("/b/calloway/d/d-deepclean");
  const count = page.getByTestId("drop-card-d-deepclean").getByTestId("drop-count");
  await page.getByTestId("join-button").click();
  await page.getByTestId("card-input").fill(DECLINED);
  await page.getByTestId("join-submit").click();
  await expect(page.getByTestId("join-error")).toContainText("declined");
  await page.getByTestId("card-input").fill(OK);
  await page.getByTestId("join-submit").click();
  await expect(page.getByTestId("leave-button")).toBeVisible();
  await expect(count).toHaveText("12");
  await page.getByTestId("clock-plus-hour").click();
  await page.getByTestId("leave-button").click();
  await page.getByTestId("leave-confirm").click();
  await expect(count).toHaveText("11");
  await join(page, OK);
  await expect(count).toHaveText("12");
  await page.goto("/me");
  await expect(page.getByText("joined Mon, Dec 14, 10:00 AM")).toBeVisible();
  await page.goto("/manager");
  await expect(page.getByTestId("manager-stat-units")).toHaveText("18");
});

test("probe I: manager switches to Harbor & Pine and approves a vendor drop there", async ({ page }) => {
  await fillDraft(page, { building: "b-harbor" });
  await page.getByTestId("create-submit").click();
  await expect(page).toHaveURL(/\/vendor\/d\/d-u1$/);
  await page.goto("/manager");
  await expect(page.getByTestId("approve-d-u1")).toHaveCount(0);
  await page.getByTestId("manager-building-select").selectOption("b-harbor");
  await page.getByTestId("approve-d-u1").click();
  await expect(page.getByTestId("manager-open").getByTestId("drop-card-d-u1")).toBeVisible();
  await page.goto("/vendor/d/d-u1");
  await expect(page.getByTestId("vendor-drop-status")).toHaveText("Open");
  await expect(page.getByTestId("vendor-approval")).toContainText("Approved");
  await page.goto("/b/calloway/d/d-u1");
  await expect(page.getByTestId("not-found")).toBeVisible();
});
