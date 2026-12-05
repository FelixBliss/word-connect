import { expect, test } from "@playwright/test";

test("loads the Orbit Wheel prototype on a phone viewport", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Word Connect" })).toBeVisible();
  await expect(page.getByText("Find all 4 words")).toBeVisible();
  await expect(page.getByRole("button", { name: "C", exact: true })).toBeVisible();
});

test("a drag submits a required word and advances progress", async ({ page }) => {
  await page.goto("/");
  const wheel = page.locator(".wheel-wrap");
  const letter = async (name: string) => wheel.getByRole("button", { name, exact: true });
  const centers = [];
  for (const name of ["C", "A", "R", "E"]) {
    const box = await letter(name).boundingBox();
    if (!box) throw new Error("Letter tile not visible: " + name);
    centers.push({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
  }
  await page.mouse.move(centers[0].x, centers[0].y);
  await page.mouse.down();
  for (const point of centers.slice(1)) await page.mouse.move(point.x, point.y, { steps: 3 });
  await page.mouse.up();
  await expect(page.getByText("1/4", { exact: false })).toBeVisible();
  await expect(page.getByLabel("CARE")).toBeVisible();
});