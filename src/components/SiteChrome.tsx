"use client";
import { LangSwitch, t, useLang } from "@/lib/i18n";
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
  useLang();
  useEffect(() => { const f = () => setSolid(scrollY > 12); f(); addEventListener("scroll", f, { passive: true }); return () => removeEventListener("scroll", f); }, []);
  useEffect(() => setOpen(false), [path]);
  return (
    <header className={cx("fixed inset-x-0 top-0 z-50 border-b transition-colors duration-300", solid || open ? "border-line bg-ink/85 backdrop-blur-xl" : "border-transparent")}>
      <div className="wrap flex h-16 items-center justify-between">
        <Link href="/" aria-label={t("FACEFRAME AI home")} className="flex"><Logo /></Link>
        <nav className="hidden items-center gap-1 md:flex" aria-label={t("Main")}>
          {LINKS.map(([h, text]) => <Link key={h} href={h} aria-current={path === h ? "page" : undefined} className={cx("rounded-lg px-3 py-2 text-sm transition-colors hover:text-fg", path === h ? "text-fg" : "text-mute")}>{t(text)}</Link>)}
        </nav>
        <div className="flex items-center gap-2">
          <LangSwitch />
          <ButtonLink href="/dashboard" look="ghost" className="max-sm:hidden">{t("Dashboard")}</ButtonLink>
          <ButtonLink href="/analyze" look="primary" className="max-md:hidden">{t("Analyze my face")}</ButtonLink>
          <button type="button" className="grid size-10 place-items-center rounded-xl text-mute hover:text-fg md:hidden" aria-label={t(open ? "Close menu" : "Open menu")} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X className="size-5" /> : <Menu className="size-5" />}</button>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.nav aria-label={t("Mobile")} className="overflow-hidden md:hidden" initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }}>
            <div className="wrap flex flex-col pb-4">{[...LINKS, ["/dashboard", "Dashboard"] as const, ["/analyze", "Analyze my face"] as const].map(([h, text]) => <Link key={h} href={h} onClick={() => setOpen(false)} className="border-t border-line py-3.5 text-mute">{t(text)}</Link>)}</div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}

export function SiteFooter() {
  useLang();
  return (
    <footer className="no-print border-t border-line">
      <div className="wrap flex flex-col gap-8 py-12 md:flex-row md:justify-between">
        <div className="max-w-sm"><Logo /><p className="mt-4 text-sm leading-relaxed text-mute">{t("Describes facial geometry. It doesn't rate attractiveness, identify people or give medical advice.")}</p></div>
        <nav aria-label={t("Footer")} className="grid grid-cols-2 gap-x-14 gap-y-3 text-sm text-mute">
          {([["/analyze", "Analyze"], ["/methodology", "Methodology"], ["/dashboard", "Dashboard"], ["/privacy", "Privacy"], ["/dashboard/history", "History"], ["/dashboard/settings", "Settings"]] as const).map(([h, text]) => <Link key={h} href={h} className="hover:text-fg">{t(text)}</Link>)}
        </nav>
      </div>
    </footer>
  );
}
