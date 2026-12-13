import { expect, test } from "@playwright/test";

test("home renders the brand", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Hallway");
});

test("every route renders without a client error", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  for (const path of ["/", "/how-it-works", "/b/calloway", "/b/calloway/d/d-deepclean", "/me", "/manager", "/manager/poster", "/vendor", "/vendor/new", "/vendor/d/d-harbor-windows"]) {
    await page.goto(path);
    await expect(page.locator("main")).toBeVisible();
  }
  await page.goto("/b/linden-court");
  await expect(page.getByTestId("private-building")).toBeVisible();
  await page.goto("/b/calloway/d/nope");
  await expect(page.getByTestId("not-found")).toBeVisible();
  expect(errors).toEqual([]);
});

test("demo clock moves forward and reset restores it", async ({ page }) => {
  await page.goto("/b/calloway");
  await expect(page.getByTestId("clock-now")).toHaveText("Mon, Dec 14, 9:00 AM");
  await page.getByTestId("clock-plus-day").click();
  await expect(page.getByTestId("clock-now")).toHaveText("Tue, Dec 15, 9:00 AM");
  await page.reload();
  await expect(page.getByTestId("clock-now")).toHaveText("Tue, Dec 15, 9:00 AM");
  await page.getByTestId("demo-reset").click();
  await expect(page.getByTestId("clock-now")).toHaveText("Mon, Dec 14, 9:00 AM");
});
