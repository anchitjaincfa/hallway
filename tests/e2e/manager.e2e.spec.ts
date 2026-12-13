import { expect, test, type Page } from "@playwright/test";

// Property manager surface (SPEC §4, §9, §10, §11). Each test gets a fresh browser context, so the
// demo starts from the seed: Mon Dec 14 9:00 AM PT, The Calloway selected.

const UNIT_LABEL = /\b\d{1,2}[A-H]\b/;

async function openManager(page: Page) {
  await page.goto("/manager");
  await expect(page.getByTestId("manager-building-select")).toBeVisible();
}

async function click(page: Page, testId: string, times: number) {
  for (let i = 0; i < times; i++) await page.getByTestId(testId).click();
}

test("Calloway header and stats come from the seed", async ({ page }) => {
  await openManager(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The Calloway");
  await expect(page.getByText("Managed by Marisol Ortega")).toBeVisible();
  await expect(page.getByTestId("manager-stat-savings")).toHaveText(/^\$450(\.00)?$/);
  await expect(page.getByTestId("manager-stat-residents")).toHaveText("143");
  await expect(page.getByTestId("manager-stat-live")).toHaveText("2");
  await expect(page.getByTestId("manager-stat-units")).toHaveText("17");
  await expect(page.getByTestId("manager-stat-succeeded")).toHaveText("1");
  await expect(page.getByTestId("manager-stat-missed")).toHaveText("1");

  const pending = page.getByTestId("manager-pending");
  await expect(pending.getByText("Wash and fold, two bags")).toBeVisible();
  await expect(pending.getByText("Fold & Fetch Laundry")).toBeVisible();

  const closed = page.getByTestId("manager-closed");
  const bike = closed.getByTestId("manager-outcome-d-biketune");
  await expect(bike.locator("p").nth(0)).toHaveText("Reached its goal. 18 units paid $45 each (simulated).");
  await expect(bike.locator("p").nth(1)).toHaveText("Residents saved $450 together (simulated).");
  const pie = closed.getByTestId("manager-outcome-d-piebox");
  await expect(pie.locator("p").nth(0)).toHaveText("Goal missed. No one was charged.");
  await expect(pie.locator("p").nth(1)).toHaveText("7 of 12 units joined.");
  await expect(page.getByText("Units signed up", { exact: true })).toBeVisible();
  await expect(page.getByTestId("manager-blurb")).toHaveValue(/at http:\/\/[^ ]+\/b\/calloway\.$/);
  await expect(page.getByTestId("manager-blurb")).not.toHaveValue(/CALLOWAY-410|never who/);
  await expect(page.locator("main")).not.toContainText("CALLOWAY-410");
  await expect(page.getByText("Staff see how many units joined. They don't see which units.").first()).toBeVisible();
});

test("drops residents can see link to the resident view, others don't", async ({ page }) => {
  await openManager(page);
  // Open and closed drops in the visitor's own building link to the resident page.
  const deepclean = page.getByTestId("manager-open").getByTestId("manager-resident-link-d-deepclean");
  await expect(deepclean).toHaveText("See what residents see →");
  await expect(deepclean).toHaveAttribute("href", "/b/calloway/d/d-deepclean");
  await expect(page.getByTestId("manager-closed").getByTestId("manager-resident-link-d-biketune")).toHaveAttribute("href", "/b/calloway/d/d-biketune");
  await expect(page.getByTestId("manager-closed").getByTestId("manager-resident-link-d-piebox")).toBeVisible();
  // A pending drop is hidden from residents, so it has no link.
  await expect(page.getByTestId("manager-resident-link-d-laundry")).toHaveCount(0);

  await deepclean.click();
  await expect(page).toHaveURL(/\/b\/calloway\/d\/d-deepclean$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByTestId("not-found")).toHaveCount(0);

  // Declined drops never reach residents.
  await page.goto("/manager");
  const card = page.getByTestId("pending-d-laundry");
  await card.getByTestId("decline-d-laundry").click();
  await card.getByTestId("decline-reason").fill("We already have a laundry partner.");
  await card.getByTestId("decline-submit").click();
  await expect(page.getByTestId("manager-closed").getByTestId("drop-card-d-laundry")).toBeVisible();
  await expect(page.getByTestId("manager-resident-link-d-laundry")).toHaveCount(0);

  // Another building's resident pages are private to the demo resident, so no links there.
  await page.getByTestId("manager-building-select").selectOption("b-linden");
  await expect(page.getByTestId("manager-open").getByTestId("drop-card-d-linden-clean")).toBeVisible();
  await expect(page.getByTestId("manager-resident-link-d-linden-clean")).toHaveCount(0);
});

test("approving a drop opens it to residents", async ({ page }) => {
  await openManager(page);
  await page.getByTestId("approve-d-laundry").click();
  await expect(page.getByTestId("manager-status")).toContainText("Approved");
  await expect(page.getByTestId("manager-pending-title")).toBeFocused();
  await expect(page.getByTestId("approve-d-laundry")).toHaveCount(0);
  await expect(page.getByTestId("manager-open").getByTestId("drop-card-d-laundry")).toBeVisible();
  await expect(page.getByTestId("manager-stat-live")).toHaveText("3");

  await page.goto("/b/calloway");
  await expect(page.getByTestId("drop-card-d-laundry")).toBeVisible();
});

test("declining needs a reason and lands under Closed", async ({ page }) => {
  await openManager(page);
  const card = page.getByTestId("pending-d-laundry");
  await expect(card.getByTestId("decline-reason")).toHaveCount(0);

  // Opening the form focuses the reason; Cancel returns focus to the Decline button.
  await card.getByTestId("decline-d-laundry").click();
  await expect(card.getByTestId("decline-reason")).toBeFocused();
  await card.getByTestId("decline-cancel-d-laundry").click();
  await expect(card.getByTestId("decline-reason")).toHaveCount(0);
  await expect(card.getByTestId("decline-d-laundry")).toBeFocused();

  await card.getByTestId("decline-d-laundry").click();
  await card.getByTestId("decline-submit").click();
  await expect(card.getByTestId("field-error-decline-reason-d-laundry")).toBeVisible();
  await expect(card.getByTestId("approve-d-laundry")).toBeVisible();

  // A stale error disappears when the demo clock moves.
  await page.getByTestId("clock-plus-hour").click();
  await expect(card.getByTestId("field-error-decline-reason-d-laundry")).toHaveCount(0);

  await card.getByTestId("decline-reason").fill("We already have a laundry partner.");
  await card.getByTestId("decline-submit").click();
  await expect(page.getByTestId("manager-status")).toContainText("Declined");
  await expect(page.getByTestId("manager-pending-title")).toBeFocused();
  await expect(page.getByTestId("approve-d-laundry")).toHaveCount(0);
  const closed = page.getByTestId("manager-closed");
  await expect(closed.getByTestId("drop-card-d-laundry")).toBeVisible();
  await expect(closed.getByTestId("manager-outcome-d-laundry")).toContainText("We already have a laundry partner.");
  await expect(page.getByTestId("manager-pending").getByText("Nothing to review")).toBeVisible();

  // Residents never see a declined drop.
  await page.goto("/b/calloway");
  await expect(page.getByTestId("drop-card-d-deepclean")).toBeVisible();
  await expect(page.getByTestId("drop-card-d-laundry")).toHaveCount(0);
});

test("approval is refused in the last hour before the deadline, then the drop expires", async ({ page }) => {
  await openManager(page);
  // Laundry closes Sat Dec 19, 8:00 PM. Move to Sat 9:00 AM: still approvable.
  await click(page, "clock-plus-day", 5);
  await expect(page.getByTestId("clock-now")).toHaveText("Sat, Dec 19, 9:00 AM");
  await expect(page.getByTestId("approve-d-laundry")).toBeEnabled();

  // 7:00 PM is exactly one hour before the deadline: too late to approve.
  await click(page, "clock-plus-hour", 10);
  await expect(page.getByTestId("clock-now")).toHaveText("Sat, Dec 19, 7:00 PM");
  await expect(page.getByTestId("approve-d-laundry")).toBeDisabled();
  await expect(page.getByTestId("approve-reason-d-laundry")).toHaveText("Too close to the deadline. Ask the vendor to repost.");
  await expect(page.getByTestId("decline-d-laundry")).toBeEnabled();

  // After the deadline it was never approved, so it expired.
  await page.getByTestId("clock-plus-hour").click();
  await expect(page.getByTestId("clock-now")).toHaveText("Sat, Dec 19, 8:00 PM");
  await expect(page.getByTestId("approve-d-laundry")).toHaveCount(0);
  await expect(page.getByTestId("manager-closed").getByTestId("manager-outcome-d-laundry")).toContainText("Expired");
});

test("switching to Linden Court changes the header and the numbers", async ({ page }) => {
  await openManager(page);
  await page.getByTestId("manager-building-select").selectOption("b-linden");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Linden Court");
  await expect(page.getByText("Managed by Owen Park")).toBeVisible();
  await expect(page.getByTestId("manager-stat-savings")).toHaveText(/^\$0(\.00)?$/);
  await expect(page.getByTestId("manager-stat-residents")).toHaveText("61");
  await expect(page.getByTestId("manager-stat-live")).toHaveText("1");
  await expect(page.getByTestId("manager-stat-units")).toHaveText("4");
  await expect(page.getByTestId("manager-open").getByTestId("drop-card-d-linden-clean")).toBeVisible();
  await expect(page.getByTestId("manager-pending").getByText("Nothing to review")).toBeVisible();

  // The choice persists across a reload.
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Linden Court");
});

test("poster renders a QR code for the building page", async ({ page }) => {
  await page.goto("/manager/poster");
  await expect(page.getByTestId("poster-qr").locator("svg")).toBeVisible();
  await expect(page.getByTestId("poster-url")).toHaveText(/\/b\/calloway$/);
  await expect(page.getByTestId("poster-scan-note")).toHaveText("Scanning the code is all a resident needs.");
  await expect(page.locator("main")).not.toContainText("CALLOWAY-410");
  await expect(page.locator("main")).toContainText("We put a hold on your card. You're charged only if enough neighbors join before the deadline.");
  await expect(page.getByRole("button", { name: "Print poster" })).toBeVisible();
});

test("status messages clear when the building or the clock changes", async ({ page }) => {
  await openManager(page);
  await page.getByTestId("approve-d-laundry").click();
  await expect(page.getByTestId("manager-status")).toContainText("Approved");
  await page.getByTestId("clock-plus-hour").click();
  await expect(page.getByTestId("manager-status")).toHaveText("");

  await page.getByTestId("demo-reset").click();
  await page.getByTestId("approve-d-laundry").click();
  await expect(page.getByTestId("manager-status")).toContainText("Approved");
  await page.getByTestId("manager-building-select").selectOption("b-linden");
  await expect(page.getByTestId("manager-status")).toHaveText("");
  await page.getByTestId("manager-building-select").selectOption("b-calloway");
  await expect(page.getByTestId("manager-status")).toHaveText("");
});

test("the unit-label pattern is a working tripwire", async ({ page }) => {
  // Positive and negative controls, so the privacy checks below can't pass vacuously.
  for (const label of ["4B", "Unit 4B", "Crew 1: 3B 9:00 AM", "26G"]) expect(label).toMatch(UNIT_LABEL);
  for (const safe of ["Sat, Dec 19, 8:00 PM", "4d 10h left", "CALLOWAY-410", "$450", "6 → $48", "12+ units"]) {
    expect(safe).not.toMatch(UNIT_LABEL);
  }
  // The resident's own page shows their unit once the resident surface renders it (Agent A, /me).
  await page.goto("/me");
  await expect(page.locator("main h1")).toBeVisible();
  const meText = await page.locator("main").innerText();
  expect(meText).toMatch(UNIT_LABEL);
});

test("manager pages never show unit labels", async ({ page }) => {
  await openManager(page);
  await expect(page.getByTestId("manager-stat-savings")).toBeVisible();
  expect(await page.locator("main").innerText()).not.toMatch(UNIT_LABEL);

  await page.goto("/manager/poster");
  await expect(page.getByTestId("poster-qr").locator("svg")).toBeVisible();
  expect(await page.locator("main").innerText()).not.toMatch(UNIT_LABEL);

  // Also after drops close and settle.
  await page.goto("/manager");
  await click(page, "clock-plus-day", 6);
  await expect(page.getByTestId("clock-now")).toHaveText("Sun, Dec 20, 9:00 AM");
  expect(await page.locator("main").innerText()).not.toMatch(UNIT_LABEL);
});

test("manager page fits a 375px screen", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await openManager(page);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await page.goto("/manager/poster");
  await expect(page.getByTestId("poster-qr").locator("svg")).toBeVisible();
  const posterOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(posterOverflow).toBeLessThanOrEqual(1);
});
