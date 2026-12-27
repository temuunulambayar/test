import type { Unit } from "./engine/types";

export function fmt(v: number | null | undefined, unit: Unit): string {
  if (v == null) return "–";
  switch (unit) {
    case "ratio": return v.toFixed(2);
    case "deg": return `${v.toFixed(1)}°`;
    case "pct": return `${v.toFixed(1)}%`;
    case "mm": return `${v.toFixed(0)} mm`;
    case "px": return `${v.toFixed(0)} px`;
    default: return v.toFixed(0);
  }
}
export const day = (t: number) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(t);
export const dayTime = (t: number) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(t);
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
