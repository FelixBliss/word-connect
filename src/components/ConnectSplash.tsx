import { useEffect, useRef, useState } from "react";
import { CosmosStars } from "./CosmosStars";
import { pointAtFraction, revealedCount, SPLASH_MS, SPLASH_WORD, splashFrame, vertexFractions } from "../features/splash/timeline";

/** Letter positions on the wheel, in CONNECT order, as percentages of the wheel. */
const letters = [
  { letter: "C", x: 50, y: 9 },
  { letter: "O", x: 82, y: 24 },
  { letter: "N", x: 91, y: 59 },
  { letter: "N", x: 69, y: 88 },
  { letter: "E", x: 31, y: 88 },
  { letter: "C", x: 9, y: 59 },
  { letter: "T", x: 18, y: 24 },
];
/** The route visits each letter in order, then returns to the first. */
const route = [...letters, letters[0]];
const fractions = vertexFractions(route);

const REDUCED_MOTION_MS = 900;

export function ConnectSplash({ onComplete }: { onComplete: () => void }) {
  const [elapsed, setElapsed] = useState(0);
  const [reduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  // Keep the latest callback without restarting the timeline when the parent re-renders.
  const completeRef = useRef(onComplete);
  completeRef.current = onComplete;

  useEffect(() => {
    if (reduced) {
      const timer = window.setTimeout(() => completeRef.current(), REDUCED_MOTION_MS);
      return () => window.clearTimeout(timer);
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const time = now - start;
      if (time >= SPLASH_MS) {
        setElapsed(SPLASH_MS);
        completeRef.current();
        return;
      }
      setElapsed(time);
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [reduced]);

  const frame = reduced ? { draw: 1, ring: 1, exit: 0 } : splashFrame(elapsed);
  const revealed = revealedCount(frame.draw, fractions, letters.length);
  const hand = pointAtFraction(route, frame.draw);

  return (
    <main
      className="connect-splash"
      aria-label="WordKonet is connecting letters"
      style={{ opacity: 1 - frame.exit, transform: `scale(${1 + frame.exit * 0.04})` }}
    >
      <CosmosStars />
      <div className="splash-wheel" aria-hidden="true">
        <svg className="splash-route" viewBox="0 0 100 100">
          <polyline
            className="splash-route-line"
            pathLength={1}
            points={route.map((point) => `${point.x},${point.y}`).join(" ")}
            style={{ strokeDashoffset: 1 - frame.draw }}
          />
        </svg>
        <svg className="splash-ring" viewBox="0 0 100 100">
          <circle className="splash-ring-track" cx="50" cy="50" r="27" />
          <circle className="splash-ring-value" cx="50" cy="50" r="27" pathLength={1} style={{ strokeDashoffset: 1 - frame.ring }} />
        </svg>
        <div className="splash-center" aria-label={SPLASH_WORD.slice(0, revealed) || " "}>
          {SPLASH_WORD.slice(0, revealed)}
        </div>
        {letters.map((item, index) => (
          <span
            key={index}
            className={"splash-letter" + (index < revealed ? " is-lit" : "")}
            style={{ left: item.x + "%", top: item.y + "%", animationDelay: index * 0.12 + "s" }}
          >
            {item.letter}
          </span>
        ))}
        <span className="splash-hand" style={{ left: hand.x + "%", top: hand.y + "%" }}>
          <svg viewBox="0 0 24 24" width="34" height="34">
            <path
              d="M9 11V4.5a1.5 1.5 0 0 1 3 0V10m0-.5V3a1.5 1.5 0 0 1 3 0v7m0-.5V5a1.5 1.5 0 0 1 3 0v8.5c0 3.6-2.4 6.5-6 6.5h-.6c-2.2 0-3.6-1-5-3.1L3.7 14a1.5 1.5 0 0 1 2.3-1.9L9 14.6"
              fill="rgba(255, 199, 94, .18)"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </div>
    </main>
  );
}
