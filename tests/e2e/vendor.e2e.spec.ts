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
  await expect(page).toHaveURL(/\/vendor\/new$/);

  await page.locator("#tier-1-price").fill("89");
  await expect(page.getByTestId("field-error-tiers")).toHaveCount(0);
  await page.getByTestId("create-submit").click();
  await expect(page).toHaveURL(/\/vendor\/d\/d-u1$/);
  await expect(page.getByTestId("vendor-drop-status")).toHaveText("Waiting for approval");
  await expect(page.getByTestId("vendor-approval")).toContainText("Waiting for the building manager");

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
