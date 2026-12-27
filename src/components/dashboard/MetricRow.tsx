"use client";
import { t, tAll } from "@/lib/i18n";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { useId } from "react";
import { RangeGauge } from "@/components/ui";
import { FaceViewer } from "@/components/viewer/FaceViewer";
import { CATEGORIES, CONFIDENCE, position, reading } from "@/lib/content";
import { METRIC } from "@/lib/engine/metrics";
import type { Confidence, MetricResult } from "@/lib/engine/types";
import { cx, fmt } from "@/lib/format";

export function ConfidenceDots({ c, text }: { c: Confidence; text?: boolean }) {
  const n = { low: 1, medium: 2, high: 3 }[c];
  return <span className="inline-flex items-center gap-1.5 text-xs text-mute" title={t(CONFIDENCE[c])}><span className="flex items-end gap-0.5" aria-hidden>{[1, 2, 3].map((k) => <span key={k} className={cx("w-1 rounded-sm", k <= n ? "bg-accent-2" : "bg-line-2")} style={{ height: 3 + k * 3 }} />)}</span><span className={text ? "" : "sr-only"}>{t(CONFIDENCE[c])}</span></span>;
}

export function MetricRow({ m, open, onToggle, onHover }: { m: MetricResult; open: boolean; onToggle: () => void; onHover?: (on: boolean) => void }) {
  const d = METRIC[m.id], id = useId(), off = m.value == null;
  return (
    <div className={cx("transition-colors", open && "bg-raise/50")} onMouseEnter={() => onHover?.(true)} onMouseLeave={() => onHover?.(false)}>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={onToggle} className="grid w-full grid-cols-[1fr_auto_auto] items-center gap-x-4 px-4 py-3.5 text-left sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_5.5rem_auto] sm:px-5">
        <span className="min-w-0"><span className={cx("block text-[15px]", off && "text-mute")}>{t(d.name)}</span><span className="mt-0.5 flex items-center gap-2 text-xs text-dim">{t(position(m))}{m.confidence && <ConfidenceDots c={m.confidence} />}</span></span>
        <span className="hidden sm:block">{!off && m.z != null && <RangeGauge m={m} compact />}</span>
        <span className={cx("num text-right text-lg", off && "text-dim")}>{fmt(m.value, d.unit)}</span>
        <ChevronDown className={cx("size-4 text-dim transition-transform duration-300", open && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div id={id} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }} className="overflow-hidden">
            <div className="space-y-4 px-4 pb-5 text-sm leading-relaxed sm:px-5">
              <p className="text-[15px]">{t(reading(m))}</p>
              {!off && m.z != null && <RangeGauge m={m} />}
              {!off && m.segments.length > 0 && <div className="mx-auto max-w-sm lg:hidden"><FaceViewer highlight={m.segments} highlightView={m.view} focus={CATEGORIES[m.category].focus} controls={false} /></div>}
              {m.caveats.length > 0 && <p className="rounded-lg border border-line-2 bg-ink px-3 py-2 text-mute"><span className="text-fg">{t(CONFIDENCE[m.confidence!])}.</span> {tAll(m.caveats)}</p>}
              <dl className="grid gap-x-6 gap-y-3 text-mute sm:grid-cols-[6rem_1fr]"><dt className="text-dim">{t("Meaning")}</dt><dd>{t(d.what)}</dd><dt className="text-dim">{t("Calculation")}</dt><dd>{t(d.how)}</dd><dt className="text-dim">{t("Limits")}</dt><dd>{t(d.limits)}</dd>{m.score != null && <><dt className="text-dim">{t("Score")}</dt><dd className="num text-fg">{Math.round(m.score)} / 100</dd></>}</dl>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
