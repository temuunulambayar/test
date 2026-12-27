import { T } from "@/lib/i18n";
import { ArrowRight, Check, Columns3, Eye, FlipHorizontal2, HardDrive, Scan, ShieldCheck, Sparkles, Triangle, Upload } from "lucide-react";
import Link from "next/link";
import { HeroFace } from "@/components/landing/HeroFace";
import { MiniFace, type MiniKind } from "@/components/landing/MiniFace";
import { SampleButton } from "@/components/landing/SampleButton";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { ButtonLink, Reveal } from "@/components/ui";
import { METRICS } from "@/lib/engine/metrics";

const FEATURES: { icon: typeof Eye; title: string; text: string; kind?: MiniKind; span: string }[] = [
  { icon: Scan, title: "Facial harmony analysis", text: "How length, width and feature spacing relate to each other, compared with a documented reference.", kind: "harmony", span: "lg:col-span-3" },
  { icon: FlipHorizontal2, title: "Facial symmetry", text: "Your face is mirrored and realigned, then compared region by region.", kind: "symmetry", span: "lg:col-span-3" },
  { icon: Triangle, title: "Facial structure", text: "Jaw, chin and cheekbone outline, with chin projection from a side view.", kind: "structure", span: "lg:col-span-2" },
  { icon: Columns3, title: "Facial proportions", text: "Thirds, fifths and width ratios drawn directly on your photo.", kind: "proportions", span: "lg:col-span-2" },
  { icon: Eye, title: "Feature analysis", text: "Eyes, brows, nose and lips, each with its own measurements.", kind: "features", span: "lg:col-span-2" },
];

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main>
        <section className="relative overflow-hidden pt-24 lg:pt-28">
          <div className="wrap grid items-center gap-8 pb-16 lg:min-h-[calc(100dvh-7rem)] lg:grid-cols-[1fr_1.08fr] lg:gap-6">
            <div className="max-w-xl">
              <h1 className="text-[clamp(2.6rem,6.2vw,4.6rem)] leading-[1.02] font-semibold"><T>Understand your face.</T>{" "}<span className="text-mute"><T>Beyond the surface.</T></span></h1>
              <p className="mt-6 max-w-lg text-lg leading-relaxed text-mute"><T>Advanced AI-powered facial analysis. Explore your facial proportions, symmetry, structural characteristics and personalized insights.</T></p>
              <div className="mt-9 flex flex-wrap gap-3">
                <ButtonLink href="/analyze" look="primary" s="lg"><T>Analyze my face</T><ArrowRight className="size-4" /></ButtonLink>
                <SampleButton><T>Explore analysis</T></SampleButton>
              </div>
              <p className="mt-6 flex items-center gap-2 text-sm text-mute"><ShieldCheck className="size-4 shrink-0 text-accent-2" /><T>Your photo is analysed on your device and never uploaded.</T></p>
            </div>
            <HeroFace />
          </div>
        </section>

        <section className="border-y border-line">
          <dl className="wrap grid grid-cols-2 divide-line max-lg:gap-y-8 max-lg:py-8 lg:grid-cols-4 lg:divide-x">
            {[["478", "landmarks detected per face"], [String(METRICS.length), "documented measurements"], ["2", "views: front and side profile"], ["0", "photos sent to a server"]].map(([n, t]) => (
              <div key={t} className="flex flex-col-reverse lg:px-8 lg:py-9 lg:first:pl-0"><dt className="mt-1 text-sm text-mute"><T>{t}</T></dt><dd className="num text-4xl">{n}</dd></div>
            ))}
          </dl>
        </section>

        <section id="features" className="wrap scroll-mt-20 py-24 lg:py-32">
          <Reveal className="max-w-2xl"><h2 className="text-4xl font-semibold sm:text-5xl"><T>Six ways to read one face</T></h2><p className="mt-4 text-lg text-mute"><T>Every number links to the points it was measured from, how it was calculated and what limits it.</T></p></Reveal>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} delay={(i % 3) * 0.07} className={f.span}>
                <article className="card group flex h-full flex-col overflow-hidden transition-colors duration-300 hover:border-line-2">
                  <div className="overflow-hidden border-b border-line bg-[radial-gradient(70%_90%_at_50%_40%,#181d2a,transparent)]"><MiniFace kind={f.kind!} className="h-56 w-full py-4 transition-transform duration-700 ease-out group-hover:scale-[1.06]" /></div>
                  <div className="p-6"><h3 className="flex items-center gap-2.5 text-lg font-medium"><f.icon className="size-[18px] text-accent-2" /><T>{f.title}</T></h3><p className="mt-2 text-[15px] leading-relaxed text-mute"><T>{f.text}</T></p></div>
                </article>
              </Reveal>
            ))}
            <Reveal className="sm:col-span-2 lg:col-span-6 sm:max-lg:col-span-1">
              <article className="card group grid h-full items-center gap-6 p-6 transition-colors hover:border-line-2 lg:grid-cols-[1fr_1.6fr]">
                <div><h3 className="flex items-center gap-2.5 text-lg font-medium"><Sparkles className="size-[18px] text-accent-2" /><T>Personalized recommendations</T></h3><p className="mt-2 text-[15px] leading-relaxed text-mute"><T>Grooming, skincare, photography and styling ideas. Each one says which measurement it comes from, or that it&rsquo;s general advice.</T></p></div>
                <ul className="grid gap-2 sm:max-lg:hidden lg:grid-cols-3">
                  {[["Frame shape for glasses", "from face length, width and jaw"], ["Even out the light", "from left and right cheek brightness"], ["Fringe or forward texture", "from your upper third"]].map(([a, b]) => <li key={a} className="rounded-xl border border-line bg-ink p-4 text-sm transition-transform duration-300 group-hover:-translate-y-0.5"><span className="font-medium"><T>{a}</T></span><span className="mt-1 block text-mute"><T>{b}</T></span></li>)}
                </ul>
              </article>
            </Reveal>
          </div>
        </section>

        <section id="how" className="scroll-mt-16 border-t border-line bg-panel/40 py-24 lg:py-32">
          <div className="wrap">
            <Reveal><h2 className="text-4xl font-semibold sm:text-5xl"><T>From photo to report in seconds</T></h2></Reveal>
            <ol className="mt-14 grid gap-10 md:grid-cols-3 md:gap-0">
              {[[Upload, "Upload your photographs", "One front photo is enough. Add a side view to unlock chin, nose and profile angles."], [Scan, "AI analyzes facial characteristics", "Two neural networks locate landmarks and separate skin, hair and background, right in your browser."], [HardDrive, "Explore your personalized report", "Toggle overlays, open any measurement and download the full report as a PDF."]].map(([Icon, t, x], i) => {
                const I = Icon as typeof Upload;
                return (
                  <Reveal key={i} delay={i * 0.1}>
                    <li className="relative md:pr-10">
                      <div className="flex items-center gap-4"><span className="num text-sm text-accent-2">0{i + 1}</span><span className="h-px flex-1 bg-line-2 max-md:hidden" /></div>
                      <I className="mt-7 size-6 text-fg" strokeWidth={1.5} /><h3 className="mt-4 text-xl font-medium"><T>{t as string}</T></h3><p className="mt-2 leading-relaxed text-mute"><T>{x as string}</T></p>
                    </li>
                  </Reveal>
                );
              })}
            </ol>
          </div>
        </section>

        <section className="wrap grid gap-12 py-24 lg:grid-cols-[1fr_1.25fr] lg:gap-20 lg:py-32">
          <Reveal>
            <h2 className="text-4xl font-semibold sm:text-5xl"><T>Your face is sensitive data. We treat it that way.</T></h2>
            <p className="mt-5 text-lg leading-relaxed text-mute"><T>The analysis runs on your device, so there is no server that receives, stores or could leak your photo. A security policy also blocks this site from contacting any other host.</T></p>
            <Link href="/privacy" className="mt-6 inline-flex items-center gap-2 text-accent-2 hover:text-fg"><T>Read the privacy details</T><ArrowRight className="size-4" /></Link>
          </Reveal>
          <Reveal delay={0.1}>
            <dl className="card divide-y divide-line">
              {[["Processing", "In your browser, using models served from this site."], ["Storage", "Only in this browser, and only if you leave “Save to history” on. Turn it off and the report disappears when you close or reload the page."], ["Deletion", "Delete a single report or everything at any time. You can also set reports to expire after 7, 30 or 90 days. Nothing is deleted automatically unless you set that."], ["Consent", "Nothing is analysed until you confirm that it’s your photo, or that you have permission, and that the person shown is an adult."]].map(([t, x]) => (
                <div key={t} className="grid gap-1 p-6 sm:grid-cols-[8.5rem_1fr]"><dt className="flex items-center gap-2 font-medium"><Check className="size-4 text-accent-2" /><T>{t}</T></dt><dd className="text-[15px] leading-relaxed text-mute"><T>{x}</T></dd></div>
              ))}
            </dl>
          </Reveal>
        </section>

        <section className="wrap pb-24">
          <Reveal>
            <div className="card relative overflow-hidden px-6 py-16 text-center sm:py-20">
              <MiniFace kind="harmony" className="pointer-events-none absolute inset-x-0 -top-24 mx-auto h-[36rem] opacity-15" />
              <div className="relative"><h2 className="mx-auto max-w-2xl text-4xl font-semibold sm:text-5xl"><T>A description, not a verdict</T></h2><p className="mx-auto mt-4 max-w-xl text-lg text-mute"><T>Scores show how close a measurement is to a reference. They don&rsquo;t say how attractive a face is.</T></p>
                <div className="mt-8 flex flex-wrap justify-center gap-3"><ButtonLink href="/analyze" look="primary" s="lg"><T>Analyze my face</T></ButtonLink><ButtonLink href="/methodology" s="lg"><T>See how it&rsquo;s calculated</T></ButtonLink></div>
              </div>
            </div>
          </Reveal>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
