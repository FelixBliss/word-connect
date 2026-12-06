import { expect, test } from "@playwright/test";

test("opens the real Word Connect campaign from the home screen", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".home-shell")).toBeVisible();
  await expect(page.getByRole("button", { name: /continue/i })).toBeVisible();
  await page.getByRole("button", { name: /continue/i }).click();
  await expect(page.getByRole("heading", { name: "Find the hidden words" })).toBeVisible();
  await expect(page.locator(".progress-card")).toContainText("PUZZLE PROGRESS");
  await expect(page.locator(".letter-tile").count()).resolves.toBeGreaterThanOrEqual(5);
});

test("letter-wheel drag submits a word and updates live feedback", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /continue/i }).click();
  const wheel = page.locator(".wheel-wrap");
  const tiles = wheel.locator(".letter-tile");
  const first = await tiles.nth(0).boundingBox();
  const second = await tiles.nth(1).boundingBox();
  const third = await tiles.nth(2).boundingBox();
  if (!first || !second || !third) throw new Error("Expected three visible letter tiles");
  await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2);
  await page.mouse.down();
  await page.mouse.move(second.x + second.width / 2, second.y + second.height / 2, { steps: 4 });
  await page.mouse.move(third.x + third.width / 2, third.y + third.height / 2, { steps: 4 });
  await expect(page.locator(".word-preview strong")).not.toHaveText(" ");
  await page.mouse.up();
  await expect(page.locator(".feedback")).not.toHaveText("Drag through the letters to discover a word.");
});
