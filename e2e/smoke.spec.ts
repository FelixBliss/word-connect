import { chromium, devices, expect, test } from "@playwright/test";


// The animated splash runs before the home screen becomes interactive.
async function waitForHome(page: import("@playwright/test").Page) {
  await expect(page.locator(".home-shell")).toBeVisible({ timeout: 12000 });
}

async function openModes(page: import("@playwright/test").Page) {
  await waitForHome(page);
  const backToModes = page.getByRole("button", { name: /back to modes/i });
  if (await backToModes.isVisible().catch(() => false)) {
    await backToModes.click();
  } else {
    await page.getByRole("button", { name: /play game/i }).click();
  }
  await expect(page.getByRole("heading", { name: /choose your mode/i })).toBeVisible();
}

async function openCampaign(page: import("@playwright/test").Page) {
  await openModes(page);
  await page.getByRole("button", { name: /solo/i }).click();
  // The saved campaign may be beyond level 1; select the currently unlocked level.
  await page.getByRole("button", { name: /^Level \d+, current campaign level$/i }).click();
}

async function seedCampaignLevel(page: import("@playwright/test").Page, level: number) {
  // Seed before React mounts. A pagehide handler persists the old in-memory
  // save during reload, so writing immediately before reload can be overwritten.
  await page.addInitScript((targetLevel) => {
    const key = "word-connect-save-v1";
    const saved = JSON.parse(localStorage.getItem(key) ?? "{}");
    // This test controls campaign progression; do not let a prior interrupted
    // session auto-launch the arena before the level map assertions run.
    localStorage.removeItem("word-connect-interrupted-game-v1");
    localStorage.setItem(key, JSON.stringify({ ...saved, campaignLevel: Math.max(Number(saved.campaignLevel) || 1, targetLevel) }));
  }, level);
  await page.reload();
}

async function openSpecificLevel(page: import("@playwright/test").Page, level: number) {
  await seedCampaignLevel(page, level);
  await openModes(page);
  await page.getByRole("button", { name: /solo/i }).click();
  await page.getByRole("button", { name: new RegExp("^Level " + level + ",", "i") }).click();
}


test("plays the animated Connect splash before opening the home screen", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".connect-splash")).toBeVisible();
  await expect(page.locator(".splash-letter")).toHaveCount(7);
  await expect(page.locator(".splash-ring-value")).toBeVisible();
  await expect(page.locator(".splash-hand")).toBeVisible();
  await expect(page.locator(".splash-center")).toContainText("C", { timeout: 4000 });
  await expect(page.locator(".home-shell")).toBeVisible({ timeout: 9000 });
  await expect(page.locator(".connect-splash")).toHaveCount(0);
});

test("opens the Store and claims the first daily login reward once", async ({ page }) => {
  await page.goto("/");
  await waitForHome(page);
  await expect(page.locator(".home-coin-counter")).toContainText("50");
  await page.getByRole("button", { name: /open store/i }).click();
  await expect(page.getByRole("heading", { name: "Store" })).toBeVisible();
  await expect(page.locator(".store-wallet")).toContainText("50");
  await page.getByRole("button", { name: "COLLECT" }).click();
  await expect(page.locator(".store-wallet")).toContainText("70");
  await expect(page.getByRole("button", { name: "COLLECTED" })).toBeDisabled();
  await page.getByRole("button", { name: "Back to home" }).click();
  await expect(page.locator(".home-shell")).toBeVisible();
  await page.reload();
  await waitForHome(page);
  await page.getByRole("button", { name: /open store/i }).click();
  await expect(page.locator(".store-wallet")).toContainText("70");
  await expect(page.getByRole("button", { name: "COLLECTED" })).toBeDisabled();
});

test("purchases stars and a booster, then preserves inventory after reload", async ({ page }) => {
  test.setTimeout(90000);
  await page.addInitScript(() => {
    if (!localStorage.getItem("word-connect-economy-v1")) {
      localStorage.setItem("word-connect-economy-v1", JSON.stringify({
        coins: 20000,
        firstLaunchGrantClaimed: true,
        spendableStars: 0,
        boosterInventory: {},
        ownedCosmetics: [],
        claimedRewardIds: [],
        loginClaimedDates: [],
      }));
    }
  });

  await test.step("Seeded wallet opens the Store", async () => {
    await page.goto("/");
    await waitForHome(page);
    await page.getByRole("button", { name: /open store/i }).click();
    await expect(page.locator(".store-wallet")).toContainText("20,000");
  });

  await test.step("Buy a star and a booster", async () => {
    await page.getByRole("button", { name: /1,000/i }).click();
    await expect(page.locator(".store-wallet")).toContainText("19,000");
    await expect(page.locator(".store-wallet")).toContainText("1");
    await page.getByRole("button", { name: /10,000/i }).click();
    await expect(page.locator(".store-wallet")).toContainText("9,000");
    await expect(page.locator(".store-stock")).toContainText("1");
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("word-connect-economy-v1") ?? "{}").coins)).toBe(9000);
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("word-connect-economy-v1") ?? "{}").boosterInventory?.["automatic-required-answer"])).toBe(1);
  });

  await test.step("Reload preserves wallet and booster inventory", async () => {
    await page.reload();
    await waitForHome(page);
    await page.getByRole("button", { name: /open store/i }).click();
    await expect(page.locator(".store-wallet")).toContainText("9,000");
    await expect(page.locator(".store-stock")).toContainText("1");
  });

  await test.step("Purchased booster reveals a required campaign word", async () => {
    await page.getByRole("button", { name: "Back to home" }).click();
    await openCampaign(page);
    const reveal = page.getByRole("button", { name: /automatic word reveal\. 1 available/i });
    await expect(reveal).toBeEnabled();
    await reveal.click();
    await expect(page.locator(".discovered-word-list")).not.toBeEmpty();
  });

  await test.step("Booster use is persisted and inventory reaches zero", async () => {
    // Exit the arena to the campaign map, then return through mode selection to home.
    await page.getByRole("button", { name: "Back to home" }).click();
    await expect(page.getByRole("heading", { name: "Choose your planet" })).toBeVisible();
    await page.getByRole("button", { name: "Back to modes" }).click();
    await expect(page.getByRole("heading", { name: "Choose your mode" })).toBeVisible();
    await page.getByRole("button", { name: "Back to home" }).click();
    await expect(page.locator(".home-shell")).toBeVisible();
    await page.getByRole("button", { name: /open store/i }).click();
    await expect(page.locator(".store-stock")).toContainText("0");
  });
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
  await expect(page.locator(".crossword-cell").first()).toBeVisible();
  await expect(page.locator(".letter-tile")).toHaveCount(3);
});


test("Play Game opens mode selection and Found Words opens the word collection", async ({ page }) => {
  await page.goto("/");
  await openModes(page);
  await page.getByRole("button", { name: /back to home/i }).click();
  await page.getByRole("button", { name: /found words/i }).click();
  await expect(page.getByRole("heading", { name: /found words/i })).toBeVisible();
});


test("opens representative levels from all three early chapters for testing", async ({ page }) => {
  await page.goto("/");
  await seedCampaignLevel(page, 20);
  await openModes(page);
  await page.getByRole("button", { name: /solo/i }).click();
  await expect(page.locator(".level-node")).toHaveCount(80);
  await page.getByRole("button", { name: /^Level 20,/i }).click();
  await expect(page.locator(".letter-tile")).toHaveCount(4);

  await page.getByRole("button", { name: /back to home/i }).click();
  await openSpecificLevel(page, 24);
  await expect(page.locator(".wheel-wrap .letter-tile")).toHaveCount(4);

  await page.getByRole("button", { name: /back to home/i }).click();
  await openSpecificLevel(page, 41);
  await expect(page.locator(".letter-tile")).toHaveCount(5);
});

test("arena settings keep sound effects and show developer and Play Store information without music", async ({ page }) => {
  await page.goto("/");
  await openCampaign(page);
  await expect(page.getByRole("button", { name: "Game information" })).toHaveCount(0);
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(page.locator(".home-modal")).toBeVisible();
  await expect(page.getByText("Sound effects")).toBeVisible();
  await expect(page.getByText("Music")).toHaveCount(0);
  await expect(page.getByText("About the developer")).toBeVisible();
  await expect(page.getByText(/BLISS INNOVATION/)).toBeVisible();
  await expect(page.getByText("Rate this app")).toBeVisible();
  await expect(page.getByText("COMING SOON")).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.locator(".home-modal")).toHaveCount(0);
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
  await openSpecificLevel(page, 61);
  const tiles = page.locator(".wheel-wrap .letter-tile");
  await page.getByRole("button", { name: /back to home/i }).click();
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
  await expect(page.locator(".progress-copy strong")).toContainText("0");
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


test("opens a campaign solo level with a valid required-word set", async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await openCampaign(page);
  await expect(page.locator(".progress-copy strong")).toHaveText(/^0\/\d+$/);

  await page.getByRole("button", { name: /back to home/i }).click();
  await openModes(page);
  await page.getByRole("button", { name: /solo/i }).click();
  await page.getByRole("button", { name: /level 1, current campaign level/i }).click();
  await expect(page.locator(".progress-copy strong")).toHaveText(/^0\/[2-7]$/);
});

test("opens the daily challenge with a valid required-word set", async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await waitForHome(page);
  await page.getByRole("button", { name: /daily/i }).click();
  await page.getByRole("button", { name: /^play$/i }).click();
  await expect(page.locator(".progress-copy strong")).toContainText(/2|3|4|5|6|7|8|10/);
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


test("shuffle gathers letters at the wheel centre before scattering them to new positions", async ({ page }) => {
  await page.goto("/");
  await openCampaign(page);
  const tiles = page.locator(".wheel-wrap .letter-tile");
  const before = await tiles.evaluateAll((items) => items.map((item) => item.getAttribute("data-tile-id")));
  await page.getByRole("button", { name: "Shuffle letters" }).click();
  await expect(page.locator(".wheel-wrap.gather")).toBeVisible();
  await expect(page.locator(".wheel-wrap.scatter")).toBeVisible();
  await expect.poll(() => tiles.evaluateAll((items) => items.map((item) => item.getAttribute("data-tile-id")))).not.toEqual(before);
  const after = await tiles.evaluateAll((items) => items.map((item) => item.getAttribute("data-tile-id")));
  expect([...after].sort()).toEqual([...before].sort());
  await expect(page.locator(".wheel-wrap.is-shuffling")).toHaveCount(0);
});

test("hint reveals one answer-board letter instead of displaying a clue", async ({ page }) => {
  await page.goto("/");
  await openCampaign(page);
  await page.getByRole("button", { name: "Hint" }).click();
  await expect(page.locator(".crossword-cell.hint-revealed")).toHaveCount(1);
  await expect(page.locator(".hint-message")).toHaveCount(0);
});

test("bonus counter opens the list of bonus words found in this game", async ({ page }) => {
  await page.goto("/");
  await openCampaign(page);
  await page.getByRole("button", { name: /Show 0 bonus words found/ }).click();
  await expect(page.getByRole("dialog", { name: "Bonus words found" })).toBeVisible();
  await expect(page.getByText("No bonus words discovered yet.")).toBeVisible();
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


test("keeps answer tiles full-size and wheel letters unique on a narrow phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/");
  await openCampaign(page);
  await expect(page.locator(".crossword-board")).toBeVisible();
  await expect(page.locator(".wheel-wrap")).toBeVisible();
  const cell = await page.locator(".crossword-cell").first().boundingBox();
  if (!cell) throw new Error("Expected a visible crossword tile");
  expect(cell.width).toBeCloseTo(44, 0);
  expect(cell.height).toBeCloseTo(44, 0);
  const letters = await page.locator(".wheel-wrap .letter-tile").allTextContents();
  expect(new Set(letters.map((letter) => letter.trim())).size).toBe(letters.length);
  const gem = await page.locator(".wheel-wrap .letter-tile").first().boundingBox();
  if (!gem) throw new Error("Expected a visible wheel letter tile");
  expect(gem.width).toBeGreaterThanOrEqual(54);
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


test("alternates one answer per turn in computer battle while friend mode stays unavailable", async ({ page }) => {
  test.setTimeout(45000);
  // Easy computer matches use Mercury (levels 1–20). Keep this test in the
  // three-answer portion so a single computer answer cannot finish the match.
  await page.addInitScript(() => {
    const nativeRandom = Math.random.bind(Math);
    Math.random = () => 0.5 + nativeRandom() * 0.49;
  });
  await page.goto("/");
  await openModes(page);

  const computer = page.getByRole("button", { name: /play with computer/i });
  await expect(computer).toBeVisible();
  await expect(computer).toBeEnabled();
  await computer.click();

  await expect(page.getByRole("heading", { name: "Choose settings" })).toBeVisible();
  const difficultyChoices = page.getByRole("radio", { name: /^(easy|medium|hard)/i });
  await expect(difficultyChoices).toHaveCount(3);
  await expect(page.getByRole("radio", { name: /^easy/i })).toHaveAttribute("aria-checked", "true");
  const computerTimers = page.getByRole("radiogroup", { name: "Turn length" }).getByRole("radio");
  await expect(computerTimers).toHaveCount(2);
  await expect(computerTimers.nth(0)).toContainText("10s");
  await expect(computerTimers.nth(0)).toHaveAttribute("aria-checked", "true");
  await expect(computerTimers.nth(1)).toContainText("15s");

  await page.getByRole("button", { name: "START MATCH" }).click();

  await expect(page.locator(".arena-title")).toContainText("VS COMPUTER");
  await expect(page.locator(".battle-connection")).toBeVisible();
  await expect(page.locator(".battle-connection")).toContainText("GETTING READY");
  await expect(page.locator(".battle-connection")).toContainText("Preparing match");
  await expect(page.locator(".battle-connection")).toHaveCount(0, { timeout: 5000 });
  await expect(page.locator(".game-layout")).toHaveAttribute("data-campaign-level", /^(?:[1-9]|[1-7]\d|80)$/);
  await expect(page.locator(".battle-turn")).toContainText("YOUR TURN");
  await expect(page.locator(".battle-turn")).toContainText("10s");

  // Regression: pointer handlers are installed before the connection overlay closes;
  // they must read live readiness state rather than retaining the initial false value.
  const playerTiles = page.locator(".wheel-wrap .letter-tile");
  const playerBoxes = await Promise.all([0, 1, 2].map((index) => playerTiles.nth(index).boundingBox()));
  if (playerBoxes.some((box) => !box)) throw new Error("Expected visible computer-battle letter tiles");
  const playerCenters = playerBoxes.map((box) => ({ x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 }));
  await page.mouse.move(playerCenters[0].x, playerCenters[0].y);
  await page.mouse.down();
  await page.mouse.move(playerCenters[1].x, playerCenters[1].y, { steps: 4 });
  await page.mouse.move(playerCenters[2].x, playerCenters[2].y, { steps: 4 });
  await expect(page.locator(".letter-tile.active")).toHaveCount(3);
  await page.mouse.up();
  await expect(page.locator(".letter-tile.active")).toHaveCount(0);

  // Let the player's turn expire. The computer gets one turn, then control returns to the player.
  await expect(page.locator(".battle-turn")).toContainText("COMPUTER", { timeout: 15000 });
  await expect(page.locator(".battle-thinking")).toBeVisible();
  // The computer must visibly trace actual wheel tiles before its single answer is scored.
  await expect(page.locator(".letter-tile.computer-tracing").first()).toBeVisible({ timeout: 15000 });
  await expect(page.locator(".wheel-connect-path polyline")).toHaveAttribute("points", /,/);
  await expect(page.locator(".battle-turn")).toContainText("YOUR TURN", { timeout: 15000 });
  await expect(page.locator(".battle-turn")).toContainText("10s");
  await expect(page.getByRole("alert").filter({ hasText: "MATCH COMPLETE" })).toHaveCount(0);

});


test("Timer reuses the exact same campaign question as Solo", async ({ page }) => {
  await page.goto("/");
  await seedCampaignLevel(page, 21);
  await openModes(page);
  await page.getByRole("button", { name: /solo/i }).click();
  await page.getByRole("button", { name: /^Level 21,/i }).click();
  const soloPuzzleId = await page.locator(".game-layout").getAttribute("data-puzzle-id");
  expect(soloPuzzleId).toBe("campaign-21");

  await page.locator(".back-home").click();
  await page.getByRole("button", { name: "Back to modes" }).click();
  await page.getByRole("button", { name: /^Timer/i }).click();
  await page.getByRole("button", { name: /^Level 21,/i }).click();
  await expect(page.locator(".arena-title")).toContainText("TIMER");
  await expect(page.locator(".game-layout")).toHaveAttribute("data-puzzle-id", soloPuzzleId!);
});

test("Mercury level 20 uses the same four-tile, four-answer puzzle in Solo and Timer", async ({ page }) => {
  await page.goto("/");
  await openSpecificLevel(page, 20);
  const soloPuzzleId = await page.locator(".game-layout").getAttribute("data-puzzle-id");
  const soloLetters = await page.locator(".wheel-wrap .letter-tile").allTextContents();
  await expect(page.locator(".progress-copy strong")).toHaveText("0/4");
  expect(soloPuzzleId).toBe("campaign-20");
  expect(soloLetters).toHaveLength(4);
  await page.getByRole("button", { name: /back to home/i }).click();
  await openModes(page);
  await page.getByRole("button", { name: /^Timer/i }).click();
  await page.getByRole("button", { name: /^Level 20,/i }).click();
  await expect(page.locator(".game-layout")).toHaveAttribute("data-puzzle-id", soloPuzzleId!);
  await expect(page.locator(".wheel-wrap .letter-tile")).toHaveCount(4);
  await expect(page.locator(".progress-copy strong")).toHaveText("0/4");
  expect(await page.locator(".wheel-wrap .letter-tile").allTextContents()).toEqual(soloLetters);
  await expect(page.locator(".timer-chip")).toHaveAttribute("aria-label", "Time left 1:00");
});

test("campaign Game Over charges coin recovery once and keeps rewarded ads Android-only", async ({ page }) => {
  test.setTimeout(90000);
  await page.addInitScript(() => {
    localStorage.setItem("word-connect-economy-v1", JSON.stringify({
      coins: 5000,
      firstLaunchGrantClaimed: true,
      spendableStars: 0,
      boosterInventory: {},
      ownedCosmetics: [],
      claimedRewardIds: [],
      loginClaimedDates: [],
    }));
  });
  await page.goto("/");
  await openSpecificLevel(page, 61);
  const tiles = page.locator(".wheel-wrap .letter-tile");
  const count = await tiles.count();
  const points = await Promise.all(Array.from({ length: count }, async (_, index) => {
    const box = await tiles.nth(index).boundingBox();
    if (!box) throw new Error("Expected visible campaign wheel tile");
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  }));
  const candidates: number[][] = [];
  const permute = (prefix: number[], remaining: number[]) => {
    if (prefix.length === 3) { candidates.push(prefix); return; }
    remaining.forEach((value, index) => permute([...prefix, value], remaining.filter((_, i) => i !== index)));
  };
  permute([], points.map((_, index) => index));
  let invalidPath: number[] | null = null;
  const submit = async (path: number[]) => {
    await page.mouse.move(points[path[0]].x, points[path[0]].y);
    await page.mouse.down();
    for (const index of path.slice(1)) await page.mouse.move(points[index].x, points[index].y, { steps: 3 });
    await page.mouse.up();
    await page.waitForTimeout(120);
    await expect(page.locator(".feedback")).not.toHaveText("Keep connecting letters. Release to submit.");
  };
  for (const candidate of candidates) {
    await submit(candidate);
    if ((await page.locator(".feedback").innerText()).includes("not in this puzzle's vocabulary")) {
      invalidPath = candidate;
      break;
    }
  }
  if (!invalidPath) throw new Error("Expected at least one invalid three-letter path in the campaign puzzle.");

  const repeatUntilGameOver = async () => {
    for (let attempt = 0; attempt < 2; attempt++) {
      await submit(invalidPath!);
      if (await page.getByRole("alertdialog", { name: "Game over" }).isVisible().catch(() => false)) return;
    }
    throw new Error("Planet mistake limit did not trigger Game Over.");
  };
  await repeatUntilGameOver();
  const gameOver = page.getByRole("alertdialog", { name: "Game over" });
  await expect(gameOver).toContainText("all 2 mistakes");
  await expect(gameOver.getByRole("button", { name: "RECOVER · 250 COINS" })).toBeEnabled();
  await gameOver.getByRole("button", { name: "WATCH REWARD AD" }).click();
  const recoveryAd = page.getByRole("dialog", { name: "Watch an ad to continue?" });
  await expect(recoveryAd).toBeVisible();
  await expect(recoveryAd).toContainText("Rewarded ads are available in the Android app.");
  await expect(recoveryAd.getByRole("button", { name: "ANDROID APP ONLY" })).toBeDisabled();
  await recoveryAd.getByRole("button", { name: "CANCEL" }).click();
  await expect(recoveryAd).toHaveCount(0);
  await expect(gameOver).toBeVisible();
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem("word-connect-economy-v1") ?? "{}").coins);
  await gameOver.getByRole("button", { name: "RECOVER · 250 COINS" }).click();
  await expect(gameOver).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("word-connect-economy-v1") ?? "{}").coins)).toBe(before - 250);
  await expect(page.locator(".progress-card")).toBeVisible();

  await repeatUntilGameOver();
  await expect(gameOver).toContainText("already used your recovery");
  await expect(gameOver.getByRole("button", { name: /RECOVER/ })).toHaveCount(0);
  await expect(gameOver.getByRole("button", { name: "WATCH REWARD AD" })).toHaveCount(0);

  // A replay is a new run and restores its one-time recovery allowance.
  await gameOver.getByRole("button", { name: "REPLAY LEVEL" }).click();
  await expect(gameOver).toHaveCount(0);
  const beforeReplayMistake = await page.evaluate(() => JSON.parse(localStorage.getItem("word-connect-economy-v1") ?? "{}").coins);
  await submit(invalidPath!);
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("word-connect-economy-v1") ?? "{}").coins)).toBe(beforeReplayMistake);
  await repeatUntilGameOver();
  const beforeAd = await page.evaluate(() => JSON.parse(localStorage.getItem("word-connect-economy-v1") ?? "{}").coins);
  await gameOver.getByRole("button", { name: "WATCH REWARD AD" }).click();
  const replayAd = page.getByRole("dialog", { name: "Watch an ad to continue?" });
  await expect(replayAd).toBeVisible();
  await replayAd.getByRole("button", { name: "CANCEL" }).click();
  await expect(gameOver).toBeVisible();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("word-connect-economy-v1") ?? "{}").coins)).toBe(beforeAd);
});

test("timer mode reaches the time-up state and offers retry and exit", async ({ page }) => {
  // Accelerate the first run, then pause the clock to verify retry restores the full budget.
  await page.addInitScript(() => {
    localStorage.setItem("word-connect-economy-v1", JSON.stringify({
      version: 1, coins: 300, firstLaunchGrantClaimed: true,
    }));
    const nativeNow = window.performance.now.bind(window.performance);
    let accelerated = true;
    let realOrigin = nativeNow();
    let clockOrigin = realOrigin;
    const clockNow = () => clockOrigin + (nativeNow() - realOrigin) * (accelerated ? 120 : 1);
    Object.defineProperty(window.performance, "now", { configurable: true, value: clockNow });
    Object.assign(window, {
      setTimerAcceleration: (enabled: boolean) => {
        clockOrigin = clockNow();
        realOrigin = nativeNow();
        accelerated = enabled;
      },
    });
  });
  // Keep the splash deterministic; the test accelerates only the in-game clock.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await seedCampaignLevel(page, 21);
  await openModes(page);
  await page.getByRole("button", { name: /^timer/i }).click();
  await expect(page.locator("#levels-title")).toHaveText("Choose your planet");
  await page.getByRole("button", { name: /^Level 21,/i }).click();
  await expect(page.locator(".arena-title")).toContainText("TIMER");
  await expect(page.locator(".wheel-wrap .letter-tile")).toHaveCount(4);
  await expect(page.locator(".timer-chip")).toBeVisible();
  const timeoutDialog = page.getByRole("alertdialog", { name: "Time expired" });
  await expect(timeoutDialog).toContainText("TIME'S UP", { timeout: 10000 });
  await expect(timeoutDialog).toContainText("Replay this level to try again.");
  await expect(page.getByRole("button", { name: /RECOVER/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "TRY AGAIN" })).toBeVisible();
  await expect(page.getByRole("button", { name: "BACK TO LEVELS" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("word-connect-economy-v1") ?? "{}").coins)).toBe(300);
  await page.evaluate(() => (window as Window & { setTimerAcceleration: (enabled: boolean) => void }).setTimerAcceleration(false));
  await page.getByRole("button", { name: "TRY AGAIN" }).click();
  await expect(page.locator(".timer-chip")).toHaveAttribute("aria-label", "Time left 0:45");
  await expect(page.getByRole("button", { name: "TRY AGAIN" })).toHaveCount(0);
  await page.getByRole("button", { name: "Back to home" }).click();
  await expect(page.locator("#levels-title")).toHaveText("Choose your planet");
  await expect(page.locator(".level-node")).toHaveCount(80);
});

test("Play with Friend uses one shared timer choice for both players on a narrow phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  await openModes(page);
  const friend = page.getByRole("button", { name: /^Play with Friend/ });
  await expect(friend).toBeVisible();
  await expect(friend).toBeEnabled();
  await friend.click();
  await expect(page.locator("#friend-setup-title")).toHaveText("Pass & Play");
  await expect(page.getByRole("radiogroup", { name: "Required words" })).toHaveCount(0);
  const turnLength = page.getByRole("radiogroup", { name: "Turn length" });
  await expect(turnLength.getByRole("radio", { name: "10s" })).toHaveAttribute("aria-checked", "true");
  await turnLength.getByRole("radio", { name: "15s" }).click();
  await expect(turnLength.getByRole("radio", { name: "15s" })).toHaveAttribute("aria-checked", "true");
  const dimensions = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, viewportWidth: window.innerWidth }));
  expect(dimensions.width).toBeLessThanOrEqual(dimensions.viewportWidth);
});

test("Play with Friend completes a shared match and starts a fresh rematch", async ({ page }) => {
  const registerByLabel = { GENERAL: "General", MEDICAL: "Medical", SCHOOL: "School", MARKET: "Market" } as const;
  const difficultyByLabel = { BEGINNER: "Beginner", INTERMEDIATE: "Intermediate", ADVANCED: "Advanced", EXPERT: "Expert" } as const;
  const handoff = page.getByRole("dialog", { name: "Pass the device" });
  const readyButton = page.getByRole("button", { name: "I'M READY" });
  const progress = page.locator(".progress-copy strong");
  const result = page.getByRole("alert").filter({ hasText: "MATCH COMPLETE" });

  const submitWord = async (word: string) => {
    const usedByLetter = new Map<string, number>([[word[0], 1]]);
    const first = page.locator(`.wheel-wrap .letter-tile[aria-label="Letter ${word[0]}"]`).first();
    const firstBox = await first.boundingBox();
    if (!firstBox) throw new Error("First wheel letter is not visible: " + word[0]);
    await page.mouse.move(firstBox.x + firstBox.width / 2, firstBox.y + firstBox.height / 2);
    await page.mouse.down();
    for (const letter of word.slice(1)) {
      const occurrence = usedByLetter.get(letter) ?? 0;
      usedByLetter.set(letter, occurrence + 1);
      const tile = page.locator(`.wheel-wrap .letter-tile[aria-label="Letter ${letter}"]`).nth(occurrence);
      const bounds = await tile.boundingBox();
      // One jump per tile: interpolated moves can sweep across other tiles (the wheel is a ring, so
      // a chord between non-adjacent letters crosses neighbours) and add or backtrack letters.
      if (!bounds) throw new Error("Wheel letter is not visible: " + letter);
      await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
    }
    await page.mouse.up();
  };

  await page.goto("/");
  await openModes(page);
  await page.getByRole("button", { name: /^Play with Friend/ }).click();
  await page.getByRole("radiogroup", { name: "Turn length" })
    .getByRole("radio", { name: "15s" }).click();
  await page.getByRole("button", { name: "START MATCH" }).click();
  await expect(page.locator(".arena-title")).toHaveText("PASS & PLAY");
  await expect(handoff).toBeVisible();
  const previousPuzzle = await page.locator(".game-layout").getAttribute("data-puzzle-id");
  const gameLabel = (await page.locator(".game-layout").getAttribute("aria-label")) ?? "";
  const [, registerLabel, difficultyLabel] = gameLabel.split(" ");
  const register = registerByLabel[registerLabel as keyof typeof registerByLabel];
  const difficulty = difficultyByLabel[difficultyLabel as keyof typeof difficultyByLabel];
  if (!register || !difficulty) throw new Error("Could not identify the generated Friend puzzle filter: " + gameLabel);
  const campaignLevel = Number(await page.locator(".game-layout").getAttribute("data-campaign-level"));
  if (!Number.isInteger(campaignLevel) || campaignLevel < 1) throw new Error("Could not recover the selected Solo campaign question.");
  // Friend mode reuses the exact approved Solo campaign question.
  const requiredWords = await page.evaluate(async ({ level }) => {
    const { createCampaignPuzzle } = await import("/src/features/puzzle/generator.ts");
    return createCampaignPuzzle(level).requiredWords.slice(0, 4);
  }, { level: campaignLevel });
  expect(requiredWords).toHaveLength(4);

  await readyButton.click();
  await expect(handoff).toBeHidden();
  for (const [index, word] of requiredWords.entries()) {
    if (index > 0) {
      await expect(handoff).toBeVisible();
      await readyButton.click();
      // Input only opens once the turn has actually started; dragging during the handoff is ignored.
      await expect(handoff).toBeHidden();
    }
    await submitWord(word);
    await expect(progress).toHaveText(`${index + 1}/4`);
  }

  await expect(progress).toHaveText("4/4");
  await expect(result).toBeVisible();
  await expect(result.locator(".battle-side")).toHaveCount(2);
  // Seed 42 is covered by the Friend generator unit test and guarantees a valid four-answer rematch.
  await page.evaluate(() => { Math.random = () => 42.25 / 0x7fffffff; });
  await result.getByRole("button", { name: /^(REMATCH|PLAY AGAIN)$/ }).click();
  await expect(handoff).toBeVisible();
  await expect(page.locator(".game-layout")).not.toHaveAttribute("data-puzzle-id", previousPuzzle ?? "");
  await expect(progress).toHaveText("0/4");
});


test("timer starts the selected level and Back returns to the level map", async ({ page }) => {
  await page.addInitScript(() => {
    const nativeSetInterval = window.setInterval.bind(window);
    window.setInterval = ((handler: TimerHandler, timeout?: number, ...args: unknown[]) =>
      nativeSetInterval(handler, timeout === 100 ? 60000 : timeout, ...args)) as typeof window.setInterval;
  });
  await page.goto("/");
  await seedCampaignLevel(page, 21);
  await openModes(page);
  await page.getByRole("button", { name: /^timer/i }).click();
  await expect(page.locator("#levels-title")).toHaveText("Choose your planet");
  await page.getByRole("button", { name: /^Level 21,/i }).click();
  await expect(page.locator(".timer-chip")).toBeVisible();
  await expect(page.locator(".wheel-wrap .letter-tile")).toHaveCount(4);
  await page.getByRole("button", { name: /back to home/i }).click();
  await expect(page.locator("#levels-title")).toHaveText("Choose your planet");
  await expect(page.locator(".level-node")).toHaveCount(80);
});



test("Timer reuses the exact same deterministic puzzle as the selected Solo level", async ({ page }) => {
  await page.goto("/");
  await openSpecificLevel(page, 21);
  const soloLetters = await page.locator(".wheel-wrap .letter-tile").allTextContents();
  const soloRequiredCount = Number((await page.locator(".progress-copy strong").innerText()).split("/")[1]);

  await page.getByRole("button", { name: /back to home/i }).click();
  await openModes(page);
  await page.getByRole("button", { name: /^timer/i }).click();
  await expect(page.locator("#levels-title")).toHaveText("Choose your planet");
  await page.getByRole("button", { name: /^Level 21,/i }).click();

  const timerLetters = await page.locator(".wheel-wrap .letter-tile").allTextContents();
  const timerRequiredCount = Number((await page.locator(".progress-copy strong").innerText()).split("/")[1]);
  expect(timerLetters).toEqual(soloLetters);
  expect(timerRequiredCount).toBe(soloRequiredCount);
  await expect(page.locator(".timer-chip")).toHaveAttribute("aria-label", `Time left 0:${String(soloRequiredCount * 15).padStart(2, "0")}`);
});

test("crossword board fits every answer tile inside the visible stage without scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  await openCampaign(page);
  const metrics = await page.locator(".crossword-stage").evaluate((stage) => {
    const rect = stage.getBoundingClientRect();
    const board = stage.querySelector<HTMLElement>(".crossword-board");
    const cells = [...(board?.querySelectorAll<HTMLElement>(".crossword-cell") ?? [])];
    const coords = cells.map((tile) => tile.dataset.cellX + "," + tile.dataset.cellY);
    return {
      boardDisplay: board ? getComputedStyle(board).display : "",
      stageOverflowX: getComputedStyle(stage).overflowX,
      stageOverflowY: getComputedStyle(stage).overflowY,
      allCellsInside: cells.every((cell) => {
        const box = cell.getBoundingClientRect();
        return box.left >= rect.left - 1 && box.right <= rect.right + 1
          && box.top >= rect.top - 1 && box.bottom <= rect.bottom + 1;
      }),
      scrollX: stage.scrollWidth > stage.clientWidth + 1,
      scrollY: stage.scrollHeight > stage.clientHeight + 1,
      uniqueCoordinates: new Set(coords).size === coords.length,
      documentWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth,
      documentHeight: document.documentElement.scrollHeight,
      viewportHeight: window.innerHeight,
    };
  });
  expect(metrics.boardDisplay).toBe("grid");
  expect(metrics.allCellsInside).toBe(true);
  expect(metrics.scrollX).toBe(false);
  expect(metrics.scrollY).toBe(false);
  expect(metrics.stageOverflowX).toBe("hidden");
  expect(metrics.stageOverflowY).toBe("hidden");
  expect(metrics.uniqueCoordinates).toBe(true);
  expect(metrics.documentWidth).toBeLessThanOrEqual(metrics.viewportWidth);
  expect(metrics.documentHeight).toBeLessThanOrEqual(metrics.viewportHeight);
});
test("arena fits one phone screen with no page scroll and nothing clipped", async ({ page }) => {
  const viewports = [
    { name: "320x568", width: 320, height: 568 },
    { name: "375x667", width: 375, height: 667 },
    { name: "412x915", width: 412, height: 915 },
  ];
  // Splash animation is unrelated to the arena geometry under test. Use the
  // app's supported reduced-motion path so CI timing cannot strand the test
  // on the five-second intro while switching between phone viewports.
  await page.emulateMedia({ reducedMotion: "reduce" });
  // Each viewport starts from the home screen. Leaving the arena persists an
  // interrupted-game snapshot; clear it before every navigation so the next
  // viewport does not auto-restore the previous viewport's active match.
  await page.addInitScript(() => {
    localStorage.removeItem("word-connect-interrupted-game-v1");
  });
  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto("/");
    await openCampaign(page);
    await expect(page.locator(".game-layout")).toBeVisible();
    const report = await page.evaluate(() => {
      const box = (selector: string) => {
        const element = document.querySelector(selector);
        if (!element) return null;
        const rect = element.getBoundingClientRect();
        return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right };
      };
      const stage = box(".crossword-stage");
      const cells = [...document.querySelectorAll<HTMLElement>(".crossword-cell")];
      // offsetWidth/Height measure the actual CSS tile box, excluding the
      // temporary scale transform used by the reveal animation.
      const cellSizesPreserved = cells.every((cell) => cell.offsetWidth === 44 && cell.offsetHeight === 44);
      const stageElement = document.querySelector(".crossword-stage");
      const stageScrollable = !!stageElement && (stageElement.scrollWidth > stageElement.clientWidth + 1 || stageElement.scrollHeight > stageElement.clientHeight + 1);
      const wheel = box(".wheel-wrap");
      const wheelTiles = [...document.querySelectorAll(".wheel-wrap .letter-tile")].map((tile) => tile.getBoundingClientRect());
      const dockElements = [...document.querySelectorAll<HTMLElement>(".wheel-row .side-dock")];
      const docks = dockElements.map((dock) => dock.getBoundingClientRect());
      const dockButtonCounts = dockElements.map((dock) => [...dock.querySelectorAll<HTMLElement>(".dock-btn")].filter((button) => { const rect = button.getBoundingClientRect(); const style = getComputedStyle(button); return rect.width > 0 && rect.height > 0 && style.display !== "none" && style.visibility !== "hidden"; }).length);
      const wheelTilesInView = wheelTiles.every((rect) => rect.left >= 0 && rect.right <= window.innerWidth && rect.top >= 0 && rect.bottom <= window.innerHeight);
      const controlsOnBothSides = !!wheel && docks.length === 2 && docks[0].right <= wheel.left + 1 && docks[1].left >= wheel.right - 1;
      return {
        noScroll: document.documentElement.scrollHeight <= window.innerHeight + 1,
        header: box(".arena-topbar"),
        coins: box(".coin-pill"),
        progress: box(".progress-card"),
        stage,
        wheel,
        wheelWidth: wheel ? wheel.right - wheel.left : 0,
        cellCount: cells.length,
        cellSizesPreserved,
        stageScrollable,
        wheelTileCount: wheelTiles.length,
        wheelTileMinWidth: Math.min(...wheelTiles.map((rect) => rect.width)),
        wheelTilesInView,
        controlsOnBothSides,
        dockButtonCounts,
        viewportHeight: window.innerHeight,
        viewportWidth: window.innerWidth,
      };
    });
    const insideViewport = (item: { top: number; bottom: number; left: number; right: number } | null) =>
      !!item && item.top >= 0 && item.bottom <= report.viewportHeight && item.left >= 0 && item.right <= report.viewportWidth;
    expect(report.noScroll, `${viewport.name} should not scroll`).toBe(true);
    expect(insideViewport(report.header), `${viewport.name} header in view`).toBe(true);
    expect(insideViewport(report.coins), `${viewport.name} coins in view`).toBe(true);
    expect(insideViewport(report.progress), `${viewport.name} progress in view`).toBe(true);
    expect(insideViewport(report.stage), `${viewport.name} board in view`).toBe(true);
    expect(insideViewport(report.wheel), `${viewport.name} wheel in view`).toBe(true);
    expect(report.wheelWidth, `${viewport.name} wheel stays compact at 170px maximum`).toBeLessThanOrEqual(171);
    expect(report.cellCount, `${viewport.name} board has cells`).toBeGreaterThan(0);
    expect(report.cellSizesPreserved, `${viewport.name} answer tiles remain 44px square`).toBe(true);
    expect(report.stageScrollable, `${viewport.name} answer board must not scroll`).toBe(false);
    expect(report.wheelTileCount, `${viewport.name} wheel has letter tiles`).toBeGreaterThan(0);
    expect(report.wheelTileMinWidth, `${viewport.name} wheel gems retain the 54px touch target`).toBeGreaterThanOrEqual(54);
    expect(report.wheelTilesInView, `${viewport.name} letter tiles remain inside the viewport`).toBe(true);
    expect(report.controlsOnBothSides, `${viewport.name} keeps control docks on both sides of the wheel`).toBe(true);
    expect(report.dockButtonCounts, `${viewport.name} keeps two buttons in each side dock`).toEqual([2, 2]);
  }
});


test("campaign level page groups all 80 levels into the four planetary chapters", async ({ page }) => {
  await page.goto("/");
  await openModes(page);
  await page.getByRole("button", { name: /solo/i }).click();

  await expect(page.getByRole("heading", { name: "Choose your planet" })).toBeVisible();
  for (const [planet, start, end] of [
    ["Mercury", 1, 20],
    ["Venus", 21, 40],
    ["Earth", 41, 60],
    ["Mars", 61, 80],
  ] as const) {
    const chapter = page.locator(".planet-chapter").filter({ has: page.getByRole("heading", { name: planet, exact: true }) });
    await expect(chapter).toBeVisible();
    await expect(chapter.locator(".level-node")).toHaveCount(20);
    await expect(chapter.getByText(new RegExp("LEVELS " + start + "–" + end))).toBeVisible();
  }
  await expect(page.locator(".level-node")).toHaveCount(80);
});



test("Friend Link host creates named invitations without a required-word selector", async ({ page }) => {
  await page.goto("/");
  await openModes(page);
  await page.getByRole("button", { name: /^Friend Link/i }).click();
  await expect(page.getByRole("heading", { name: "Named invitations" })).toBeVisible();
  await page.getByRole("button", { name: "CREATE INVITATION" }).click();
  await page.getByLabel("Invitation entry name").fill("Family");
  await page.getByLabel("Your player name").fill("Host");
  const sharedTimer = page.getByRole("radiogroup", { name: "Turn length" });
  await expect(sharedTimer.getByRole("radio", { name: /10 seconds/ })).toHaveAttribute("aria-checked", "true");
  await sharedTimer.getByRole("radio", { name: /15 seconds/ }).click();
  await expect(sharedTimer.getByRole("radio", { name: /15 seconds/ })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("radiogroup", { name: "Your turn length" })).toHaveCount(0);
  await expect(page.getByRole("radiogroup", { name: "Guest turn length" })).toHaveCount(0);
  await expect(page.getByRole("radiogroup", { name: "Required words" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "CREATE INVITATION" })).toBeEnabled();
});

test("Friend Link guest opens a named invitation and only enters a player name", async ({ page }) => {
  await page.goto("/?friend=test-room-id&entry=Family");
  await waitForHome(page);
  await expect(page.getByRole("heading", { name: "Join invitation" })).toBeVisible();
  await expect(page.getByText("Joining Family")).toBeVisible();
  await expect(page.getByRole("radiogroup")).toHaveCount(0);
  await expect(page.getByLabel("Invitation entry name")).toHaveCount(0);
  await expect(page.getByLabel("Your player name")).toBeVisible();
  await expect(page.getByRole("button", { name: "JOIN MATCH" })).toBeEnabled();
});

test("Friend Link keeps named rooms open for rematches and ends only on request", async () => {
  test.setTimeout(180000);
  const peerBrowser = await chromium.launch({ headless: true });
  const context = await peerBrowser.newContext({ ...devices["Pixel 7"], baseURL: "http://127.0.0.1:5173" });
  const guestContext = await peerBrowser.newContext({ ...devices["Pixel 7"], baseURL: "http://127.0.0.1:5173" });
  const host = await context.newPage();
  const guest = await guestContext.newPage();

  const submitWord = async (page: import("@playwright/test").Page, word: string) => {
    const usedByLetter = new Map<string, number>();
    const points: { x: number; y: number }[] = [];
    await page.locator(".wheel-wrap").scrollIntoViewIfNeeded();
    for (const letter of word) {
      const occurrence = usedByLetter.get(letter) ?? 0;
      usedByLetter.set(letter, occurrence + 1);
      const tile = page.locator(`.wheel-wrap .letter-tile[aria-label="Letter ${letter}"]`).nth(occurrence);
      const bounds = await tile.boundingBox();
      if (!bounds) throw new Error("A required letter tile is not visible: " + letter);
      points.push({ x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 });
    }
    // Dispatch one coherent pointer sequence at the measured tile centres. The app
    // handles these window-level pointer events exactly like a physical wheel drag.
    await page.evaluate((path) => {
      const send = (type: "pointerdown" | "pointermove" | "pointerup", point: { x: number; y: number }) => {
        window.dispatchEvent(new PointerEvent(type, {
          bubbles: true, cancelable: true, pointerId: 73, pointerType: "mouse",
          isPrimary: true, button: type === "pointerdown" ? 0 : -1,
          buttons: type === "pointerup" ? 0 : 1, clientX: point.x, clientY: point.y,
        }));
      };
      send("pointerdown", path[0]);
      for (const point of path.slice(1)) send("pointermove", point);
      send("pointerup", path[path.length - 1]);
    }, points);
    await expect(page.locator(".progress-copy strong")).not.toHaveText("0/4");
  };

  const readRequiredWords = async (page: import("@playwright/test").Page) => {
    // Friend Link can trim a Solo question's required answers to the host's chosen count.
    // Read the exact active match definition instead of regenerating the full Solo question.
    const encoded = await page.locator(".game-layout").getAttribute("data-required-words");
    if (!encoded) throw new Error("Could not read the active Friend Link answer set.");
    const words = JSON.parse(encoded) as string[];
    if (words.length !== 4) throw new Error("Expected a four-word Friend Link match.");
    return words;
  };

  const completeMatch = async () => {
    const words = await readRequiredWords(host);
    expect(words).toHaveLength(4);
    for (const [index, word] of words.entries()) {
      await submitWord(index % 2 === 0 ? host : guest, word);
      await expect(host.locator(".progress-copy strong")).toHaveText(`${index + 1}/4`);
      await expect(guest.locator(".progress-copy strong")).toHaveText(`${index + 1}/4`, { timeout: 15000 });
    }
    await expect(host.getByRole("alert").filter({ hasText: "MATCH COMPLETE" })).toBeVisible();
    await expect(guest.getByRole("alert").filter({ hasText: "MATCH COMPLETE" })).toBeVisible();
  };

  try {
    await host.goto("/");
    await openModes(host);
    await host.getByRole("button", { name: /^Friend Link/i }).click();
    await host.getByRole("button", { name: "CREATE INVITATION" }).click();
    await host.getByLabel("Invitation entry name").fill("Family");
    await host.getByLabel("Your player name").fill("Host");
    const sharedTimer = host.getByRole("radiogroup", { name: "Turn length" });
    await sharedTimer.getByRole("radio", { name: /15 seconds/ }).click();
    await expect(sharedTimer.getByRole("radio", { name: /15 seconds/ })).toHaveAttribute("aria-checked", "true");
    await expect(host.getByRole("radiogroup", { name: "Your turn length" })).toHaveCount(0);
    await expect(host.getByRole("radiogroup", { name: "Guest turn length" })).toHaveCount(0);
    await expect(host.getByRole("radiogroup", { name: "Required words" })).toHaveCount(0);
    await host.getByRole("button", { name: "CREATE INVITATION" }).click();

    const invitationRow = host.locator(".link-invitation").filter({ hasText: "Family" });
    await expect(invitationRow).toBeVisible({ timeout: 30000 });
    const invitationUrl = await invitationRow.getByLabel("Invitation link for Family").inputValue();
    // Android shares an intent URL; browser tests must exercise its public
    // HTTPS fallback rather than attempting to navigate to an Android intent.
    expect(invitationUrl).toMatch(/^intent:\/\/friend\//);
    expect(invitationUrl).toContain("package=com.blissinnovation.wordconnect");
    const fallbackMatch = invitationUrl.match(/S\.browser_fallback_url=([^;]+);end$/);
    expect(fallbackMatch, "Android invitation must include a browser fallback").not.toBeNull();
    const browserInvitationUrl = decodeURIComponent(fallbackMatch![1]);
    const browserInvitation = new URL(browserInvitationUrl);
    expect(browserInvitation.searchParams.get("friend")).toBeTruthy();
    expect(browserInvitation.searchParams.get("entry")).toBe("Family");
    expect(browserInvitation.origin).toBe("https://word-connect-c7j.pages.dev");

    // The saved peer ID and named invitation survive a host page refresh.
    await host.reload();
    await waitForHome(host);
    await openModes(host);
    await host.getByRole("button", { name: /^Friend Link/i }).click();
    const restoredRow = host.locator(".link-invitation").filter({ hasText: "Family" });
    await expect(restoredRow).toBeVisible();
    await expect(restoredRow.getByText("Ready to accept a guest")).toBeVisible({ timeout: 15000 });

    await guest.goto(browserInvitationUrl);
    await waitForHome(guest);
    await expect(guest.getByRole("heading", { name: "Join invitation" })).toBeVisible();
    await guest.getByLabel("Your player name").fill("Guest");
    await guest.getByRole("button", { name: "JOIN MATCH" }).click();

    await expect(host.locator(".game-layout")).toBeVisible({ timeout: 45000 });
    await expect(guest.locator(".game-layout")).toBeVisible({ timeout: 45000 });
    await expect(host.locator(".battle-turn")).toContainText(/HOST · 15s/);
    await expect(guest.locator(".battle-turn")).toContainText(/HOST · 15s/);
    await expect(host.locator(".battle-turn")).toHaveText(await guest.locator(".battle-turn").innerText());
    await completeMatch();

    const firstPuzzle = await host.locator(".game-layout").getAttribute("data-puzzle-id");
    await host.getByRole("alert").filter({ hasText: "MATCH COMPLETE" }).getByRole("button", { name: "REMATCH" }).click();
    await expect.poll(() => host.locator(".game-layout").getAttribute("data-puzzle-id")).not.toBe(firstPuzzle);
    await expect.poll(async () => guest.locator(".game-layout").getAttribute("data-puzzle-id")).toBe(await host.locator(".game-layout").getAttribute("data-puzzle-id"));
    await expect(host.locator(".progress-copy strong")).toHaveText("0/4");
    await expect(guest.locator(".progress-copy strong")).toHaveText("0/4");
    await completeMatch();

    const secondPuzzle = await host.locator(".game-layout").getAttribute("data-puzzle-id");
    await guest.getByRole("alert").filter({ hasText: "MATCH COMPLETE" }).getByRole("button", { name: "REMATCH" }).click();
    await expect.poll(() => host.locator(".game-layout").getAttribute("data-puzzle-id")).not.toBe(secondPuzzle);
    await expect.poll(async () => guest.locator(".game-layout").getAttribute("data-puzzle-id")).toBe(await host.locator(".game-layout").getAttribute("data-puzzle-id"));
    await completeMatch();

    await guest.getByRole("alert").filter({ hasText: "MATCH COMPLETE" }).getByRole("button", { name: "END GAME" }).click();
    await expect(host.getByRole("button", { name: "PLAY GAME" })).toBeVisible({ timeout: 15000 });
    await expect(guest.getByRole("button", { name: "PLAY GAME" })).toBeVisible({ timeout: 15000 });

    // A guest ending their game must not delete the host's saved invitation.
    await openModes(host);
    await host.getByRole("button", { name: /^Friend Link/i }).click();
    await expect(host.locator(".link-invitation").filter({ hasText: "Family" })).toBeVisible();
    await guest.goto(browserInvitationUrl);
    await waitForHome(guest);
    await guest.getByLabel("Your player name").fill("Guest");
    await guest.getByRole("button", { name: "JOIN MATCH" }).click();
    await expect(host.locator(".game-layout")).toBeVisible({ timeout: 45000 });
    await expect(guest.locator(".game-layout")).toBeVisible({ timeout: 45000 });
    await completeMatch();

    // The host explicitly ends the session; both players return home and the invitation is removed.
    await host.getByRole("alert").filter({ hasText: "MATCH COMPLETE" }).getByRole("button", { name: "END GAME" }).click();
    await expect(host.getByRole("button", { name: "PLAY GAME" })).toBeVisible({ timeout: 15000 });
    await expect(guest.getByRole("button", { name: "PLAY GAME" })).toBeVisible({ timeout: 15000 });
    await openModes(host);
    await host.getByRole("button", { name: /^Friend Link/i }).click();
    await expect(host.locator(".link-invitation")).toHaveCount(0);
  } finally {
    await Promise.all([context.close().catch(() => undefined), guestContext.close().catch(() => undefined)]);
    await peerBrowser.close().catch(() => undefined);
  }
});


test("requested campaign levels keep readable crossword grids and separate only overflowing layouts", async ({ page }) => {
  test.setTimeout(360000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  // Unlock the full campaign only in this isolated test browser so the layout
  // test can inspect levels 27–80 without changing production progression.
  await seedCampaignLevel(page, 80);
  const levels = Array.from({ length: 54 }, (_, index) => index + 27);
  let levelsWithIntersections = 0;
  let levelsUsingSeparateRows = 0;
  for (const level of levels) {
    if (level === levels[0]) {
      await openSpecificLevel(page, level);
    } else {
      // Campaign gameplay returns directly to the planet map. Select the next
      // requested level there instead of reopening the home/mode flow each time.
      await page.getByRole("button", { name: /back to home/i }).click();
      await expect(page.getByRole("heading", { name: "Choose your planet" })).toBeVisible();
      await page.getByRole("button", { name: new RegExp("^Level " + level + ",", "i") }).click();
    }
    const stage = page.locator(".crossword-stage");
    await expect(page.locator(".game-layout")).toHaveAttribute("data-campaign-level", String(level));
    const metrics = await stage.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      const cells = [...element.querySelectorAll<HTMLElement>(".crossword-cell")];
      const outsideX = cells.filter((cell) => {
        const box = cell.getBoundingClientRect();
        return box.left < rect.left - 1 || box.right > rect.right + 1;
      });
      const board = element.querySelector<HTMLElement>(".crossword-board");
      const fallbackRows = new Map<string, string>();
      for (const cell of cells) {
        const word = cell.dataset.word;
        if (word) fallbackRows.set(word, (fallbackRows.get(word) ?? "") + (cell.dataset.letter ?? ""));
      }
      return {
        cellCount: cells.length,
        outsideX: outsideX.length,
        outsideY: cells.filter((cell) => {
          const box = cell.getBoundingClientRect();
          return box.top < rect.top - 1 || box.bottom > rect.bottom + 1;
        }).length,
        scrollX: element.scrollWidth > element.clientWidth + 1,
        scrollY: element.scrollHeight > element.clientHeight + 1,
        gridReady: board?.getAttribute("data-crossword-ready") === "true",
        acrossCount: Number(board?.getAttribute("data-across-count") ?? 0),
        downCount: Number(board?.getAttribute("data-down-count") ?? 0),
        intersectionCount: Number(board?.getAttribute("data-intersection-count") ?? 0),
        placements: JSON.parse(board?.getAttribute("data-board-placements") ?? "[]") as { word: string; x: number; y: number; direction: "across" | "down" }[],
        letters: Object.fromEntries(cells.map((cell) => [cell.dataset.cellX + "," + cell.dataset.cellY, cell.dataset.letter ?? ""])),
        fallbackRows: [...fallbackRows.entries()],
        requiredWords: JSON.parse(document.querySelector(".game-layout")?.getAttribute("data-required-words") ?? "[]") as string[],
        boardWidth: Number(board?.getAttribute("data-grid-width") ?? 0),
        boardDisplay: board ? getComputedStyle(board).display : ""
      };
    });
    expect(metrics.cellCount, `Level ${level} should render all answer tiles`).toBeGreaterThan(0);
    expect(metrics.outsideX, `Level ${level} answers stay within the visible board width`).toBe(0);
    expect(metrics.outsideY, `Level ${level} answers stay within the visible board height`).toBe(0);
    expect(metrics.scrollX, `Level ${level} should not need horizontal scrolling`).toBe(false);
    expect(metrics.scrollY, `Level ${level} should not need vertical scrolling`).toBe(false);
    if (metrics.gridReady) {
      expect(metrics.boardDisplay, `Level ${level} uses the original crossword grid`).toBe("grid");
      expect(metrics.acrossCount, `Level ${level} has horizontal answers`).toBeGreaterThan(0);
      expect(metrics.downCount, `Level ${level} has vertical answers`).toBeGreaterThan(0);
      expect(metrics.placements.length, `Level ${level} places every required word`).toBe(metrics.requiredWords.length);
      const readableWords = metrics.placements.every((placement) => [...placement.word].every((letter, index) => {
        const x = placement.x + (placement.direction === "across" ? index : 0);
        const y = placement.y + (placement.direction === "down" ? index : 0);
        return metrics.letters[x + "," + y] === letter;
      }));
      expect(readableWords, `Level ${level} every horizontal/vertical run spells its intended word`).toBe(true);
      expect(metrics.intersectionCount, `Level ${level} uses genuine shared-letter junctions without highlighting them`).toBeGreaterThan(0);
      levelsWithIntersections++;
    } else {
      expect(metrics.boardWidth, `Level ${level} separate-row fallback is used only when the crossword would exceed six columns`).toBe(0);
      expect(metrics.fallbackRows.length, `Level ${level} displays every answer on a separate row`).toBe(metrics.requiredWords.length);
      for (const [word, letters] of metrics.fallbackRows) {
        expect(letters, `Level ${level} fallback answer ${word} remains readable left to right`).toBe(word);
      }
      levelsUsingSeparateRows++;
    }
  }
  expect(levelsWithIntersections + levelsUsingSeparateRows).toBe(levels.length);
});
