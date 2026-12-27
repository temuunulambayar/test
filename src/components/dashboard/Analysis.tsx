"use client";
import { t, useLang } from "@/lib/i18n";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { RegionChart, SidesChart, ThirdsChart } from "@/components/charts";
import { Bar, Ring } from "@/components/ui";
import { FaceViewer } from "@/components/viewer/FaceViewer";
import { CATEGORIES } from "@/lib/content";
import { suitability, suitabilityScore } from "@/lib/engine/analyze";
import { METRIC } from "@/lib/engine/metrics";
import type { CategoryId, Report } from "@/lib/engine/types";
import { cx } from "@/lib/format";
import { useApp } from "@/lib/store";
import { MetricRow } from "./MetricRow";

const ORDER: CategoryId[] = ["harmony", "symmetry", "structure", "eyes", "nose", "lips", "skin"];

export function Analysis() {
  useLang();
  const report = useApp((s) => s.report)!;
  const [cat, setCat] = useState<CategoryId | null>("harmony"), [sel, setSel] = useState<string | null>(null), [hot, setHot] = useState<string | null>(null);
  useEffect(() => {
    const go = () => { const h = location.hash.slice(1) as CategoryId; if (!ORDER.includes(h)) return; setCat(h); const m = new URLSearchParams(location.search).get("m"); if (m && METRIC[m]) setSel(m); setTimeout(() => document.getElementById(h)?.scrollIntoView({ block: "start" }), 380); };
    go(); addEventListener("hashchange", go); return () => removeEventListener("hashchange", go);
  }, []);
  const active = report.metrics.find((m) => m.id === (hot ?? sel) && m.category === cat && m.value != null);
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)]">
      <div className="z-20 lg:sticky lg:top-20 lg:self-start">
        <FaceViewer highlight={active?.segments} highlightView={active?.view} focus={cat ? CATEGORIES[cat].focus : null} showSpots={cat === "skin"} />
        <p className="mt-3 min-h-5 px-1 text-sm text-mute" aria-live="polite">{active ? <>{t("Showing")} <span className="text-warm-2">{t(METRIC[active.id].name)}</span></> : t("Open a measurement to see it on the photo.")}</p>
      </div>
      <div className="space-y-3">
        {ORDER.map((id) => {
          const c = CATEGORIES[id], on = cat === id, score = id === "skin" ? (report.sample ? null : suitabilityScore(report)) : report.scores.find((s) => s.id === id)!.score;
          const rows = report.metrics.filter((m) => m.category === id);
          return (
            <section key={id} id={id} className={cx("card scroll-mt-20 overflow-hidden transition-colors", on && "border-line-2")}>
              <h2><button type="button" aria-expanded={on} onClick={() => { setCat(on ? null : id); setSel(null); }} className="flex w-full items-center gap-4 p-4 text-left transition-colors hover:bg-raise/60 sm:p-5">
                <Ring score={score} size={58} stroke={4.500} /><span className="flex-1"><span className="block text-lg font-medium">{t(c.name)}</span><span className="mt-0.5 block text-sm text-mute">{t(id === "skin" ? (report.sample ? "Needs a camera photo" : "Score rates the photo only") : `${rows.filter((m) => m.value != null).length} of ${rows.length} measured`)}</span></span>
                <ChevronDown className={cx("size-5 text-dim transition-transform duration-300", on && "rotate-180")} />
              </button></h2>
              <AnimatePresence initial={false}>
                {on && (
                  <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }} className="overflow-hidden">
                    <p className="border-t border-line px-4 py-5 leading-relaxed text-mute sm:px-5">{t(c.intro)}</p>
                    {id === "harmony" && <div className="px-4 pb-6 sm:px-5"><ThirdsChart report={report} /></div>}
                    {id === "symmetry" && <div className="grid gap-8 px-4 pb-6 sm:px-5"><div><h3 className="mb-2 text-sm">{t("Average difference by region")}</h3><RegionChart report={report} /></div><div><h3 className="mb-4 text-sm">{t("Side by side")}</h3><SidesChart report={report} /></div></div>}
                    {id === "skin" ? <Skin report={report} /> : <div className="divide-y divide-line border-t border-line">{rows.map((m) => <MetricRow key={m.id} m={m} open={sel === m.id} onToggle={() => setSel(sel === m.id ? null : m.id)} onHover={(h) => setHot(h ? m.id : null)} />)}</div>}
                  </motion.div>
                )}
              </AnimatePresence>
            </section>
          );
        })}
      </div>
    </div>
  );
}

export function skinFacts(r: Report): { label: string; value: string; text: string }[] {
  const s = r.image; if (!s) return [];
  if (s.texture == null || s.colorVariation == null) return [{ label: "Visible skin detail", value: "Unavailable", text: s.skinCoverage <= 0.5 ? "Hair or an accessory covers most of the cheeks and forehead." : `The face is only ${s.faceWidthPx} px wide. At least 180 px is needed to see surface detail.` }];
  return [
    { label: "Visible texture", value: s.texture < 1.2 ? "Smooth" : s.texture < 2.2 ? "Moderate" : "Pronounced", text: `Fine brightness variation of ${s.texture.toFixed(1)} L* on cheeks and forehead. Low resolution, filters and soft light lower this value.` },
    { label: "Localised spots", value: String(s.spots.length), text: "Small areas darker or redder than the skin right around them, marked on the photo. They can be freckles, moles, stubble, blemishes or shadows." },
    { label: "Colour variation", value: s.colorVariation < 3 ? "Even" : s.colorVariation < 4.5 ? "Slight" : "Noticeable", text: `Colour differs by ${s.colorVariation.toFixed(1)} units (CIELAB) between areas. Mixed light sources raise this value.` },
  ];
}

function Skin({ report }: { report: Report }) {
  const facts = skinFacts(report);
  return (
    <div className="space-y-8 px-4 pb-6 sm:px-5">
      <div><h3 className="mb-4 text-sm">{t("Photo suitability")}</h3><ul className="space-y-4">{suitability(report).map((s) => <li key={s.id}><div className="flex items-baseline justify-between gap-4 text-[15px]"><span>{t(s.label)} <span className="text-sm text-mute">{t(s.detail)}</span></span><span className="num">{Math.round(s.score)}</span></div><Bar value={s.score} className="mt-2" />{s.score < 70 && <p className="mt-1.5 text-sm text-dim">{t(s.tip)}</p>}</li>)}</ul></div>
      <div><h3 className="mb-3 text-sm">{t("Visible skin")}</h3>{facts.length ? <dl className="divide-y divide-line rounded-xl border border-line">{facts.map((f) => <div key={f.label} className="p-4"><div className="flex justify-between gap-4"><dt>{t(f.label)}</dt><dd className="font-medium">{t(f.value)}</dd></div><p className="mt-1.5 text-sm leading-relaxed text-mute">{t(f.text)}</p></div>)}</dl> : <p className="text-sm text-mute">{t("Unavailable. The sample is a rendered face without real skin or camera properties.")}</p>}</div>
      <p className="text-sm leading-relaxed text-dim">{t("This describes pixels in one photo. It can't recognise or rule out any skin condition. If something on your skin worries you, see a doctor.")}</p>
    </div>
  );
}
