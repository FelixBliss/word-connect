/**
 * Timing and geometry for the Connect splash. Kept pure so the timing and letter reveals can be unit tested.
 * The hand draws the route through the letters of CONNECT in order; the loading ring follows the same progress.
 */
export const SPLASH_MS = 5000;
export const SPLASH_WORD = "CONNECT";
const DRAW_START_MS = 300;
const DRAW_END_MS = 3900;
const REVEAL_START_MS = 3900;
const EXIT_START_MS = 4550;

export type Point = { x: number; y: number };

export type SplashFrame = {
  /** Eased progress of the hand along the route, 0 to 1. */
  draw: number;
  /** Loading ring progress, 0 to 1. Follows the hand. */
  ring: number;
  /** Share of the final "CONNECT" reveal at the centre, 0 to 1. The hand has finished by then. */
  reveal: number;
  /** Fade-out progress for the final exit, 0 to 1. */
  exit: number;
};

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

export function splashFrame(elapsedMs: number): SplashFrame {
  const draw = easeInOut(clamp01((elapsedMs - DRAW_START_MS) / (DRAW_END_MS - DRAW_START_MS)));
  const reveal = clamp01((elapsedMs - REVEAL_START_MS) / (EXIT_START_MS - REVEAL_START_MS));
  const exit = clamp01((elapsedMs - EXIT_START_MS) / (SPLASH_MS - EXIT_START_MS));
  return { draw, ring: draw, reveal, exit };
}

/** Each vertex's share of the total route length, from 0 at the first point to 1 at the last. */
export function vertexFractions(points: Point[]): number[] {
  const cumulative = [0];
  for (let i = 1; i < points.length; i++) {
    cumulative.push(cumulative[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  }
  const total = cumulative[cumulative.length - 1] || 1;
  return cumulative.map((length) => length / total);
}

/** How many letters the hand has reached. Letters are revealed in order as the hand passes them. */
export function revealedCount(draw: number, fractions: number[], letterCount: number): number {
  let count = 0;
  for (let i = 0; i < letterCount && i < fractions.length; i++) {
    if (fractions[i] <= draw + 1e-9) count++;
  }
  return count;
}

/** The point on the route at a given share of its length. */
export function pointAtFraction(points: Point[], fraction: number): Point {
  const fractions = vertexFractions(points);
  const target = clamp01(fraction);
  for (let i = 1; i < points.length; i++) {
    if (target <= fractions[i]) {
      const span = fractions[i] - fractions[i - 1] || 1;
      const t = (target - fractions[i - 1]) / span;
      return {
        x: points[i - 1].x + (points[i].x - points[i - 1].x) * t,
        y: points[i - 1].y + (points[i].y - points[i - 1].y) * t,
      };
    }
  }
  return points[points.length - 1];
}
