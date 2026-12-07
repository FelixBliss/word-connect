import { useId } from "react";

/**
 * The WordKonet logo, drawn from geometric paths so every letter shares one stroke weight
 * and cap height. It does not depend on any installed font.
 *
 * - W: two Vs joined, with a triangle in each opening (a contrasting colour).
 * - D and K overlap. The D is masked where the K passes, leaving a small gap so both parts read as separate.
 * - O after the K is a C turned 180°.
 */
const STROKE = 15;

export function Wordmark({ variant = "home" }: { variant?: "home" | "game" }) {
  const uid = useId().replace(/:/g, "");
  const gradient = `wk-gold-${uid}`;
  const cut = `wk-cut-${uid}`;
  // Gap between the K and the D it passes through: 5 units on each side of the K's stroke.
  const kPath = "M304 28V100M312.5 62L340 28M312.5 66L342 100";
  // The C is an open arc turned 180°, so its opening faces left.
  const r = 28.5;
  const cx = 392;
  const cy = 64;
  const c = Math.SQRT1_2 * r;
  const cArc = `M${cx + c} ${cy - c}A${r} ${r} 0 1 0 ${cx + c} ${cy + c}`;

  return (
    <svg className={`wordmark wordmark-${variant}`} viewBox="0 0 590 120" role="img" aria-label="WordKonet" focusable="false">
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff4cf" />
          <stop offset="1" stopColor="#f2b84b" />
        </linearGradient>
        <mask id={cut} maskUnits="userSpaceOnUse" x="0" y="0" width="590" height="120">
          <rect x="0" y="0" width="590" height="120" fill="#fff" />
          <path d={kPath} fill="none" stroke="#000" strokeWidth={STROKE + 10} />
        </mask>
      </defs>
      <g fill="none" stroke={`url(#${gradient})`} strokeWidth={STROKE} strokeLinejoin="miter" strokeLinecap="butt">
        {/* W: two Vs joined */}
        <polyline points="7.5,28 24,100 42,52 60,100 76.5,28" strokeLinejoin="bevel" />
        {/* O */}
        <circle cx="130" cy="64" r={r} />
        {/* R */}
        <path d="M185.5 100V35.5H204A14.25 14.25 0 0 1 204 64H185.5M204 64L222 100" />
        {/* D, masked where the K passes */}
        <g mask={`url(#${cut})`}>
          <path d="M243.5 35.5H262A28.5 28.5 0 0 1 262 92.5H243.5Z" />
        </g>
        {/* K */}
        <path d={kPath} />
        {/* C: the O turned 180° */}
        <path d={cArc} transform={`rotate(180 ${cx} ${cy})`} />
        {/* N */}
        <path d="M447.5 100V28L474.5 100V28" />
        {/* E */}
        <path d="M528 35.5H499.5V92.5H528M499.5 64H522" />
        {/* T */}
        <path d="M542 35.5H586M564 35.5V100" />
      </g>
      {/* W triangles: they follow the inner angle of each V, in the accent colour */}
      <g fill="#8f7bff">
        <polygon points="20.5,50 33.5,50 26.8,64" />
        <polygon points="50.5,50 63.5,50 57.2,64" />
      </g>
    </svg>
  );
}
