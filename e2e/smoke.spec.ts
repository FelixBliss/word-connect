import { expect, test } from "@playwright/test";
import { vocabulary } from "../src/features/vocabulary/catalog";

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

async function openSpecificLevel(page: import("@playwright/test").Page, level: number) {
  await openModes(page);
  await page.getByRole("button", { name: /solo/i }).click();
  await page.getByRole("button", { name: new RegExp("^Level " + level + ", unlocked for testing$", "i") }).click();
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
  await page.getByRole("button", { name: /back to home/i }).click();
  await page.getByRole("button", { name: /found words/i }).click();
  await expect(page.getByRole("heading", { name: /found words/i })).toBeVisible();
});


test("opens representative levels from all three early chapters for testing", async ({ page }) => {
  await page.goto("/");
  await openModes(page);
  await page.getByRole("button", { name: /solo/i }).click();
  await expect(page.locator(".level-node")).toHaveCount(80);
  await page.getByRole("button", { name: /^Level 20, unlocked for testing$/i }).click();
  await expect(page.locator(".letter-tile")).toHaveCount(4);

  await page.getByRole("button", { name: /back to home/i }).click();
  await openSpecificLevel(page, 24);
  await expect(page.locator(".wheel-wrap .letter-tile")).toHaveCount(4);

  await page.getByRole("button", { name: /back to home/i }).click();
  await openSpecificLevel(page, 41);
  await expect(page.locator(".letter-tile")).toHaveCount(5);
});

test("arena header opens the same sound settings as home and the board has no info icon", async ({ page }) => {
  await page.goto("/");
  await openCampaign(page);
  await expect(page.getByRole("button", { name: "Game information" })).toHaveCount(0);
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(page.locator(".home-modal")).toBeVisible();
  await expect(page.getByText("Sound effects")).toBeVisible();
  await expect(page.getByText("Music")).toBeVisible();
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
  await openCampaign(page);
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


test("shuffle changes wheel order without losing or duplicating letter tiles", async ({ page }) => {
  await page.goto("/");
  await openCampaign(page);
  const tiles = page.locator(".wheel-wrap .letter-tile");
  const before = await tiles.evaluateAll((items) => items.map((item) => item.getAttribute("data-tile-id")));
  await page.getByRole("button", { name: "Shuffle letters" }).click();
  await expect.poll(() => tiles.evaluateAll((items) => items.map((item) => item.getAttribute("data-tile-id")))).not.toEqual(before);
  const after = await tiles.evaluateAll((items) => items.map((item) => item.getAttribute("data-tile-id")));
  expect([...after].sort()).toEqual([...before].sort());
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


test("opens and completes a turn-based computer battle while friend mode stays unavailable", async ({ page }) => {
  test.setTimeout(45000);
  await page.goto("/");
  await openModes(page);

  const computer = page.getByRole("button", { name: /play with computer/i });
  await expect(computer).toBeVisible();
  await expect(computer).toBeEnabled();
  await computer.click();

  await expect(page.getByRole("heading", { name: "Choose your opponent" })).toBeVisible();
  const difficultyChoices = page.getByRole("radio", { name: /^(easy|medium|hard)/i });
  await expect(difficultyChoices).toHaveCount(3);
  await page.getByRole("radio", { name: /^easy/i }).click();
  await page.getByRole("radio", { name: /^10 seconds/i }).click();
  await page.getByRole("button", { name: "START MATCH" }).click();

  await expect(page.locator(".arena-title")).toContainText("VS COMPUTER");
  await expect(page.locator(".game-layout")).toHaveAttribute("data-campaign-level", /^(?:[1-9]|1\d|20)$/);
  await expect(page.locator(".battle-turn")).toContainText("YOUR TURN");
  await expect(page.locator(".battle-turn")).toContainText("10s");

  // Let the player's turn expire; the computer must then take its own turn and finish the match.
  await expect(page.locator(".battle-turn")).toContainText("COMPUTER", { timeout: 15000 });
  await expect(page.locator(".battle-thinking")).toBeVisible();
  const resultPanel = page.getByRole("alert").filter({ hasText: "MATCH COMPLETE" });
  await expect(resultPanel).toBeVisible({ timeout: 20000 });
  await expect(resultPanel.getByRole("button", { name: "REMATCH" })).toBeVisible();
  await expect(resultPanel.getByRole("button", { name: "BACK TO HOME" })).toBeVisible();
  const computerResult = resultPanel.locator(".battle-side").nth(1);
  await expect(computerResult.locator(".battle-words")).toBeVisible();
  // An empty computer turn is a valid, intentionally calibrated outcome.

});


test("Timer reuses the exact same campaign question as Solo", async ({ page }) => {
  await page.goto("/");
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

test("timer mode reaches the time-up state and offers retry and exit", async ({ page }) => {
  // Accelerate the first run, then pause the clock to verify retry restores the full budget.
  await page.addInitScript(() => {
    const nativeSetInterval = window.setInterval.bind(window);
    let accelerateTimer = true;
    window.setInterval = ((handler: TimerHandler, timeout?: number, ...args: unknown[]) =>
      nativeSetInterval(handler, timeout === 1000 ? (accelerateTimer ? 5 : 60000) : timeout, ...args)) as typeof window.setInterval;
    Object.assign(window, { setTimerAcceleration: (enabled: boolean) => { accelerateTimer = enabled; } });
  });
  await page.goto("/");
  await openModes(page);
  await page.getByRole("button", { name: /^timer/i }).click();
  await expect(page.locator("#levels-title")).toHaveText("Choose your planet");
  await page.getByRole("button", { name: /^Level 21, unlocked for testing$/i }).click();
  await expect(page.locator(".arena-title")).toContainText("TIMER");
  await expect(page.locator(".wheel-wrap .letter-tile")).toHaveCount(4);
  await expect(page.locator(".timer-chip")).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("TIME'S UP", { timeout: 10000 });
  await expect(page.getByRole("button", { name: "TRY AGAIN" })).toBeVisible();
  await expect(page.getByRole("button", { name: "BACK TO LEVELS" })).toBeVisible();
  await page.evaluate(() => (window as Window & { setTimerAcceleration: (enabled: boolean) => void }).setTimerAcceleration(false));
  await page.getByRole("button", { name: "TRY AGAIN" }).click();
  await expect(page.locator(".timer-chip")).toHaveAttribute("aria-label", "Time left 0:45");
  await expect(page.getByRole("button", { name: "TRY AGAIN" })).toHaveCount(0);
  await page.getByRole("button", { name: "Back to home" }).click();
  await expect(page.locator("#levels-title")).toHaveText("Choose your planet");
  await expect(page.locator(".level-node")).toHaveCount(80);
});

test("Play with Friend opens setup and keeps independent timer choices usable on a narrow phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  await openModes(page);
  const friend = page.getByRole("button", { name: /^Play with Friend/ });
  await expect(friend).toBeVisible();
  await expect(friend).toBeEnabled();
  await friend.click();
  await expect(page.locator("#friend-setup-title")).toHaveText("Pass and play");
  const playerOneTimers = page.getByRole("radiogroup", { name: "Player 1 turn length" });
  const playerTwoTimers = page.getByRole("radiogroup", { name: "Player 2 turn length" });
  await expect(playerOneTimers.getByRole("radio", { name: /10 seconds/ })).toHaveAttribute("aria-checked", "true");
  await expect(playerTwoTimers.getByRole("radio", { name: /10 seconds/ })).toHaveAttribute("aria-checked", "true");
  await playerOneTimers.getByRole("radio", { name: /15 seconds/ }).click();
  await expect(playerOneTimers.getByRole("radio", { name: /15 seconds/ })).toHaveAttribute("aria-checked", "true");
  await expect(playerTwoTimers.getByRole("radio", { name: /10 seconds/ })).toHaveAttribute("aria-checked", "true");
  await playerTwoTimers.getByRole("radio", { name: /15 seconds/ }).click();
  await expect(playerTwoTimers.getByRole("radio", { name: /15 seconds/ })).toHaveAttribute("aria-checked", "true");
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
    const first = page.locator(`.wheel-wrap .letter-tile[aria-label="Letter ${word[0]}"]`);
    const firstBox = await first.boundingBox();
    if (!firstBox) throw new Error("First wheel letter is not visible: " + word[0]);
    await page.mouse.move(firstBox.x + firstBox.width / 2, firstBox.y + firstBox.height / 2);
    await page.mouse.down();
    for (const letter of word.slice(1)) {
      const tile = page.locator(`.wheel-wrap .letter-tile[aria-label="Letter ${letter}"]`);
      const bounds = await tile.boundingBox();
      if (!bounds) throw new Error("Wheel letter is not visible: " + letter);
      await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2, { steps: 3 });
    }
    await page.mouse.up();
  };

  await page.goto("/");
  await openModes(page);
  await page.getByRole("button", { name: /^Play with Friend/ }).click();
  await page.getByRole("radio", { name: /2 words/ }).click();
  for (const player of [1, 2]) {
    await page.getByRole("radiogroup", { name: `Player ${player} turn length` })
      .getByRole("radio", { name: /15 seconds/ }).click();
  }
  await page.getByRole("button", { name: "START MATCH" }).click();
  await expect(page.locator(".arena-title")).toHaveText("PASS & PLAY");
  await expect(handoff).toBeVisible();
  const previousPuzzle = await page.locator(".game-layout").getAttribute("data-puzzle-id");
  const gameLabel = (await page.locator(".game-layout").getAttribute("aria-label")) ?? "";
  const [, registerLabel, difficultyLabel] = gameLabel.split(" ");
  const register = registerByLabel[registerLabel as keyof typeof registerByLabel];
  const difficulty = difficultyByLabel[difficultyLabel as keyof typeof difficultyByLabel];
  if (!register || !difficulty) throw new Error("Could not identify the generated Friend puzzle filter: " + gameLabel);
  const wheelLetters = (await page.locator(".wheel-wrap .letter-tile").allTextContents()).map((letter) => letter.trim());
  const candidates = vocabulary
    .filter((entry) => entry.registers.includes(register) && entry.difficulty === difficulty)
    .map((entry) => entry.normalized)
    .filter((word) => word.length >= 3 && word.length <= 5
      && new Set(word).size === word.length
      && [...word].every((letter) => wheelLetters.includes(letter)));
  expect(candidates.length).toBeGreaterThan(0);

  await readyButton.click();
  for (const word of candidates) {
    if (Number((await progress.innerText()).split("/")[0]) >= 2) break;
    if (await handoff.isVisible().catch(() => false)) await readyButton.click();
    await submitWord(word);
    await page.waitForTimeout(70);
    const found = Number((await progress.innerText()).split("/")[0]);
    if (found === 1) {
      await expect(handoff).toBeVisible();
      await readyButton.click();
    }
  }

  await expect(progress).toHaveText("2/2");
  await expect(result).toBeVisible();
  await expect(result.locator(".battle-side")).toHaveCount(2);
  // Seed 42 is covered by the Friend generator unit test and guarantees a valid two-answer rematch.
  await page.evaluate(() => { Math.random = () => 42.25 / 0x7fffffff; });
  await result.getByRole("button", { name: /^(REMATCH|PLAY AGAIN)$/ }).click();
  await expect(handoff).toBeVisible();
  await expect(page.locator(".game-layout")).not.toHaveAttribute("data-puzzle-id", previousPuzzle ?? "");
  await expect(progress).toHaveText("0/2");
});


test("timer starts the selected level and Back returns to the level map", async ({ page }) => {
  await page.addInitScript(() => {
    const nativeSetInterval = window.setInterval.bind(window);
    window.setInterval = ((handler: TimerHandler, timeout?: number, ...args: unknown[]) =>
      nativeSetInterval(handler, timeout === 1000 ? 60000 : timeout, ...args)) as typeof window.setInterval;
  });
  await page.goto("/");
  await openModes(page);
  await page.getByRole("button", { name: /^timer/i }).click();
  await expect(page.locator("#levels-title")).toHaveText("Choose your planet");
  await page.getByRole("button", { name: /^Level 21, unlocked for testing$/i }).click();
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
  await page.getByRole("button", { name: /^Level 21, unlocked for testing$/i }).click();

  const timerLetters = await page.locator(".wheel-wrap .letter-tile").allTextContents();
  const timerRequiredCount = Number((await page.locator(".progress-copy strong").innerText()).split("/")[1]);
  expect(timerLetters).toEqual(soloLetters);
  expect(timerRequiredCount).toBe(soloRequiredCount);
  await expect(page.locator(".timer-chip")).toHaveAttribute("aria-label", `Time left 0:${String(soloRequiredCount * 15).padStart(2, "0")}`);
});

test("long crossword layouts keep fixed tiles and scroll inside the board viewport", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  await openCampaign(page);
  const metrics = await page.locator(".crossword-stage").evaluate((stage) => {
    const board = stage.querySelector(".crossword-board");
    const cell = board?.querySelector(".crossword-cell");
    return {
      stageClientWidth: stage.clientWidth,
      stageScrollWidth: stage.scrollWidth,
      stageOverflowX: getComputedStyle(stage).overflowX,
      stageOverflowY: getComputedStyle(stage).overflowY,
      boardWidth: board?.getBoundingClientRect().width ?? 0,
      cellWidth: cell?.getBoundingClientRect().width ?? 0,
      documentWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth,
      documentHeight: document.documentElement.scrollHeight,
      viewportHeight: window.innerHeight,
    };
  });
  expect(metrics.stageClientWidth).toBeGreaterThan(0);
  expect(metrics.boardWidth).toBeGreaterThan(0);
  expect(metrics.cellWidth).toBe(44);
  expect(metrics.stageOverflowX).toMatch(/auto|scroll/);
  expect(metrics.stageOverflowY).toMatch(/auto|scroll/);
  expect(metrics.documentWidth).toBeLessThanOrEqual(metrics.viewportWidth);
  expect(metrics.documentHeight).toBeLessThanOrEqual(metrics.viewportHeight);
});

test("arena fits one phone screen with no page scroll and nothing clipped", async ({ page }) => {
  const viewports = [
    { name: "320x568", width: 320, height: 568 },
    { name: "375x667", width: 375, height: 667 },
    { name: "412x915", width: 412, height: 915 },
  ];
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
      const stageScrollable = !!stageElement && /auto|scroll/.test(getComputedStyle(stageElement).overflowX) && /auto|scroll/.test(getComputedStyle(stageElement).overflowY);
      const wheel = box(".wheel-wrap");
      const wheelTiles = [...document.querySelectorAll(".wheel-wrap .letter-tile")].map((tile) => tile.getBoundingClientRect());
      const docks = [...document.querySelectorAll(".wheel-row .side-dock")].map((dock) => dock.getBoundingClientRect());
      const wheelTilesInView = wheelTiles.every((rect) => rect.left >= 0 && rect.right <= window.innerWidth && rect.top >= 0 && rect.bottom <= window.innerHeight);
      const controlsAboveWheel = !!wheel && docks.length === 2 && docks.every((rect) => rect.bottom <= wheel.top + 0.5);
      return {
        noScroll: document.documentElement.scrollHeight <= window.innerHeight + 1,
        header: box(".arena-topbar"),
        coins: box(".coin-pill"),
        progress: box(".progress-card"),
        stage,
        wheel,
        cellCount: cells.length,
        cellSizesPreserved,
        stageScrollable,
        wheelTileCount: wheelTiles.length,
        wheelTileMinWidth: Math.min(...wheelTiles.map((rect) => rect.width)),
        wheelTilesInView,
        controlsAboveWheel,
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
    expect(report.cellCount, `${viewport.name} board has cells`).toBeGreaterThan(0);
    expect(report.cellSizesPreserved, `${viewport.name} answer tiles remain 44px square`).toBe(true);
    expect(report.stageScrollable, `${viewport.name} board scrolls internally when required`).toBe(true);
    expect(report.wheelTileCount, `${viewport.name} wheel has letter tiles`).toBeGreaterThan(0);
    expect(report.wheelTileMinWidth, `${viewport.name} letter tiles keep their minimum 54px size`).toBeGreaterThanOrEqual(54);
    expect(report.wheelTilesInView, `${viewport.name} letter tiles remain inside the viewport`).toBe(true);
    expect(report.controlsAboveWheel, `${viewport.name} controls reflow above the wheel`).toBe(true);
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


test("Friend Link host creates a pasteable connection code", async ({ page }) => {
  await page.addInitScript(() => {
    class FakeDataChannel {
      readyState = "open";
      onopen: (() => void) | null = null;
      onmessage: ((event: { data: string }) => void) | null = null;
      onclose: (() => void) | null = null;
      send() {}
      close() { this.readyState = "closed"; this.onclose?.(); }
    }
    class FakePeerConnection extends EventTarget {
      connectionState = "new";
      iceGatheringState = "complete";
      localDescription: { type: string; sdp: string } | null = null;
      ondatachannel: ((event: { channel: FakeDataChannel }) => void) | null = null;
      channel = new FakeDataChannel();
      createDataChannel() { return this.channel; }
      async createOffer() { return { type: "offer", sdp: "v=0\\r\\n" }; }
      async createAnswer() { return { type: "answer", sdp: "v=0\\r\\n" }; }
      async setLocalDescription(description: { type: string; sdp: string }) { this.localDescription = description; }
      async setRemoteDescription(description: { type: string; sdp: string }) {
        if (description.type === "offer") this.ondatachannel?.({ channel: this.channel });
      }
      close() { this.connectionState = "closed"; this.channel.close(); }
    }
    (window as any).RTCPeerConnection = FakePeerConnection;
  });
  await page.goto("/");
  await openModes(page);
  await page.getByRole("button", { name: /^Friend Link/i }).click();
  await expect(page.getByRole("heading", { name: "Play online by code" })).toBeVisible();
  await page.getByRole("button", { name: "HOST A MATCH" }).click();
  await page.getByRole("button", { name: "CREATE MATCH CODE" }).click();
  const hostCode = page.getByLabel("1. Send this code to your friend");
  await expect(hostCode).toHaveValue(/^[pz][A-Za-z0-9_-]+$/);
});

test("Friend Link guest creates a reply code from a valid host code", async ({ page }) => {
  await page.addInitScript(() => {
    class FakeDataChannel {
      readyState = "open";
      onopen: (() => void) | null = null;
      onmessage: ((event: { data: string }) => void) | null = null;
      onclose: (() => void) | null = null;
      send() {}
      close() { this.readyState = "closed"; this.onclose?.(); }
    }
    class FakePeerConnection extends EventTarget {
      connectionState = "new";
      iceGatheringState = "complete";
      localDescription: { type: string; sdp: string } | null = null;
      ondatachannel: ((event: { channel: FakeDataChannel }) => void) | null = null;
      channel = new FakeDataChannel();
      createDataChannel() { return this.channel; }
      async createOffer() { return { type: "offer", sdp: "v=0\\r\\n" }; }
      async createAnswer() { return { type: "answer", sdp: "v=0\\r\\n" }; }
      async setLocalDescription(description: { type: string; sdp: string }) { this.localDescription = description; }
      async setRemoteDescription(description: { type: string; sdp: string }) {
        if (description.type === "offer") this.ondatachannel?.({ channel: this.channel });
      }
      close() { this.connectionState = "closed"; this.channel.close(); }
    }
    (window as any).RTCPeerConnection = FakePeerConnection;
  });
  const hostCode = "p" + Buffer.from(JSON.stringify({ k: "offer", sdp: "v=0\\r\\n" }), "utf8").toString("base64url");
  await page.goto("/");
  await openModes(page);
  await page.getByRole("button", { name: /^Friend Link/i }).click();
  await page.getByRole("button", { name: "JOIN WITH A CODE" }).click();
  await page.getByLabel("Paste the host's code").fill(hostCode);
  await page.getByRole("button", { name: "CREATE REPLY CODE" }).click();
  const replyCode = page.getByLabel("Send this reply code back to the host");
  await expect(replyCode).toHaveValue(/^[pz][A-Za-z0-9_-]+$/);
});
