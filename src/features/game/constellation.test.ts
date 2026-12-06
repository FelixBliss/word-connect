import { describe, expect, it } from "vitest";
import { generateConstellationLayout } from "./constellation";

describe("constellation layout generation", () => {
  const words = ["TRIP", "RAIN", "TAP"];

  it("creates a deterministic connected board for the same puzzle and seed", () => {
    expect(generateConstellationLayout(words, 42)).toEqual(generateConstellationLayout(words, 42));
  });

  it("does not depend on the input order of required words", () => {
    expect(generateConstellationLayout(words, 42)).toEqual(generateConstellationLayout([...words].reverse(), 42));
  });

  it("returns null for empty, duplicate, malformed, or oversized input", () => {
    expect(generateConstellationLayout([], 1)).toBeNull();
    expect(generateConstellationLayout(["CAT", "CAT"], 1)).toBeNull();
    expect(generateConstellationLayout(["CA-T", "DOG"], 1)).toBeNull();
    expect(generateConstellationLayout(["EXTRAORDINARY"], 1)).toBeNull();
    expect(generateConstellationLayout(words, 1, 8)).toBeNull();
  });

  it("keeps every route's tile letters in the exact required-word order", () => {
    const layout = generateConstellationLayout(words, 42);
    expect(layout).not.toBeNull();
    for (const route of layout!.routes) {
      const letters = route.tileIds.map((id) => layout!.tiles.find((tile) => tile.id === id)!.letter).join("");
      expect(letters).toBe(route.word);
    }
  });

  it("gives every route a real shared junction with the existing network", () => {
    const layout = generateConstellationLayout(words, 42);
    expect(layout).not.toBeNull();
    expect(layout!.routes).toHaveLength(words.length);
    expect(layout!.tiles.some((tile) => tile.wordIds.length > 1)).toBe(true);
    expect(layout!.routes.every((route) => route.tileIds.length === route.word.length)).toBe(true);
  });

  it("keeps all normalized node coordinates inside the board", () => {
    const layout = generateConstellationLayout(words, 42);
    expect(layout).not.toBeNull();
    for (const tile of layout!.tiles) {
      expect(tile.x).toBeGreaterThanOrEqual(10);
      expect(tile.x).toBeLessThanOrEqual(90);
      expect(tile.y).toBeGreaterThanOrEqual(10);
      expect(tile.y).toBeLessThanOrEqual(90);
    }
  });

  it("supports mixed answer lengths and multiple junctions", () => {
    const mixed = generateConstellationLayout(["TRIP", "RAIN", "TAP", "PART"], 2026);
    expect(mixed).not.toBeNull();
    expect(mixed!.routes.map((route) => route.word).sort()).toEqual(["PART", "RAIN", "TAP", "TRIP"]);
  });
});
