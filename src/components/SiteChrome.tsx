"use client";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cx } from "@/lib/format";
import { ButtonLink, Logo } from "./ui";

const LINKS = [["/#features", "Features"], ["/#how", "How it works"], ["/methodology", "Methodology"], ["/privacy", "Privacy"]] as const;

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [solid, setSolid] = useState(false);
  const path = usePathname();
  useEffect(() => { const f = () => setSolid(scrollY > 12); f(); addEventListener("scroll", f, { passive: true }); return () => removeEventListener("scroll", f); }, []);
  useEffect(() => setOpen(false), [path]);
  return (
    <header className={cx("fixed inset-x-0 top-0 z-50 border-b transition-colors duration-300", solid || open ? "border-line bg-ink/85 backdrop-blur-xl" : "border-transparent")}>
      <div className="wrap flex h-16 items-center justify-between">
        <Link href="/" aria-label="FACEFRAME AI home" className="flex"><Logo /></Link>
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {LINKS.map(([h, t]) => <Link key={h} href={h} aria-current={path === h ? "page" : undefined} className={cx("rounded-lg px-3 py-2 text-sm transition-colors hover:text-fg", path === h ? "text-fg" : "text-mute")}>{t}</Link>)}
        </nav>
        <div className="flex items-center gap-2">
          <ButtonLink href="/dashboard" look="ghost" className="max-sm:hidden">Dashboard</ButtonLink>
          <ButtonLink href="/analyze" look="primary" className="max-sm:px-3">Analyze my face</ButtonLink>
          <button type="button" className="grid size-10 place-items-center rounded-xl text-mute hover:text-fg md:hidden" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X className="size-5" /> : <Menu className="size-5" />}</button>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.nav aria-label="Mobile" className="overflow-hidden md:hidden" initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }}>
            <div className="wrap flex flex-col pb-4">{[...LINKS, ["/dashboard", "Dashboard"] as const].map(([h, t]) => <Link key={h} href={h} onClick={() => setOpen(false)} className="border-t border-line py-3.5 text-mute">{t}</Link>)}</div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="no-print border-t border-line">
      <div className="wrap flex flex-col gap-8 py-12 md:flex-row md:justify-between">
        <div className="max-w-sm"><Logo /><p className="mt-4 text-sm leading-relaxed text-mute">Describes facial geometry. It doesn&rsquo;t rate attractiveness, identify people or give medical advice.</p></div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-14 gap-y-3 text-sm text-mute">
          {([["/analyze", "Analyze"], ["/methodology", "Methodology"], ["/dashboard", "Dashboard"], ["/privacy", "Privacy"], ["/dashboard/history", "History"], ["/dashboard/settings", "Settings"]] as const).map(([h, t]) => <Link key={h} href={h} className="hover:text-fg">{t}</Link>)}
        </nav>
      </div>
    </footer>
  );
}
