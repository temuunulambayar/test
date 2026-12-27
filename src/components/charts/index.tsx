"use client";
import { num, t } from "@/lib/i18n";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { SCORE_NAMES } from "@/lib/content";
import type { Report, ScoreId } from "@/lib/engine/types";
import { day } from "@/lib/format";

const tick = { fill: "#9ba3b4", fontSize: 12 };
const Tip = ({ title, rows }: { title: string; rows: [string, string, string?][] }) => (
  <div className="rounded-lg border border-line-2 bg-raise px-3 py-2 text-xs shadow-xl">
    <p className="font-medium text-fg">{t(title)}</p>
    {rows.map(([k, v, c]) => <p key={k} className="mt-1 flex items-center gap-2 text-mute">{c && <span className="size-2 rounded-sm" style={{ background: c }} />}{t(k)}<span className="num ml-auto pl-3 text-fg">{v}</span></p>)}
  </div>
);

export function CategoryChart({ report }: { report: Report }) {
  const data = report.scores.map((s) => ({ id: s.id, name: t(SCORE_NAMES[s.id]), score: s.score == null ? 0 : Math.round(s.score), text: s.score == null ? "n/a" : String(Math.round(s.score)), used: s.used, total: s.total }));
  return (
    <div className="h-[290px]" role="img" aria-label={data.map((d) => `${d.name} ${d.text}`).join(", ")}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 0, right: 36, top: 0, bottom: 0 }} barSize={10}>
          <CartesianGrid horizontal={false} stroke="#22262f" />
          <XAxis type="number" domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={tick} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="name" width={132} tick={tick} axisLine={false} tickLine={false} />
          <Tooltip cursor={{ fill: "rgb(255 255 255 / 0.03)" }} content={({ active, payload }) => (active && payload?.[0] ? <Tip title={payload[0].payload.name} rows={[["Score", payload[0].payload.text], ["Measurements used", t(`${payload[0].payload.used} of ${payload[0].payload.total}`)]]} /> : null)} />
          <Bar dataKey="score" radius={[0, 4, 4, 0]} fill="#5b82ff" isAnimationActive={false}>
            {data.map((d) => <Cell key={d.id} fill="#5b82ff" />)}
            <LabelList dataKey="text" position="right" fill="#f3f5f9" fontSize={12} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

const R = "#5b82ff", LC = "#d9822b";
/** Right and left as mirrored bars from a shared centre, like the face itself. */
export function SidesChart({ report }: { report: Report }) {
  return (
    <div>
      <div className="mb-4 flex justify-between text-xs text-mute">
        <span className="flex items-center gap-2"><span className="size-2.5 rounded-sm" style={{ background: R }} />{t("Your right")}</span>
        <span className="flex items-center gap-2">{t("Your left")}<span className="size-2.5 rounded-sm" style={{ background: LC }} /></span>
      </div>
      <ul className="space-y-3">
        {report.sides.map((s) => {
          const max = Math.max(s.left, s.right), diff = (200 * Math.abs(s.left - s.right)) / (s.left + s.right);
          return (
            <li key={s.id} className="group">
              <div className="flex items-baseline justify-between text-[13px]"><span className="num text-mute">{num(s.right)}</span><span>{t(s.label)}</span><span className="num text-mute">{num(s.left)}</span></div>
              <div className="mt-1.5 grid grid-cols-2 gap-0.5" title={`${t(s.label)}: ${t("Your right")} ${num(s.right)} %, ${t("Your left")} ${num(s.left)} %`}>
                <div className="flex justify-end"><div className="h-2 rounded-l" style={{ background: R, width: `${(100 * s.right) / max}%` }} /></div>
                <div><div className="h-2 rounded-r" style={{ background: LC, width: `${(100 * s.left) / max}%` }} /></div>
              </div>
              <p className="mt-1 text-center text-xs text-dim">{t(diff < 2 ? "Practically equal" : `${diff.toFixed(0)}% apart`)}</p>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-xs text-dim">{t("Values in % of face width. Each pair is drawn at its own scale.")}</p>
    </div>
  );
}

export function RegionChart({ report }: { report: Report }) {
  const data = report.regions.map((r) => ({ ...r, label: t(r.label), deviation: +r.deviation.toFixed(2) }));
  return (
    <div className="h-[230px]" role="img" aria-label={data.map((d) => `${d.label} ${d.deviation}%`).join(", ")}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ left: -22, right: 4, top: 18, bottom: 0 }} barSize={24}>
          <CartesianGrid vertical={false} stroke="#22262f" />
          <XAxis dataKey="label" tick={{ ...tick, fontSize: 11 }} axisLine={{ stroke: "#333947" }} tickLine={false} interval={0} />
          <YAxis tick={tick} axisLine={false} tickLine={false} domain={[0, (m: number) => Math.max(2, Math.ceil(m))]} unit="%" tickFormatter={(v: number) => num(v, Number.isInteger(v) ? 0 : 1)} />
          <Tooltip cursor={{ fill: "rgb(255 255 255 / 0.03)" }} content={({ active, payload }) => (active && payload?.[0] ? <Tip title={payload[0].payload.label} rows={[["Mean left–right difference", `${num(payload[0].payload.deviation, 2)}%`], ["Detector noise", `≈ ${num(0.8)} %`]]} /> : null)} />
          <Bar dataKey="deviation" radius={[4, 4, 0, 0]} fill="#5b82ff" isAnimationActive={false}><LabelList dataKey="deviation" position="top" formatter={(v) => num(Number(v), 2)} fill="#f3f5f9" fontSize={11} /></Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function TrendChart({ reports, id }: { reports: Report[]; id: ScoreId }) {
  const data = [...reports].reverse().map((r) => ({ t: day(r.createdAt), key: r.id, label: r.label || t("Untitled"), score: r.scores.find((s) => s.id === id)?.score ?? null }));
  return (
    <div className="h-[220px]" role="img" aria-label={t(SCORE_NAMES[id])}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ left: -22, right: 12, top: 10, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#22262f" />
          <XAxis dataKey="key" tickFormatter={(k) => data.find((d) => d.key === k)?.t ?? ""} tick={tick} axisLine={{ stroke: "#333947" }} tickLine={false} minTickGap={24} />
          <YAxis domain={[0, 100]} tick={tick} axisLine={false} tickLine={false} />
          <Tooltip cursor={{ stroke: "#333947" }} content={({ active, payload }) => (active && payload?.[0] ? <Tip title={payload[0].payload.label} rows={[["Date", payload[0].payload.t], [SCORE_NAMES[id], payload[0].payload.score?.toFixed(0) ?? "n/a"]]} /> : null)} />
          <Line dataKey="score" stroke="#5b82ff" strokeWidth={2} dot={{ r: 4, fill: "#5b82ff", stroke: "#111318", strokeWidth: 2 }} activeDot={{ r: 6 }} connectNulls={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ThirdsChart({ report }: { report: Report }) {
  const u = report.metrics.find((m) => m.id === "upper-third"), l = report.metrics.find((m) => m.id === "lower-third");
  if (l?.value == null) return null;
  const parts = [u?.value != null ? { n: "Upper", v: u.value } : null, { n: "Middle", v: 1 }, { n: "Lower", v: l.value }].filter((p) => p != null);
  const sum = parts.reduce((s, p) => s + p.v, 0);
  return (
    <div>
      <div className="flex h-14 gap-0.5 overflow-hidden rounded-lg">
        {parts.map((p, i) => <div key={p.n} style={{ width: `${(100 * p.v) / sum}%`, background: `rgb(91 130 255 / ${0.26 + i * 0.1})` }} className="grid content-center px-3"><span className="text-xs text-accent-2">{t(p.n)}</span><span className="num text-sm">{((100 * p.v) / sum).toFixed(0)}%</span></div>)}
      </div>
      {u?.value == null && <p className="mt-2 text-xs text-mute">{t("Upper third unavailable.")} {t(u?.unavailable ?? "")}</p>}
    </div>
  );
}
