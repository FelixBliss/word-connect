import { describe, expect, it } from "vitest";
import { pointAtFraction, revealedCount, SPLASH_MS, splashFrame, vertexFractions } from "./timeline";

const square = [
  { x: 0, y: 0 },
  { x: 10, y: 0 },
  { x: 10, y: 10 },
  { x: 0, y: 10 },
  { x: 0, y: 0 },
];

describe("splash timeline", () => {
  it("runs the hand from nothing to a full route, then exits within five seconds", () => {
    expect(splashFrame(0).draw).toBe(0);
    expect(splashFrame(3900).draw).toBe(1);
    expect(splashFrame(SPLASH_MS).exit).toBe(1);
    expect(splashFrame(1000).exit).toBe(0);
  });

  it("holds the full word at the centre before the exit", () => {
    expect(splashFrame(3900).reveal).toBe(0);
    expect(splashFrame(4550).reveal).toBe(1);
    expect(splashFrame(4300).exit).toBe(0);
    expect(splashFrame(4300).reveal > 0 && splashFrame(4300).reveal < 1).toBe(true);
  });

  it("keeps the loading ring in step with the hand", () => {
    const frame = splashFrame(2000);
    expect(frame.ring).toBe(frame.draw);
    expect(frame.draw > 0 && frame.draw < 1).toBe(true);
  });

  it("splits the route by length, so a shorter segment takes less of the timeline", () => {
    expect(vertexFractions(square)).toEqual([0, 0.25, 0.5, 0.75, 1]);
  });

  it("reveals letters in order as the hand reaches them", () => {
    const fractions = vertexFractions(square);
    expect(revealedCount(0, fractions, 4)).toBe(1);
    expect(revealedCount(0.3, fractions, 4)).toBe(2);
    expect(revealedCount(1, fractions, 4)).toBe(4);
  });

  it("places the hand on the route", () => {
    expect(pointAtFraction(square, 0)).toEqual({ x: 0, y: 0 });
    expect(pointAtFraction(square, 0.125)).toEqual({ x: 5, y: 0 });
    expect(pointAtFraction(square, 1)).toEqual({ x: 0, y: 0 });
  });
});
