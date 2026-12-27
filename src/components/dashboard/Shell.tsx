"use client";
import { ChartNoAxesColumn, History, LayoutDashboard, Lightbulb, Plus, Ruler, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MiniFace } from "@/components/landing/MiniFace";
import { SampleButton } from "@/components/landing/SampleButton";
import { ButtonLink, Logo } from "@/components/ui";
import { cx, dayTime } from "@/lib/format";
import { useApp } from "@/lib/store";
import { ExportButtons } from "./ExportButtons";

const TABS = [["/dashboard", "Overview", LayoutDashboard], ["/dashboard/analysis", "Analysis", ChartNoAxesColumn], ["/dashboard/measurements", "Measurements", Ruler], ["/dashboard/recommendations", "Recommendations", Lightbulb], ["/dashboard/settings", "Settings", Settings]] as const;
const FREE = ["/dashboard/settings", "/dashboard/history"];

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname(); const { status, report, unsaved } = useApp();
  const free = FREE.includes(path);
  return (
    <div className="flex min-h-dvh flex-col pb-20 lg:pb-0">
      <header className="sticky top-0 z-40 border-b border-line bg-ink/90 backdrop-blur-xl">
        <div className="wrap flex h-16 items-center gap-6">
          <Link href="/" aria-label="FACEFRAME AI home" className="flex"><Logo /></Link>
          <nav aria-label="Report" className="hidden h-full flex-1 lg:flex">
            {TABS.map(([h, t]) => <Link key={h} href={h} aria-current={path === h ? "page" : undefined} className={cx("relative flex items-center px-3.5 text-sm transition-colors hover:text-fg", path === h ? "text-fg after:absolute after:inset-x-3.5 after:-bottom-px after:h-0.5 after:bg-accent" : "text-mute")}>{t}</Link>)}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/dashboard/history" aria-label="History" title="History" aria-current={path === "/dashboard/history" ? "page" : undefined} className={cx("grid size-10 place-items-center rounded-xl transition-colors hover:bg-raise hover:text-fg", path === "/dashboard/history" ? "text-fg" : "text-mute")}><History className="size-[18px]" /></Link>
            <ButtonLink href="/analyze" look="primary" className="max-sm:px-3"><Plus className="size-4" /><span className="max-sm:hidden">New analysis</span><span className="sm:hidden">New</span></ButtonLink>
          </div>
        </div>
      </header>
      <main className="wrap flex-1 py-8 lg:py-10">
        {status === "loading" ? <Loading /> : !free && !report ? <Empty /> : (
          <>
            {!free && report && (
              <div className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
                <div><h1 className="text-3xl font-semibold">{report.label || "Facial analysis"}</h1><p className="mt-1.5 text-sm text-mute">{report.sample ? "Computer-generated face, no real person" : dayTime(report.createdAt)}{!report.sample && (report.profile ? " · front and side view" : " · front view only")}{unsaved && " · not saved, disappears on reload"}</p></div>
                <ExportButtons />
              </div>
            )}
            {children}
          </>
        )}
      </main>
      <nav aria-label="Report, mobile" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-ink/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
        {TABS.map(([h, t, I]) => <Link key={h} href={h} aria-current={path === h ? "page" : undefined} className={cx("flex h-16 flex-col items-center justify-center gap-1.5 text-[11px]", path === h ? "text-fg" : "text-dim")}><I className={cx("size-5", path === h && "text-accent-2")} strokeWidth={1.7} />{t === "Recommendations" ? "Advice" : t === "Measurements" ? "Measures" : t}</Link>)}
      </nav>
    </div>
  );
}

const Loading = () => <div aria-busy="true" aria-label="Loading report"><div className="skeleton h-9 w-56 rounded-lg" /><div className="mt-8 grid gap-4 lg:grid-cols-[0.8fr_1fr]"><div className="skeleton aspect-[4/5] rounded-2xl" /><div className="grid content-start gap-4"><div className="skeleton h-56 rounded-2xl" /><div className="skeleton h-72 rounded-2xl" /></div></div></div>;

const Empty = () => (
  <div className="mx-auto grid max-w-lg justify-items-center py-16 text-center">
    <MiniFace kind="harmony" className="h-60 opacity-70" /><h1 className="mt-6 text-3xl font-semibold">No report open</h1>
    <p className="mt-3 text-mute">Analyse a photo to fill this dashboard, or look around with a computer-generated face first.</p>
    <div className="mt-7 flex flex-wrap justify-center gap-3"><ButtonLink href="/analyze" look="primary" s="lg">Analyze a photo</ButtonLink><SampleButton>Open sample report</SampleButton></div>
  </div>
);
