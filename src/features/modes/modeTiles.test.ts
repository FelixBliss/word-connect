import { describe, expect, it } from "vitest";
import { buildModeTiles, isPlayableMode } from "./modeTiles";

const base = { campaignCompleted: 0, campaignTotal: 48 };

describe("mode selection tiles", () => {
  it("lists only Solo and Random as playable", () => {
    const playable = buildModeTiles(base).filter((tile) => tile.playable).map((tile) => tile.id);
    expect(playable).toEqual(["solo", "random"]);
  });

  it("keeps Play with Computer and Play with Friend as Coming Soon", () => {
    const soon = buildModeTiles(base).filter((tile) => tile.id === "play-with-computer" || tile.id === "play-with-friend");
    expect(soon).toHaveLength(2);
    for (const tile of soon) {
      expect(tile.playable).toBe(false);
      expect(tile.caption).toBe("Coming soon");
      expect(isPlayableMode(tile.id)).toBe(false);
    }
  });

  it("shows solo progress and clamps it to the level total", () => {
    expect(buildModeTiles({ ...base, campaignCompleted: 3 })[0].caption).toBe("3 of 48 levels");
    expect(buildModeTiles({ ...base, campaignCompleted: 99 })[0].caption).toBe("48 of 48 levels");
  });

  it("features only the Solo tile", () => {
    const featured = buildModeTiles(base).filter((tile) => tile.featured);
    expect(featured.map((tile) => tile.id)).toEqual(["solo"]);
  });
});
