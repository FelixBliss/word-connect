import { useEffect, useRef, useState } from "react";
import { CosmosStars } from "./CosmosStars";
import { playSfx, sfxEnabled, sharedContext } from "../audio/sfx";
import pointerHand from "../assets/pointer-hand.png";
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
    // Play the opening cue when autoplay is permitted; otherwise play it on the
    // first real user gesture. The normal SFX preference is always respected.
    let soundPlayed = false;
    const audio = sfxEnabled() ? sharedContext() : null;
    const playOpeningCue = () => {
      if (soundPlayed || !sfxEnabled()) return;
      soundPlayed = true;
      playSfx("start");
    };
    const unlockOpeningCue = () => {
      if (!audio || soundPlayed || !sfxEnabled()) return;
      void audio.resume().then(() => playOpeningCue()).catch(() => undefined);
    };
    if (audio?.state === "running") playOpeningCue();
    else if (audio) {
      window.addEventListener("pointerdown", unlockOpeningCue, { once: true });
      window.addEventListener("keydown", unlockOpeningCue, { once: true });
    }

    if (reduced) {
      const timer = window.setTimeout(() => completeRef.current(), REDUCED_MOTION_MS);
      return () => { window.clearTimeout(timer); window.removeEventListener("pointerdown", unlockOpeningCue); window.removeEventListener("keydown", unlockOpeningCue); };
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
    return () => { window.cancelAnimationFrame(frame); window.removeEventListener("pointerdown", unlockOpeningCue); window.removeEventListener("keydown", unlockOpeningCue); };
  }, [reduced]);

  const frame = reduced ? { draw: 1, ring: 1, reveal: 1 } : splashFrame(elapsed);
  const revealed = revealedCount(frame.draw, fractions, letters.length);
  const hand = pointAtFraction(route, frame.draw);

  return (
    <main className="connect-splash" aria-label="Word Connect is connecting letters">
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
        <div
          className={"splash-center" + (frame.reveal > 0 ? " is-final" : "")}
          aria-label={frame.reveal > 0 ? "WORD CONNECT" : SPLASH_WORD.slice(0, revealed) || " "}
          style={{ transform: `translate(-50%, -50%) scale(${1 + frame.reveal * 0.12})` }}
        >
          <span className="splash-center-top" style={{ opacity: frame.reveal }}>WORD</span>
          <span className="splash-center-word">{frame.reveal > 0 ? "CONNECT" : SPLASH_WORD.slice(0, revealed)}</span>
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
        <span className="splash-hand splash-hand-image" style={{ left: hand.x + "%", top: hand.y + "%", opacity: 1 - frame.reveal }}>
          <img src={pointerHand} alt="" draggable={false} />
        </span>
      </div>
    </main>
  );
}
