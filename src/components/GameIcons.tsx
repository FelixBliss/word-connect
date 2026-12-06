/**
 * Game control icons. One visual family: 24px grid, 2.2px rounded strokes, filled with currentColor.
 * Decorative only (aria-hidden); every control keeps its own accessible label.
 */
type IconProps = { size?: number; className?: string };

const base = (size: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2.2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  className,
  "aria-hidden": true as const,
  focusable: false as const,
});

export function BackIcon({ size = 20, className }: IconProps) {
  return <svg {...base(size, className)}><path d="M15 5.5 8.5 12l6.5 6.5" /></svg>;
}

/** Hint: a lightbulb with a bright spark, so it reads as "clue". */
export function HintIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M9.2 17.2h5.6M10 20.4h4" />
      <path d="M12 3.2a5.9 5.9 0 0 0-3.4 10.7c.6.5 1 1.1 1 1.9v.6h4.8v-.6c0-.8.4-1.4 1-1.9A5.9 5.9 0 0 0 12 3.2Z" />
      <path d="M12 6.4v2.2M9.4 9.2l1.5 1.1M14.6 9.2l-1.5 1.1" strokeWidth={1.6} />
    </svg>
  );
}

/** Definition: an open book, for "what does this word mean". */
export function DefinitionIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M12 6.6C10.3 5.2 8 4.6 4.5 4.8v13.3c3.5-.2 5.8.4 7.5 1.8 1.7-1.4 4-2 7.5-1.8V4.8c-3.5-.2-5.8.4-7.5 1.8Z" />
      <path d="M12 6.6v13.3" />
    </svg>
  );
}

/** Shuffle: two crossing arrows. */
export function ShuffleIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M4 7h2.6c4.8 0 5.6 10 10.4 10H20" />
      <path d="M4 17h2.6c1.5 0 2.4-1.2 3.1-2.5M12.8 9.5C13.5 8 14.4 7 16.4 7H20" />
      <path d="m17.6 4.6 2.4 2.4-2.4 2.4M17.6 14.6l2.4 2.4-2.4 2.4" />
    </svg>
  );
}

/** Restart: a circular arrow, for starting the puzzle again. */
export function RestartIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M19.2 12a7.2 7.2 0 1 1-2.1-5.1" />
      <path d="M19.4 4.2v4.4h-4.4" />
    </svg>
  );
}

export function CheckIcon({ size = 24, className }: IconProps) {
  return <svg {...base(size, className)}><path d="M5 12.6 9.9 17.4 19 7.2" strokeWidth={3} /></svg>;
}

export function InfoIcon({ size = 16, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.2" />
      <circle cx="12" cy="7.8" r="0.6" fill="currentColor" strokeWidth={2.6} />
    </svg>
  );
}

/** Score: a filled five-point star. */
export function StarIcon({ size = 14, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.1l-5.7 3.2 1.2-6.4-4.7-4.4 6.4-.8L12 2.8Z" fill="currentColor" />
    </svg>
  );
}

/** Bonus: a cut gem. */
export function GemIcon({ size = 14, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <path d="M7.4 4.2h9.2l3.6 4.9L12 20.6 3.8 9.1l3.6-4.9Z" fill="currentColor" opacity="0.92" />
      <path d="M3.8 9.1h16.4M9.6 9.1 12 20.6l2.4-11.5M7.4 4.2l2.2 4.9M16.6 4.2l-2.2 4.9" fill="none" stroke="#0007" strokeWidth={1} />
    </svg>
  );
}
