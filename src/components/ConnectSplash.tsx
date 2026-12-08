import { useEffect, useState } from "react";

const letters = [
  { letter: "C", x: 50, y: 9 },
  { letter: "O", x: 82, y: 24 },
  { letter: "N", x: 91, y: 59 },
  { letter: "N", x: 69, y: 88 },
  { letter: "E", x: 31, y: 88 },
  { letter: "C", x: 9, y: 59 },
  { letter: "T", x: 18, y: 24 },
];

export function ConnectSplash({ onComplete }: { onComplete: () => void }) {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const exitTimer = window.setTimeout(() => setExiting(true), reducedMotion ? 850 : 3900);
    const finishTimer = window.setTimeout(onComplete, reducedMotion ? 1150 : 4450);
    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(finishTimer);
    };
  }, [onComplete]);

  return (
    <main className={"connect-splash" + (exiting ? " is-exiting" : "")} aria-label="WordKonet is connecting letters">
      <div className="splash-wheel" aria-hidden="true">
        <svg className="splash-route" viewBox="0 0 100 100">
          <polyline points="50,9 82,24 91,59 69,88 31,88 9,59 18,24 50,9" />
        </svg>
        <svg className="splash-progress" viewBox="0 0 100 100">
          <circle className="splash-progress-track" cx="50" cy="50" r="45" />
          <circle className="splash-progress-value" cx="50" cy="50" r="45" />
        </svg>
        <div className="splash-word" aria-label="Connect">
          {"CONNECT".split("").map((letter, index) => <span key={index} style={{ animationDelay: (1.15 + index * 0.19) + "s" }}>{letter}</span>)}
        </div>
        {letters.map((item, index) => (
          <span className="splash-letter" key={index} style={{ left: item.x + "%", top: item.y + "%", animationDelay: (index * 0.18) + "s" }}>{item.letter}</span>
        ))}
        <span className="splash-hand">👆</span>
      </div>
    </main>
  );
}
