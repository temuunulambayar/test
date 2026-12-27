import type { Metadata } from "next";
import { AnalyzeFlow } from "@/components/analyze/AnalyzeFlow";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
export const metadata: Metadata = { title: "Analyze" };
export default function Page() { return <><SiteHeader /><main className="wrap min-h-dvh pt-28 pb-24 lg:pt-32"><AnalyzeFlow /></main><SiteFooter /></>; }
