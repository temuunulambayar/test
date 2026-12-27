"use client";
import { ArrowDownUp, FileSpreadsheet, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { FaceViewer, Tabs } from "@/components/viewer/FaceViewer";
import { Button } from "@/components/ui";
import { CATEGORIES, position } from "@/lib/content";
import { METRIC } from "@/lib/engine/metrics";
import type { CategoryId } from "@/lib/engine/types";
import { useApp } from "@/lib/store";
import { MetricRow } from "./MetricRow";

type Filter = "all" | Exclude<CategoryId, "skin">;
const cell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export function Measurements() {
  const report = useApp((s) => s.report)!;
  const [q, setQ] = useState(""), [cat, setCat] = useState<Filter>("all"), [far, setFar] = useState(false), [sel, setSel] = useState<string | null>(null), [hot, setHot] = useState<string | null>(null);
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    const r = report.metrics.filter((m) => (cat === "all" || m.category === cat) && (!t || `${METRIC[m.id].name} ${METRIC[m.id].what} ${CATEGORIES[m.category].name}`.toLowerCase().includes(t)));
    return far ? [...r].sort((a, b) => Math.abs(b.z ?? -1) - Math.abs(a.z ?? -1) || +(a.value == null) - +(b.value == null)) : r;
  }, [report, q, cat, far]);
  const act = report.metrics.find((m) => m.id === (hot ?? sel) && m.value != null);
  const csv = () => {
    const head = ["Category", "Measurement", "Value", "Unit", "Reference", "Tolerance", "Score", "Confidence", "Position", "Note"];
    const body = report.metrics.map((m) => { const d = METRIC[m.id]; return [CATEGORIES[m.category].name, d.name, m.value?.toFixed(4) ?? "", d.unit, m.ref?.toFixed(4) ?? "", m.tol?.toString() ?? "", m.score?.toFixed(1) ?? "", m.confidence ?? "", position(m), m.unavailable ?? m.caveats.join(" ")]; });
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + [head, ...body].map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv" })); a.download = "faceframe-measurements.csv"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.62fr)]">
      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <label className="relative min-w-[12rem] flex-1"><span className="sr-only">Search measurements</span><Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-dim" /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search measurements" className="h-10 w-full rounded-xl border border-line-2 bg-panel pr-3 pl-10 text-sm placeholder:text-dim" /></label>
          <Button aria-pressed={far} onClick={() => setFar(!far)}><ArrowDownUp className="size-4" />{far ? "Largest difference first" : "Grouped by area"}</Button>
          <Button onClick={csv}><FileSpreadsheet className="size-4" />CSV</Button>
          <div className="w-full"><Tabs label="Category" value={cat} onChange={setCat} options={[["all", "All"], ...(["harmony", "symmetry", "structure", "eyes", "nose", "lips"] as const).map((c) => [c, CATEGORIES[c].short] as [Filter, string])]} /></div>
        </div>
        {rows.length ? <div className="card divide-y divide-line overflow-hidden">{rows.map((m) => <MetricRow key={m.id} m={m} open={sel === m.id} onToggle={() => setSel(sel === m.id ? null : m.id)} onHover={(h) => setHot(h ? m.id : null)} />)}</div>
          : <div className="card grid justify-items-center gap-4 px-6 py-16 text-center"><p className="text-mute">Nothing matches “{q}”{cat !== "all" && ` in ${CATEGORIES[cat].short.toLowerCase()}`}.</p><Button onClick={() => { setQ(""); setCat("all"); }}>Clear filters</Button></div>}
      </div>
      <div className="max-lg:order-first lg:sticky lg:top-20 lg:self-start"><FaceViewer highlight={act?.segments} highlightView={act?.view} controls={false} className="max-lg:mx-auto max-lg:max-w-sm" /></div>
    </div>
  );
}
