import { describe, expect, it } from "vitest";
import {
  createInitialSave,
  currentStreak,
  DAILY_STARS,
  daysToStreakBonus,
  parseSave,
  recordDailyCompletion,
  STREAK_BONUS_STARS,
  recordFoundWords,
  campaignLevelAfterZeroStarUnlock,
  recordLevelCompletion,
  rateLevelPerformance,
  starTargets,
  serializeSave,
} from "./save";

describe("local progression save", () => {
  it("uses a clean initial save for missing or corrupt data", () => {
    expect(parseSave(null)).toEqual(createInitialSave());
    expect(parseSave("{not-json")).toEqual(createInitialSave());
  });

  it("sanitizes invalid values and duplicate daily dates", () => {
    expect(parseSave(JSON.stringify({
      campaignLevel: -4,
      stars: "not-a-number",
      totalScore: 12.8,
      endlessBest: Infinity,
      completedDaily: ["2026-12-06", "2026-12-06", "bad-date", 12],
    }))).toEqual({
      campaignLevel: 1,
      stars: 0,
      totalScore: 12,
      endlessBest: 0,
      completedDaily: ["2026-12-06"],
      levelStars: {},
      bonusStars: 0,
      foundWords: [],
      missionDates: [],
      credits: 10,
      winRun: 0,
      badges: [],
      streak: 0,
      lastDaily: "",
    });
  });

  it("starts with zero credits and removes the untouched legacy 10-credit starter grant", () => {
    expect(createInitialSave().credits).toBe(0);
    expect(parseSave(JSON.stringify({ credits: 10 })).credits).toBe(0);
    expect(parseSave(JSON.stringify({ credits: 10, foundWords: ["CAT"] })).credits).toBe(10);
  });

  it("migrates the old aggregate star count into completed levels", () => {
    const migrated = parseSave(JSON.stringify({
      campaignLevel: 4,
      stars: 3,
      totalScore: 120,
      completedDaily: [],
      endlessBest: 0,
    }));
    expect(migrated).toMatchObject({
      campaignLevel: 4,
      stars: 3,
      levelStars: { "1": 1, "2": 1, "3": 1 },
    });
    const next = recordLevelCompletion(migrated, "campaign", 150, 1, 4, 100);
    expect(next.stars).toBe(6);
    expect(next.levelStars).toEqual({ "1": 1, "2": 1, "3": 1, "4": 3 });
  });

  it("round-trips a valid save", () => {
    const levelStars = Object.fromEntries(Array.from({ length: 7 }, (_, index) => [String(index + 1), 1]));
    const save = { ...createInitialSave(), campaignLevel: 8, stars: 7, totalScore: 920, endlessBest: 4, completedDaily: ["2026-12-06"], levelStars };
    expect(parseSave(serializeSave(save))).toEqual(save);
  });

  it("advances campaign progress and awards one star per completed level", () => {
    const next = recordLevelCompletion(createInitialSave(), "campaign", 140, 1);
    expect(next).toMatchObject({ campaignLevel: 2, stars: 1, totalScore: 140 });
  });

  it("rates completed levels from one to three stars using score thresholds", () => {
    expect(rateLevelPerformance(100, 100)).toBe(1);
    expect(rateLevelPerformance(119, 100)).toBe(1);
    expect(rateLevelPerformance(120, 100)).toBe(2);
    expect(rateLevelPerformance(150, 100)).toBe(3);
  });

  it("stores zero-star completion without advancing the campaign frontier", () => {
    const zero = recordLevelCompletion(createInitialSave(), "campaign", 0, 1, 1, 100, 0);
    expect(zero.campaignLevel).toBe(1);
    expect(zero.levelStars["1"]).toBe(0);
    expect(parseSave(serializeSave(zero)).levelStars["1"]).toBe(0);
    const improved = recordLevelCompletion(zero, "campaign", 60, 1, 1, 100, 1);
    expect(improved.campaignLevel).toBe(2);
    expect(improved.levelStars["1"]).toBe(1);
  });

  it("records QA stars on a future level without skipping campaign progress", () => {
    const save = createInitialSave();
    const tested = recordLevelCompletion(save, "campaign", 150, 1, 41, 100);
    expect(tested.campaignLevel).toBe(1);
    expect(tested.levelStars["41"]).toBe(3);
    expect(tested.stars).toBe(3);
  });

  it("stores the best star rating per campaign level", () => {
    const first = recordLevelCompletion(createInitialSave(), "campaign", 120, 1, 1, 100);
    expect(first).toMatchObject({ campaignLevel: 2, stars: 2, levelStars: { "1": 2 } });
    const replay = recordLevelCompletion(first, "campaign", 150, 1, 1, 100);
    expect(replay).toMatchObject({ campaignLevel: 2, stars: 3, levelStars: { "1": 3 } });
  });

  it("records the highest endless round without changing campaign progress", () => {
    const save = { ...createInitialSave(), endlessBest: 5 };
    expect(recordLevelCompletion(save, "endless", 80, 3)).toMatchObject({
      campaignLevel: 1, stars: 0, endlessBest: 5, totalScore: 80,
    });
    expect(recordLevelCompletion(save, "endless", 80, 8).endlessBest).toBe(8);
  });

  it("does not award daily score more than once on the same date", () => {
    const first = recordDailyCompletion(createInitialSave(), 75, "2026-12-06");
    expect(first.awarded).toBe(true);
    expect(first.save.totalScore).toBe(75);
    const second = recordDailyCompletion(first.save, 200, "2026-12-06");
    expect(second.awarded).toBe(false);
    expect(second.save.totalScore).toBe(75);
  });

  it("awards mission stars once per date, even if the mission finishes after the daily score", () => {
    const first = recordDailyCompletion(createInitialSave(), 75, "2026-12-06", false);
    expect(first.missionAwarded).toBe(false);
    const done = recordDailyCompletion(first.save, 0, "2026-12-06", true);
    expect(done.missionAwarded).toBe(true);
    expect(done.save.bonusStars).toBe(first.save.bonusStars + 2);
    expect(done.save.missionDates).toEqual(["2026-12-06"]);
    const again = recordDailyCompletion(done.save, 0, "2026-12-06", true);
    expect(again.missionAwarded).toBe(false);
    expect(again.save.bonusStars).toBe(done.save.bonusStars);
  });
});

describe("daily streak", () => {
  const fresh = () => createInitialSave();

  it("starts at 1 and grows by one for each consecutive day", () => {
    let save = fresh();
    save = recordDailyCompletion(save, 10, "2026-12-01").save;
    expect(save.streak).toBe(1);
    save = recordDailyCompletion(save, 10, "2026-12-02").save;
    expect(save.streak).toBe(2);
  });

  it("resets when a day is skipped", () => {
    let save = fresh();
    save = recordDailyCompletion(save, 10, "2026-12-01").save;
    save = recordDailyCompletion(save, 10, "2026-12-02").save;
    const after = recordDailyCompletion(save, 10, "2026-12-04");
    expect(after.streak).toBe(1);
  });

  it("awards a star per daily and a bonus on every seventh day", () => {
    let save = fresh();
    let bonuses = 0;
    for (let day = 1; day <= 7; day++) {
      const date = `2026-12-${String(day).padStart(2, "0")}`;
      const result = recordDailyCompletion(save, 0, date);
      bonuses += result.bonus;
      save = result.save;
    }
    expect(bonuses).toBe(STREAK_BONUS_STARS);
    expect(save.stars).toBe(7 * DAILY_STARS + STREAK_BONUS_STARS);
  });

  it("does not award twice for the same date", () => {
    const first = recordDailyCompletion(fresh(), 5, "2026-12-01");
    const again = recordDailyCompletion(first.save, 5, "2026-12-01");
    expect(again.awarded).toBe(false);
    expect(again.save.stars).toBe(first.save.stars);
  });

  it("shows the streak only while it is still alive today", () => {
    const save = { ...fresh(), streak: 4, lastDaily: "2026-12-05" };
    expect(currentStreak(save, "2026-12-06")).toBe(4);
    expect(currentStreak(save, "2026-12-07")).toBe(0);
  });

  it("counts days to the next bonus", () => {
    expect(daysToStreakBonus(0)).toBe(7);
    expect(daysToStreakBonus(6)).toBe(1);
    expect(daysToStreakBonus(7)).toBe(7);
  });
});

describe("star targets and replays", () => {
  it("gives exact 2 and 3 star thresholds from the base score", () => {
    expect(starTargets(100)).toEqual({ two: 120, three: 150 });
    expect(starTargets(33)).toEqual({ two: 40, three: 50 });
    expect(rateLevelPerformance(39, 33)).toBe(1);
    expect(rateLevelPerformance(40, 33)).toBe(2);
    expect(rateLevelPerformance(50, 33)).toBe(3);
  });

  it("raises a finished level's stars on replay without moving progress", () => {
    const save = { ...createInitialSave(), campaignLevel: 5, levelStars: { "2": 1 }, stars: 1 };
    const next = recordLevelCompletion(save, "campaign", 200, 1, 2, 100);
    expect(next.levelStars["2"]).toBe(3);
    expect(next.campaignLevel).toBe(5);
  });
});

describe("found words", () => {
  it("keeps each word once, in the order it was first found", () => {
    let save = recordFoundWords(createInitialSave(), ["CAT", "DOG"]);
    save = recordFoundWords(save, ["DOG", "BIRD", "CAT"]);
    expect(save.foundWords).toEqual(["CAT", "DOG", "BIRD"]);
  });

  it("returns the same save when nothing new was found", () => {
    const save = recordFoundWords(createInitialSave(), ["CAT"]);
    expect(recordFoundWords(save, ["CAT"])).toBe(save);
  });

  it("drops malformed words from saved data and loads older saves with none", () => {
    expect(parseSave(JSON.stringify({ foundWords: ["CAT", "cat", "x", 3, "DON'T", "ICE CREAM", "<b>"] })).foundWords).toEqual(["CAT", "DON'T", "ICE CREAM"]);
    expect(parseSave(JSON.stringify({ campaignLevel: 2 })).foundWords).toEqual([]);
  });
});

describe("campaignLevelAfterZeroStarUnlock", () => {
  it("advances the frontier when a genuine campaign level is unlocked", () => {
    const save = { ...createInitialSave(), campaignLevel: 5 };
    expect(campaignLevelAfterZeroStarUnlock(save, 5)).toBe(6);
  });

  it("keeps progress unchanged when a future QA level is unlocked", () => {
    const save = { ...createInitialSave(), campaignLevel: 5 };
    expect(campaignLevelAfterZeroStarUnlock(save, 50)).toBe(5);
  });
});
