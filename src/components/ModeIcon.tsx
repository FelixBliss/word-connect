type IconId = "solo" | "cpu" | "users" | "timer" | "back" | "lock" | "coin" | "star" | "gift" | "bolt" | "palette" | "check";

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
    case "coin":
      return <svg {...common}><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /></svg>;
    case "star":
      return <svg {...common}><path d="M12 3.5l2.6 5.5 6 .8-4.4 4.1 1.1 5.9L12 16.9l-5.3 2.9 1.1-5.9-4.4-4.1 6-.8Z" /></svg>;
    case "gift":
      return <svg {...common}><rect x="4" y="9" width="16" height="11" rx="2" /><path d="M3 9h18M12 9v11M12 9C10.5 5.8 7 5.5 7 7.5 7 9 9.5 9 12 9ZM12 9c1.5-3.2 5-3.5 5 -1.5C17 9 14.5 9 12 9Z" /></svg>;
    case "bolt":
      return <svg {...common}><path d="M13 3L5.5 13.5H11L10 21l7.5-10.5H12L13 3Z" /></svg>;
    case "palette":
      return <svg {...common}><path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.7-1.6 1.6-1.6H16a4.5 4.5 0 0 0 4.5-4.5C20.5 6.9 16.9 3.5 12 3.5Z" /><circle cx="7.5" cy="11" r="1" /><circle cx="10" cy="7.5" r="1" /><circle cx="14.5" cy="7.5" r="1" /></svg>;
    case "check":
      return <svg {...common}><path d="M5 12.5l4.2 4.2L19 7" /></svg>;
    default:
      return null;
  }
}
