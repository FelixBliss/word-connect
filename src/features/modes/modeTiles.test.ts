import { describe, expect, it } from "vitest";
import { buildModeTiles, isPlayableMode } from "./modeTiles";

const base = { campaignCompleted: 0, campaignTotal: 12, dailyDone: false };

describe("mode selection tiles", () => {
  it("lists every Release 1 mode as playable", () => {
    const playable = buildModeTiles(base).filter((tile) => tile.playable).map((tile) => tile.id);
    expect(playable).toEqual(["campaign", "endless", "daily", "custom", "random"]);
  });

  it("never makes Play with Computer or Play with Friend playable", () => {
    const soon = buildModeTiles(base).filter((tile) => tile.id === "play-with-computer" || tile.id === "play-with-friend");
    expect(soon).toHaveLength(2);
    for (const tile of soon) {
      expect(tile.playable).toBe(false);
      expect(tile.caption).toBe("Coming soon");
      expect(isPlayableMode(tile.id)).toBe(false);
    }
  });

  it("shows campaign progress and clamps it to the level total", () => {
    expect(buildModeTiles({ ...base, campaignCompleted: 3 })[0].caption).toBe("3 of 12 levels");
    expect(buildModeTiles({ ...base, campaignCompleted: 99 })[0].caption).toBe("12 of 12 levels");
  });

  it("reflects today's daily challenge and endless best score", () => {
    const tiles = buildModeTiles({ ...base, dailyDone: true, endlessBest: 240 });
    expect(tiles.find((tile) => tile.id === "daily")?.caption).toBe("Done today");
    expect(tiles.find((tile) => tile.id === "endless")?.caption).toBe("Best 240");
  });

  it("features only the campaign tile", () => {
    const featured = buildModeTiles(base).filter((tile) => tile.featured);
    expect(featured.map((tile) => tile.id)).toEqual(["campaign"]);
  });
});
