import { T } from "@/lib/i18n";
import { SiteFooter, SiteHeader } from "./SiteChrome";
export function DocPage({ title, lead, children }: { title: string; lead: string; children: React.ReactNode }) {
  return <><SiteHeader /><main className="wrap pt-32 pb-24"><h1 className="max-w-3xl text-4xl font-semibold sm:text-6xl"><T>{title}</T></h1><p className="mt-5 max-w-2xl text-lg leading-relaxed text-mute"><T>{lead}</T></p><div className="mt-14">{children}</div></main><SiteFooter /></>;
}
export function Sec({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return <section id={id} className="grid scroll-mt-20 gap-5 border-t border-line py-10 lg:grid-cols-[18rem_1fr] lg:gap-12"><h2 className="text-xl font-medium"><T>{title}</T></h2><div className="max-w-3xl min-w-0 space-y-4 leading-relaxed text-mute [&_strong]:font-medium [&_strong]:text-fg">{children}</div></section>;
}
