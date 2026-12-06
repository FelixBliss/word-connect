import { describe, expect, it } from "vitest";
import { buildCrosswordLayout, hasConnectedWordNetwork } from "./crossword";

describe("interconnected crossword layout", () => {
  it("places CAR across and RAT down through their shared R tile", () => {
    const layout = buildCrosswordLayout(["CAR", "RAT"]);
    expect(layout).not.toBeNull();
    const shared = layout!.cells.find((cell) => cell.wordIds.length === 2);
    expect(shared).toMatchObject({ letter: "R", wordIds: ["CAR", "RAT"] });
    expect(layout!.placements.map((placement) => placement.direction).sort()).toEqual(["across", "down"]);
  });
  it("uses a bridge word to connect more than two words", () => {
    const layout = buildCrosswordLayout(["APT", "ILK", "KIT"]);
    expect(layout).not.toBeNull();
    expect(layout!.placements).toHaveLength(3);
    expect(layout!.cells.some((cell) => cell.wordIds.length >= 2)).toBe(true);
  });
  it("supports several intersecting words in one connected network", () => {
    const layout = buildCrosswordLayout(["CAR", "RAT", "TAR"]);
    expect(layout).not.toBeNull();
    expect(layout!.placements).toHaveLength(3);
  });
  it("rejects word sets that cannot share a junction", () => {
    expect(buildCrosswordLayout(["CAT", "DOG"])).toBeNull();
    expect(hasConnectedWordNetwork(["CAT", "DOG"])).toBe(false);
  });
});
