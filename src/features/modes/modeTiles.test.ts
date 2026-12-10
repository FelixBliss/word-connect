import { describe, expect, it } from "vitest";
import { buildModeTiles, isPlayableMode } from "./modeTiles";

const base = { campaignCompleted: 0, campaignTotal: 48 };

describe("mode selection tiles", () => {
  it("makes Solo, Timer and Play with Computer playable", () => {
    const playable = buildModeTiles(base).filter((tile) => tile.playable).map((tile) => tile.id);
    expect(playable).toEqual(["solo", "timer", "play-with-computer"]);
  });

  it("keeps friend mode unavailable until its complete loop is implemented", () => {
    const tiles = buildModeTiles(base);
    const friend = tiles.find((tile) => tile.id === "play-with-friend");
    expect(friend?.playable).toBe(false);
    expect(isPlayableMode("play-with-friend")).toBe(false);
    expect(isPlayableMode("timer")).toBe(true);
    expect(isPlayableMode("play-with-computer")).toBe(true);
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
