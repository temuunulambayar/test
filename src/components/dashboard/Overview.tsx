"use client";
import { t, useLang } from "@/lib/i18n";
import { ArrowRight, CircleCheck, Info } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CategoryChart, SidesChart, ThirdsChart } from "@/components/charts";
import { FaceViewer } from "@/components/viewer/FaceViewer";
import { Counter, RangeGauge, Reveal, Ring } from "@/components/ui";
import { reading, SCORE_NAMES } from "@/lib/content";
import { METRIC, METRICS } from "@/lib/engine/metrics";
import { recommend } from "@/lib/engine/recommendations";
import type { MetricResult, ScoreId } from "@/lib/engine/types";
import { fmt } from "@/lib/format";
import { useApp } from "@/lib/store";
import { suitabilityScore } from "@/lib/engine/analyze";

const TARGET: Record<ScoreId, string> = { harmony: "harmony", proportions: "harmony", symmetry: "symmetry", structure: "structure", eyes: "eyes", nose: "nose", lips: "lips" };
export const Head = ({ title, sub, href, link }: { title: string; sub?: string; href?: string; link?: string }) => <div className="mb-5 flex items-end justify-between gap-4"><div><h2 className="text-lg font-medium">{title}</h2>{sub && <p className="mt-1 text-sm text-mute">{sub}</p>}</div>{href && <Link href={href} className="flex shrink-0 items-center gap-1.5 text-sm text-accent-2 hover:text-fg">{link}<ArrowRight className="size-3.5" /></Link>}</div>;

export function Overview() {
  useLang();
  const report = useApp((s) => s.report)!;
  const [hot, setHot] = useState<MetricResult | null>(null);
  const got = report.metrics.filter((m) => m.value != null);
  const recs = useMemo(() => recommend(report), [report]);
  const harmony = report.scores.find((s) => s.id === "harmony")!;
  const notable = useMemo(() => report.metrics.filter((m) => m.z != null && m.confidence !== "low" && m.category !== "symmetry").sort((a, b) => Math.abs(b.z!) - Math.abs(a.z!)).slice(0, 4), [report]);
  const main = ["length-width", "fwhr", "eye-spacing", "jaw-width", "nose-width", "lip-ratio"].map((id) => report.metrics.find((m) => m.id === id)!);
  const tops = recs.filter((r) => r.basis === "measured").slice(0, 3);
  const hoverProps = (m: MetricResult) => ({ onMouseEnter: () => setHot(m), onMouseLeave: () => setHot(null), onFocus: () => setHot(m), onBlur: () => setHot(null) });
  return (
    <div className="space-y-4">
      {report.notices.map((n) => <p key={n} className="flex gap-3 rounded-xl border border-line-2 bg-panel px-4 py-3 text-sm text-mute"><Info className="mt-0.5 size-4 shrink-0 text-accent-2" />{t(n)}</p>)}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,0.84fr)_minmax(0,1fr)]">
        <FaceViewer highlight={hot?.segments} highlightView={hot?.view} className="self-start lg:sticky lg:top-20" />
        <div className="space-y-4">
          <section className="card p-5 sm:p-7">
            <div className="flex flex-wrap items-center gap-x-8 gap-y-6">
              <Ring score={harmony.score} size={168} stroke={9} big />
              <div className="min-w-[13rem] flex-1">
                <h2 className="text-2xl font-semibold">{t("Facial harmony")}</h2>
                <p className="mt-2 leading-relaxed text-mute">{t("How closely your overall proportions match the reference. It isn't a rating of attractiveness.")}</p>
                <p className="mt-4 text-sm text-mute">{t("Closest outline:")} <span className="text-fg">{t(report.shape.name)}</span></p>
              </div>
            </div>
            <div className="mt-7 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-3">
              {report.scores.filter((s) => s.id !== "harmony").map((s) => (
                <Link key={s.id} href={`/dashboard/analysis#${TARGET[s.id]}`} className="flex items-center gap-3 bg-panel p-3.5 transition-colors hover:bg-raise"><Ring score={s.score} size={52} stroke={4} /><span className="text-[13px] leading-snug">{t(SCORE_NAMES[s.id])}<span className="mt-0.5 block text-xs text-dim">{t(`${s.used} of ${s.total} values`)}</span></span></Link>
              ))}
            </div>
          </section>
          <section className="card grid gap-5 p-5 sm:grid-cols-3 sm:p-6">
            <Fact label={t("Analysis")} value={<span className="flex items-center gap-2 font-sans text-xl tracking-tight"><CircleCheck className="size-5 text-accent-2" />{t("Complete")}</span>} note={t(report.profile ? "Front and side view" : "Front view only")} />
            <Fact label={t("Measurements")} value={<><Counter value={got.length} /><span className="text-dim"> / {METRICS.length}</span></>} note={got.length < METRICS.length ? t(`${METRICS.length - got.length} unavailable`) : t("All available")} />
            <Fact label={t("Photo quality")} value={report.sample ? t("n/a") : <><Counter value={suitabilityScore(report)} /><span className="text-dim"> / 100</span></>} note={t(report.sample ? "No camera photo" : `Turned ${Math.abs(report.front.pose.yaw).toFixed(0)}°, tilted ${Math.abs(report.front.pose.pitch).toFixed(0)}°`)} />
          </section>
          <section className="card p-5 sm:p-6">
            <Head title={t("What makes this face individual")} sub={t("Values furthest from the reference, with reliable data")} />
            <ul className="-mx-2">{notable.map((m) => <li key={m.id}><Link href={`/dashboard/analysis?m=${m.id}#${m.category}`} {...hoverProps(m)} className="block rounded-xl px-2 py-3 transition-colors hover:bg-raise"><span className="flex items-baseline justify-between gap-4"><span className="text-[15px]">{t(METRIC[m.id].name)}</span><span className="num text-lg">{fmt(m.value, METRIC[m.id].unit)}</span></span><RangeGauge m={m} compact /><span className="mt-1 block text-sm text-mute">{t(reading(m))}</span></Link></li>)}</ul>
          </section>
        </div>
      </div>
      <Reveal><section className="card p-5 sm:p-6"><Head title={t("Main measurements")} sub={t("Point at a value to see it on the photo")} href="/dashboard/measurements" link={t("All measurements")} />
        <div className="grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">{main.map((m) => <div key={m.id} tabIndex={0} {...hoverProps(m)} className="bg-panel p-4 transition-colors hover:bg-raise"><p className="text-sm text-mute">{t(METRIC[m.id].name)}</p><p className="num mt-1 text-3xl">{fmt(m.value, METRIC[m.id].unit)}</p><div className="mt-2"><RangeGauge m={m} /></div>{m.value == null && <p className="text-xs text-mute">{t(m.unavailable ?? "")}</p>}</div>)}</div></section></Reveal>
      <div className="grid gap-4 lg:grid-cols-2">
        <Reveal><section className="card h-full p-5 sm:p-6"><Head title={t("Category comparison")} sub={t("Closeness to the reference, 0 to 100")} /><CategoryChart report={report} /><div className="mt-7"><h3 className="mb-3 text-sm text-mute">{t("Vertical thirds, share of face height")}</h3><ThirdsChart report={report} /></div></section></Reveal>
        <Reveal delay={0.06}><section className="card h-full p-5 sm:p-6"><Head title={t("Left and right")} href="/dashboard/analysis#symmetry" link={t("Symmetry")} /><SidesChart report={report} /></section></Reveal>
      </div>
      <Reveal><section className="card p-5 sm:p-6"><Head title={t("For you")} sub={t("Based on this report")} href="/dashboard/recommendations" link={t(`All ${recs.length}`)} />
        <div className="grid gap-3 md:grid-cols-3">{tops.map((r) => <article key={r.id} className="rounded-xl border border-line bg-ink p-5"><h3 className="font-medium">{t(r.title)}</h3><p className="mt-2 text-sm leading-relaxed text-mute">{t(r.body)}</p><p className="mt-3 border-t border-line pt-3 text-xs leading-relaxed text-dim">{t(r.why)}</p></article>)}</div></section></Reveal>
    </div>
  );
}
const Fact = ({ label, value, note }: { label: string; value: React.ReactNode; note: string }) => <div><p className="text-sm text-mute">{label}</p><p className="num mt-1.5 flex min-h-8 items-center text-2xl">{value}</p><p className="mt-1 text-xs text-dim">{note}</p></div>;
