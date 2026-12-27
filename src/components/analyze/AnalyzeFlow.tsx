"use client";
import { t, useLang } from "@/lib/i18n";
import { motion } from "framer-motion";
import { ArrowRight, Check, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { MiniFace } from "@/components/landing/MiniFace";
import { SampleButton } from "@/components/landing/SampleButton";
import { Button, Switch } from "@/components/ui";
import { AnalysisError, loadModels, runAnalysis, type StageId } from "@/lib/engine/detect";
import type { FaceView, ViewId } from "@/lib/engine/types";
import { useApp } from "@/lib/store";
import { Dropzone, type Picked } from "./Dropzone";
import { ScanScreen } from "./ScanScreen";

const TIPS = ["Neutral expression, lips closed", "Look straight into the lens at eye level", "Soft, even light from the front", "No filters or beauty mode", "Hair away from face and forehead", "Step back about 1.5 m and crop"];
/** Each finished stage stays readable for a moment. This only sets a minimum; it never adds stages. */
const MIN_STAGE = 420;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const SideArt = () => <svg viewBox="0 0 64 72" className="size-full" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round"><path d="M44 6C30 1 14 8 12 24c-1 9 3 14 4 21 .6 5-1 11-2 16M44 6c5 3 7 8 7 14 0 3-1 4-.500 6l5 9c.6 1.300 0 2-1.500 2.400l-3 .6 1.200 4-2.200 1.600 1.600 1.800-1.500 2.600c-.5 1 .8 2.600.3 5-.7 3-4 3.800-8 3.200l-6-1-1.500 11"/><path d="M27 29c-3-2-6 0-5 4s3 6 5 5M43 25l5 .5" /></svg>;

export function AnalyzeFlow() {
  useLang();
  const router = useRouter(); const { open, settings } = useApp();
  const [front, setFront] = useState<Picked | null>(null), [side, setSide] = useState<Picked | null>(null);
  const [errs, setErrs] = useState<Record<ViewId, string | null>>({ front: null, profile: null });
  const [label, setLabel] = useState(""), [consent, setConsent] = useState(false), [keep, setKeep] = useState(true), [tried, setTried] = useState(false);
  const [fail, setFail] = useState<{ title: string; text: string } | null>(null);
  const [run, setRun] = useState<{ stage: StageId; found: { image: string; face: FaceView } | null; done: boolean } | null>(null);
  const alert = useRef<HTMLDivElement>(null);
  useEffect(() => setKeep(settings.keepHistory), [settings.keepHistory]);
  // Fetch the models as soon as there is something to analyse.
  useEffect(() => { if (front) void loadModels().catch(() => {}); }, [front]);
  useEffect(() => { if (fail) alert.current?.focus(); }, [fail]);
  const err = (v: ViewId) => (e: string | null) => { setErrs((s) => ({ ...s, [v]: e })); setFail(null); };
  const labelError = label.length > 40 ? "Use 40 characters or fewer." : null;

  async function start() {
    setTried(true); if (!front || !consent || labelError) return;
    setFail(null); setErrs({ front: null, profile: null });
    const q: Promise<unknown>[] = []; let chain = Promise.resolve(); let found: { image: string; face: FaceView } | null = null;
    setRun({ stage: "prepare", found: null, done: false }); scrollTo({ top: 0 });
    try {
      const out = await runAnalysis({ front: front.file, profile: side?.file ?? null, label: label.trim() }, (p) => {
        if (p.view) found = p.view; const f = found;
        chain = chain.then(async () => { setRun({ stage: p.stage, found: f, done: false }); await wait(MIN_STAGE); }); q.push(chain);
      });
      await chain; setRun((r) => r && { ...r, done: true }); await wait(450);
      await open(out.report, out.images.front, out.images.profile, keep);
      router.push("/dashboard");
    } catch (e) {
      await chain; setRun(null);
      if (e instanceof AnalysisError) { setErrs((s) => ({ ...s, [e.view]: e.message })); setFail({ title: e.title, text: e.message }); }
      else { console.error(e); setFail({ title: "The analysis couldn't start", text: "The analysis models didn't load. Check your connection and try again. If it keeps failing, your browser may block WebAssembly." }); }
    }
  }

  if (run) return <ScanScreen stage={run.stage} found={run.found} done={run.done} preview={front!.url} />;
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <h1 className="text-4xl font-semibold sm:text-5xl">{t("Add your photos")}</h1>
      <p className="mt-3 max-w-xl text-lg text-mute">{t("The front view is required. A side view adds chin, nose and profile measurements.")}</p>
      {fail && <div ref={alert} tabIndex={-1} role="alert" className="mt-8 flex gap-3.5 rounded-2xl border border-bad/40 bg-bad/8 p-5 outline-none"><TriangleAlert className="mt-0.5 size-5 shrink-0 text-bad" /><div><p className="font-medium">{t(fail.title)}</p><p className="mt-1 text-mute">{t(fail.text)}</p></div></div>}
      <div className="mt-10 grid gap-8 lg:grid-cols-[1.35fr_1fr] lg:gap-12">
        <div className="grid items-start gap-6 sm:grid-cols-2">
          <Dropzone name="Front view" hint={t("Face the camera with a relaxed expression.")} value={front} onChange={setFront} error={errs.front ?? (tried && !front ? "Add a front photo to continue." : null)} setError={err("front")} art={<MiniFace kind="harmony" className="size-full scale-150" />} />
          <Dropzone name="Side view" optional hint={t("Turn your head fully to one side.")} value={side} onChange={setSide} error={errs.profile} setError={err("profile")} art={<SideArt />} />
        </div>
        <form className="space-y-7" onSubmit={(e) => { e.preventDefault(); void start(); }} noValidate>
          <div><h2 className="font-medium">{t("For reliable results")}</h2><ul className="mt-3 grid gap-2.5 text-[15px] text-mute sm:grid-cols-2 lg:grid-cols-1">{TIPS.map((tip) => <li key={tip} className="flex gap-2.5"><Check className="mt-1 size-4 shrink-0 text-accent-2" />{t(tip)}</li>)}</ul></div>
          <div>
            <label htmlFor="label" className="font-medium">{t("Report name")} <span className="text-sm font-normal text-dim">{t("Optional")}</span></label>
            <input id="label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder={t("e.g. March, window light")} aria-invalid={!!labelError} aria-describedby={labelError ? "label-e" : undefined} className="mt-2 h-11 w-full rounded-xl border border-line-2 bg-panel px-3.5 text-[15px] placeholder:text-dim" />
            {labelError && <p id="label-e" role="alert" className="mt-2 text-sm text-bad">{t(labelError)}</p>}
          </div>
          <div className="space-y-5 border-t border-line pt-6">
            <Switch checked={keep} onChange={setKeep} label={t("Save to history on this device")} hint={t(keep ? "Photo and report are stored unencrypted in this browser until you delete them." : "The report disappears when you close or reload the page.")} />
            <label className="flex items-start gap-3 text-sm leading-relaxed">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} aria-invalid={tried && !consent} className="mt-0.5 size-5 shrink-0 accent-accent" />
              <span>{t("This is a photo of me, or I have the person's permission, and the person shown is 18 or older. I agree to it being analysed on this device.")} <Link href="/privacy" className="text-accent-2 underline underline-offset-4">{t("Privacy details")}</Link></span>
            </label>
            {tried && !consent && <p role="alert" className="text-sm text-bad">{t("Confirm this to continue.")}</p>}
          </div>
          <div className="flex flex-wrap gap-3"><Button type="submit" look="primary" s="lg">{t("Start analysis")}<ArrowRight className="size-4" /></Button><SampleButton look="ghost">{t("View sample report")}</SampleButton></div>
        </form>
      </div>
    </motion.div>
  );
}
