"use client";
import { LangSwitch, t, useLang } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { Button, Dialog, Switch } from "@/components/ui";
import { OVERLAYS } from "@/components/viewer/FaceViewer";
import { listReports, purge } from "@/lib/db";
import { useApp } from "@/lib/store";

const Row = ({ title, children }: { title: string; children: React.ReactNode }) => <section className="grid gap-4 border-t border-line py-8 md:grid-cols-[14rem_1fr]"><h2 className="font-medium">{title}</h2><div className="space-y-6">{children}</div></section>;

export function SettingsPanel() {
  useLang();
  const { settings, setSettings, report, rename, clearAll } = useApp();
  const [name, setName] = useState(""), [saved, setSaved] = useState(false), [ask, setAsk] = useState(false), [count, setCount] = useState<number | null>(null), [msg, setMsg] = useState("");
  const refresh = () => listReports().then((r) => setCount(r.length)).catch(() => setCount(null));
  useEffect(() => { void refresh(); }, []);
  useEffect(() => { setName(report?.label ?? ""); setSaved(false); }, [report?.id, report?.label]);
  const err = name.trim().length > 40 ? "Use 40 characters or fewer." : null;
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-8 text-3xl font-semibold">{t("Settings")}</h1>
      <Row title={t("Language")}><LangSwitch /></Row>
      {report && !report.sample && <Row title={t("Current report")}><form onSubmit={(e) => { e.preventDefault(); if (!err) void rename(name.trim()).then(() => setSaved(true)); }}><label htmlFor="rn" className="text-sm">{t("Report name")}</label><div className="mt-2 flex gap-2"><input id="rn" value={name} onChange={(e) => { setName(e.target.value); setSaved(false); }} aria-invalid={!!err} className="h-10 min-w-0 flex-1 rounded-xl border border-line-2 bg-panel px-3.5 text-sm" /><Button type="submit" disabled={!!err || name.trim() === report.label}>{t("Rename")}</Button></div>{err ? <p role="alert" className="mt-2 text-sm text-bad">{t(err)}</p> : saved && <p role="status" className="mt-2 text-sm text-mute">{t("Name saved.")}</p>}</form></Row>}
      <Row title={t("Photo overlays")}><p className="text-sm text-mute">{t("Shown by default when you open a report.")}</p>{OVERLAYS.filter((o) => o.id !== "spots").map((o) => <Switch key={o.id} label={t(o.label)} checked={settings.overlays[o.id]} onChange={(v) => setSettings({ overlays: { ...settings.overlays, [o.id]: v } })} />)}</Row>
      <Row title={t("History")}>
        <Switch label={t("Save new reports by default")} hint={t("You can change this for each analysis.")} checked={settings.keepHistory} onChange={(v) => setSettings({ keepHistory: v })} />
        <div className="flex flex-wrap items-center justify-between gap-3"><label htmlFor="ret" className="text-sm"><span className="font-medium">{t("Delete old reports")}</span><span className="mt-1 block text-mute">{t("Checked each time the app opens in this browser.")}</span></label>
          <select id="ret" value={settings.retentionDays} onChange={async (e) => { const d = +e.target.value; setSettings({ retentionDays: d }); await purge(d).catch(() => {}); void refresh(); }} className="h-10 rounded-xl border border-line-2 bg-panel px-3 text-sm"><option value={0}>{t("Never")}</option><option value={7}>{t("After 7 days")}</option><option value={30}>{t("After 30 days")}</option><option value={90}>{t("After 90 days")}</option></select></div>
      </Row>
      <Row title={t("Your data")}><p className="text-sm leading-relaxed text-mute">{t(count == null ? "This browser doesn't allow storage, so nothing is saved." : count === 0 ? "No reports are stored in this browser." : count === 1 ? "One report is stored in this browser, including photos." : `${count} reports are stored in this browser, including photos.`)}</p><div><Button look="danger" onClick={() => setAsk(true)} disabled={!count && !report}>{t("Delete all reports and photos")}</Button>{msg && <p role="status" className="mt-3 text-sm text-mute">{t(msg)}</p>}</div></Row>
      <Dialog open={ask} onClose={() => setAsk(false)} title={t("Delete everything?")}><p>{t("This removes all reports and photos from this browser. It can't be undone.")}</p><div className="mt-6 flex justify-end gap-2"><Button look="ghost" onClick={() => setAsk(false)}>{t("Cancel")}</Button><Button look="danger" onClick={async () => { setAsk(false); try { await clearAll(); setMsg("Everything was deleted."); } catch { setMsg("The data couldn't be deleted. Clear this site's data in your browser settings."); } void refresh(); }}>{t("Delete all")}</Button></div></Dialog>
    </div>
  );
}
