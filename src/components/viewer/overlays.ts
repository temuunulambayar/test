import type { FaceView, Pt, Report, Segment, ViewId } from "@/lib/engine/types";
import { L } from "@/lib/engine/landmarks";

/** Reference lines in crop pixels, all built from detected landmarks. */
export function guides(r: Report, v: FaceView) {
  const W = v.width, H = v.height;
  const at = (i: number): Pt => [v.landmarks[i][0] * W, v.landmarks[i][1] * H];
  const [a, b] = r.axis.map(([x, y]) => [x * W, y * H] as Pt);
  const n = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const down: Pt = [(b[0] - a[0]) / n, (b[1] - a[1]) / n], right: Pt = [down[1], -down[0]];
  const pr = (p: Pt, d: Pt) => (p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1];
  const xs = v.landmarks.map((p) => pr([p[0] * W, p[1] * H], right));
  const x0 = Math.min(...xs), x1 = Math.max(...xs), pad = (x1 - x0) * 0.09;
  const pt = (x: number, y: number): Pt => [a[0] + right[0] * x + down[0] * y, a[1] + right[1] * x + down[1] * y];
  const h = (y: number, extra = pad): [Pt, Pt] => [pt(x0 - extra, y), pt(x1 + extra, y)];
  const top = pr(at(L.top), down), chin = pr(at(L.chin), down);
  const vert = (x: number): [Pt, Pt] => [pt(x, top - pad * 0.4), pt(x, chin + pad * 0.4)];
  const hair = "point" in r.hairline ? pr([r.hairline.point[0] * W, r.hairline.point[1] * H], down) : null;
  const avg = (ids: number[]) => ids.reduce((s, i) => s + pr(at(i), down), 0) / ids.length;
  return {
    axis: [pt(0, Math.min(top, hair ?? top) - pad), pt(0, chin + pad)] as [Pt, Pt],
    horizontal: [
      { label: "Brows", line: h(avg([L.browPeakR, L.browPeakL])) }, { label: "Eyes", line: h(avg([33, 133, 362, 263])) },
      { label: "Nostrils", line: h(avg([L.alaR, L.alaL])) }, { label: "Mouth", line: h(avg([L.mouthR, L.mouthL])) }, { label: "Jaw", line: h(avg([L.jawR, L.jawL])) },
    ],
    vertical: [L.cheekR, L.eyeOutR, L.eyeInR, L.eyeInL, L.eyeOutL, L.cheekL].map((i) => vert(pr(at(i), right))),
    thirds: [
      ...(hair != null ? [{ label: "Hairline", line: h(hair, pad * 1.6) }] : []),
      { label: "Brow", line: h(pr(at(L.glabella), down), pad * 1.6) }, { label: "Nose base", line: h(pr(at(L.subnasale), down), pad * 1.6) }, { label: "Chin", line: h(chin, pad * 1.6) },
    ],
  };
}

export const resolve = (v: FaceView, s: Segment): [Pt, Pt] => s.map((a) => (typeof a === "number" ? [v.landmarks[a][0] * v.width, v.landmarks[a][1] * v.height] : [a[0] * v.width, a[1] * v.height])) as [Pt, Pt];

export const linePath = (l: [Pt, Pt][]) => l.map(([a, b]) => `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`).join("");
export const edgePath = (v: FaceView, e: [number, number][]) => linePath(e.map((s) => resolve(v, s)));
export const dotPath = (v: FaceView, ids?: number[]) => (ids ?? v.landmarks.map((_, i) => i)).map((i) => `M${(v.landmarks[i][0] * v.width).toFixed(1)} ${(v.landmarks[i][1] * v.height).toFixed(1)}h0.01`).join("");

/** Zoom window (fractions of the image) around a set of landmarks. */
export function focusBox(v: FaceView, ids: number[]) {
  const xs = ids.map((i) => v.landmarks[i][0]), ys = ids.map((i) => v.landmarks[i][1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const s = Math.min(1, Math.max((x1 - x0) * 1.35, (y1 - y0) * 1.35, 0.3));
  const c = (m: number) => Math.min(1 - s, Math.max(0, m - s / 2));
  return { x: c((x0 + x1) / 2), y: c((y0 + y1) / 2), s };
}
export type { ViewId };
