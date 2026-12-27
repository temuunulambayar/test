"use client";
import { t, useLang } from "@/lib/i18n";
import { AnimatePresence, motion } from "framer-motion";
import { Activity, AlignCenterVertical, Columns4, Grid3x3, MoveHorizontal, Rows3, Rows4, ScanFace, Sparkle } from "lucide-react";
import { useCallback, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { CONTOURS, MESH_EDGES } from "@/lib/engine/landmarks";
import type { Segment, ViewId } from "@/lib/engine/types";
import { cx } from "@/lib/format";
import { useApp, type OverlayId } from "@/lib/store";
import { dotPath, edgePath, focusBox, guides, linePath, resolve } from "./overlays";

export const OVERLAYS: { id: OverlayId; label: string; icon: typeof Activity; front?: boolean }[] = [
  { id: "points", label: "Landmarks", icon: Sparkle }, { id: "contours", label: "Contours", icon: ScanFace }, { id: "mesh", label: "Mesh", icon: Grid3x3 },
  { id: "thirds", label: "Thirds", icon: Rows3, front: true }, { id: "horizontal", label: "Horizontals", icon: Rows4, front: true }, { id: "vertical", label: "Fifths", icon: Columns4, front: true },
  { id: "axis", label: "Symmetry axis", icon: AlignCenterVertical, front: true }, { id: "spots", label: "Skin spots", icon: Activity, front: true },
];
type Mode = "annotated" | "compare" | "original";

export function FaceViewer({ highlight, highlightView, focus, className, controls = true, showSpots }: { highlight?: Segment[]; highlightView?: ViewId; focus?: number[] | null; className?: string; controls?: boolean; showSpots?: boolean }) {
  useLang();
  const { report, front, profile, overlays, toggle } = useApp();
  const [picked, setPicked] = useState<ViewId>("front");
  const [mode, setMode] = useState<Mode>("annotated");
  const [split, setSplit] = useState(0.5);
  const box = useRef<HTMLDivElement>(null);
  const forced = highlight?.length ? highlightView : undefined;
  const which: ViewId = report?.profile && profile ? (forced ?? picked) : "front";
  const v = which === "profile" ? report?.profile : report?.front;
  const src = which === "profile" ? profile : front;
  const paths = useMemo(() => (v ? { points: dotPath(v), mesh: edgePath(v, MESH_EDGES), contours: edgePath(v, CONTOURS) } : null), [v]);
  const g = useMemo(() => (report ? guides(report, report.front) : null), [report]);
  const drag = useCallback((e: PointerEvent) => { const r = box.current!.getBoundingClientRect(); setSplit(Math.min(0.98, Math.max(0.02, (e.clientX - r.left) / r.width))); }, []);
  if (!report || !v || !src || !paths || !g) return null;

  const isFront = which === "front";
  const z = focus && isFront ? focusBox(v, focus) : { x: 0, y: 0, s: 1 };
  const hl = highlight?.map((s) => resolve(v, s)) ?? [];
  const on = (id: OverlayId) => overlays[id] || (id === "spots" && showSpots);
  const quiet = hl.length > 0;
  const f = v.width / 520;
  const ns = { vectorEffect: "non-scaling-stroke" as const, fill: "none" };
  const key = (e: KeyboardEvent) => { if (e.key === "ArrowLeft") setSplit((s) => Math.max(0.02, s - 0.04)); if (e.key === "ArrowRight") setSplit((s) => Math.min(0.98, s + 0.04)); };

  return (
    <div className={cx("card overflow-hidden", className)}>
      <div ref={box} className="frame relative overflow-hidden bg-ink select-none" style={{ aspectRatio: `${v.width} / ${v.height}`, touchAction: mode === "compare" ? "pan-y" : undefined }}
        onPointerDown={(e) => { if (mode === "compare") { e.currentTarget.setPointerCapture(e.pointerId); drag(e); } }} onPointerMove={(e) => { if (mode === "compare" && e.buttons) drag(e); }}>
        <motion.div className="absolute inset-0 origin-top-left" initial={false} animate={{ scale: 1 / z.s, x: `${(-100 * z.x) / z.s}%`, y: `${(-100 * z.y) / z.s}%` }} transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={t(report.sample ? "Computer-generated face" : isFront ? "Your front photo" : "Your side photo")} className="absolute inset-0 size-full" draggable={false} />
        </motion.div>
        {mode !== "original" && (
          <div className="absolute inset-0" style={mode === "compare" ? { clipPath: `inset(0 0 0 ${split * 100}%)` } : undefined}>
            <div className="absolute inset-0 bg-ink/15" />
            <motion.div className="absolute inset-0 origin-top-left" initial={false} animate={{ scale: 1 / z.s, x: `${(-100 * z.x) / z.s}%`, y: `${(-100 * z.y) / z.s}%` }} transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}>
              <svg viewBox={`0 0 ${v.width} ${v.height}`} className="absolute inset-0 size-full" aria-hidden>
                <AnimatePresence>
                  {on("mesh") && <Fade key="mesh"><path d={paths.mesh} {...ns} stroke="#9db4ff" strokeWidth={0.6} opacity={0.4} /></Fade>}
                  {on("contours") && <Fade key="contours"><path d={paths.contours} {...ns} stroke="#7d9bff" strokeWidth={1.3} opacity={quiet ? 0.35 : 0.9} /></Fade>}
                  {on("points") && <Fade key="points"><path d={paths.points} {...ns} stroke="#fff" strokeWidth={2.2} strokeLinecap="round" opacity={quiet ? 0.3 : 0.85} /></Fade>}
                  {isFront && !quiet && on("vertical") && <Fade key="vertical"><path d={linePath(g.vertical)} {...ns} stroke="#fff" strokeWidth={1} strokeDasharray="2 4" opacity={0.75} /></Fade>}
                  {isFront && !quiet && on("horizontal") && <Fade key="horizontal"><path d={linePath(g.horizontal.map((h) => h.line))} {...ns} stroke="#fff" strokeWidth={1} opacity={0.5} /></Fade>}
                  {isFront && !quiet && on("thirds") && <Fade key="thirds"><path d={linePath(g.thirds.map((h) => h.line))} {...ns} stroke="#9db4ff" strokeWidth={1.4} />{z.s === 1 && g.thirds.map((g3) => <text key={g3.label} x={g3.line[1][0]} y={g3.line[1][1] - 6 * f} textAnchor="end" fontSize={11 * f} fill="#fff" style={{ paintOrder: "stroke" }} stroke="#08090c" strokeWidth={3 * f} strokeLinejoin="round">{t(g3.label)}</text>)}</Fade>}
                  {isFront && !quiet && on("axis") && <Fade key="axis"><path d={linePath([g.axis])} {...ns} stroke="#fff" strokeWidth={1.4} strokeDasharray="8 5" /></Fade>}
                  {isFront && on("spots") && report.image?.spots.map((s, i) => <circle key={i} cx={s.x * v.width} cy={s.y * v.height} r={s.r * v.width} {...ns} stroke="#f0b06a" strokeWidth={1.4} />)}
                </AnimatePresence>
                {hl.map(([a, b], i) => (
                  <g key={`${a}${b}`}>
                    <motion.path d={linePath([[a, b]])} {...ns} stroke="#f0b06a" strokeWidth={2.4} strokeLinecap="round" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.06 }} />
                    <path d={`M${a[0]} ${a[1]}h0.01M${b[0]} ${b[1]}h0.01`} {...ns} stroke="#08090c" strokeWidth={10} strokeLinecap="round" />
                    <path d={`M${a[0]} ${a[1]}h0.01M${b[0]} ${b[1]}h0.01`} {...ns} stroke="#f0b06a" strokeWidth={6} strokeLinecap="round" />
                  </g>
                ))}
              </svg>
            </motion.div>
          </div>
        )}
        {mode === "compare" && (
          <>
            <div role="slider" tabIndex={0} aria-label={t("Compare original and annotated photo")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(split * 100)} onKeyDown={key} className="absolute inset-y-0 z-10 w-px cursor-ew-resize bg-fg" style={{ left: `${split * 100}%` }}>
              <span className="absolute top-1/2 left-1/2 grid size-10 -translate-1/2 place-items-center rounded-full bg-fg text-ink shadow-lg"><MoveHorizontal className="size-4" /></span>
            </div>
            <Tag className="left-5">{t("Original")}</Tag><Tag className="right-5">{t("Annotated")}</Tag>
          </>
        )}
        {report.sample && mode !== "compare" && <Tag className="left-5">{t("Computer-generated face")}</Tag>}
      </div>
      {controls && (
        <div className="space-y-3 border-t border-line p-3 sm:p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Tabs value={mode} onChange={setMode} label={t("Photo mode")} options={[["annotated", t("Annotated")], ["compare", t("Compare")], ["original", t("Original")]]} />
            {report.profile && profile && <Tabs value={which} onChange={setPicked} label={t("Photo")} options={[["front", t("Front")], ["profile", t("Side")]]} />}
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("Overlays")}>
            {OVERLAYS.filter((o) => (isFront || !o.front) && (o.id !== "spots" || report.image?.spots.length)).map((o) => (
              <button key={o.id} type="button" aria-pressed={on(o.id)} disabled={mode === "original"} onClick={() => toggle(o.id)}
                className={cx("inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-[13px] transition-colors disabled:opacity-40", on(o.id) ? "border-accent/50 bg-accent/12 text-fg" : "border-line text-mute hover:border-line-2 hover:text-fg")}>
                <o.icon className={cx("size-3.5", on(o.id) && "text-accent-2")} />{t(o.label)}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

const Fade = ({ children }: { children: React.ReactNode }) => <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>{children}</motion.g>;
const Tag = ({ children, className }: { children: React.ReactNode; className: string }) => <span className={cx("absolute bottom-5 z-10 rounded-md bg-ink/80 px-2 py-1 text-xs text-fg", className)}>{children}</span>;

export function Tabs<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: [T, string][]; label: string }) {
  return (
    <div role="group" aria-label={label} className="no-bar inline-flex max-w-full overflow-x-auto rounded-xl border border-line bg-ink p-1">
      {options.map(([id, text]) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)} className={cx("h-8 rounded-lg px-3 text-[13px] whitespace-nowrap transition-colors", value === id ? "bg-raise text-fg" : "text-mute hover:text-fg")}>{text}</button>
      ))}
    </div>
  );
}
