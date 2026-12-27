"use client";
import { t, useLang } from "@/lib/i18n";
import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { TrendChart } from "@/components/charts";
import { Button, ButtonLink, Dialog, Ring } from "@/components/ui";
import { SCORE_NAMES, title } from "@/lib/content";
import { listReports, type Stored } from "@/lib/db";
import type { ScoreId } from "@/lib/engine/types";
import { dayTime } from "@/lib/format";
import { useApp } from "@/lib/store";

export function HistoryPanel() {
  useLang();
  const router = useRouter(); const { openStored, remove, report } = useApp();
  const [items, setItems] = useState<(Stored & { url: string })[] | null>(null), [del, setDel] = useState<Stored | null>(null), [id, setId] = useState<ScoreId>("harmony"), [fail, setFail] = useState(false);
  useEffect(() => { let urls: string[] = [], live = true; listReports().then((r) => { if (!live) return; const x = r.map((s) => ({ ...s, url: URL.createObjectURL(s.front) })); urls = x.map((s) => s.url); setItems(x); }).catch(() => { if (live) { setFail(true); setItems([]); } }); return () => { live = false; urls.forEach((u) => URL.revokeObjectURL(u)); }; }, []);
  return (
    <div>
      <h1 className="text-3xl font-semibold">{t("History")}</h1><p className="mt-2 text-mute">{t("Stored only in this browser. Other devices and browsers can't see these reports.")}</p>
      {items == null ? <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton aspect-[4/5] rounded-2xl" />)}</div>
        : !items.length ? <div className="card mt-8 grid justify-items-center px-6 py-20 text-center"><p className="text-xl font-medium">{t(fail ? "Storage isn't available" : "Nothing saved yet")}</p><p className="mt-2 max-w-sm text-mute">{t(fail ? "This browser blocks local storage, for example in private mode." : "Reports appear here when “Save to history” is on during an analysis.")}</p><ButtonLink href="/analyze" look="primary" className="mt-6">{t("Analyze a photo")}</ButtonLink></div>
        : <>
          {items.length > 1 && <section className="card mt-8 p-5 sm:p-6"><div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-medium">{t("Change over time")}</h2><p className="mt-1 text-sm text-mute">{t("Small shifts usually come from light, angle and expression, not from your face.")}</p></div><select aria-label={t("Score")} value={id} onChange={(e) => setId(e.target.value as ScoreId)} className="h-10 rounded-xl border border-line-2 bg-ink px-3 text-sm">{Object.entries(SCORE_NAMES).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}</select></div><TrendChart reports={items.map((s) => s.report)} id={id} /></section>}
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{items.map((s) => <li key={s.id} className="card group relative overflow-hidden transition-colors hover:border-line-2">
            <button type="button" className="block w-full text-left" onClick={async () => { if (await openStored(s.id)) router.push("/dashboard"); }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <span className="block aspect-[4/5] overflow-hidden"><img src={s.url} alt="" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" /></span>
              <span className="flex items-center gap-3 p-4"><Ring score={s.report.scores.find((x) => x.id === "harmony")!.score} size={44} stroke={3.500} /><span className="min-w-0"><span className="block truncate font-medium">{title(s.report)}</span><span className="block text-xs text-mute">{dayTime(s.createdAt)}{report?.id === s.id && ` · ${t("open")}`}</span></span></span>
            </button>
            <button type="button" aria-label={t(`Delete report from ${dayTime(s.createdAt)}`)} onClick={() => setDel(s)} className="absolute top-3 right-3 grid size-10 place-items-center rounded-xl bg-ink/80 text-mute transition-colors hover:text-bad"><Trash2 className="size-4" /></button>
          </li>)}</ul></>}
      <Dialog open={!!del} onClose={() => setDel(null)} title={t("Delete this report?")}><p>{t("The report and its photos are removed from this browser. It can't be undone.")}</p><div className="mt-6 flex justify-end gap-2"><Button look="ghost" onClick={() => setDel(null)}>{t("Cancel")}</Button><Button look="danger" onClick={async () => { const d = del!; setDel(null); await remove(d.id); setItems((x) => x!.filter((i) => i.id !== d.id)); }}>{t("Delete")}</Button></div></Dialog>
    </div>
  );
}
