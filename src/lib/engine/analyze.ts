import { clamp, dist, fitLine, frontalise, mean, sagittal } from "./geometry";
import { SEG, type Mask } from "./image-stats";
import { L, MIDLINE, MIRROR, SYMMETRY_REGIONS } from "./landmarks";
import { asymmetry, METRICS, REFERENCES, type Ctx } from "./metrics";
import type {
  CategoryScore, Confidence, Expression, FaceShape, FaceView, HairlineResult, ImageStats, MetricResult, Pt, Pt3, Report, ScoreId, SideComparison,
} from "./types";

export const ENGINE_VERSION = "1.0";

/** Pose limits in degrees. */
export const LIMITS = { frontYaw: 25, frontPitch: 30, profileYaw: 40 };

/** 100 inside half a tolerance of the reference, then a smooth fall-off: 1 step ≈ 94, 2 ≈ 64, 3 ≈ 39. */
export function scoreFromZ(z: number, oneSided = false) {
  const d = Math.max(0, (oneSided ? z : Math.abs(z)) - 0.5);
  return 100 / (1 + (d / 2) ** 2);
}

export const CONFIDENCE_WEIGHT: Record<Confidence, number> = { high: 1, medium: 0.7, low: 0.4 };

function locateHairline(view: FaceView, mask: Mask | null, missing: string): HairlineResult {
  if (!mask) return { reason: missing };
  const p = view.landmarks, W = view.width, H = view.height;
  const at = (i: number): Pt => [p[i][0] * W, p[i][1] * H];
  const g = at(L.glabella), sn = at(L.subnasale), top = at(L.top);
  const len = dist(g, sn);
  const u: Pt = [(top[0] - g[0]) / dist(top, g), (top[1] - g[1]) / dist(top, g)];
  const cls = (t: number) => {
    const x = (g[0] + u[0] * t) / W, y = (g[1] + u[1] * t) / H;
    if (x < 0 || y < 0 || x >= 1 || y >= 1) return -1;
    return mask.data[Math.floor(y * mask.height) * mask.width + Math.floor(x * mask.width)];
  };
  const step = len / 120, need = 8;
  let run = 0;
  for (let t = len * 0.1; t < len * 2.2; t += step) {
    const c = cls(t);
    if (c === SEG.hair) {
      if (++run === need) {
        const at0 = t - step * (need - 1);
        if (at0 / len < 0.55) return { reason: "Hair covers the forehead, so the hairline isn't visible." };
        return { point: [(g[0] + u[0] * at0) / W, (g[1] + u[1] * at0) / H] };
      }
      continue;
    }
    run = 0;
    if (c === -1) return { reason: "The photo is cropped above the forehead. Leave some space above the head." };
    if (c === SEG.clothes || c === SEG.other) return { reason: "Headwear or an accessory covers the hairline." };
    if (c === SEG.background) return { reason: "No hairline was found above the forehead." };
  }
  return { reason: "No hairline was found above the forehead." };
}

function confidenceFor(sensitive: string[], view: "front" | "profile", front: FaceView, profile: FaceView | null, e: Expression, faceW: number) {
  let q = 1;
  const caveats: string[] = [];
  const hit = (f: number, why: string) => { q *= f; caveats.push(why); };
  if (view === "profile") {
    const yaw = Math.abs(profile!.pose.yaw);
    if (yaw < 60) hit(0.5, `Head turned ${yaw.toFixed(0)}°. A full side view (about 90°) is more reliable.`);
    else hit(0.8, "The landmark model is less precise in side view.");
    return { q, caveats };
  }
  const yaw = Math.abs(front.pose.yaw), pitch = Math.abs(front.pose.pitch);
  if (sensitive.includes("yaw") && yaw > 6) hit(yaw > 14 ? 0.5 : 0.75, `Head turned ${yaw.toFixed(0)}° to the side.`);
  if (sensitive.includes("pitch") && pitch > 10) hit(pitch > 18 ? 0.5 : 0.75, `Head tilted ${pitch.toFixed(0)}° up or down.`);
  if (sensitive.includes("smile") && e.smile > 0.3) hit(0.5, "Smiling changes this measurement.");
  if (sensitive.includes("mouth") && e.jawOpen > 0.06) hit(0.6, "The mouth is slightly open.");
  if (sensitive.includes("brow") && e.browRaise > 0.4) hit(0.7, "The eyebrows are raised.");
  if (sensitive.includes("lids") && (e.squint > 0.5 || e.blink > 0.4)) hit(0.6, "The eyes are narrowed.");
  if (faceW < 200) hit(faceW < 130 ? 0.6 : 0.8, "The face is small in the photo.");
  return { q, caveats };
}

const level = (q: number): Confidence => (q >= 0.85 ? "high" : q >= 0.55 ? "medium" : "low");

export function classifyShape(z: Record<string, number>): { name: FaceShape; reason: string } {
  const len = z.length ?? 0, jaw = z.jaw ?? 0, fore = z.fore ?? 0;
  const J = jaw > 0.5 ? "a relatively wide jaw" : jaw < -0.5 ? "a narrower jaw" : "a jaw close to the reference width";
  if (len > 1) return jaw > 0.5 ? { name: "Rectangular", reason: `Longer than wide compared with the reference, with ${J}.` } : { name: "Oblong", reason: `Longer than wide compared with the reference, with ${J}.` };
  if (fore - jaw > 1.4) return { name: "Heart", reason: "The upper face is clearly wider than the jaw." };
  if (jaw - fore > 1.4) return { name: "Triangle", reason: "The jaw is clearly wider than the upper face." };
  if (len < -1) return jaw > 0.5 ? { name: "Square", reason: `Nearly as wide as long compared with the reference, with ${J}.` } : { name: "Round", reason: `Nearly as wide as long compared with the reference, with ${J}.` };
  return { name: "Oval", reason: "Length, forehead and jaw are all close to balanced." };
}

function sideComparisons(p: Pt3[]): SideComparison[] {
  const w = Math.abs(p[L.cheekL][0] - p[L.cheekR][0]);
  const pairs = [33, 133, 234, 61, 172, 123, 105];
  const cx = mean(pairs.map((i) => (p[i][0] + p[MIRROR[i]][0]) / 2));
  const pct = (v: number) => (100 * v) / w;
  const seg = (id: string, label: string, a: number, b: number): SideComparison => ({
    id, label, right: pct(dist(p[a], p[b])), left: pct(dist(p[MIRROR[a]], p[MIRROR[b]])),
  });
  const off = (id: string, label: string, i: number): SideComparison => ({ id, label, right: pct(Math.abs(p[i][0] - cx)), left: pct(Math.abs(p[MIRROR[i]][0] - cx)) });
  return [
    seg("eye-width", "Eye width", 33, 133), seg("eye-opening", "Eye opening", 159, 145), seg("brow-lid", "Brow to lid", 105, 159),
    off("eye-mid", "Midline to outer eye", 33), off("cheek-mid", "Midline to cheekbone", 123),
    off("mouth-mid", "Midline to mouth corner", 61), off("jaw-mid", "Midline to jaw corner", 172),
  ];
}

export interface AnalyzeInput {
  id: string; createdAt: number; label: string; sample: boolean;
  front: FaceView; profile: FaceView | null; expression: Expression; mask: Mask | null; image: ImageStats | null; notices: string[];
  /** Why no mask exists, when `mask` is null. */
  maskMissing?: string;
}

const SCORE_IDS: ScoreId[] = ["harmony", "symmetry", "proportions", "structure", "eyes", "nose", "lips"];

/** Pure function: identical input always gives an identical report. */
export function analyze(input: AnalyzeInput): Report {
  const { front, profile, expression } = input;
  const p = frontalise(front);
  const hair = locateHairline(front, input.mask, input.maskMissing ?? "The hairline could not be segmented.");
  let hairline: number | null = null;
  if ("point" in hair) {
    const raw = (a: Pt | Pt3, b: Pt | Pt3) => Math.hypot((a[0] - b[0]) * front.width, (a[1] - b[1]) * front.height);
    const scale = dist(p[L.glabella], p[L.top]) / raw(front.landmarks[L.glabella], front.landmarks[L.top]);
    hairline = raw(hair.point, front.landmarks[L.glabella]) * scale;
  }
  const ctx: Ctx = {
    p, hairline, hairlinePoint: "point" in hair ? hair.point : null, hairlineReason: "reason" in hair ? hair.reason : "",
    s: profile ? (i) => sagittal(profile, i) : null,
  };
  const faceW = Math.abs(front.landmarks[L.cheekL][0] - front.landmarks[L.cheekR][0]) * front.width;

  const metrics: MetricResult[] = METRICS.map((m) => {
    const out = m.compute(ctx);
    const base = { id: m.id, category: m.category, view: m.view, segments: typeof m.segments === "function" ? m.segments(ctx) : m.segments };
    const ref = REFERENCES[m.id] ?? null, tol = m.tol ?? null;
    const none = (unavailable: string): MetricResult => ({ ...base, value: null, score: null, z: null, ref, tol, confidence: null, caveats: [], unavailable });
    if (typeof out !== "number") return none(out.unavailable);
    if (!Number.isFinite(out)) return none("This value couldn't be calculated from the detected landmarks.");
    if (m.sensitive.includes("mouth") && expression.jawOpen > 0.3) return none("The mouth is open. Use a photo with closed lips.");
    if (m.sensitive.includes("lids") && expression.blink > 0.65) return none("The eyes are closed or nearly closed.");
    const { q, caveats } = confidenceFor(m.sensitive, m.view, front, profile, expression, input.sample ? 999 : faceW);
    const z = ref != null && tol != null ? (out - ref) / tol : null;
    return { ...base, value: out, z, ref, tol, score: z == null ? null : scoreFromZ(z, m.oneSided), confidence: level(q), caveats };
  });

  const scores: CategoryScore[] = SCORE_IDS.map((id) => {
    const defs = METRICS.filter((m) => m.source !== "none" && (id === "proportions" ? m.proportion : m.category === id));
    let sum = 0, w = 0, used = 0;
    for (const def of defs) {
      const r = metrics.find((k) => k.id === def.id)!;
      if (r.score == null) continue;
      const k = (def.weight ?? 1) * CONFIDENCE_WEIGHT[r.confidence!];
      sum += r.score * k; w += k; used++;
    }
    return { id, score: w ? sum / w : null, used, total: defs.length };
  });

  const asym = asymmetry(p);
  const mz = (id: string) => metrics.find((k) => k.id === id)?.z ?? 0;
  return {
    id: input.id, createdAt: input.createdAt, label: input.label, sample: input.sample, engine: ENGINE_VERSION,
    front, profile, expression, hairline: hair, image: input.image, metrics, scores, notices: input.notices,
    sides: sideComparisons(p),
    regions: SYMMETRY_REGIONS.map((r) => ({ id: r.id, label: r.label, deviation: mean(r.points.map((i) => asym[i])) })),
    axis: (() => {
      const l = fitLine(MIDLINE.map((i) => [front.landmarks[i][0] * front.width, front.landmarks[i][1] * front.height]));
      return l.map(([a, b]) => [a / front.width, b / front.height]) as [Pt, Pt];
    })(),
    shape: classifyShape({ length: mz("length-width"), jaw: mz("jaw-width"), fore: -mz("cheek-temple") }),
  };
}

export interface Suitability { id: string; label: string; detail: string; score: number; tip: string }

const ramp = (v: number, zero: number, full: number) => 100 * clamp((v - zero) / (full - zero));

/** Photo quality checks. These rate the photograph, never the person. */
export function suitability(r: Report): Suitability[] {
  const out: Suitability[] = [];
  const s = r.image;
  if (s) {
    out.push(
      { id: "resolution", label: "Resolution", detail: `Face is ${s.faceWidthPx} px wide`, score: ramp(s.faceWidthPx, 80, 420), tip: "Move closer or use the original file instead of a messenger copy." },
      { id: "sharpness", label: "Sharpness", detail: s.sharpness > 34 ? "Fine detail is visible" : s.sharpness > 20 ? "Slightly soft" : "Soft or blurred", score: ramp(s.sharpness, 8, 38), tip: "Clean the lens, tap to focus on the eyes and hold the phone steady." },
      { id: "exposure", label: "Exposure", detail: s.clipped > 4 ? `${s.clipped.toFixed(0)}% of skin pixels have no detail` : "No significant clipping", score: 100 - ramp(s.clipped, 0.5, 20), tip: "Avoid direct flash and strong sun. Lower the exposure slightly." },
      { id: "lighting", label: "Even lighting", detail: `Cheeks differ by ${s.lightingDifference.toFixed(1)} L*`, score: 100 - ramp(s.lightingDifference, 2, 22), tip: "Face a window or a large soft light so both sides are lit equally." },
    );
  }
  const pose = Math.max(Math.abs(r.front.pose.yaw), Math.abs(r.front.pose.pitch) * 0.7);
  out.push({ id: "pose", label: "Head position", detail: `Turned ${Math.abs(r.front.pose.yaw).toFixed(0)}°, tilted ${Math.abs(r.front.pose.pitch).toFixed(0)}°`, score: 100 - ramp(pose, 3, 25), tip: "Hold the camera at eye level and look straight into the lens." });
  const ex = Math.max(r.expression.smile, r.expression.jawOpen * 2, r.expression.browRaise * 0.7);
  out.push({ id: "expression", label: "Neutral expression", detail: r.expression.smile > 0.3 ? "Smile detected" : r.expression.jawOpen > 0.06 ? "Mouth slightly open" : "Relaxed", score: 100 - ramp(ex, 0.15, 1), tip: "Relax your face and close your lips without pressing them." });
  return out;
}

export const suitabilityScore = (r: Report) => mean(suitability(r).map((s) => s.score));
