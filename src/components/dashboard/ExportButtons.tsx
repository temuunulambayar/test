"use client";
import { t } from "@/lib/i18n";
import { Download, LoaderCircle, Printer } from "lucide-react";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui";
import { useApp } from "@/lib/store";

export function ExportButtons() {
  const { report, front, profile } = useApp(); const [state, set] = useState<"idle" | "busy" | "error">("idle");
  if (!report || !front) return null;
  const go = async () => { set("busy"); try { const { downloadPdf } = await import("@/lib/pdf"); await downloadPdf(report, front, profile); set("idle"); } catch (e) { console.error(e); set("error"); } };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button onClick={go} disabled={state === "busy"}>{state === "busy" ? <LoaderCircle className="size-4 animate-spin" /> : <Download className="size-4" />}{t(state === "busy" ? "Building PDF" : "Download PDF")}</Button>
      <ButtonLink href="/report"><Printer className="size-4" />{t("Print view")}</ButtonLink>
      {state === "error" && <p role="alert" className="w-full text-sm text-bad">{t("The PDF couldn't be created. Try the print view instead.")}</p>}
    </div>
  );
}
