"use client";
import { create } from "zustand";
import { fmt } from "./format";
import type { Unit } from "./engine/types";
import { DE } from "./de";
import { LANG_KEY as KEY } from "./lang-script";

export type Lang = "en" | "de";
/** Always starts in English so the first client render matches the prerendered page. */
export const useLang = create<{ lang: Lang }>(() => ({ lang: "en" }));
export const lang = () => useLang.getState().lang;

const norm = (s: string) => s.replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
const exact = new Map<string, string>();
const patterns: { re: RegExp; to: string; weight: number }[] = [];
for (const [k, v] of Object.entries(DE)) {
  const key = norm(k);
  exact.set(key, v);
  if (key.includes("{}")) patterns.push({ re: new RegExp(`^${key.split("{}").map((p) => p.replace(/[.*+?^$()|[\]\\{}]/g, "\\$&")).join("(.+?)")}$`), to: v, weight: key.length });
}
patterns.sort((a, b) => b.weight - a.weight);

/** Texts without a translation. The end-to-end test fails if any turn up. */
export const missing = new Set<string>();

function german(s: string, quiet = false): string {
  const n = norm(s);
  const hit = exact.get(n);
  if (hit != null) return hit;
  if (/^-?\d+\.\d+$/.test(n)) return n.replace(".", ",");
  if (!/[A-Za-z]{2}/.test(n)) return s;
  for (const p of patterns) {
    const m = p.re.exec(n);
    if (m) { let i = 1; return p.to.replace(/\{\}/g, () => german(m[i++], true)); }
  }
  if (!quiet || /[a-z]{2,} [a-z]{2,}/.test(n)) missing.add(n);
  return s;
}

/**
 * Translates English source text. Keys may contain {} for inserted values, so
 * finished sentences such as "Head turned 12° to the side." are translated too,
 * including those inside reports saved earlier in the other language.
 * Components that call this must subscribe with useLang(), or have a parent that does.
 */
export const t = (s: string) => (lang() === "de" ? german(s) : s);
/** Several finished sentences, each with its own entry. */
export const tAll = (list: string[]) => list.filter(Boolean).map(t).join(" ");
export const num = (v: number, digits = 1) => { const s = v.toFixed(digits); return lang() === "de" ? s.replace(".", ",") : s; };

/** Translated text for server-rendered pages. **double asterisks** mark emphasis. */
export function T({ children }: { children: string }) {
  useLang();
  return <>{t(children).split(/\*\*(.+?)\*\*/).map((p, i) => (i % 2 ? <strong key={i}>{p}</strong> : p))}</>;
}

/** A number in the chosen language, for server-rendered pages. */
export function Num({ v, unit }: { v: number | null; unit?: Unit }) {
  useLang();
  return <>{unit || v == null ? fmt(v, unit!) : String(+v.toPrecision(2)).replace(".", lang() === "de" ? "," : ".")}</>;
}

export function setLang(l: Lang, save = true) {
  if (save) try { localStorage.setItem(KEY, l); } catch { /* storage blocked */ }
  document.documentElement.lang = l;
  useLang.setState({ lang: l });
}
export function initLang() {
  let l: string | null = null;
  try { l = localStorage.getItem(KEY); } catch { /* storage blocked */ }
  setLang(l === "de" || l === "en" ? l : navigator.language.startsWith("de") ? "de" : "en", false);
  document.documentElement.classList.remove("lang-pending");
  (window as unknown as { __missing: Set<string> }).__missing = missing;
}
export function LangSwitch({ className = "" }: { className?: string }) {
  const { lang: now } = useLang();
  return (
    <div role="group" aria-label={now === "de" ? "Sprache" : "Language"} className={`inline-flex shrink-0 rounded-xl border border-line bg-ink p-0.5 ${className}`}>
      {([["de", "Deutsch"], ["en", "English"]] as const).map(([l, name]) => (
        <button key={l} type="button" lang={l} aria-label={name} title={name} aria-pressed={now === l} onClick={() => setLang(l)} className={`h-8 rounded-[10px] px-2.5 text-xs font-medium uppercase transition-colors ${now === l ? "bg-raise text-fg" : "text-dim hover:text-fg"}`}>{l}</button>
      ))}
    </div>
  );
}
