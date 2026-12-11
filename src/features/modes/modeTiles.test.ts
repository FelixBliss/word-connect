import { describe, expect, it } from "vitest";
import { buildModeTiles, isPlayableMode } from "./modeTiles";

const base = { campaignCompleted: 0, campaignTotal: 48 };

describe("mode selection tiles", () => {
  it("makes Solo, Timer, Play with Computer and Play with Friend playable", () => {
    const playable = buildModeTiles(base).filter((tile) => tile.playable).map((tile) => tile.id);
    expect(playable).toEqual(["solo", "timer", "play-with-computer", "play-with-friend"]);
  });

  it("makes Play with Friend playable", () => {
    const tiles = buildModeTiles(base);
    const friend = tiles.find((tile) => tile.id === "play-with-friend");
    expect(friend?.playable).toBe(true);
    expect(isPlayableMode("play-with-friend")).toBe(true);
    expect(isPlayableMode("timer")).toBe(true);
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
