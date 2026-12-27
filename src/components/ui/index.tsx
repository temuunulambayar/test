"use client";
import { t } from "@/lib/i18n";
import { animate, motion, useInView, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { cx, fmt } from "@/lib/format";
import type { MetricResult } from "@/lib/engine/types";
import { METRIC } from "@/lib/engine/metrics";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-2.5 whitespace-nowrap", className)}>
      <svg viewBox="0 0 28 28" className="size-7" fill="none" aria-hidden>
        <path d="M2 8V2h6M20 2h6v6M26 20v6h-6M8 26H2v-6" stroke="var(--color-fg)" strokeWidth="1.8" />
        <path d="M14 5.5c-4.4 0-6.6 3.2-6.4 7.6.2 4.8 3 9.4 6.4 9.4" stroke="var(--color-fg)" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M14 5.5c4.4 0 6.6 3.2 6.4 7.6-.2 4.8-3 9.4-6.4 9.4" stroke="var(--color-accent)" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="0.1 3.2" />
      </svg>
      <span className="text-[15px] font-semibold tracking-tight">FACEFRAME<span className="ml-1 font-normal text-mute">AI</span></span>
    </span>
  );
}

const BTN = {
  primary: "bg-accent text-ink font-semibold hover:bg-accent-2 shadow-[0_8px_30px_-10px_rgb(91_130_255/0.7)]",
  secondary: "border border-line-2 bg-panel text-fg hover:bg-raise hover:border-dim",
  ghost: "text-mute hover:text-fg hover:bg-raise",
  danger: "border border-line-2 text-bad hover:bg-bad/10 hover:border-bad/50",
};
const base = "inline-flex items-center justify-center gap-2 rounded-xl whitespace-nowrap transition duration-200 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40 select-none";
const size = { md: "h-10 px-4 text-sm", lg: "h-12 px-6 text-[15px]" };
type Look = { look?: keyof typeof BTN; s?: keyof typeof size };
export function Button({ look = "secondary", s = "md", className, ...p }: ComponentProps<"button"> & Look) {
  return <button type="button" className={cx(base, size[s], BTN[look], className)} {...p} />;
}
export function ButtonLink({ look = "secondary", s = "md", className, ...p }: ComponentProps<typeof Link> & Look) {
  return <Link className={cx(base, size[s], BTN[look], className)} {...p} />;
}

export function Counter({ value, digits = 0 }: { value: number; digits?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true });
  const still = useReducedMotion();
  const from = useRef(0);
  useEffect(() => {
    if (!ref.current || !seen) return;
    if (still) { ref.current.textContent = value.toFixed(digits); return; }
    const c = animate(from.current, value, { duration: 1.1, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => { from.current = v; if (ref.current) ref.current.textContent = v.toFixed(digits); } });
    return () => c.stop();
  }, [value, seen, still, digits]);
  return <span ref={ref} aria-label={value.toFixed(digits)}>0</span>;
}

/** Circular score. One hue for every score: a lower value isn't a warning. */
export function Ring({ score, size: px = 96, stroke = 6, big }: { score: number | null; size?: number; stroke?: number; big?: boolean }) {
  const r = (px - stroke) / 2, c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: px, height: px }}>
      <svg viewBox={`0 0 ${px} ${px}`} className="-rotate-90" aria-hidden>
        <circle cx={px / 2} cy={px / 2} r={r} fill="none" stroke="var(--color-line)" strokeWidth={stroke} strokeDasharray={score == null ? "2 6" : undefined} />
        {score != null && (
          <motion.circle cx={px / 2} cy={px / 2} r={r} fill="none" stroke="var(--color-accent)" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c}
            initial={{ strokeDashoffset: c }} whileInView={{ strokeDashoffset: c * (1 - score / 100) }} viewport={{ once: true }} transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }} />
        )}
      </svg>
      <span className={cx("num absolute inset-0 grid place-items-center font-medium", big ? "text-5xl" : px > 70 ? "text-2xl" : "text-sm")}>{score == null ? <span className="text-dim" aria-label={t("Unavailable")}>–</span> : <Counter value={score} />}</span>
    </div>
  );
}

/** Where a value falls relative to the reference band. The signature chart of the product. */
export function RangeGauge({ m, compact }: { m: MetricResult; compact?: boolean }) {
  const def = METRIC[m.id];
  if (m.value == null || m.z == null) return null;
  const lo = def.oneSided ? -1 : -4, hi = def.oneSided ? 5 : 4;
  const at = (z: number) => `${(100 * (Math.min(hi, Math.max(lo, z)) - lo)) / (hi - lo)}%`;
  const off = m.z > hi || m.z < lo;
  return (
    <div className="w-full" role="img" aria-label={`${t(def.name)}: ${fmt(m.value, def.unit)}, ${t("Reference")} ${fmt(m.ref, def.unit)}`}>
      <div className="relative h-5">
        <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-line-2" />
        <div className="absolute top-1/2 h-2 -translate-y-1/2 rounded-sm bg-accent/25" style={{ left: at(def.oneSided ? lo : -0.5), right: `calc(100% - ${at(0.5)})` }} />
        <motion.div className={cx("absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-fg ring-[3px] ring-panel", off && "rounded-sm")} initial={{ left: at(0), opacity: 0 }} whileInView={{ left: at(m.z), opacity: 1 }} viewport={{ once: true }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} />
      </div>
      {!compact && (
        <div className="relative mt-0.5 h-4 text-[11px] text-dim">
          <span className="num absolute -translate-x-1/2" style={{ left: at(0) }}>{def.oneSided ? `≤ ${fmt(m.ref, def.unit)}` : fmt(m.ref, def.unit)}</span>
          {!def.oneSided && <><span className="absolute left-0">{t("lower")}</span><span className="absolute right-0">{t("higher")}</span></>}
          {def.oneSided && <span className="absolute right-0">{t("more")}</span>}
        </div>
      )}
    </div>
  );
}

export function Bar({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cx("h-1.5 w-full overflow-hidden rounded-full bg-line", className)}>
      <motion.div className="h-full rounded-full bg-accent" initial={{ width: 0 }} whileInView={{ width: `${value}%` }} viewport={{ once: true }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} />
    </div>
  );
}

export function Switch({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-6">
      <label htmlFor={id} className="text-sm"><span className="block font-medium">{label}</span>{hint && <span className="mt-1 block text-mute">{hint}</span>}</label>
      <button id={id} type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className={cx("relative mt-0.5 h-6 w-11 shrink-0 rounded-full border transition-colors", checked ? "border-accent bg-accent" : "border-line-2 bg-raise")}>
        <span className={cx("absolute top-1/2 left-0.5 size-[18px] -translate-y-1/2 rounded-full transition-transform duration-200", checked ? "translate-x-5 bg-ink" : "bg-mute")} />
      </button>
    </div>
  );
}

export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} className="card m-auto w-[min(26rem,calc(100vw-2rem))] p-0 text-fg backdrop:bg-ink/75 backdrop:backdrop-blur-sm">
      <div className="p-6"><h2 className="text-lg font-semibold">{title}</h2><div className="mt-2 text-sm leading-relaxed text-mute">{children}</div></div>
    </dialog>
  );
}

export function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return <motion.div className={className} initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }} transition={{ duration: 0.6, delay, ease: [0.16, 1, 0.3, 1] }}>{children}</motion.div>;
}

export function useMounted() { const [m, set] = useState(false); useEffect(() => set(true), []); return m; }
