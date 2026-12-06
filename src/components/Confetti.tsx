import { memo } from "react";

const COLORS = ["#ffd16b", "#5be5f4", "#ff7aa8", "#a98bff", "#ffffff", "#ffb347"];

/** Deterministic pseudo-random values so the burst is the same on every render. */
const rand = (seed: number) => {
  const v = Math.sin(seed * 12.9898) * 43758.5453;
  return v - Math.floor(v);
};

const pieces = Array.from({ length: 56 }, (_, i) => {
  const angle = rand(i + 1) * Math.PI * 2;
  const power = 90 + rand(i + 101) * 160; // px from the burst centre
  return {
    dx: Math.cos(angle) * power,
    dy: Math.sin(angle) * power - 60, // bias upwards before gravity takes over
    spin: 360 + rand(i + 201) * 720,
    delay: rand(i + 301) * 0.12,
    duration: 1.6 + rand(i + 401) * 0.9,
    size: 7 + rand(i + 501) * 7,
    color: COLORS[i % COLORS.length],
    round: i % 3 === 0,
  };
});

/** One-shot celebration: pieces burst from the centre of the screen, then fall away. CSS only. */
export const Confetti = memo(function Confetti() {
  return (
    <div className="confetti-burst" aria-hidden="true">
      {pieces.map((piece, i) => (
        <i
          key={i}
          style={{
            width: piece.size,
            height: piece.round ? piece.size : piece.size * 0.5,
            background: piece.color,
            borderRadius: piece.round ? "50%" : 2,
            animationDelay: `${piece.delay}s`,
            animationDuration: `${piece.duration}s`,
            ["--dx" as string]: `${piece.dx}px`,
            ["--dy" as string]: `${piece.dy}px`,
            ["--spin" as string]: `${piece.spin}deg`,
          }}
        />
      ))}
    </div>
  );
});
