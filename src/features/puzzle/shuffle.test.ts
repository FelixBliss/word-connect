import { describe, expect, it } from "vitest";
import { shuffleTiles } from "./shuffle";

describe("wheel shuffle", () => {
  it("returns a permutation without mutating the source", () => {
    const source = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];
    const result = shuffleTiles(source, () => 0.37);
    expect(result).toHaveLength(source.length);
    expect(result.map((tile) => tile.id).sort()).toEqual(["a", "b", "c", "d"]);
    expect(source.map((tile) => tile.id)).toEqual(["a", "b", "c", "d"]);
  });
  it("never leaves a multi-tile wheel in the same order", () => {
    const source = [{ id: "a" }, { id: "b" }, { id: "c" }];
    for (const value of [0, 0.25, 0.5, 0.75, 0.999]) {
      const result = shuffleTiles(source, () => value);
      expect(result.map((tile) => tile.id)).not.toEqual(source.map((tile) => tile.id));
    }
  });
  it("handles a one-tile wheel safely", () => {
    const source = [{ id: "only" }];
    expect(shuffleTiles(source, () => 0)).toEqual(source);
  });
});
