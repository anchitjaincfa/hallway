import { expect, test } from "@playwright/test";

// Console errors on these pages are covered by tests/smoke.e2e.spec.ts.
const HEADLINE = "Hallway gets your apartment building group rates from local services.";
const SUPPORT =
  "A local cleaner or farm posts a drop, an offer for your building whose price falls as more units join, and nobody is charged if too few join by the deadline.";
const PAGES = ["/", "/how-it-works"];

test("landing hero has the headline as its h1 and exactly one action", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(HEADLINE);
  const hero = page.getByTestId("hero");
  await expect(hero.locator(".btn")).toHaveCount(1);
  await expect(hero.getByRole("link")).toHaveCount(1);
  await expect(hero).toContainText(SUPPORT);
  await expect(page.getByTestId("landing-drop-window")).toHaveAttribute(
    "aria-label",
    /With 4 more units, the price drops to \$89\./,
  );
  await expect(page.getByTestId("landing-drop-window")).toContainText("With 4 more units, the price drops to $89.");
  await expect(page.getByTestId("landing-ladder")).toContainText("$89");
  const main = page.locator("main");
  await expect(main).toContainText("simulated");
  await expect(main).toContainText("three price tiers");
  await expect(main).toContainText("Jump to next deadline in the dark bar");
  await expect(main).toContainText("See what residents see");
});

test("hero CTA opens the demo building", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("hero").getByRole("link", { name: "Try the demo building" }).click();
  await expect(page).toHaveURL(/\/b\/calloway$/);
  await expect(page.locator("main")).toBeVisible();
});

test("how it works has the privacy table, the platform fee and the demo cards", async ({ page }) => {
  await page.goto("/how-it-works");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("How Hallway works");
  const table = page.getByTestId("privacy-table");
  await expect(table).toBeVisible();
  await expect(table.getByRole("columnheader")).toHaveText(["Information", "Resident", "Property manager", "Vendor"]);
  await expect(table.getByRole("row", { name: /Which units joined/ })).toContainText("Never");
  const main = page.locator("main");
  await expect(main).toContainText("8%");
  await expect(main).toContainText("simulated");
  const statement = page.getByTestId("how-statement");
  await expect(statement).toContainText("$1,335.00");
  await expect(statement).toContainText("$106.80");
  await expect(statement).toContainText("$1,228.20");
  await expect(main).toContainText("4242 4242 4242 4242");
  await expect(main).toContainText("4000 0000 0000 0002");
});

for (const path of PAGES) {
  test(`${path} has no horizontal scroll at 375px`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(path);
    await expect(page.locator("main")).toBeVisible();
    await page.waitForLoadState("networkidle");
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(375);
  });

  test(`${path} calls the price list price tiers, never a ladder`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator("main")).toBeVisible();
    const text = await page.locator("main").innerText();
    expect(text).toMatch(/price tiers/);
    expect(text.toLowerCase()).not.toContain("ladder");
  });

  test(`${path} never names a real company`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator("main")).toBeVisible();
    const text = await page.locator("body").innerText();
    const html = await page.content();
    for (const name of ["Groupon", "Costco"]) {
      expect(text).not.toContain(name);
      expect(html).not.toContain(name);
    }
  });
}
