import { expect, test, type Page } from "@playwright/test";

// M4 cross-surface golden (PLAN §6): one action, the same numbers on every surface.
// Hand-checked in SPEC §10.4: deep clean with you = 15 units @ $89; gross $1,335.00, fee $106.80, payout $1,228.20.

async function jumpUntil(page: Page, label: string) {
  for (let i = 0; i < 8; i++) {
    if ((await page.getByTestId("clock-now").textContent()) === label) return;
    await page.getByTestId("clock-jump-close").click();
  }
  await expect(page.getByTestId("clock-now")).toHaveText(label);
}

test("resident join → deadline → resident charge = manager outcome = vendor statement + stop sheet", async ({ page }) => {
  await page.goto("/b/calloway/d/d-deepclean");
  await page.getByTestId("join-button").click();
  await page.getByTestId("card-input").fill("4242 4242 4242 4242");
  await page.getByTestId("join-submit").click();
  await expect(page.getByTestId("leave-button")).toBeVisible();

  await jumpUntil(page, "Fri, Dec 18, 11:59 PM");

  // The demo bar banner reports the closing with counts, prices and only your own charge.
  await expect(page.getByTestId("demo-notice")).toContainText("Goal reached: 15 units at $89 each. You were charged $89 (simulated).");
  expect((await page.getByTestId("demo-notice").innerText()).match(/\b\d{1,2}[A-H]\b/g)).toBeNull();

  // Resident
  await expect(page.getByTestId("my-charge-d-deepclean")).toContainText("$89");
  await expect(page.getByTestId("my-charge-d-deepclean")).toContainText("$36");

  // Manager: counts and prices only
  await page.goto("/manager");
  const managerCard = page.getByTestId("manager-closed").getByTestId("drop-card-d-deepclean");
  await expect(managerCard.getByTestId("drop-count")).toHaveText("15");
  await expect(managerCard.getByTestId("drop-price")).toHaveText("$89");
  await expect(managerCard.getByTestId("drop-status")).toHaveAttribute("data-status", "succeeded");
  expect((await page.locator("main").innerText()).match(/\b\d{1,2}[A-H]\b/g)).toBeNull();

  // Vendor: statement and stop sheet
  await page.goto("/vendor/d/d-deepclean");
  await expect(page.getByTestId("vendor-gross")).toHaveText("$1,335.00");
  await expect(page.getByTestId("vendor-fee")).toContainText("$106.80");
  await expect(page.getByTestId("vendor-payout")).toContainText("$1,228.20");
  await expect(page.getByTestId("stop-sheet")).toContainText("4B");
  await expect(page.getByTestId("stop-sheet").locator("tbody tr")).toHaveCount(15);

  // Resident's building page agrees, and still shows no other unit labels
  await page.goto("/b/calloway");
  const units = (await page.locator("main").innerText()).match(/\b\d{1,2}[A-H]\b/g) ?? [];
  expect(units.filter((u) => u !== "4B")).toEqual([]);
});

test("without the resident the same drop closes at $109 everywhere", async ({ page }) => {
  await page.goto("/b/calloway/d/d-deepclean");
  await jumpUntil(page, "Fri, Dec 18, 11:59 PM");
  await page.goto("/vendor/d/d-deepclean");
  await expect(page.getByTestId("vendor-gross")).toContainText("$1,526.00");
  await expect(page.getByTestId("vendor-fee")).toContainText("$122.08");
  await expect(page.getByTestId("vendor-payout")).toContainText("$1,403.92");
  await page.goto("/manager");
  await expect(page.getByTestId("drop-card-d-deepclean").getByTestId("drop-price")).toHaveText("$109");
});

test("vendor posts → manager approves → neighbors + resident join → deadline → same numbers everywhere", async ({ page }) => {
  // Vendor: the default form is valid at the demo clock (Calloway, 8 → $109, 15 → $89, 25 → $79, cap 30, closes Thu 8 PM).
  await page.goto("/vendor/new");
  await page.getByTestId("create-submit").click();
  await expect(page).toHaveURL(/\/vendor\/d\/d-u1$/);
  await expect(page.getByTestId("vendor-drop-status")).toHaveText("Waiting for approval");

  // Residents can't see it yet.
  await page.goto("/b/calloway");
  await expect(page.getByTestId("drop-card-d-u1")).toHaveCount(0);

  // Manager approves.
  await page.goto("/manager");
  await page.getByTestId("approve-d-u1").click();
  await expect(page.getByTestId("manager-open").getByTestId("drop-card-d-u1")).toBeVisible();

  // Fifteen simulated neighbors (5 × 3), then the visitor joins as the 16th.
  await page.goto("/vendor/d/d-u1");
  for (let i = 1; i <= 5; i++) {
    await page.getByTestId("demo-add-neighbors").click();
    await expect(page.getByTestId("vendor-count")).toHaveText(String(i * 3));
  }
  await page.goto("/b/calloway");
  await expect(page.getByTestId("drop-card-d-u1").getByTestId("drop-count")).toHaveText("15");
  await page.goto("/b/calloway/d/d-u1");
  await page.getByTestId("join-button").click();
  await page.getByTestId("card-input").fill("4242 4242 4242 4242");
  await page.getByTestId("join-submit").click();
  await expect(page.getByTestId("leave-button")).toBeVisible();

  await jumpUntil(page, "Thu, Dec 17, 8:00 PM");

  // 16 × $89 = $1,424.00; fee 8% = $113.92; payout $1,310.08.
  await expect(page.getByTestId("my-charge-d-u1")).toContainText("$89");
  await page.goto("/manager");
  const card = page.getByTestId("manager-closed").getByTestId("drop-card-d-u1");
  await expect(card.getByTestId("drop-count")).toHaveText("16");
  await expect(card.getByTestId("drop-price")).toHaveText("$89");
  await expect(card.getByTestId("drop-status")).toHaveAttribute("data-status", "succeeded");
  await page.goto("/vendor/d/d-u1");
  await expect(page.getByTestId("vendor-gross")).toHaveText("$1,424.00");
  await expect(page.getByTestId("vendor-fee")).toHaveText("$113.92");
  await expect(page.getByTestId("vendor-payout")).toHaveText("$1,310.08");
  await expect(page.getByTestId("stop-sheet").locator("tbody tr")).toHaveCount(16);
  await expect(page.getByTestId("stop-sheet")).toContainText("4B");
});
