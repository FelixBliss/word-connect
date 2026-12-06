import { describe, expect, it } from "vitest";
import { buildCrosswordLayout, hasConnectedWordNetwork } from "./crossword";

describe("interconnected crossword layout", () => {
  it("places CAR across and RAT down through one shared R tile", () => {
    const layout = buildCrosswordLayout(["CAR", "RAT"]);
    expect(layout).not.toBeNull();
    const shared = layout!.cells.find((cell) => cell.wordIds.length === 2);
    expect(shared).toMatchObject({ letter: "R", wordIds: ["CAR", "RAT"] });
    expect(layout!.placements.map((placement) => placement.direction).sort()).toEqual(["across", "down"]);
  });

  it("supports more than two words in one connected network", () => {
    const layout = buildCrosswordLayout(["CAR", "RAT", "TAR"]);
    expect(layout).not.toBeNull();
    expect(layout!.placements).toHaveLength(3);
    expect(layout!.cells.some((cell) => cell.wordIds.length >= 2)).toBe(true);
  });

  it("rejects word sets that cannot share a junction", () => {
    expect(buildCrosswordLayout(["CAT", "DOG"])).toBeNull();
    expect(hasConnectedWordNetwork(["CAT", "DOG"])).toBe(false);
  });

  it("detects a connected shared-letter network", () => {
    expect(hasConnectedWordNetwork(["CAR", "RAT", "TAR"])).toBe(true);
  });
});
