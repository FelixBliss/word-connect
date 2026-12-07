/**
 * The WordKonet logo, drawn as one SVG so it looks the same everywhere.
 * W is two Vs joined, with a triangle in each opening. The K's arms point up and down,
 * and its outline cuts into the D it overlaps. The O after the K is a C turned 180°.
 */
export function Wordmark({ variant = "home" }: { variant?: "home" | "game" }) {
  const gradientId = `wordkonet-gradient-${variant}`;
  const fill = `url(#${gradientId})`;
  // The C: an open arc turned 180° so the opening faces left.
  const cx = 364;
  const cy = 63;
  const r = 31;
  const cPath = `M ${cx + r * Math.cos(Math.PI / 9)} ${cy - r * Math.sin(Math.PI / 9)} A ${r} ${r} 0 1 0 ${cx + r * Math.cos(Math.PI / 9)} ${cy + r * Math.sin(Math.PI / 9)}`;
  return (
    <svg className={`wordmark wordmark-${variant}`} viewBox="0 0 592 120" role="img" aria-label="WordKonet" focusable="false">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff3c4" />
          <stop offset=".55" stopColor="#ffc94d" />
          <stop offset="1" stopColor="#ff9a4d" />
        </linearGradient>
      </defs>

      {/* W: two Vs joined, with a triangle in each opening */}
      <polyline points="6,30 22,94 42,52 62,94 78,30" fill="none" stroke={fill} strokeWidth="14" strokeLinejoin="round" />
      <polygon points="10,38 32,38 21,56" fill={fill} />
      <polygon points="44,38 66,38 55,56" fill={fill} />

      {/* O R D */}
      <g fill={fill} fontFamily="Manrope, DM Sans, Arial Black, sans-serif" fontWeight="900" fontSize="92">
        <text x="90" y="96">O</text>
        <text x="150" y="96">R</text>
        <text x="210" y="96">D</text>
      </g>

      {/* K: arrows point up and down. The dark outline pulls it away from the D it overlaps. */}
      <path d="M264 30V96M272 63L312 30M272 63L316 96" fill="none" stroke="#1b1640" strokeWidth="26" />
      <path d="M264 30V96M272 63L312 30M272 63L316 96" fill="none" stroke={fill} strokeWidth="14" />
      <polygon points="300,34 314,16 322,36" fill={fill} />
      <polygon points="304,92 320,96 312,112" fill={fill} />

      {/* C: the O turned 180° */}
      <path d={cPath} transform={`rotate(180 ${cx} ${cy})`} fill="none" stroke={fill} strokeWidth="15" />

      {/* N E T */}
      <g fill={fill} fontFamily="Manrope, DM Sans, Arial Black, sans-serif" fontWeight="900" fontSize="92">
        <text x="402" y="96">N</text>
        <text x="462" y="96">E</text>
        <text x="506" y="96">T</text>
      </g>
    </svg>
  );
}
