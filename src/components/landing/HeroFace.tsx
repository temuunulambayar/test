"use client";
import { t, useLang } from "@/lib/i18n";
import { useReducedMotion } from "framer-motion";
import { useEffect, useMemo, useRef } from "react";
import { rotationFromPose } from "@/lib/engine/geometry";
import { CONTOURS, L, MESH_EDGES } from "@/lib/engine/landmarks";
import { METRIC } from "@/lib/engine/metrics";
import { sampleReport, SAMPLE_VERTICES } from "@/lib/engine/sample";
import { createFaceRenderer, type FaceRenderer } from "@/lib/face-gl";
import { fmt } from "@/lib/format";

/** Callouts are attached to real landmarks and show values measured on the rendered face. */
const CALLOUTS = [
  { id: "eye-spacing", name: "Eye spacing", anchor: L.eyeInL, line: [L.eyeInR, L.eyeInL], x: 0.99, y: 0.26 },
  { id: "nose-width", name: "Nose to eye gap", anchor: L.alaR, line: [L.alaR, L.alaL], x: 0.01, y: 0.46 },
  { id: "mouth-width", name: "Mouth width", anchor: L.mouthL, line: [L.mouthR, L.mouthL], x: 0.99, y: 0.62 },
  { id: "jaw-width", name: "Jaw to cheekbone", anchor: L.jawR, line: [L.jawR, L.jawL], x: 0.01, y: 0.8 },
];

export function HeroFace() {
  useLang();
  const host = useRef<HTMLDivElement>(null), glc = useRef<HTMLCanvasElement>(null), top = useRef<HTMLCanvasElement>(null);
  const still = useReducedMotion();
  const report = useMemo(() => sampleReport(), []);
  const value = (id: string) => fmt(report.metrics.find((m) => m.id === id)!.value, METRIC[id].unit);

  useEffect(() => {
    const el = host.current!, a = glc.current!, b = top.current!;
    const g = b.getContext("2d")!;
    let r: FaceRenderer | null = null; try { r = createFaceRenderer(a); } catch { /* no WebGL: the wireframe still draws */ }
    const mz = 1.95, V = SAMPLE_VERTICES;
    let w = 0, h = 0, raf = 0, visible = true, px = 0, py = 0, tx = 0, ty = 0; const t0 = performance.now();
    const fit = () => { const q = el.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); w = q.width; h = q.height; for (const c of [a, b]) { c.width = Math.round(w * d); c.height = Math.round(h * d); } g.setTransform(d, 0, 0, d, 0, 0); };
    const frame = (now: number) => {
      const t = still ? 2.1 : (now - t0) / 1000;
      px += (tx - px) * 0.05; py += (ty - py) * 0.05;
      const rot = rotationFromPose({ yaw: Math.sin(t * 0.42) * 17 + px * 12, pitch: 3 + Math.sin(t * 0.3) * 3 + py * 7, roll: Math.sin(t * 0.25) * 1.5 });
      const scale = Math.min(w / 24, h / 22), cx = 0.5, cy = 0.49;
      const cyc = (t % 7) / 7, sweep = still ? 0.12 : cyc < 0.5 ? 1 - cyc * 4 : -1 + (cyc - 0.5) * 4; // clip-space y, bouncing
      const scan = sweep * 0.92;
      r?.draw({ rotation: rot, scale, cx, cy, scan });
      const P = V.map(([x, y, z0]) => { const z = z0 - mz; return [w * cx + (rot[0] * x + rot[1] * y + rot[2] * z) * scale, h * cy - (rot[3] * x + rot[4] * y + rot[5] * z) * scale, rot[6] * x + rot[7] * y + rot[8] * z]; });
      g.clearRect(0, 0, w, h);
      const sy = (1 - scan) * h / 2;
      // The mesh only lights up near the scan line.
      g.lineWidth = 0.7;
      const buckets = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
      for (const [i, j] of MESH_EDGES) { const y = (P[i][1] + P[j][1]) / 2, d = Math.abs(y - sy) / (h * 0.2); if (d > 1) continue; const p = buckets[Math.min(3, Math.floor(d * 4))]; p.moveTo(P[i][0], P[i][1]); p.lineTo(P[j][0], P[j][1]); }
      buckets.forEach((p, i) => { g.strokeStyle = `rgba(157,180,255,${0.7 - i * 0.19})`; g.stroke(p); });
      g.strokeStyle = "rgba(125,155,255,.55)"; g.lineWidth = 1.1; g.beginPath(); for (const [i, j] of CONTOURS) { g.moveTo(P[i][0], P[i][1]); g.lineTo(P[j][0], P[j][1]); } g.stroke();
      g.fillStyle = "rgba(255,255,255,.75)"; for (let i = 0; i < 468; i += 1) { const near = Math.abs(P[i][1] - sy) < h * 0.12; const s = near ? 1.9 : 1; if (near || i % 3 === 0) g.fillRect(P[i][0] - s / 2, P[i][1] - s / 2, s, s); }
      const gr = g.createLinearGradient(w * 0.08, 0, w * 0.92, 0); gr.addColorStop(0, "rgba(157,180,255,0)"); gr.addColorStop(0.5, "rgba(190,205,255,.95)"); gr.addColorStop(1, "rgba(157,180,255,0)"); g.fillStyle = gr; g.fillRect(w * 0.08, sy - 0.6, w * 0.84, 1.2);
      // Midline and measurement lines with leaders to the callouts.
      g.setLineDash([5, 5]); g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 1; g.beginPath(); [10, 151, 9, 168, 6, 197, 5, 4, 2, 0, 17, 200, 152].forEach((i, k) => (k ? g.lineTo(P[i][0], P[i][1]) : g.moveTo(P[i][0], P[i][1]))); g.stroke(); g.setLineDash([]);
      if (w > 380) for (const c of CALLOUTS) {
        const [i, j] = c.line, A = P[c.anchor], ex = c.x > 0.5 ? w * c.x - 128 : w * c.x + 128, ey = h * c.y;
        g.strokeStyle = "rgba(240,176,106,.95)"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(P[i][0], P[i][1]); g.lineTo(P[j][0], P[j][1]); g.stroke();
        g.strokeStyle = "rgba(240,176,106,.4)"; g.lineWidth = 1; g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(ex + (c.x > 0.5 ? -14 : 14), ey); g.lineTo(ex, ey); g.stroke();
        g.fillStyle = "#f0b06a"; for (const k of [i, j]) { g.beginPath(); g.arc(P[k][0], P[k][1], 2.6, 0, 7); g.fill(); }
      }
      if (!still && visible) raf = requestAnimationFrame(frame);
    };
    const start = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); };
    const ro = new ResizeObserver(() => { fit(); start(); }); ro.observe(el);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }); io.observe(el);
    const move = (e: PointerEvent) => { tx = (e.clientX / innerWidth) * 2 - 1; ty = (e.clientY / innerHeight) * 2 - 1; };
    if (!still) addEventListener("pointermove", move, { passive: true });
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); removeEventListener("pointermove", move); };
  }, [still]);

  return (
    <figure className="relative">
      <div ref={host} className="frame relative aspect-[1/1.02] w-full" role="img" aria-label={t("Rotating computer-generated face with landmarks, scan line and live measurements")}>
        <div className="absolute inset-[8%] rounded-full bg-[radial-gradient(closest-side,rgb(91_130_255/0.13),transparent)]" />
        <canvas ref={glc} className="absolute inset-0 size-full" /><canvas ref={top} className="absolute inset-0 size-full" />
        {CALLOUTS.map((c) => (
          <div key={c.id} className={`absolute hidden w-32 -translate-y-1/2 border-warm-2/70 min-[420px]:block ${c.x > 0.5 ? "right-[1%] border-l pl-2.5" : "left-[1%] border-r pr-2.5 text-right"}`} style={{ top: `${c.y * 100}%` }}>
            <span className="num block text-lg leading-tight">{value(c.id)}</span><span className="block text-xs text-mute">{t(c.name)}</span>
          </div>
        ))}
      </div>
      <figcaption className="mt-3 text-center text-xs text-dim">{t("Computer-generated face, measured by the same code as your photos.")}</figcaption>
    </figure>
  );
}
