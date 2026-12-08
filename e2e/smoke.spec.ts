import { expect, test } from "@playwright/test";
import { createPuzzle } from "../src/features/puzzle/generator";
import { levelSpec } from "../src/features/modes/levels";

// The animated splash runs before the home screen becomes interactive.
async function waitForHome(page: import("@playwright/test").Page) {
  // The home screen is mounted only after the animated splash hands over.
  await expect(page.locator(".home-shell")).toBeVisible({ timeout: 25000 });
}

async function openModes(page: import("@playwright/test").Page) {
  await waitForHome(page);
  await page.getByRole("button", { name: /play game/i }).click();
  await expect(page.getByRole("heading", { name: /choose your mode/i })).toBeVisible();
}

async function openCampaign(page: import("@playwright/test").Page) {
  await openModes(page);
  await page.getByRole("button", { name: /solo/i }).click();
  // The saved campaign may be beyond level 1; select the currently unlocked level.
  await page.getByRole("button", { name: /^Level \d+, current campaign level$/i }).click();
}

async function openSpecificLevel(page: import("@playwright/test").Page, level: number) {
  await openModes(page);
  await page.getByRole("button", { name: /solo/i }).click();
  const chapter = Math.floor((level - 1) / 20);
  for (let index = 0; index < chapter; index++) {
    await page.getByRole("button", { name: "Next chapter" }).click();
  }
  await page.getByRole("button", { name: new RegExp("^Level " + level + ",", "i") }).click();
}



test("opens campaign levels 1 through 6 with the generated vocabulary assets", async ({ page }) => {
  test.setTimeout(90000);
  await page.goto("/");
  for (let level = 1; level <= 6; level += 1) {
    if (level > 1) await page.locator(".brand").click();
    await openSpecificLevel(page, level);
    await expect(page.locator(".game-layout"), `campaign level ${level} should open`).toBeVisible();
    await expect(page.locator(".letter-tile")).toHaveCount(3);
    await expect(page.locator(".progress-copy strong")).toHaveText(/^0\/[2-3]$/);
  }
});

test("centres the connected-word preview directly above the wheel at 320px and Pixel 7 sizes", async ({ page }, testInfo) => {
  const viewports = [
    { name: "320px", width: 320, height: 740 },
    { name: "pixel-7", width: 412, height: 915 },
  ];
  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto("/");
    await openCampaign(page);
    const preview = page.locator(".word-preview-top");
    const wheel = page.locator(".wheel-wrap");
    await expect(preview).toBeVisible();
    await expect(wheel).toBeVisible();
    const metrics = await page.evaluate(() => {
      const previewElement = document.querySelector(".word-preview-top");
      const wheelElement = document.querySelector(".wheel-wrap");
      if (!previewElement || !wheelElement) throw new Error("Preview or wheel element is missing");
      const previewBox = previewElement.getBoundingClientRect();
      const wheelBox = wheelElement.getBoundingClientRect();
      return {
        previewCenterX: previewBox.left + previewBox.width / 2,
        wheelCenterX: wheelBox.left + wheelBox.width / 2,
        centerXDifference: Math.abs((previewBox.left + previewBox.width / 2) - (wheelBox.left + wheelBox.width / 2)),
        gap: wheelBox.top - previewBox.bottom,
        preview: { x: previewBox.x, y: previewBox.y, width: previewBox.width, height: previewBox.height },
        wheel: { x: wheelBox.x, y: wheelBox.y, width: wheelBox.width, height: wheelBox.height },
      };
    });
    console.log(`WORD_PREVIEW_ALIGNMENT ${viewport.name} ${JSON.stringify(metrics)}`);
    expect(metrics.centerXDifference).toBeLessThanOrEqual(1);
    expect(metrics.gap).toBe(8);
    await page.screenshot({ path: testInfo.outputPath(`word-preview-${viewport.name}.png`), fullPage: true, animations: "disabled" });
  }
});

test("plays the animated Connect splash before opening the home screen", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".connect-splash")).toBeVisible();
  await expect(page.locator(".splash-letter")).toHaveCount(7);
  await expect(page.locator(".splash-ring-value")).toBeVisible();
  await expect(page.locator(".splash-hand")).toBeVisible();
  await expect(page.locator(".splash-center")).toContainText("C", { timeout: 4000 });
  await expect(page.locator(".home-shell")).toBeVisible({ timeout: 9000 });
  await expect(page.locator(".connect-splash")).toHaveCount(0);
  await expect(page.locator(".home-enter")).toHaveCount(1);
});

test("opens the real Word Connect campaign from the home screen", async ({ page }) => {
  await page.goto("/");
  await waitForHome(page);
  await expect(page.getByRole("button", { name: /play game/i })).toBeVisible();
  await openModes(page);
  await page.getByRole("button", { name: /solo/i }).click();
  await page.getByRole("button", { name: /level 1, current campaign level/i }).click();
  await expect(page.locator(".game-layout")).toBeVisible();
  await expect(page.locator(".progress-card")).toBeVisible();
  await expect(page.locator(".crossword-board")).toBeVisible();
  await expect(page.locator(".crossword-cell.junction").first()).toBeVisible();
  await expect(page.locator(".letter-tile")).toHaveCount(3);
});


test("Play Game opens mode selection and Found Words opens the word collection", async ({ page }) => {
  await page.goto("/");
  await openModes(page);
  await page.getByRole("button", { name: "Back to home" }).click();
  await page.getByRole("button", { name: /found words/i }).click();
  await expect(page.getByRole("heading", { name: /found words/i })).toBeVisible();
});


test("opens representative levels from all three early chapters for testing", async ({ page }) => {
  await page.goto("/");
  await openModes(page);
  await page.getByRole("button", { name: /solo/i }).click();
  await expect(page.locator(".level-node")).toHaveCount(20);
  await expect(page.getByRole("heading", { name: "Mercury" })).toBeVisible();
  await page.getByRole("button", { name: "Next chapter" }).click();
  await expect(page.getByRole("heading", { name: "Venus" })).toBeVisible();
  await expect(page.locator(".level-node")).toHaveCount(20);
  await page.getByRole("button", { name: "Previous chapter" }).click();
  await page.getByRole("button", { name: /^Level 20, unlocked for testing$/i }).click();
  await expect(page.locator(".letter-tile")).toHaveCount(3);

  await page.locator(".brand").click();
  await openSpecificLevel(page, 24);
  await expect(page.locator(".letter-tile")).toHaveCount(4);

  await page.locator(".brand").click();
  await openSpecificLevel(page, 41);
  await expect(page.locator(".letter-tile")).toHaveCount(5);
});

test("shuffle moves complete letter tiles around the wheel", async ({ page }) => {
  await page.goto("/");
  await openCampaign(page);
  const tiles = page.locator(".wheel-wrap .letter-tile");
  const before = await tiles.evaluateAll((items) => items.map((item) => [item.getAttribute("data-tile-id"), getComputedStyle(item).left, getComputedStyle(item).top]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))));
  await page.getByRole("button", { name: "Shuffle letters" }).click();
  await expect.poll(async () => tiles.evaluateAll((items) => items.map((item) => [item.getAttribute("data-tile-id"), getComputedStyle(item).left, getComputedStyle(item).top]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))))).not.toEqual(before);
  const transition = await tiles.first().evaluate((item) => getComputedStyle(item).transitionProperty);
  expect(transition).toContain("left");
  expect(transition).toContain("top");
});

test("shows board guidance only when its info icon is tapped", async ({ page }) => {
  await page.goto("/");
  await openCampaign(page);
  const details = page.getByText(/Find every connected word\. Extra valid words earn bonus points/);
  await expect(details).toHaveCount(0);
  const info = page.getByRole("button", { name: "Game information" });
  await info.click();
  await expect(details).toBeVisible();
  await info.click();
  await expect(details).toHaveCount(0);
});

test("letter-wheel drag submits a word and updates live feedback", async ({ page }) => {
  await page.goto("/");
  await openCampaign(page);
  const wheel = page.locator(".wheel-wrap");
  const tiles = wheel.locator(".letter-tile");
  const first = await tiles.nth(0).boundingBox();
  const second = await tiles.nth(1).boundingBox();
  const third = await tiles.nth(2).boundingBox();
  if (!first || !second || !third) throw new Error("Expected three visible letter tiles");
  await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2);
  await page.mouse.down();
  await expect(page.locator(".word-preview strong")).not.toHaveText(" ");
  await page.mouse.move(second.x + second.width / 2, second.y + second.height / 2, { steps: 4 });
  await page.mouse.move(third.x + third.width / 2, third.y + third.height / 2, { steps: 4 });
  await expect(page.locator(".word-preview strong")).not.toHaveText(" ");
  await page.mouse.up();
  await expect(page.locator(".feedback")).not.toHaveText("Drag through the letters to discover a word.");
});



test("lets the player backtrack before release and does not score mid-drag", async ({ page }) => {
  await page.goto("/");
  await openCampaign(page);
  const tiles = page.locator(".wheel-wrap .letter-tile");
  await page.locator(".brand").click();
  await openSpecificLevel(page, 21);
  const boxes = await Promise.all([0,1,2,3].map((index) => tiles.nth(index).boundingBox()));
  if (boxes.some((box) => !box)) throw new Error("Expected four visible letter tiles on level 21");
  const centers = boxes.map((box) => ({ x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 }));
  await page.mouse.move(centers[0].x, centers[0].y);
  await page.mouse.down();
  await page.mouse.move(centers[1].x, centers[1].y, { steps: 3 });
  await page.mouse.move(centers[2].x, centers[2].y, { steps: 3 });
  await page.mouse.move(centers[1].x, centers[1].y, { steps: 3 });
  await expect(page.locator(".letter-tile.active")).toHaveCount(2);
  await page.mouse.move(centers[3].x, centers[3].y, { steps: 3 });
  await expect(page.locator(".letter-tile.active")).toHaveCount(3);
  await expect(page.locator(".score")).toContainText("0");
  await page.mouse.up();
  await expect(page.locator(".feedback")).not.toHaveText("Keep connecting letters. Release to submit.");
});

test("keeps the wheel drag interaction usable at a narrow Android-sized viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await openCampaign(page);
  const wheel = page.locator(".wheel-wrap");
  await expect(wheel).toBeVisible();
  const tiles = wheel.locator(".letter-tile");
  const first = await tiles.nth(0).boundingBox();
  const second = await tiles.nth(1).boundingBox();
  const third = await tiles.nth(2).boundingBox();
  if (!first || !second || !third) throw new Error("Expected visible wheel tiles on a phone viewport");
  await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2);
  await page.mouse.down();
  await page.mouse.move(second.x + second.width / 2, second.y + second.height / 2, { steps: 5 });
  await page.mouse.move(third.x + third.width / 2, third.y + third.height / 2, { steps: 5 });
  await expect(page.locator(".word-preview strong")).not.toHaveText(" ");
  await page.mouse.up();
  await expect(page.locator(".feedback")).not.toHaveText("Drag through the letters to discover a word.");
});


test("opens every solo mode with a valid required-word set", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await openCampaign(page);
  await expect(page.locator(".progress-copy strong")).toHaveText(/^0\/\d+$/);

  await page.locator(".brand").click();
  await openModes(page);
  await page.getByRole("button", { name: /solo/i }).click();
  await page.getByRole("button", { name: /level 1, current campaign level/i }).click();
  await expect(page.locator(".progress-copy strong")).toHaveText(/^0\/[2-7]$/);

  await page.locator(".brand").click();
  await page.getByRole("button", { name: /daily/i }).click();
  await page.getByRole("button", { name: /^play$/i }).click();
  await expect(page.locator(".progress-copy strong")).toContainText(/3|4|5|6|7/);
});


test("campaign chapter one uses exactly three tiles and dynamic required-answer counts", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("word-connect-save-v1", JSON.stringify({
      campaignLevel: 4,
      stars: 3,
      totalScore: 120,
      completedDaily: [],
      endlessBest: 0,
    }));
  });
  await page.goto("/");
  await openCampaign(page);
  await expect(page.locator(".game-layout")).toHaveAttribute("aria-label", /MARKET.*BEGINNER/);
  await expect(page.locator(".letter-tile")).toHaveCount(3);
  await expect(page.locator(".progress-copy strong")).toHaveText(/^0\/\d+$/);
});


test("supports touch-pointer drags across adjacent wheel tiles", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await openCampaign(page);
  const tiles = page.locator(".wheel-wrap .letter-tile");
  const first = await tiles.nth(0).boundingBox();
  const second = await tiles.nth(1).boundingBox();
  const third = await tiles.nth(2).boundingBox();
  if (!first || !second || !third) throw new Error("Expected visible letter tiles for touch simulation");

  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
  const center = (box: { x: number; y: number; width: number; height: number }) => ({
    x: box.x + box.width / 2,
    y: box.y + box.height / 2,
  });
  await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...center(first), id: 1 }] });
  await expect(page.locator(".word-preview strong")).not.toHaveText(" ");
  await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...center(second), id: 1 }] });
  await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...center(third), id: 1 }] });
  await expect(page.locator(".word-preview strong")).not.toHaveText(" ");
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(page.locator(".feedback")).not.toHaveText("Drag through the letters to discover a word.");
  await session.detach();
});


test("ignores a second finger while the first finger controls the letter wheel", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await openCampaign(page);
  const tiles = page.locator(".wheel-wrap .letter-tile");
  const boxes = await Promise.all([0, 1, 2].map((index) => tiles.nth(index).boundingBox()));
  if (boxes.some((box) => !box)) throw new Error("Expected three visible letter tiles");
  const points = boxes.map((box) => ({
    x: box!.x + box!.width / 2,
    y: box!.y + box!.height / 2,
  }));
  const letters = await tiles.evaluateAll((nodes) => nodes.slice(0, 3).map((node) => (node.textContent ?? "").trim()));
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 2 });

  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ ...points[0], id: 1 }],
  });
  await expect(page.locator(".word-preview strong")).toHaveText(letters[0]);

  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ ...points[0], id: 1 }, { ...points[1], id: 2 }],
  });
  await session.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ ...points[0], id: 1 }, { ...points[2], id: 2 }],
  });
  await expect(page.locator(".word-preview strong")).toHaveText(letters[0]);

  await session.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ ...points[1], id: 1 }, { ...points[2], id: 2 }],
  });
  await expect(page.locator(".word-preview strong")).toHaveText(letters[0] + letters[1]);

  await session.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [{ ...points[2], id: 2 }],
  });
  await expect(page.locator(".word-preview strong")).toHaveText(letters[0] + letters[1]);
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await session.detach();
});


test("keeps the complete game arena inside a phone viewport without scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await openCampaign(page);
  await expect(page.locator(".crossword-board")).toBeVisible();
  await expect(page.locator(".wheel-wrap")).toBeVisible();
  const dimensions = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    height: document.documentElement.scrollHeight,
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
  }));
  expect(dimensions.width).toBeLessThanOrEqual(dimensions.viewportWidth);
  expect(dimensions.height).toBeLessThanOrEqual(dimensions.viewportHeight);
});


test("keeps computer and friend modes unavailable until their full gameplay loops are ready", async ({ page }) => {
  await page.goto("/");
  await openModes(page);

  const computer = page.getByRole("button", { name: /play with computer, coming soon/i });
  await expect(computer).toBeVisible();
  await expect(computer).toBeDisabled();
  await expect(computer.locator(".soon-ribbon")).toHaveText("COMING SOON");
  await expect(computer).toContainText("Turn-based opponent in development");

  const friend = page.getByRole("button", { name: /play with friend, coming soon/i });
  await expect(friend).toBeVisible();
  await expect(friend).toBeDisabled();
});


test("timer mode reaches the time-up state and offers retry and exit", async ({ page }) => {
  // Accelerate only one-second intervals so the 45–105 second game clock can be tested quickly.
  await page.addInitScript(() => {
    const nativeSetInterval = window.setInterval.bind(window);
    window.setInterval = ((handler: TimerHandler, timeout?: number, ...args: unknown[]) =>
      nativeSetInterval(handler, timeout === 1000 ? 5 : timeout, ...args)) as typeof window.setInterval;
  });
  await page.goto("/");
  await openModes(page);
  await page.getByRole("button", { name: /^timer/i }).click();
  await expect(page.locator(".top-pill")).toContainText("TIMER");
  await expect(page.locator(".timer-chip")).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("TIME'S UP", { timeout: 10000 });
  await expect(page.getByRole("button", { name: "TRY AGAIN" })).toBeVisible();
  await expect(page.getByRole("button", { name: "BACK TO MODES" })).toBeVisible();
  await page.getByRole("button", { name: "BACK TO MODES" }).click();
  await expect(page.locator(".home-shell")).toBeVisible();
});

test("Friend coming-soon ribbon remains visible and contained on a narrow phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  await openModes(page);
  const friend = page.getByRole("button", { name: "Play with Friend, coming soon" });
  await expect(friend).toBeVisible();
  await expect(friend).toBeDisabled();
  const ribbon = friend.locator(".soon-ribbon");
  await expect(ribbon).toHaveText("COMING SOON");
  await expect(ribbon).toBeVisible();
  const [cardBox, ribbonBox] = await Promise.all([friend.boundingBox(), ribbon.boundingBox()]);
  if (!cardBox || !ribbonBox) throw new Error("Friend card and ribbon must have measurable phone-viewport bounds");
  expect(ribbonBox.x + ribbonBox.width).toBeGreaterThan(cardBox.x);
  expect(ribbonBox.x).toBeLessThan(cardBox.x + cardBox.width);
  const dimensions = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    viewportWidth: window.innerWidth,
  }));
  expect(dimensions.width).toBeLessThanOrEqual(dimensions.viewportWidth);
});


test("timer completion shows Done and returns to the home screen", async ({ page }) => {
  // Keep the timer alive while the browser test submits the curated required words.
  await page.addInitScript(() => {
    const nativeSetInterval = window.setInterval.bind(window);
    window.setInterval = ((handler: TimerHandler, timeout?: number, ...args: unknown[]) =>
      nativeSetInterval(handler, timeout === 1000 ? 60000 : timeout, ...args)) as typeof window.setInterval;
    // Keep the timer puzzle seed aligned with the independently generated expected puzzle.
    Math.random = () => 0.314159;
  });
  await page.goto("/");
  await openModes(page);
  await page.getByRole("button", { name: /^timer/i }).click();
  await expect(page.locator(".timer-chip")).toBeVisible();

  // Match the timer screen's seeded puzzle so the test submits its real required answers.
  const seed = Math.floor(0.314159 * 1000000000);
  const spec = levelSpec(1);
  const puzzle = createPuzzle({
    register: spec.register,
    difficulty: spec.difficulty,
    targetLength: spec.length,
    requiredCount: 3,
    seed,
  });
  const tiles = page.locator(".wheel-wrap .letter-tile");
  await expect(tiles).toHaveCount(puzzle.letters.length);

  for (let wordIndex = 0; wordIndex < puzzle.requiredWords.length; wordIndex += 1) {
    const word = puzzle.requiredWords[wordIndex].toUpperCase();
    const used = new Set<number>();
    const indexes: number[] = [];
    for (const letter of word) {
      const index = puzzle.letters.findIndex((candidate, i) => candidate === letter && !used.has(i));
      if (index < 0) throw new Error(`Required word ${word} cannot be built from its generated wheel`);
      used.add(index);
      indexes.push(index);
    }
    const boxes = await Promise.all(indexes.map((index) => tiles.nth(index).boundingBox()));
    if (boxes.some((box) => !box)) throw new Error(`Wheel tiles for ${word} are not visible`);
    const centers = boxes.map((box) => ({ x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 }));
    await page.mouse.move(centers[0].x, centers[0].y);
    await page.mouse.down();
    for (const point of centers.slice(1)) await page.mouse.move(point.x, point.y, { steps: 3 });
    await page.mouse.up();
    await expect(page.locator(".progress-copy strong")).toHaveText(new RegExp(`^${wordIndex + 1}/${puzzle.requiredWords.length}import { expect, test } from "@playwright/test";
import { createPuzzle } from "../src/features/puzzle/generator";
import { levelSpec } from "../src/features/modes/levels";

// The animated splash runs before the home screen becomes interactive.
async function waitForHome(page: import("@playwright/test").Page) {
  // The home screen is mounted only after the animated splash hands over.
  await expect(page.locator(".home-shell")).toBeVisible({ timeout: 25000 });
}

async function openModes(page: import("@playwright/test").Page) {
  await waitForHome(page);
  await page.getByRole("button", { name: /play game/i }).click();
  await expect(page.getByRole("heading", { name: /choose your mode/i })).toBeVisible();
}

async function openCampaign(page: import("@playwright/test").Page) {
  await openModes(page);
  await page.getByRole("button", { name: /solo/i }).click();
  // The saved campaign may be beyond level 1; select the currently unlocked level.
  await page.getByRole("button", { name: /^Level \d+, current campaign level$/i }).click();
}

async function openSpecificLevel(page: import("@playwright/test").Page, level: number) {
  await openModes(page);
  await page.getByRole("button", { name: /solo/i }).click();
  const chapter = Math.floor((level - 1) / 20);
  for (let index = 0; index < chapter; index++) {
    await page.getByRole("button", { name: "Next chapter" }).click();
  }
  await page.getByRole("button", { name: new RegExp("^Level " + level + ",", "i") }).click();
}



test("opens campaign levels 1 through 6 with the generated vocabulary assets", async ({ page }) => {
  test.setTimeout(90000);
  await page.goto("/");
  for (let level = 1; level <= 6; level += 1) {
    if (level > 1) await page.locator(".brand").click();
    await openSpecificLevel(page, level);
    await expect(page.locator(".game-layout"), `campaign level ${level} should open`).toBeVisible();
    await expect(page.locator(".letter-tile")).toHaveCount(3);
    await expect(page.locator(".progress-copy strong")).toHaveText(/^0\/[2-3]$/);
  }
});

test("centres the connected-word preview directly above the wheel at 320px and Pixel 7 sizes", async ({ page }, testInfo) => {
  const viewports = [
    { name: "320px", width: 320, height: 740 },
    { name: "pixel-7", width: 412, height: 915 },
  ];
  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto("/");
    await openCampaign(page);
    const preview = page.locator(".word-preview-top");
    const wheel = page.locator(".wheel-wrap");
    await expect(preview).toBeVisible();
    await expect(wheel).toBeVisible();
    const metrics = await page.evaluate(() => {
      const previewElement = document.querySelector(".word-preview-top");
      const wheelElement = document.querySelector(".wheel-wrap");
      if (!previewElement || !wheelElement) throw new Error("Preview or wheel element is missing");
      const previewBox = previewElement.getBoundingClientRect();
      const wheelBox = wheelElement.getBoundingClientRect();
      return {
        previewCenterX: previewBox.left + previewBox.width / 2,
        wheelCenterX: wheelBox.left + wheelBox.width / 2,
        centerXDifference: Math.abs((previewBox.left + previewBox.width / 2) - (wheelBox.left + wheelBox.width / 2)),
        gap: wheelBox.top - previewBox.bottom,
        preview: { x: previewBox.x, y: previewBox.y, width: previewBox.width, height: previewBox.height },
        wheel: { x: wheelBox.x, y: wheelBox.y, width: wheelBox.width, height: wheelBox.height },
      };
    });
    console.log(`WORD_PREVIEW_ALIGNMENT ${viewport.name} ${JSON.stringify(metrics)}`);
    expect(metrics.centerXDifference).toBeLessThanOrEqual(1);
    expect(metrics.gap).toBe(8);
    await page.screenshot({ path: testInfo.outputPath(`word-preview-${viewport.name}.png`), fullPage: true, animations: "disabled" });
  }
});

test("plays the animated Connect splash before opening the home screen", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".connect-splash")).toBeVisible();
  await expect(page.locator(".splash-letter")).toHaveCount(7);
  await expect(page.locator(".splash-ring-value")).toBeVisible();
  await expect(page.locator(".splash-hand")).toBeVisible();
  await expect(page.locator(".splash-center")).toContainText("C", { timeout: 4000 });
  await expect(page.locator(".home-shell")).toBeVisible({ timeout: 9000 });
  await expect(page.locator(".connect-splash")).toHaveCount(0);
  await expect(page.locator(".home-enter")).toHaveCount(1);
});

test("opens the real Word Connect campaign from the home screen", async ({ page }) => {
  await page.goto("/");
  await waitForHome(page);
  await expect(page.getByRole("button", { name: /play game/i })).toBeVisible();
  await openModes(page);
  await page.getByRole("button", { name: /solo/i }).click();
  await page.getByRole("button", { name: /level 1, current campaign level/i }).click();
  await expect(page.locator(".game-layout")).toBeVisible();
  await expect(page.locator(".progress-card")).toBeVisible();
  await expect(page.locator(".crossword-board")).toBeVisible();
  await expect(page.locator(".crossword-cell.junction").first()).toBeVisible();
  await expect(page.locator(".letter-tile")).toHaveCount(3);
});


test("Play Game opens mode selection and Found Words opens the word collection", async ({ page }) => {
  await page.goto("/");
  await openModes(page);
  await page.getByRole("button", { name: "Back to home" }).click();
  await page.getByRole("button", { name: /found words/i }).click();
  await expect(page.getByRole("heading", { name: /found words/i })).toBeVisible();
});


test("opens representative levels from all three early chapters for testing", async ({ page }) => {
  await page.goto("/");
  await openModes(page);
  await page.getByRole("button", { name: /solo/i }).click();
  await expect(page.locator(".level-node")).toHaveCount(20);
  await expect(page.getByRole("heading", { name: "Mercury" })).toBeVisible();
  await page.getByRole("button", { name: "Next chapter" }).click();
  await expect(page.getByRole("heading", { name: "Venus" })).toBeVisible();
  await expect(page.locator(".level-node")).toHaveCount(20);
  await page.getByRole("button", { name: "Previous chapter" }).click();
  await page.getByRole("button", { name: /^Level 20, unlocked for testing$/i }).click();
  await expect(page.locator(".letter-tile")).toHaveCount(3);

  await page.locator(".brand").click();
  await openSpecificLevel(page, 24);
  await expect(page.locator(".letter-tile")).toHaveCount(4);

  await page.locator(".brand").click();
  await openSpecificLevel(page, 41);
  await expect(page.locator(".letter-tile")).toHaveCount(5);
});

test("shuffle moves complete letter tiles around the wheel", async ({ page }) => {
  await page.goto("/");
  await openCampaign(page);
  const tiles = page.locator(".wheel-wrap .letter-tile");
  const before = await tiles.evaluateAll((items) => items.map((item) => [item.getAttribute("data-tile-id"), getComputedStyle(item).left, getComputedStyle(item).top]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))));
  await page.getByRole("button", { name: "Shuffle letters" }).click();
  await expect.poll(async () => tiles.evaluateAll((items) => items.map((item) => [item.getAttribute("data-tile-id"), getComputedStyle(item).left, getComputedStyle(item).top]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))))).not.toEqual(before);
  const transition = await tiles.first().evaluate((item) => getComputedStyle(item).transitionProperty);
  expect(transition).toContain("left");
  expect(transition).toContain("top");
});

test("shows board guidance only when its info icon is tapped", async ({ page }) => {
  await page.goto("/");
  await openCampaign(page);
  const details = page.getByText(/Find every connected word\. Extra valid words earn bonus points/);
  await expect(details).toHaveCount(0);
  const info = page.getByRole("button", { name: "Game information" });
  await info.click();
  await expect(details).toBeVisible();
  await info.click();
  await expect(details).toHaveCount(0);
});

test("letter-wheel drag submits a word and updates live feedback", async ({ page }) => {
  await page.goto("/");
  await openCampaign(page);
  const wheel = page.locator(".wheel-wrap");
  const tiles = wheel.locator(".letter-tile");
  const first = await tiles.nth(0).boundingBox();
  const second = await tiles.nth(1).boundingBox();
  const third = await tiles.nth(2).boundingBox();
  if (!first || !second || !third) throw new Error("Expected three visible letter tiles");
  await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2);
  await page.mouse.down();
  await expect(page.locator(".word-preview strong")).not.toHaveText(" ");
  await page.mouse.move(second.x + second.width / 2, second.y + second.height / 2, { steps: 4 });
  await page.mouse.move(third.x + third.width / 2, third.y + third.height / 2, { steps: 4 });
  await expect(page.locator(".word-preview strong")).not.toHaveText(" ");
  await page.mouse.up();
  await expect(page.locator(".feedback")).not.toHaveText("Drag through the letters to discover a word.");
});



test("lets the player backtrack before release and does not score mid-drag", async ({ page }) => {
  await page.goto("/");
  await openCampaign(page);
  const tiles = page.locator(".wheel-wrap .letter-tile");
  await page.locator(".brand").click();
  await openSpecificLevel(page, 21);
  const boxes = await Promise.all([0,1,2,3].map((index) => tiles.nth(index).boundingBox()));
  if (boxes.some((box) => !box)) throw new Error("Expected four visible letter tiles on level 21");
  const centers = boxes.map((box) => ({ x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 }));
  await page.mouse.move(centers[0].x, centers[0].y);
  await page.mouse.down();
  await page.mouse.move(centers[1].x, centers[1].y, { steps: 3 });
  await page.mouse.move(centers[2].x, centers[2].y, { steps: 3 });
  await page.mouse.move(centers[1].x, centers[1].y, { steps: 3 });
  await expect(page.locator(".letter-tile.active")).toHaveCount(2);
  await page.mouse.move(centers[3].x, centers[3].y, { steps: 3 });
  await expect(page.locator(".letter-tile.active")).toHaveCount(3);
  await expect(page.locator(".score")).toContainText("0");
  await page.mouse.up();
  await expect(page.locator(".feedback")).not.toHaveText("Keep connecting letters. Release to submit.");
});

test("keeps the wheel drag interaction usable at a narrow Android-sized viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await openCampaign(page);
  const wheel = page.locator(".wheel-wrap");
  await expect(wheel).toBeVisible();
  const tiles = wheel.locator(".letter-tile");
  const first = await tiles.nth(0).boundingBox();
  const second = await tiles.nth(1).boundingBox();
  const third = await tiles.nth(2).boundingBox();
  if (!first || !second || !third) throw new Error("Expected visible wheel tiles on a phone viewport");
  await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2);
  await page.mouse.down();
  await page.mouse.move(second.x + second.width / 2, second.y + second.height / 2, { steps: 5 });
  await page.mouse.move(third.x + third.width / 2, third.y + third.height / 2, { steps: 5 });
  await expect(page.locator(".word-preview strong")).not.toHaveText(" ");
  await page.mouse.up();
  await expect(page.locator(".feedback")).not.toHaveText("Drag through the letters to discover a word.");
});


test("opens every solo mode with a valid required-word set", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await openCampaign(page);
  await expect(page.locator(".progress-copy strong")).toHaveText(/^0\/\d+$/);

  await page.locator(".brand").click();
  await openModes(page);
  await page.getByRole("button", { name: /solo/i }).click();
  await page.getByRole("button", { name: /level 1, current campaign level/i }).click();
  await expect(page.locator(".progress-copy strong")).toHaveText(/^0\/[2-7]$/);

  await page.locator(".brand").click();
  await page.getByRole("button", { name: /daily/i }).click();
  await page.getByRole("button", { name: /^play$/i }).click();
  await expect(page.locator(".progress-copy strong")).toContainText(/3|4|5|6|7/);
});


test("campaign chapter one uses exactly three tiles and dynamic required-answer counts", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("word-connect-save-v1", JSON.stringify({
      campaignLevel: 4,
      stars: 3,
      totalScore: 120,
      completedDaily: [],
      endlessBest: 0,
    }));
  });
  await page.goto("/");
  await openCampaign(page);
  await expect(page.locator(".game-layout")).toHaveAttribute("aria-label", /MARKET.*BEGINNER/);
  await expect(page.locator(".letter-tile")).toHaveCount(3);
  await expect(page.locator(".progress-copy strong")).toHaveText(/^0\/\d+$/);
});


test("supports touch-pointer drags across adjacent wheel tiles", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await openCampaign(page);
  const tiles = page.locator(".wheel-wrap .letter-tile");
  const first = await tiles.nth(0).boundingBox();
  const second = await tiles.nth(1).boundingBox();
  const third = await tiles.nth(2).boundingBox();
  if (!first || !second || !third) throw new Error("Expected visible letter tiles for touch simulation");

  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
  const center = (box: { x: number; y: number; width: number; height: number }) => ({
    x: box.x + box.width / 2,
    y: box.y + box.height / 2,
  });
  await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...center(first), id: 1 }] });
  await expect(page.locator(".word-preview strong")).not.toHaveText(" ");
  await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...center(second), id: 1 }] });
  await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...center(third), id: 1 }] });
  await expect(page.locator(".word-preview strong")).not.toHaveText(" ");
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(page.locator(".feedback")).not.toHaveText("Drag through the letters to discover a word.");
  await session.detach();
});


test("ignores a second finger while the first finger controls the letter wheel", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await openCampaign(page);
  const tiles = page.locator(".wheel-wrap .letter-tile");
  const boxes = await Promise.all([0, 1, 2].map((index) => tiles.nth(index).boundingBox()));
  if (boxes.some((box) => !box)) throw new Error("Expected three visible letter tiles");
  const points = boxes.map((box) => ({
    x: box!.x + box!.width / 2,
    y: box!.y + box!.height / 2,
  }));
  const letters = await tiles.evaluateAll((nodes) => nodes.slice(0, 3).map((node) => (node.textContent ?? "").trim()));
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 2 });

  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ ...points[0], id: 1 }],
  });
  await expect(page.locator(".word-preview strong")).toHaveText(letters[0]);

  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ ...points[0], id: 1 }, { ...points[1], id: 2 }],
  });
  await session.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ ...points[0], id: 1 }, { ...points[2], id: 2 }],
  });
  await expect(page.locator(".word-preview strong")).toHaveText(letters[0]);

  await session.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ ...points[1], id: 1 }, { ...points[2], id: 2 }],
  });
  await expect(page.locator(".word-preview strong")).toHaveText(letters[0] + letters[1]);

  await session.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [{ ...points[2], id: 2 }],
  });
  await expect(page.locator(".word-preview strong")).toHaveText(letters[0] + letters[1]);
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await session.detach();
});


test("keeps the complete game arena inside a phone viewport without scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await openCampaign(page);
  await expect(page.locator(".crossword-board")).toBeVisible();
  await expect(page.locator(".wheel-wrap")).toBeVisible();
  const dimensions = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    height: document.documentElement.scrollHeight,
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
  }));
  expect(dimensions.width).toBeLessThanOrEqual(dimensions.viewportWidth);
  expect(dimensions.height).toBeLessThanOrEqual(dimensions.viewportHeight);
});


test("keeps computer and friend modes unavailable until their full gameplay loops are ready", async ({ page }) => {
  await page.goto("/");
  await openModes(page);

  const computer = page.getByRole("button", { name: /play with computer, coming soon/i });
  await expect(computer).toBeVisible();
  await expect(computer).toBeDisabled();
  await expect(computer.locator(".soon-ribbon")).toHaveText("COMING SOON");
  await expect(computer).toContainText("Turn-based opponent in development");

  const friend = page.getByRole("button", { name: /play with friend, coming soon/i });
  await expect(friend).toBeVisible();
  await expect(friend).toBeDisabled();
});


test("timer mode reaches the time-up state and offers retry and exit", async ({ page }) => {
  // Accelerate only one-second intervals so the 45–105 second game clock can be tested quickly.
  await page.addInitScript(() => {
    const nativeSetInterval = window.setInterval.bind(window);
    window.setInterval = ((handler: TimerHandler, timeout?: number, ...args: unknown[]) =>
      nativeSetInterval(handler, timeout === 1000 ? 5 : timeout, ...args)) as typeof window.setInterval;
  });
  await page.goto("/");
  await openModes(page);
  await page.getByRole("button", { name: /^timer/i }).click();
  await expect(page.locator(".top-pill")).toContainText("TIMER");
  await expect(page.locator(".timer-chip")).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("TIME'S UP", { timeout: 10000 });
  await expect(page.getByRole("button", { name: "TRY AGAIN" })).toBeVisible();
  await expect(page.getByRole("button", { name: "BACK TO MODES" })).toBeVisible();
  await page.getByRole("button", { name: "BACK TO MODES" }).click();
  await expect(page.locator(".home-shell")).toBeVisible();
});

test("Friend coming-soon ribbon remains visible and contained on a narrow phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  await openModes(page);
  const friend = page.getByRole("button", { name: "Play with Friend, coming soon" });
  await expect(friend).toBeVisible();
  await expect(friend).toBeDisabled();
  const ribbon = friend.locator(".soon-ribbon");
  await expect(ribbon).toHaveText("COMING SOON");
  await expect(ribbon).toBeVisible();
  const [cardBox, ribbonBox] = await Promise.all([friend.boundingBox(), ribbon.boundingBox()]);
  if (!cardBox || !ribbonBox) throw new Error("Friend card and ribbon must have measurable phone-viewport bounds");
  expect(ribbonBox.x + ribbonBox.width).toBeGreaterThan(cardBox.x);
  expect(ribbonBox.x).toBeLessThan(cardBox.x + cardBox.width);
  const dimensions = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    viewportWidth: window.innerWidth,
  }));
  expect(dimensions.width).toBeLessThanOrEqual(dimensions.viewportWidth);
});


test("timer completion shows Done and returns to the home screen", async ({ page }) => {
  // Keep the timer alive while the browser test submits the curated required words.
  await page.addInitScript(() => {
    const nativeSetInterval = window.setInterval.bind(window);
    window.setInterval = ((handler: TimerHandler, timeout?: number, ...args: unknown[]) =>
      nativeSetInterval(handler, timeout === 1000 ? 60000 : timeout, ...args)) as typeof window.setInterval;
  });
  await page.goto("/");
  await openModes(page);
  await page.getByRole("button", { name: /^timer/i }).click();
  await expect(page.locator(".timer-chip")).toBeVisible();

));
  }

  await expect(page.locator(".complete-banner")).toBeVisible({ timeout: 10000 });
  await expect(page.getByRole("button", { name: /^done/i })).toBeVisible();
  await page.getByRole("button", { name: /^done/i }).click();
  await expect(page.locator(".home-shell")).toBeVisible();
});


test("long crossword layouts fit the arena without horizontal or vertical scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  await openCampaign(page);
  const metrics = await page.locator(".crossword-stage").evaluate((stage) => {
    const board = stage.querySelector(".crossword-board");
    return {
      stageClientWidth: stage.clientWidth,
      stageScrollWidth: stage.scrollWidth,
      boardClientWidth: board?.clientWidth ?? 0,
      boardScrollWidth: board?.scrollWidth ?? 0,
      documentWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth,
      documentHeight: document.documentElement.scrollHeight,
      viewportHeight: window.innerHeight,
    };
  });
  expect(metrics.boardClientWidth).toBeGreaterThan(0);
  expect(metrics.boardScrollWidth).toBeLessThanOrEqual(metrics.boardClientWidth);
  expect(metrics.stageScrollWidth).toBeLessThanOrEqual(metrics.stageClientWidth);
  expect(metrics.documentWidth).toBeLessThanOrEqual(metrics.viewportWidth);
  expect(metrics.documentHeight).toBeLessThanOrEqual(metrics.viewportHeight);
});


test("presents each planet as a scrollable journey instead of a compressed 20-node grid", async ({ page }) => {
  await page.goto("/");
  await openModes(page);
  await page.getByRole("button", { name: /solo/i }).click();

  const route = page.getByRole("region", { name: "Scroll through the planetary level route" });
  await expect(route).toBeVisible();
  await expect(route.locator(".level-node")).toHaveCount(20);
  await expect(route.locator('[data-level="1"] .level-node')).toBeInViewport();

  const dimensions = await route.evaluate((element) => ({
    scrollHeight: element.scrollHeight,
    clientHeight: element.clientHeight,
  }));
  expect(dimensions.scrollHeight).toBeGreaterThan(dimensions.clientHeight);

  const visibleNodes = await route.locator(".level-node").evaluateAll((nodes) => {
    const container = nodes[0]?.closest(".level-map-scroll");
    if (!container) throw new Error("Scrollable planet route is missing");
    const bounds = container.getBoundingClientRect();
    return nodes.filter((node) => {
      const rect = node.getBoundingClientRect();
      return rect.bottom > bounds.top && rect.top < bounds.bottom;
    }).length;
  });
  expect(visibleNodes).toBeLessThan(20);

  await route.evaluate((element) => { element.scrollTop = element.scrollHeight; });
  await expect(route.locator('[data-level="20"] .level-node')).toBeInViewport();
});
