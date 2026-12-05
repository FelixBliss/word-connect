import { expect, test } from "@playwright/test";

test("loads the Orbit Wheel prototype on a phone viewport", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Word Connect" })).toBeVisible();
  await expect(page.getByText("Find all 4 words")).toBeVisible();
  await expect(page.getByRole("button", { name: "C" })).toBeVisible();
});