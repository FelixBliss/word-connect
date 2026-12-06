import type { PlayableModeId } from "../features/modes/modeTiles";

type IconId = PlayableModeId | "cpu" | "users" | "back" | "lock";

/** Minimal line icons for the mode tiles. Decorative only; labels carry the meaning. */
export function ModeIcon({ id, size = 28 }: { id: IconId; size?: number }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true, focusable: false };
  switch (id) {
    case "campaign":
      return <svg {...common}><path d="M4 6.5l5-2 6 2 5-2v13l-5 2-6-2-5 2v-13ZM9 4.5v13M15 6.5v13" /></svg>;
    case "endless":
      return <svg {...common}><path d="M12 12c-1.6-2.4-3.3-3.8-5.2-3.8a3.8 3.8 0 0 0 0 7.6c1.9 0 3.6-1.4 5.2-3.8Zm0 0c1.6 2.4 3.3 3.8 5.2 3.8a3.8 3.8 0 0 0 0-7.6c-1.9 0-3.6 1.4-5.2 3.8Z" /></svg>;
    case "daily":
      return <svg {...common}><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></svg>;
    case "custom":
      return <svg {...common}><path d="M4 7h9M17 7h3M4 17h3M11 17h9M4 12h5M13 12h7" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /><circle cx="11" cy="12" r="2" /></svg>;
    case "random":
      return <svg {...common}><rect x="4" y="4" width="16" height="16" rx="4" /><circle cx="9" cy="9" r="0.8" /><circle cx="15" cy="15" r="0.8" /><circle cx="12" cy="12" r="0.8" /></svg>;
    case "cpu":
      return <svg {...common}><rect x="6" y="6" width="12" height="12" rx="2.5" /><path d="M9.5 3v3M14.5 3v3M9.5 18v3M14.5 18v3M3 9.5h3M3 14.5h3M18 9.5h3M18 14.5h3" /></svg>;
    case "users":
      return <svg {...common}><circle cx="9" cy="8.5" r="3.2" /><path d="M3.5 19c.5-3.2 2.8-5 5.5-5s5 1.8 5.5 5M16 5.5a3 3 0 0 1 0 6" /></svg>;
    case "back":
      return <svg {...common}><path d="M15 5l-7 7 7 7" /></svg>;
    case "lock":
      return <svg {...common}><rect x="5" y="10.5" width="14" height="10" rx="2" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></svg>;
  }
}
