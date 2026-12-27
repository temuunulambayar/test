"use client";
import { lang, t, useLang } from "@/lib/i18n";
import { ArrowDownUp, FileSpreadsheet, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { FaceViewer, Tabs } from "@/components/viewer/FaceViewer";
import { Button } from "@/components/ui";
import { CATEGORIES, CONFIDENCE, position } from "@/lib/content";
import { METRIC } from "@/lib/engine/metrics";
import type { CategoryId } from "@/lib/engine/types";
import { useApp } from "@/lib/store";
import { MetricRow } from "./MetricRow";

type Filter = "all" | Exclude<CategoryId, "skin">;
const cell = (v: string) => (/[",;\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export function Measurements() {
  const { lang: language } = useLang();
  const report = useApp((s) => s.report)!;
  const [q, setQ] = useState(""), [cat, setCat] = useState<Filter>("all"), [far, setFar] = useState(false), [sel, setSel] = useState<string | null>(null), [hot, setHot] = useState<string | null>(null);
  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    const r = report.metrics.filter((m) => (cat === "all" || m.category === cat) && (!term || `${t(METRIC[m.id].name)} ${t(METRIC[m.id].what)} ${t(CATEGORIES[m.category].name)}`.toLowerCase().includes(term)));
    return far ? [...r].sort((a, b) => Math.abs(b.z ?? -1) - Math.abs(a.z ?? -1) || +(a.value == null) - +(b.value == null)) : r;
  }, [report, q, cat, far, language]);
  const act = report.metrics.find((m) => m.id === (hot ?? sel) && m.value != null);
  const csv = () => {
    // German spreadsheet programs expect decimal commas and semicolons.
    const de = lang() === "de", n = (v?: string) => (de ? v?.replace(".", ",") : v) ?? "";
    const head = ["Category", "Measurement", "Value", "Unit", "Reference", "Tolerance", "Score", "Confidence", "Position", "Note"].map(t);
    const body = report.metrics.map((m) => { const d = METRIC[m.id]; return [t(CATEGORIES[m.category].name), t(d.name), n(m.value?.toFixed(4)), d.unit, n(m.ref?.toFixed(4)), n(m.tol?.toString()), n(m.score?.toFixed(1)), m.confidence ? t(CONFIDENCE[m.confidence]) : "", t(position(m)), m.unavailable ? t(m.unavailable) : m.caveats.map(t).join(" ")]; });
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + [head, ...body].map((r) => r.map(cell).join(de ? ";" : ",")).join("\r\n")], { type: "text/csv" })); a.download = "faceframe-measurements.csv"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.62fr)]">
      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <label className="relative min-w-[12rem] flex-1"><span className="sr-only">{t("Search measurements")}</span><Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-dim" /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search measurements")} className="h-10 w-full rounded-xl border border-line-2 bg-panel pr-3 pl-10 text-sm placeholder:text-dim" /></label>
          <Button aria-pressed={far} onClick={() => setFar(!far)}><ArrowDownUp className="size-4" />{t(far ? "Largest difference first" : "Grouped by area")}</Button>
          <Button onClick={csv}><FileSpreadsheet className="size-4" />CSV</Button>
          <div className="w-full"><Tabs label={t("Category")} value={cat} onChange={setCat} options={[["all", t("All")], ...(["harmony", "symmetry", "structure", "eyes", "nose", "lips"] as const).map((c) => [c, t(CATEGORIES[c].short)] as [Filter, string])]} /></div>
        </div>
        {rows.length ? <div className="card divide-y divide-line overflow-hidden">{rows.map((m) => <MetricRow key={m.id} m={m} open={sel === m.id} onToggle={() => setSel(sel === m.id ? null : m.id)} onHover={(h) => setHot(h ? m.id : null)} />)}</div>
          : <div className="card grid justify-items-center gap-4 px-6 py-16 text-center"><p className="text-mute">{t(cat === "all" ? "Nothing matches your search." : "Nothing in this category matches your search.")}</p><Button onClick={() => { setQ(""); setCat("all"); }}>{t("Clear filters")}</Button></div>}
      </div>
      <div className="max-lg:order-first lg:sticky lg:top-20 lg:self-start"><FaceViewer highlight={act?.segments} highlightView={act?.view} controls={false} className="max-lg:mx-auto max-lg:max-w-sm" /></div>
    </div>
  );
}
