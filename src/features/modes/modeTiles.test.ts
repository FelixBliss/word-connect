import { describe, expect, it } from "vitest";
import { buildModeTiles, isPlayableMode } from "./modeTiles";

const base = { campaignCompleted: 0, campaignTotal: 48 };

describe("mode selection tiles", () => {
  it("makes only Solo and Timer playable until the computer opponent is complete", () => {
    const playable = buildModeTiles(base).filter((tile) => tile.playable).map((tile) => tile.id);
    expect(playable).toEqual(["solo", "timer"]);
  });

  it("keeps computer and friend modes unavailable until their complete loops are implemented", () => {
    const tiles = buildModeTiles(base);
    const friend = tiles.find((tile) => tile.id === "play-with-friend");
    const computer = tiles.find((tile) => tile.id === "play-with-computer");
    expect(friend?.playable).toBe(false);
    expect(computer?.playable).toBe(false);
    expect(computer?.caption).toMatch(/in development/i);
    expect(isPlayableMode("play-with-friend")).toBe(false);
    expect(isPlayableMode("timer")).toBe(true);
    expect(isPlayableMode("play-with-computer")).toBe(false);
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
