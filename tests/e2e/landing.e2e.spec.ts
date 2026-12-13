import { expect, test, type Page } from "@playwright/test";

const HEADLINE = "Hallway gets your apartment building group rates from local services.";
const PAGES = ["/", "/how-it-works"];

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  return errors;
}

test("landing hero shows the headline and one primary action", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: HEADLINE })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hallway");
  await expect(page.getByRole("link", { name: "How it works" }).first()).toBeVisible();
  await expect(page.getByTestId("landing-ladder")).toContainText("$89");
});

test("hero CTA opens the demo building", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("landing-cta").click();
  await expect(page).toHaveURL(/\/b\/calloway$/);
  await expect(page.locator("main")).toBeVisible();
});

test("how it works has the privacy table and the platform fee", async ({ page }) => {
  await page.goto("/how-it-works");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("How Hallway works");
  const table = page.getByTestId("privacy-table");
  await expect(table).toBeVisible();
  await expect(table.getByRole("columnheader")).toHaveText(["Information", "Resident", "Property manager", "Vendor"]);
  await expect(table.getByRole("row", { name: /Which units joined/ })).toContainText("Never");
  await expect(page.locator("main")).toContainText("8%");
  await expect(page.getByTestId("how-statement")).toContainText("$1,228.20");
  await expect(page.locator("main")).toContainText("4242 4242 4242 4242");
  await expect(page.locator("main")).toContainText("4000 0000 0000 0002");
});

for (const path of PAGES) {
  test(`${path} renders without console errors`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(path);
    await expect(page.locator("main")).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(errors).toEqual([]);
  });

  test(`${path} has no horizontal scroll at 375px`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(path);
    await expect(page.locator("main")).toBeVisible();
    await page.waitForLoadState("networkidle");
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(375);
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
