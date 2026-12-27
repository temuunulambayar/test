"use client";
import { t } from "@/lib/i18n";
import { AnimatePresence, motion } from "framer-motion";
import { Check } from "lucide-react";
import { useMemo } from "react";
import { edgePath, dotPath } from "@/components/viewer/overlays";
import { STAGES, type StageId } from "@/lib/engine/detect";
import { CONTOURS, MESH_EDGES } from "@/lib/engine/landmarks";
import type { FaceView } from "@/lib/engine/types";
import { cx } from "@/lib/format";

/** Progress follows real pipeline events. The mesh shown is the one just detected. */
export function ScanScreen({ stage, preview, found, done }: { stage: StageId; preview: string; found: { image: string; face: FaceView } | null; done: boolean }) {
  const i = STAGES.findIndex((s) => s.id === stage), pct = done ? 100 : Math.round((100 * i) / STAGES.length);
  const v = found?.face;
  const p = useMemo(() => (v ? { m: edgePath(v, MESH_EDGES), c: edgePath(v, CONTOURS), d: dotPath(v) } : null), [v]);
  const ns = { vectorEffect: "non-scaling-stroke" as const, fill: "none" };
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mx-auto grid max-w-5xl items-center gap-8 md:grid-cols-[1fr_1fr] md:gap-14" aria-live="polite">
      <div className="frame relative mx-auto w-full max-w-md overflow-hidden rounded-2xl border border-line bg-panel" style={{ aspectRatio: v ? `${v.width}/${v.height}` : "4/5" }}>
        <AnimatePresence>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <motion.img key={found?.image ?? preview} src={found?.image ?? preview} alt={t("Photo being analysed")} className="absolute inset-0 size-full object-cover" initial={{ opacity: 0 }} animate={{ opacity: found ? 0.8 : 0.55 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }} />
        </AnimatePresence>
        {v && p && (
          <svg viewBox={`0 0 ${v.width} ${v.height}`} className="absolute inset-0 size-full" aria-hidden>
            <motion.path d={p.m} {...ns} stroke="#9db4ff" strokeWidth={0.7} initial={{ opacity: 0 }} animate={{ opacity: 0.45 }} transition={{ duration: 0.6 }} />
            <motion.path d={p.c} {...ns} stroke="#7d9bff" strokeWidth={1.4} initial={{ opacity: 0 }} animate={{ opacity: 0.95 }} transition={{ duration: 0.6, delay: 0.15 }} />
            <motion.path d={p.d} {...ns} stroke="#fff" strokeWidth={2.4} strokeLinecap="round" initial={{ opacity: 0 }} animate={{ opacity: 0.9 }} transition={{ delay: 0.3 }} />
          </svg>
        )}
        {!done && <div className="absolute inset-x-0 z-10 h-24 -translate-y-1/2 bg-[linear-gradient(transparent,rgb(91_130_255/0.22)_49%,#b9c9ff_50%,rgb(91_130_255/0.22)_51%,transparent)]" style={{ animation: "scan 2.6s ease-in-out infinite" }} />}
      </div>
      <div>
        <p className="num text-7xl leading-none font-medium tracking-tighter">{pct}<span className="text-3xl text-dim">%</span></p>
        <div className="mt-6 h-1 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={t("Analysis progress")}><motion.div className="h-full bg-accent" animate={{ width: `${pct}%` }} transition={{ duration: 0.4 }} /></div>
        <ol className="mt-8 space-y-4">
          {STAGES.map((s, k) => {
            const past = done || k < i, now = !done && k === i;
            return (
              <li key={s.id} className={cx("flex items-center gap-3.5 transition-colors duration-300", past ? "text-mute" : now ? "text-fg" : "text-dim/70")}>
                <span className={cx("grid size-6 place-items-center rounded-full border", past ? "border-accent/50 bg-accent/15 text-accent-2" : now ? "border-accent" : "border-line")}>{past ? <Check className="size-3.5" /> : now && <span className="size-2 animate-pulse rounded-full bg-accent" />}</span>{t(s.label)}
              </li>
            );
          })}
        </ol>
      </div>
    </motion.div>
  );
}
