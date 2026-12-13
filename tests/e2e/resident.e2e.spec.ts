import { expect, test, type Page } from "@playwright/test";

// Resident surface. Each test gets a fresh browser context, so the demo starts from the seed:
// Mon, Dec 14, 9:00 AM PT; deep clean has 11 units in, produce box 6.

const DEEP = "/b/calloway/d/d-deepclean";
const PRODUCE = "/b/calloway/d/d-producebox";
const OK_CARD = "4242 4242 4242 4242";
const DECLINED_CARD = "4000 0000 0000 0002";
const UNIT_LABEL = /\b\d{1,2}[A-H]\b/g;

const count = (page: Page, dropId: string) => page.getByTestId(`drop-card-${dropId}`).getByTestId("drop-count");

async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByTestId("clock-now")).toHaveText("Mon, Dec 14, 9:00 AM");
}

async function join(page: Page, card: string) {
  await page.getByTestId("join-button").click();
  await page.getByTestId("card-input").fill(card);
  await page.getByTestId("join-submit").click();
}

async function jump(page: Page, expected: string) {
  await page.getByTestId("clock-jump-close").click();
  await expect(page.getByTestId("clock-now")).toHaveText(expected);
}

test("a declined card shows an error and places no hold", async ({ page }) => {
  await open(page, DEEP);
  await expect(count(page, "d-deepclean")).toHaveText("11");
  await join(page, DECLINED_CARD);
  await expect(page.getByTestId("join-error")).toContainText("declined");
  await expect(page.getByTestId("card-input")).toHaveAttribute("aria-describedby", /card-error/);
  await expect(page.getByTestId("card-input")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByRole("alert").filter({ hasText: "declined" })).toBeVisible();
  await expect(count(page, "d-deepclean")).toHaveText("11");
  await expect(page.getByTestId("leave-button")).toHaveCount(0);
});

test("a non-demo card is refused", async ({ page }) => {
  await open(page, DEEP);
  await join(page, "1234 5678 9012 3456");
  await expect(page.getByTestId("join-error")).toContainText("demo card");
  await expect(count(page, "d-deepclean")).toHaveText("11");
});

test("join the deep clean and pay $89 at the deadline", async ({ page }) => {
  await open(page, DEEP);
  await expect(page.getByText(/We place a simulated hold of up to \$109\./)).toHaveCount(0);
  await expect(page.getByText("With 4 more units, the price drops to $89.")).toBeVisible();
  await page.getByTestId("join-button").click();
  await expect(
    page.getByText(
      "We place a simulated hold of up to $109. You pay $109, or less if more neighbors are in at the deadline ($89 at 15+). If fewer than 8 units are in at the deadline, nobody is charged.",
    ),
  ).toBeVisible();
  await page.getByTestId("card-input").fill(OK_CARD);
  await page.getByTestId("join-submit").click();
  await expect(count(page, "d-deepclean")).toHaveText("12");
  await expect(page.getByTestId("leave-button")).toBeVisible();
  await expect(page.getByText(/card ending 4242/)).toBeVisible();
  await expect(page.getByText("To see how this ends, press Jump to next deadline in the dark bar at the top.")).toBeVisible();

  await jump(page, "Wed, Dec 16, 8:00 PM"); // produce box closes
  await jump(page, "Thu, Dec 17, 10:00 PM"); // another building's drop closes
  await jump(page, "Fri, Dec 18, 11:59 PM"); // deep clean closes
  await expect(count(page, "d-deepclean")).toHaveText("15");
  const charge = page.getByTestId("my-charge-d-deepclean");
  await expect(charge).toContainText("Charged $89 (simulated)");
  await expect(charge).toContainText("You saved $36");
  await expect(page.getByTestId("leave-button")).toHaveCount(0);
  await expect(page.getByTestId("join-button")).toHaveCount(0);
});

test("join the produce box and it reaches the goal at $128", async ({ page }) => {
  await open(page, PRODUCE);
  await expect(count(page, "d-producebox")).toHaveText("6");
  await page.getByTestId("join-button").click();
  await expect(
    page.getByText(
      "We place a simulated hold of up to $128. You pay $128, or less if more neighbors are in at the deadline ($112 at 20+). If fewer than 10 units are in at the deadline, nobody is charged.",
    ),
  ).toBeVisible();
  await page.getByTestId("card-input").fill(OK_CARD);
  await page.getByTestId("join-submit").click();
  await expect(count(page, "d-producebox")).toHaveText("7");
  await jump(page, "Wed, Dec 16, 8:00 PM");
  await expect(count(page, "d-producebox")).toHaveText("10");
  await expect(page.getByTestId("my-charge-d-producebox")).toContainText("Charged $128 (simulated)");
});

test("without you the produce box misses and nobody is charged", async ({ page }) => {
  await open(page, PRODUCE);
  await jump(page, "Wed, Dec 16, 8:00 PM");
  await expect(count(page, "d-producebox")).toHaveText("9");
  const outcome = page.getByTestId("my-charge-d-producebox");
  await expect(outcome).toContainText("Goal missed");
  await expect(outcome).not.toContainText("Charged");
});

test("leaving before the deadline restores the count, with focus kept in place", async ({ page }) => {
  await open(page, DEEP);
  await page.getByTestId("join-button").click();
  await expect(page.getByTestId("card-input")).toBeFocused();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByTestId("join-button")).toBeFocused();

  await join(page, OK_CARD);
  await expect(count(page, "d-deepclean")).toHaveText("12");
  await expect(page.getByRole("heading", { level: 2, name: "You’re in" })).toBeFocused();

  await page.getByTestId("leave-button").click();
  await expect(page.getByTestId("leave-confirm")).toBeFocused();
  await expect(count(page, "d-deepclean")).toHaveText("12"); // inline confirm first, nothing changes yet
  await page.getByRole("button", { name: "Stay in" }).click();
  await expect(page.getByTestId("leave-button")).toBeFocused();

  await page.getByTestId("leave-button").click();
  await page.getByTestId("leave-confirm").click();
  await expect(count(page, "d-deepclean")).toHaveText("11");
  await expect(page.getByRole("heading", { level: 2, name: "Join this drop" })).toBeFocused();
  await expect(page.getByTestId("join-button")).toBeVisible();
});

test("the demo control adds three neighbors", async ({ page }) => {
  await open(page, DEEP);
  await page.getByTestId("demo-add-neighbors").click();
  await expect(count(page, "d-deepclean")).toHaveText("14");
  await expect(page.getByText("3 neighbors joined (demo).")).toBeVisible();
});

test("another building's page is private", async ({ page }) => {
  await open(page, "/b/linden-court");
  const box = page.getByTestId("private-building");
  await expect(box).toBeVisible();
  await expect(box.getByRole("link", { name: /The Calloway/ })).toHaveAttribute("href", "/b/calloway");
});

test("unknown and other-building drops show not found", async ({ page }) => {
  await open(page, "/b/calloway/d/nope");
  await expect(page.getByTestId("not-found")).toBeVisible();
  await page.goto("/b/linden-court/d/d-deepclean"); // a real drop under the wrong building
  await expect(page.getByTestId("not-found")).toBeVisible();
  await page.goto("/b/calloway/d/d-linden-clean");
  await expect(page.getByTestId("not-found")).toBeVisible();
  await page.goto("/b/calloway/d/d-laundry"); // pending drops are not visible to residents
  await expect(page.getByTestId("not-found")).toBeVisible();
});

test("the building page lists open and past drops with outcomes", async ({ page }) => {
  await open(page, "/b/calloway");
  await expect(page.getByText("You’re signed in as Unit 4B.", { exact: false })).toBeVisible();
  await expect(page.getByTestId("drop-card-d-deepclean")).toBeVisible();
  await expect(page.getByTestId("drop-card-d-producebox")).toBeVisible();
  await expect(page.getByTestId("drop-card-d-biketune")).toContainText("You paid $45 (simulated) and saved $25.");
  await expect(page.getByTestId("drop-card-d-biketune").getByTestId("drop-status")).toHaveText("Goal reached");
  await expect(page.getByTestId("drop-card-d-piebox")).toContainText("Goal missed. No one was charged.");
  await expect(page.getByTestId("drop-card-d-piebox").getByTestId("drop-count")).toHaveText("7");
  await expect(page.getByTestId("drop-card-d-laundry")).toHaveCount(0);
});

test("resident pages never show another unit label", async ({ page }) => {
  await open(page, "/b/calloway");
  await expect(page.getByTestId("drop-card-d-deepclean")).toBeVisible();
  const check = async () => {
    const labels = (await page.locator("body").innerText()).match(UNIT_LABEL) ?? [];
    expect(labels.filter((l) => l !== "4B")).toEqual([]);
    return labels;
  };
  expect(await check()).toContain("4B");

  await page.goto(DEEP);
  await join(page, OK_CARD);
  await expect(count(page, "d-deepclean")).toHaveText("12");
  await check();

  await page.goto("/me");
  await expect(page.getByRole("heading", { level: 1, name: "Your drops" })).toBeVisible();
  await check();
});

test("your drops shows open holds and receipts", async ({ page }) => {
  await open(page, DEEP);
  await join(page, OK_CARD);
  await expect(count(page, "d-deepclean")).toHaveText("12");
  await page.goto("/me");
  await expect(page.getByTestId("drop-card-d-deepclean")).toBeVisible();
  await expect(page.getByText(/Simulated hold up to \$109 on card ending 4242/)).toBeVisible();
  await expect(page.getByText("You paid $45 (simulated) and saved $25.")).toBeVisible();
  await expect(page.getByText("Goal missed. No one was charged.")).toBeVisible();
  await expect(page.getByTestId("drop-card-d-producebox")).toHaveCount(0);
});

test("past drops you were in show your charge", async ({ page }) => {
  await open(page, "/b/calloway/d/d-biketune");
  const bike = page.getByTestId("my-charge-d-biketune");
  await expect(bike).toContainText("Charged $45 (simulated)");
  await expect(bike).toContainText("You saved $25");
  await expect(bike).toContainText("Your card ending 4242 was charged.");
  await expect(page.getByTestId("drop-card-d-biketune").getByTestId("drop-countdown")).toHaveText("Closed Sat, Dec 5, 8:00 PM");

  await page.goto("/b/calloway/d/d-piebox");
  const pie = page.getByTestId("my-charge-d-piebox");
  await expect(pie).toContainText("Goal missed. No one was charged.");
  await expect(pie).toContainText("Your simulated hold was released.");
  await expect(pie).not.toContainText("Charged");
});

test("without you the deep clean closes at $109 and you are not charged", async ({ page }) => {
  await open(page, DEEP);
  await jump(page, "Wed, Dec 16, 8:00 PM");
  await jump(page, "Thu, Dec 17, 10:00 PM");
  await jump(page, "Fri, Dec 18, 11:59 PM");
  await expect(count(page, "d-deepclean")).toHaveText("14");
  const outcome = page.getByTestId("my-charge-d-deepclean");
  await expect(outcome).toContainText("This drop closed at $109 with 14 units.");
  await expect(outcome).toContainText("You weren’t in this one");
  await expect(outcome).not.toContainText("Charged");
});

test("a full drop says so and can't be joined", async ({ page }) => {
  await open(page, PRODUCE);
  const add = page.getByTestId("demo-add-neighbors");
  // 6 in, cap 40: eleven clicks add 33, the twelfth adds the last one.
  for (let k = 1; k <= 12; k++) {
    await add.click();
    await expect(count(page, "d-producebox")).toHaveText(String(Math.min(6 + 3 * k, 40)));
  }
  await expect(page.getByTestId("drop-card-d-producebox").getByTestId("drop-status")).toHaveText("Full");
  await expect(page.getByText("This drop is full.")).toBeVisible();
  await expect(page.getByTestId("join-button")).toHaveCount(0);
  await expect(add).toHaveCount(0);
});

test("once the count passes a cheaper tier, the join sentence names today's price and the next step", async ({ page }) => {
  await open(page, DEEP);
  await page.getByTestId("demo-add-neighbors").click();
  await expect(count(page, "d-deepclean")).toHaveText("14");
  await page.getByTestId("demo-add-neighbors").click();
  await expect(count(page, "d-deepclean")).toHaveText("17");
  await expect(page.getByText("With 8 more units, the price drops to $79.")).toBeVisible();
  await page.getByTestId("join-button").click();
  await expect(
    page.getByText(
      "We place a simulated hold of up to $109. At today's count you'd pay $89, never more than $109. With 8 more units the price drops to $79. If fewer than 8 units are in at the deadline, nobody is charged.",
    ),
  ).toBeVisible();
  await expect(page.getByText(/or less if more neighbors/)).toHaveCount(0);
});
