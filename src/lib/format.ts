import { lang, num } from "./i18n";
import type { Unit } from "./engine/types";

export function fmt(v: number | null | undefined, unit: Unit): string {
  if (v == null) return "–";
  switch (unit) {
    case "ratio": return num(v, 2);
    case "deg": return `${num(v)}°`;
    case "pct": return `${num(v)}%`;
    case "mm": return `${v.toFixed(0)} mm`;
    case "px": return `${v.toFixed(0)} px`;
    default: return v.toFixed(0);
  }
}
export const day = (t: number) => new Intl.DateTimeFormat(lang() === "de" ? "de-DE" : "en-GB", { day: "numeric", month: "short", year: "numeric" }).format(t);
export const dayTime = (t: number) => new Intl.DateTimeFormat(lang() === "de" ? "de-DE" : "en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(t);
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
