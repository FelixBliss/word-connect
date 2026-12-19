import { useId } from "react";

/**
 * A restrained typographic wordmark. Keeping every character in one type style
 * makes WORD CONNECT readable at small sizes and avoids decorative letter
 * constructions that can make the name look inconsistent.
 */
export function Wordmark({ variant = "home" }: { variant?: "home" | "game" }) {
  const uid = useId().replace(/:/g, "");
  const gradient = `wordkonet-gold-${uid}`;

  return (
    <svg
      className={`wordmark wordmark-${variant}`}
      viewBox="0 0 590 120"
      width={variant === "home" ? 330 : 170}
      height={variant === "home" ? 67 : 35}
      role="img"
      aria-label="Word Connect"
      focusable="false"
      style={{ display: "block", maxWidth: "100%", height: "auto", overflow: "visible" }}
    >
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff4d6" />
          <stop offset="0.52" stopColor="#ffd477" />
          <stop offset="1" stopColor="#e9ad4a" />
        </linearGradient>
      </defs>
      <text
        x="295"
        y="88"
        textAnchor="middle"
        fill={`url(#${gradient})`}
        fontFamily="Manrope, DM Sans, sans-serif"
        fontSize="77"
        fontWeight="900"
        letterSpacing="-2.2"
      >
        WORD CONNECT
      </text>
    </svg>
  );
}
