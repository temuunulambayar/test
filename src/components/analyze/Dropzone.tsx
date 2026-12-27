"use client";
import { t } from "@/lib/i18n";
import { AnimatePresence, motion } from "framer-motion";
import { ImageUp, LoaderCircle, RefreshCw, Trash2, TriangleAlert } from "lucide-react";
import { useId, useRef, useState } from "react";
import { cx } from "@/lib/format";
import { ACCEPT, MAX_MB, validateImage } from "@/lib/upload";

export interface Picked { file: File; url: string }

export function Dropzone({ name, optional, hint, value, onChange, error, setError, art }: { name: "Front view" | "Side view"; optional?: boolean; hint: string; value: Picked | null; onChange: (p: Picked | null) => void; error: string | null; setError: (e: string | null) => void; art: React.ReactNode }) {
  const input = useRef<HTMLInputElement>(null); const id = useId();
  const [over, setOver] = useState(false); const [busy, setBusy] = useState(false);
  const take = async (list: FileList | null) => {
    const f = list?.[0]; if (!f) return;
    if (list.length > 1) { setError("Drop one image at a time."); return; }
    setBusy(true); const e = await validateImage(f); setBusy(false);
    setError(e); if (e) return;
    if (value) URL.revokeObjectURL(value.url);
    onChange({ file: f, url: URL.createObjectURL(f) });
  };
  const clear = () => { if (value) URL.revokeObjectURL(value.url); onChange(null); setError(null); };
  return (
    <section aria-labelledby={id} className="flex flex-col">
      <h2 id={id} className="mb-3 flex items-baseline gap-2 font-medium">{t(name)}{optional && <span className="text-sm font-normal text-dim">{t("Optional")}</span>}</h2>
      <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); }} onDrop={(e) => { e.preventDefault(); setOver(false); void take(e.dataTransfer.files); }}
        className={cx("relative aspect-[4/5] overflow-hidden rounded-2xl border transition-colors duration-200", value ? "border-line bg-panel" : "border-dashed bg-panel/60", over ? "border-accent bg-accent/10" : error ? "border-bad/60" : !value && "border-line-2 hover:border-dim")}>
        <input ref={input} type="file" accept={ACCEPT} className="sr-only" tabIndex={-1} aria-label={t(`${name} file`)} onChange={(e) => { void take(e.target.files); e.target.value = ""; }} />
        <AnimatePresence mode="wait" initial={false}>
          {value ? (
            <motion.div key={value.url} className="absolute inset-0" initial={{ opacity: 0, scale: 1.03 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={value.url} alt={t(`${name} preview`)} className="size-full object-cover" />
              <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-gradient-to-t from-ink/95 to-transparent p-3 pt-14">
                <span className="mr-auto truncate pl-1 text-sm">{value.file.name}</span>
                <IconBtn label={t(`Replace ${name.toLowerCase()}`)} onClick={() => input.current?.click()}><RefreshCw className="size-4" /></IconBtn>
                <IconBtn label={t(`Remove ${name.toLowerCase()}`)} onClick={clear}><Trash2 className="size-4" /></IconBtn>
              </div>
              {over && <div className="absolute inset-0 grid place-items-center bg-ink/70 font-medium">{t("Drop to replace")}</div>}
            </motion.div>
          ) : (
            <motion.button key="empty" type="button" onClick={() => input.current?.click()} disabled={busy} className="group absolute inset-0 flex flex-col items-center justify-center p-6 text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <span className="mb-5 h-36 w-32 text-line-2 transition-colors group-hover:text-dim">{art}</span>
              <span className="inline-flex items-center gap-2 font-medium">{busy ? <LoaderCircle className="size-4 animate-spin" /> : <ImageUp className="size-4 text-accent-2" />}{t(over ? "Drop to add" : "Drop a photo or browse")}</span>
              <span className="mt-2 max-w-[26ch] text-sm text-mute">{hint}</span><span className="mt-3 text-xs text-dim">{t(`JPG, PNG or WEBP, up to ${MAX_MB} MB`)}</span>
            </motion.button>
          )}
        </AnimatePresence>
      </div>
      {error && <p role="alert" className="mt-3 flex gap-2 text-sm text-bad"><TriangleAlert className="mt-0.5 size-4 shrink-0" />{t(error)}</p>}
    </section>
  );
}
const IconBtn = ({ label, ...p }: { label: string } & React.ComponentProps<"button">) => <button type="button" aria-label={label} title={label} className="grid size-10 place-items-center rounded-xl border border-line-2 bg-ink/80 transition-colors hover:bg-raise" {...p} />;
