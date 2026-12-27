"use client";
import { t, useLang } from "@/lib/i18n";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, Droplets, Glasses, Scissors } from "lucide-react";
import { useMemo, useState } from "react";
import { Tabs } from "@/components/viewer/FaceViewer";
import { recommend, type RecGroup } from "@/lib/engine/recommendations";
import { useApp } from "@/lib/store";

export const GROUPS: Record<RecGroup, { name: string; icon: typeof Camera }> = { grooming: { name: "Grooming", icon: Scissors }, skincare: { name: "Skincare", icon: Droplets }, photography: { name: "Photography", icon: Camera }, styling: { name: "Styling", icon: Glasses } };

export function Recommendations() {
  useLang();
  const report = useApp((s) => s.report)!; const recs = useMemo(() => recommend(report), [report]);
  const [g, setG] = useState<"all" | RecGroup>("all");
  const groups = (Object.keys(GROUPS) as RecGroup[]).filter((k) => g === "all" || g === k);
  return (
    <div>
      <p className="mb-5 max-w-2xl leading-relaxed text-mute">{t("Optional ideas, not corrections. Each one states what it's based on. Measurements with low confidence aren't used.")}</p>
      <Tabs label={t("Group")} value={g} onChange={setG} options={[["all", t(`All ${recs.length}`)], ...(Object.keys(GROUPS) as RecGroup[]).map((k) => [k, t(GROUPS[k].name)] as [RecGroup, string])]} />
      <div className="mt-8 space-y-12">
        <AnimatePresence mode="popLayout">
          {groups.map((k) => { const G = GROUPS[k]; return (
            <motion.section key={k} layout="position" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="grid gap-5 lg:grid-cols-[13rem_1fr]">
              <h2 className="flex items-center gap-3 text-xl font-medium lg:sticky lg:top-24 lg:self-start"><G.icon className="size-5 text-accent-2" strokeWidth={1.6} />{t(G.name)}</h2>
              <div className="card divide-y divide-line">{recs.filter((r) => r.group === k).sort((a, b) => +(b.basis === "measured") - +(a.basis === "measured")).map((r) => (
                <article key={r.id} className="grid gap-x-8 gap-y-3 p-5 sm:p-6 md:grid-cols-[1.25fr_1fr]"><div><h3 className="font-medium">{t(r.title)}</h3><p className="mt-1.5 text-[15px] leading-relaxed text-mute">{t(r.body)}</p></div><div className="border-line text-sm leading-relaxed md:border-l md:pl-6"><p className={r.basis === "measured" ? "text-accent-2" : "text-dim"}>{t(r.basis === "measured" ? "Why, from your report" : "General advice")}</p><p className="mt-1 text-mute">{t(r.why)}</p></div></article>
              ))}</div>
            </motion.section>); })}
        </AnimatePresence>
      </div>
    </div>
  );
}
