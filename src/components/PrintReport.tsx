"use client";
import { LangSwitch, t, useLang } from "@/lib/i18n";
import { ArrowLeft, Printer } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { skinFacts } from "@/components/dashboard/Analysis";
import { annotate } from "@/lib/annotate";
import { CATEGORIES, CONFIDENCE, reading, title, SCORE_NAMES } from "@/lib/content";
import { suitability } from "@/lib/engine/analyze";
import { METRIC } from "@/lib/engine/metrics";
import { recommend } from "@/lib/engine/recommendations";
import type { CategoryId } from "@/lib/engine/types";
import { dayTime, fmt } from "@/lib/format";
import { useApp } from "@/lib/store";
import { Button, ButtonLink } from "./ui";

export function PrintReport() {
  useLang();
  const { report: r, front, profile, status } = useApp(); const [img, setImg] = useState<string[]>([]);
  const recs = useMemo(() => (r ? recommend(r) : []), [r]);
  useEffect(() => { let on = true; if (r && front) void Promise.all([annotate(r, front, "front"), ...(r.profile && profile ? [annotate(r, profile, "profile")] : [])]).then((a) => on && setImg(a.map((x) => x.data))); return () => { on = false; }; }, [r, front, profile]);
  if (status === "loading") return <main className="wrap py-10"><div className="skeleton mx-auto h-[80vh] max-w-[210mm] rounded-lg" /></main>;
  if (!r) return <main className="wrap grid min-h-dvh content-center justify-items-center text-center"><h1 className="text-3xl font-semibold">{t("No report open")}</h1><p className="mt-3 text-mute">{t("Open a report first, then print it from the dashboard.")}</p><ButtonLink href="/dashboard" look="primary" className="mt-6">{t("Open dashboard")}</ButtonLink></main>;
  const muted = "text-[#5b6476]";
  return (
    <div>
      <div className="no-print sticky top-0 z-10 border-b border-line bg-ink/90 backdrop-blur-xl"><div className="wrap flex h-16 items-center justify-between"><ButtonLink href="/dashboard" look="ghost"><ArrowLeft className="size-4" />{t("Dashboard")}</ButtonLink><LangSwitch className="ml-auto mr-3" /><Button look="primary" onClick={() => print()} disabled={!img.length}><Printer className="size-4" />{t("Print")}</Button></div></div>
      <main className="mx-auto my-8 max-w-[210mm] bg-white px-6 py-10 text-[13px] leading-relaxed text-[#10131a] sm:px-[16mm] print:m-0 print:max-w-none print:p-0">
        <header className={`flex justify-between border-b border-[#dde1e8] pb-3 ${muted}`}><span className="font-semibold text-[#10131a]">FACEFRAME AI</span><span>{r.sample ? t("Computer-generated face") : dayTime(r.createdAt)}</span></header>
        <h1 className="mt-6 text-3xl font-semibold">{title(r)}</h1><p className={`mt-1 ${muted}`}>{t("Scores show closeness to a reference, not attractiveness.")}</p>
        <div className="mt-6 grid grid-cols-[0.8fr_1fr] gap-8 break-inside-avoid">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <div className="space-y-3">{img.map((s, i) => <img key={i} src={s} alt={t(i ? "Your side photo" : "Your front photo")} className="w-full" />)}</div>
          <ul className="space-y-4">{r.scores.map((s) => <li key={s.id}><div className="flex justify-between text-sm"><span>{t(SCORE_NAMES[s.id])}</span><b>{s.score == null ? t("n/a") : Math.round(s.score)}</b></div><div className="mt-1 h-1.5 rounded bg-[#e6e9ef] [print-color-adjust:exact]"><div className="h-full rounded bg-[#4066e0]" style={{ width: `${s.score ?? 0}%` }} /></div></li>)}<li className={muted}>{t("Closest outline:")} {t(r.shape.name)}. {t(r.shape.reason)}</li></ul>
        </div>
        {(["harmony", "symmetry", "structure", "eyes", "nose", "lips"] as CategoryId[]).map((c) => (
          <section key={c} className="mt-9"><h2 className="break-after-avoid text-lg font-semibold">{t(CATEGORIES[c].name)}</h2>
            <div className="overflow-x-auto"><table className="mt-2 w-full border-collapse"><thead><tr className={`text-left text-xs ${muted}`}><th className="py-1 font-normal">{t("Measurement")}</th><th className="px-3 text-right font-normal">{t("Value")}</th><th className="px-3 text-right font-normal">{t("Reference")}</th><th className="px-3 text-right font-normal">{t("Score")}</th><th className="text-right font-normal">{t("Confidence")}</th></tr></thead>
              <tbody>{r.metrics.filter((m) => m.category === c).map((m) => { const d = METRIC[m.id]; return <tr key={m.id} className="break-inside-avoid border-t border-[#dde1e8] align-top"><td className="py-2"><b className="font-medium">{t(d.name)}</b><div className={`text-xs ${muted}`}>{t(reading(m))}</div></td><td className="px-3 py-2 text-right whitespace-nowrap">{fmt(m.value, d.unit)}</td><td className={`px-3 py-2 text-right whitespace-nowrap ${muted}`}>{fmt(m.ref, d.unit)}</td><td className="px-3 py-2 text-right">{m.score == null ? "–" : Math.round(m.score)}</td><td className={`py-2 text-right ${muted}`}>{m.confidence ? t(m.confidence) : "–"}</td></tr>; })}</tbody></table></div></section>
        ))}
        {r.image && <section className="mt-9 break-inside-avoid"><h2 className="text-lg font-semibold">{t(CATEGORIES.skin.name)}</h2><ul className="mt-2">{suitability(r).map((s) => <li key={s.id} className="flex justify-between border-t border-[#dde1e8] py-1.5"><span>{t(s.label)} <span className={muted}>{t(s.detail)}</span></span><span>{Math.round(s.score)}</span></li>)}{skinFacts(r).map((f) => <li key={f.label} className="flex justify-between border-t border-[#dde1e8] py-1.5"><span>{t(f.label)}</span><span>{t(f.value)}</span></li>)}</ul></section>}
        <section className="mt-9"><h2 className="break-after-avoid text-lg font-semibold">{t("Recommendations")}</h2>{recs.map((x) => <div key={x.id} className="mt-3 break-inside-avoid"><b className="font-medium">{t(x.title)}</b><p>{t(x.body)}</p><p className={`text-xs ${muted}`}>{t(x.why)}</p></div>)}</section>
        <p className={`mt-9 border-t border-[#dde1e8] pt-4 text-xs ${muted}`}>{t("References are descriptive, not beauty standards. Landmarks follow visible skin, not bone. This report isn't medical advice.")}</p>
      </main>
    </div>
  );
}
