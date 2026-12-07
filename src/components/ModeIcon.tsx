type IconId = "solo" | "cpu" | "users" | "timer" | "back" | "lock";

/** Minimal line icons for the mode tiles. Decorative only; labels carry the meaning. */
export function ModeIcon({ id, size = 28 }: { id: IconId; size?: number }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true, focusable: false };
  switch (id) {
    case "solo":
      return <svg {...common}><path d="M4 6.5l5-2 6 2 5-2v13l-5 2-6-2-5 2v-13ZM9 4.5v13M15 6.5v13" /></svg>;
    case "cpu":
      return <svg {...common}><rect x="6" y="6" width="12" height="12" rx="2.5" /><path d="M9.5 3v3M14.5 3v3M9.5 18v3M14.5 18v3M3 9.5h3M3 14.5h3M18 9.5h3M18 14.5h3" /></svg>;
    case "users":
      return <svg {...common}><circle cx="9" cy="8.5" r="3.2" /><path d="M3.5 19c.5-3.2 2.8-5 5.5-5s5 1.8 5.5 5M16 5.5a3 3 0 0 1 0 6" /></svg>;
    case "timer":
      return <svg {...common}><circle cx="12" cy="13" r="7.5" /><path d="M12 9.5V13l2.5 1.5M9.5 3h5M12 3v2.5" /></svg>;
    case "back":
      return <svg {...common}><path d="M15 5l-7 7 7 7" /></svg>;
    case "lock":
      return <svg {...common}><rect x="5" y="10.5" width="14" height="10" rx="2" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></svg>;
    default:
      return null;
  }
}
