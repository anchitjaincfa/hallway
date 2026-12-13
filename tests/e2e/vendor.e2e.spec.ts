import { expect, test } from "@playwright/test";

// Vendor surface (Agent C). Each test gets a fresh browser context, so the demo starts from the
// seed: Mon Dec 14, 9:00 AM PT. Golden numbers are SPEC §10.4.

test("dashboard lists Brightside's drops across buildings", async ({ page }) => {
  await page.goto("/vendor");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Brightside Home Cleaning");
  for (const id of ["d-deepclean", "d-linden-clean", "d-harbor-windows"]) {
    await expect(page.getByTestId(`vendor-drop-${id}`)).toBeVisible();
  }
  await expect(page.getByTestId("vendor-drop-d-producebox")).toHaveCount(0);
  await expect(page.getByTestId("vendor-drop-d-harbor-windows")).toContainText("Harbor & Pine");
  await expect(page.getByTestId("vendor-total-payout")).toHaveText("$717.60");
  await page.getByTestId("vendor-new-drop").click();
  await expect(page).toHaveURL(/\/vendor\/new$/);
});

test("succeeded window wash shows the final statement and a 12-stop sheet", async ({ page }) => {
  await page.goto("/vendor/d/d-harbor-windows");
  await expect(page.getByTestId("vendor-drop-status")).toHaveText("Goal reached");
  await expect(page.getByTestId("vendor-gross")).toHaveText("$780.00");
  await expect(page.getByTestId("vendor-fee")).toHaveText("$62.40");
  await expect(page.getByTestId("vendor-payout")).toHaveText("$717.60");
  const sheet = page.getByTestId("stop-sheet");
  await expect(sheet.locator("tbody tr")).toHaveCount(12);
  await expect(sheet).toContainText("3B");
  await expect(sheet).toContainText("9:00 AM");
  // SPEC §10.3, literally: units by floor then letter, round-robin to 2 crews, 45-minute slots.
  const times = ["9:00 AM", "9:45 AM", "10:30 AM", "11:15 AM", "12:00 PM", "12:45 PM"];
  const crews = [
    ["Crew 1", ["3B", "7F", "10C", "13H", "15B", "17B"]],
    ["Crew 2", ["7A", "7G", "13E", "14H", "16E", "17F"]],
  ] as const;
  for (const [i, [caption, units]] of crews.entries()) {
    const table = sheet.locator("table").nth(i);
    await expect(table.locator("caption")).toHaveText(caption);
    await expect(table.locator("tbody tr td:nth-child(1)")).toHaveText([...units]);
    await expect(table.locator("tbody tr td:nth-child(2)")).toHaveText(times);
  }
  await expect(page.getByRole("button", { name: "Print stop sheet" })).toBeVisible();
});

test("live deep clean projects today's numbers and shows no unit labels", async ({ page }) => {
  await page.goto("/vendor/d/d-deepclean");
  await expect(page.getByTestId("vendor-drop-status")).toHaveText("Open");
  await expect(page.getByTestId("vendor-count")).toHaveText("11");
  await expect(page.getByTestId("vendor-gross")).toHaveText("$1,199.00");
  await expect(page.getByTestId("vendor-fee")).toHaveText("$95.92");
  await expect(page.getByTestId("vendor-payout")).toHaveText("$1,103.08");
  await expect(page.getByTestId("stop-sheet")).toHaveCount(0);
  const text = await page.locator("body").innerText();
  expect(text).not.toMatch(/\b\d{1,2}[A-H]\b/);
});

test("demo control adds three neighbors to a live drop", async ({ page }) => {
  await page.goto("/vendor/d/d-deepclean");
  await expect(page.getByTestId("vendor-count")).toHaveText("11");
  await page.getByTestId("demo-add-neighbors").click();
  await expect(page.getByTestId("vendor-count")).toHaveText("14");
  await expect(page.getByText("3 neighbors joined.")).toBeVisible();
  // 14 × $109, still from the projection.
  await expect(page.getByTestId("vendor-gross")).toHaveText("$1,526.00");
  await page.goto("/vendor");
  await expect(page.getByTestId("vendor-drop-d-deepclean").getByTestId("drop-count")).toHaveText("14");
});

test("missed drop says nobody paid and shows no stop sheet or unit labels", async ({ page }) => {
  await page.goto("/vendor/d/d-linden-clean");
  await expect(page.getByTestId("vendor-drop-status")).toHaveText("Open");
  // Next deadlines from the demo start: produce box (Wed 8 PM), then Linden Court (Thu 10 PM).
  await page.getByTestId("clock-jump-close").click();
  await expect(page.getByTestId("clock-now")).toHaveText("Wed, Dec 16, 8:00 PM");
  await page.getByTestId("clock-jump-close").click();
  await expect(page.getByTestId("clock-now")).toHaveText("Thu, Dec 17, 10:00 PM");
  await expect(page.getByTestId("vendor-drop-status")).toHaveText("Goal missed");
  await expect(page.getByTestId("vendor-missed")).toContainText("Goal missed. No one was charged and there is no service visit.");
  await expect(page.getByTestId("stop-sheet")).toHaveCount(0);
  await expect(page.getByTestId("vendor-gross")).toHaveCount(0);
  await expect(page.getByTestId("demo-add-neighbors")).toHaveCount(0);
  const text = await page.locator("body").innerText();
  expect(text).not.toMatch(/\b\d{1,2}[A-H]\b/);
});

test("a pending drop too close to its deadline says it can't be approved", async ({ page }) => {
  await page.goto("/vendor/new");
  await page.getByTestId("create-submit").click();
  await expect(page).toHaveURL(/\/vendor\/d\/d-u1$/);
  // Default deadline: Thu, Dec 17, 8:00 PM. Approval closes an hour before it.
  const clock = page.getByTestId("clock-now");
  for (const day of ["Tue, Dec 15", "Wed, Dec 16", "Thu, Dec 17"]) {
    await page.getByTestId("clock-plus-day").click();
    await expect(clock).toHaveText(`${day}, 9:00 AM`);
  }
  for (const hour of ["10:00 AM", "11:00 AM", "12:00 PM", "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM", "5:00 PM", "6:00 PM"]) {
    await page.getByTestId("clock-plus-hour").click();
    await expect(clock).toHaveText(`Thu, Dec 17, ${hour}`);
  }
  await expect(page.getByTestId("vendor-approval")).toContainText("Waiting for the property manager");
  await page.getByTestId("clock-plus-hour").click();
  await expect(clock).toHaveText("Thu, Dec 17, 7:00 PM");
  await expect(page.getByTestId("vendor-drop-status")).toHaveText("Waiting for approval");
  await expect(page.getByTestId("vendor-approval")).toHaveText(
    "It's too close to the deadline for the property manager to approve it. Post it again with a later deadline.",
  );
  await expect(page.getByText("Want to see it go live")).toHaveCount(0);
});

test("a service window that crosses midnight is rejected", async ({ page }) => {
  await page.goto("/vendor/new");
  // Default deadline is Thu, Dec 17, 8:00 PM; 9 PM to 9 AM is 12 hours but spans two days.
  await page.locator("#serviceStart").fill("2026-12-17T21:00");
  await page.locator("#serviceEnd").fill("2026-12-18T09:00");
  await page.getByTestId("create-submit").click();
  await expect(page.getByTestId("field-error-service")).toHaveText("Service has to start and end on the same day (Pacific time).");
  await expect(page).toHaveURL(/\/vendor\/new$/);
  const start = page.locator("#serviceStart");
  await expect(start).toBeFocused();
  await expect(start).toHaveAttribute("aria-invalid", "true");
  await expect(start).toHaveAttribute("aria-describedby", /\bservice-error\b/);
  await expect(page.locator("#crews")).toHaveAttribute("aria-describedby", /\bservice-error\b/);
});

test("vendor detail links to the resident view only when residents can open it", async ({ page }) => {
  await page.goto("/vendor/d/d-deepclean");
  await expect(page.getByTestId("vendor-resident-link")).toHaveAttribute("href", "/b/calloway/d/d-deepclean");
  await page.goto("/vendor/d/d-harbor-windows");
  await expect(page.getByTestId("vendor-gross")).toBeVisible();
  await expect(page.getByTestId("vendor-resident-link")).toHaveCount(0);
});

test("unknown and other vendors' drops render not-found", async ({ page }) => {
  await page.goto("/vendor/d/d-producebox");
  await expect(page.getByTestId("not-found")).toBeVisible();
  await page.goto("/vendor/d/nope");
  await expect(page.getByTestId("not-found")).toBeVisible();
});

test("create flow: tier error after submit, then a pending drop", async ({ page }) => {
  await page.goto("/vendor/new");
  await expect(page.getByTestId("create-submit")).toBeVisible();
  // Errors stay hidden until the first submit.
  await page.locator("#tier-1-price").fill("120");
  await expect(page.getByTestId("field-error-tiers")).toHaveCount(0);
  await page.getByTestId("create-submit").click();
  await expect(page.getByTestId("field-error-tiers")).toBeVisible();
  await expect(page.getByTestId("field-error-tiers")).toContainText("Tier 2");
  // Focus moves to the first invalid field.
  await expect(page.locator("#tier-0-units")).toBeFocused();
  await expect(page).toHaveURL(/\/vendor\/new$/);

  await page.locator("#tier-1-price").fill("89");
  await expect(page.getByTestId("field-error-tiers")).toHaveCount(0);
  await page.getByTestId("create-submit").click();
  await expect(page).toHaveURL(/\/vendor\/d\/d-u1$/);
  await expect(page.getByTestId("vendor-drop-status")).toHaveText("Waiting for approval");
  await expect(page.getByTestId("vendor-approval")).toContainText("Waiting for the property manager");

  await page.goto("/vendor");
  await expect(page.getByTestId("vendor-drop-d-u1")).toBeVisible();
  await expect(page.getByTestId("vendor-total-pending")).toHaveText("1");
});

test("preview panel follows tier prices and flags the revenue cliff", async ({ page }) => {
  await page.goto("/vendor/new");
  const tier1 = page.getByTestId("preview-tier-1");
  // Defaults: 8 → $109, 15 → $89, 25 → $79, capacity 30.
  await expect(tier1).toContainText("$872.00");
  await expect(tier1).toContainText("$69.76");
  await expect(tier1).toContainText("$802.24");
  // 14 units at $109 grosses more than 15 at $89: the cliff is flagged.
  await expect(page.getByTestId("preview-short-2")).toContainText("$1,526.00");
  await expect(page.getByTestId("preview-short-2")).toContainText("Heads up");
  await expect(page.getByTestId("preview-capacity")).toContainText("$2,370.00");

  await page.locator("#tier-0-price").fill("99");
  await expect(tier1).toContainText("$792.00");
  await expect(tier1).not.toContainText("$872.00");
});
