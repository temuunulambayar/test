"use client";
import { t, useLang } from "@/lib/i18n";
import { Button, ButtonLink } from "@/components/ui";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) { useLang(); return <main className="wrap grid min-h-dvh content-center justify-items-center text-center"><h1 className="text-3xl font-semibold">{t("This page stopped working")}</h1><p className="mt-3 max-w-md text-mute">{t("Your saved reports aren't affected. Try again, or go back to the start page.")}</p><div className="mt-7 flex gap-3"><Button look="primary" onClick={reset}>{t("Try again")}</Button><ButtonLink href="/">{t("Start page")}</ButtonLink></div></main>; }
