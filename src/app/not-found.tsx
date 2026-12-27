import { T } from "@/lib/i18n";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { ButtonLink } from "@/components/ui";
export default function NotFound() { return <><SiteHeader /><main className="wrap grid min-h-[80dvh] content-center justify-items-center pt-24 text-center"><p className="num text-7xl text-dim">404</p><h1 className="mt-4 text-3xl font-semibold"><T>This page doesn&rsquo;t exist</T></h1><p className="mt-3 text-mute"><T>The link may be old or mistyped.</T></p><div className="mt-7 flex gap-3"><ButtonLink href="/" look="primary"><T>Go to the start page</T></ButtonLink><ButtonLink href="/dashboard"><T>Open dashboard</T></ButtonLink></div></main><SiteFooter /></>; }
