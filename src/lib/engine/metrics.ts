import calibrated from "@/data/reference.json";
import { angle, dist, fitSimilarity, lineDistance, mean, mid } from "./geometry";
import { CANONICAL, L, MIRROR, SYMMETRY_REGIONS } from "./landmarks";
import type { CategoryId, Pt, Pt3, Segment, Unit, ViewId } from "./types";

/** Everything a measurement may read. Coordinates are pose-corrected pixels, y down. */
export interface Ctx {
  p: Pt3[];
  /** Hairline distance above the glabella in the same units, if it could be located. */
  hairline: number | null;
  hairlinePoint: Pt | null;
  hairlineReason: string;
  /** Side-view coordinates [forward, down]; null without a usable profile photo. */
  s: ((i: number) => Pt) | null;
}

type Sensitivity = "pitch" | "yaw" | "smile" | "mouth" | "brow" | "lids";

export interface MetricDef {
  id: string;
  category: CategoryId;
  view: ViewId;
  name: string;
  unit: Unit;
  /** "measured": median of real photos, or the average-face mesh where photos can't show it. "fixed": `ref` below. "none": described, never scored. */
  source: "measured" | "fixed" | "none";
  ref?: number;
  /** One tolerance step. Replaced by the measured spread when photo data exists. */
  tol?: number;
  /** Only values above the reference count as deviation. */
  oneSided?: boolean;
  weight?: number;
  /** Also counts toward the Facial Proportions score. */
  proportion?: boolean;
  what: string;
  how: string;
  limits: string;
  higher: string;
  lower: string;
  sensitive: Sensitivity[];
  segments: Segment[] | ((c: Ctx) => Segment[]);
  compute: (c: Ctx) => number | { unavailable: string };
}

const x = (c: Ctx, a: number, b: number) => Math.abs(c.p[a][0] - c.p[b][0]);
const y = (c: Ctx, a: number, b: number) => Math.abs(c.p[a][1] - c.p[b][1]);
const d = (c: Ctx, a: number, b: number) => dist(c.p[a], c.p[b]);
const faceW = (c: Ctx) => x(c, L.cheekR, L.cheekL);
const faceH = (c: Ctx) => y(c, L.top, L.chin);
const eyeW = (c: Ctx) => (d(c, L.eyeOutR, L.eyeInR) + d(c, L.eyeOutL, L.eyeInL)) / 2;
const aperture = (c: Ctx, s: "R" | "L") => (s === "R" ? d(c, L.lidTopR, L.lidBotR) / d(c, L.eyeOutR, L.eyeInR) : d(c, L.lidTopL, L.lidBotL) / d(c, L.eyeOutL, L.eyeInL));
const tilt = (c: Ctx, s: "R" | "L") => {
  const [o, i] = s === "R" ? [c.p[L.eyeOutR], c.p[L.eyeInR]] : [c.p[L.eyeOutL], c.p[L.eyeInL]];
  return (Math.atan2(i[1] - o[1], Math.abs(o[0] - i[0])) * 180) / Math.PI;
};
const irisD = (c: Ctx) => (d(c, 469, 471) + d(c, 470, 472) + d(c, 474, 476) + d(c, 475, 477)) / 4;
const needProfile = { unavailable: "Needs a side-profile photo. Depth can't be measured from the front." };

export const STABLE = [33, 133, 362, 263, 168, 6, 4, 2, 129, 358, 61, 291, 0, 17, 152, 234, 454, 172, 397, 107, 336, 105, 334, 70, 300, 10, 123, 352, 149, 378, 54, 284];

/** RMS distance after best-fit alignment to the average layout, % of face width. */
export function shapeDistance(c: Ctx) {
  const ref = calibrated.shape;
  const pts = STABLE.map((i) => c.p[i]);
  const f = fitSimilarity(ref, pts);
  return (100 * Math.sqrt(mean(ref.map((r, i) => dist(f(r), pts[i]) ** 2)))) / faceW(c);
}

/** Reflect the face, realign it to itself, and return each landmark's residual in % of face width. */
export function asymmetry(p: Pt3[]): number[] {
  const n = 468;
  const src = Array.from({ length: n }, (_, i) => [-p[MIRROR[i]][0], p[MIRROR[i]][1]]);
  const f = fitSimilarity(src, p.slice(0, n));
  const w = Math.abs(p[L.cheekL][0] - p[L.cheekR][0]);
  return src.map((q, i) => (100 * dist(f(q), p[i])) / w);
}
const region = (id: string) => (c: Ctx) => {
  const a = asymmetry(c.p);
  const pts = SYMMETRY_REGIONS.find((r) => r.id === id)!.points;
  return mean(pts.map((i) => a[i]));
};

const sym = (id: string, name: string, regionId: string, what: string, segments: Segment[], sensitive: Sensitivity[] = [], weight = 1): MetricDef => ({
  id, category: "symmetry", view: "front", name, unit: "pct", source: "fixed", ref: 0.8, tol: 1, oneSided: true, weight, what,
  how: "The pose-corrected landmarks are mirrored left to right and realigned to the original by least squares. The value is the average remaining distance in this region, as a percentage of face width.",
  limits: "Differences under about 0.8% are within detector noise. Uneven light, head turn and expression all add apparent asymmetry.",
  higher: "The two sides differ slightly here. Most faces show a measurable difference, and it is a normal trait.",
  lower: "The two sides match to within the detector's own noise.",
  sensitive: ["yaw", ...sensitive], segments, compute: region(regionId),
});

export const METRICS: MetricDef[] = [
  // ── Harmony ───────────────────────────────────────────────
  {
    id: "shape", category: "harmony", view: "front", name: "Overall proportional consistency", unit: "pct", source: "measured", tol: 0.6, oneSided: true, weight: 1.5,
    what: "How far the whole arrangement of features sits from the average layout.",
    how: "32 stable landmarks are aligned to the average of the reference photos with a best-fit scale, shift and rotation. The value is the RMS distance left over, as a percentage of face width.",
    limits: "Being further from an average is a description of individuality, not of quality.",
    higher: "Your feature layout is more individual than most reference faces.", lower: "Your feature layout is close to the average of the reference faces.",
    sensitive: ["yaw", "pitch", "smile"], segments: [], compute: shapeDistance,
  },
  {
    id: "length-width", category: "harmony", view: "front", name: "Face length to width", unit: "ratio", source: "measured", tol: 0.07, proportion: true,
    what: "Height of the face relative to its widest point.",
    how: "Vertical distance from the top of the face mesh to the chin, divided by the width between the outer cheek landmarks.",
    limits: "The mesh top sits on the upper forehead, not at the hairline, so this differs from tape-measure ratios.",
    higher: "Your face is longer relative to its width than the reference.", lower: "Your face is wider relative to its length than the reference.",
    sensitive: ["yaw", "pitch", "mouth"], segments: [[L.top, L.chin], [L.cheekR, L.cheekL]], compute: (c) => faceH(c) / faceW(c),
  },
  {
    id: "fwhr", category: "harmony", view: "front", name: "Facial width to height (fWHR)", unit: "ratio", source: "measured", tol: 0.14, proportion: true,
    what: "Width of the face relative to the height of the midface.",
    how: "Width between the outer cheek landmarks, divided by the vertical distance from the brow line to the top of the upper lip.",
    limits: "Raised brows or a smile shift this value. It says nothing about personality, despite popular claims.",
    higher: "Your midface is broad for its height.", lower: "Your midface is tall for its width.",
    sensitive: ["yaw", "pitch", "brow", "smile"], segments: [[L.cheekR, L.cheekL], [L.glabella, L.lipTop]],
    compute: (c) => faceW(c) / Math.abs((c.p[L.browPeakR][1] + c.p[L.browPeakL][1]) / 2 - c.p[L.lipTop][1]),
  },
  {
    id: "upper-third", category: "harmony", view: "front", name: "Upper third to middle third", unit: "ratio", source: "fixed", ref: 1, tol: 0.15, proportion: true,
    what: "Forehead height, from hairline to brow, compared with the height from brow to nose base.",
    how: "The hairline is found on the hair-segmentation mask along the facial midline. Its distance to the glabella is divided by the glabella to nose-base distance.",
    limits: "The reference of 1.0 is the classical equal-thirds drawing convention. Many faces don't follow it. Fringes make it unmeasurable.",
    higher: "Your forehead is taller than your middle third.", lower: "Your forehead is shorter than your middle third.",
    sensitive: ["pitch", "brow"], segments: (c) => (c.hairlinePoint ? [[c.hairlinePoint, L.glabella], [L.glabella, L.subnasale]] : []),
    compute: (c) => (c.hairline == null ? { unavailable: c.hairlineReason } : c.hairline / y(c, L.glabella, L.subnasale)),
  },
  {
    id: "lower-third", category: "harmony", view: "front", name: "Lower third to middle third", unit: "ratio", source: "measured", tol: 0.1, proportion: true,
    what: "Height from nose base to chin, compared with the height from brow to nose base.",
    how: "Vertical distance nose base to chin, divided by glabella to nose base.",
    limits: "Tilting the head changes this ratio. Tilt is corrected, but not perfectly.",
    higher: "Your lower third is longer than the reference.", lower: "Your lower third is shorter than the reference.",
    sensitive: ["pitch", "mouth", "brow"], segments: [[L.glabella, L.subnasale], [L.subnasale, L.chin]], compute: (c) => y(c, L.subnasale, L.chin) / y(c, L.glabella, L.subnasale),
  },
  {
    id: "fifths", category: "harmony", view: "front", name: "Horizontal fifths", unit: "ratio", source: "measured", tol: 0.1, proportion: true,
    what: "How much of the face's width one eye takes up. The drawing convention divides the face into five eye-widths.",
    how: "Average eye width × 5, divided by face width. A value of 1.0 would mean exactly five eye-widths.",
    limits: "Eye width is measured between lid corners, so squinting and make-up can shift it.",
    higher: "Your eyes take up more of the face's width than the reference.", lower: "Your eyes take up less of the face's width than the reference.",
    sensitive: ["yaw", "lids"], segments: [[L.cheekR, L.eyeOutR], [L.eyeOutR, L.eyeInR], [L.eyeInR, L.eyeInL], [L.eyeInL, L.eyeOutL], [L.eyeOutL, L.cheekL]],
    compute: (c) => (5 * eyeW(c)) / faceW(c),
  },
  {
    id: "eye-line", category: "harmony", view: "front", name: "Eye line height", unit: "pct", source: "measured", tol: 2.2,
    what: "Where the eyes sit between the top of the face mesh and the chin.",
    how: "Vertical distance from the mesh top to the average eye-corner height, as a percentage of face height.",
    limits: "Very sensitive to head tilt.",
    higher: "Your eyes sit lower on the face than the reference.", lower: "Your eyes sit higher on the face than the reference.",
    sensitive: ["pitch", "mouth"], segments: [[L.eyeOutR, L.eyeOutL], [L.top, L.chin]],
    compute: (c) => (100 * (mean([33, 133, 362, 263].map((i) => c.p[i][1])) - c.p[L.top][1])) / faceH(c),
  },
  {
    id: "eye-mouth", category: "harmony", view: "front", name: "Eye–mouth triangle", unit: "ratio", source: "measured", tol: 0.09,
    what: "Balance between the vertical and horizontal spacing of the main features.",
    how: "Vertical distance from the eye line to the mouth line, divided by the distance between eye centres.",
    limits: "A smile raises the mouth corners and lowers the value.",
    higher: "Your features are spaced further apart vertically than the reference.", lower: "Your features are spaced more compactly than the reference.",
    sensitive: ["pitch", "smile", "mouth"], segments: [[L.irisR, L.irisL], [L.irisR, L.mouthR], [L.irisL, L.mouthL], [L.mouthR, L.mouthL]],
    compute: (c) => {
      const e = [mid(c.p[33], c.p[133]), mid(c.p[362], c.p[263])], mth = mid(c.p[61], c.p[291]);
      return ((mth[1] - (e[0][1] + e[1][1]) / 2)) / dist(e[0], e[1]);
    },
  },
  // ── Symmetry ──────────────────────────────────────────────
  sym("sym-eyes", "Eyes", "eyes", "Position and outline of the two eyes compared.", [[33, 133], [362, 263], [L.irisR, L.irisL]], ["lids"], 1.3),
  sym("sym-brows", "Eyebrows", "brows", "Position and outline of the two eyebrows compared.", [[107, 70], [336, 300]], ["brow"]),
  sym("sym-nose", "Nose", "nose", "Bridge, tip and nostril positions compared.", [[168, 4], [129, 358]]),
  sym("sym-mouth", "Mouth", "mouth", "Lip outline and mouth corners compared.", [[61, 291], [0, 17]], ["smile", "mouth"]),
  sym("sym-cheeks", "Cheekbones", "cheeks", "Position of the two cheek areas compared.", [[116, 123], [345, 352], [123, 352]]),
  sym("sym-jaw", "Jaw", "jaw", "Jaw outline on both sides compared.", [[132, 172], [172, 152], [152, 397], [397, 361]], ["mouth"]),
  {
    id: "sym-tilt", category: "symmetry", view: "front", name: "Eye line vs mouth line", unit: "deg", source: "fixed", ref: 0.7, tol: 1.2, oneSided: true, weight: 0.7,
    what: "Whether the line through the eyes and the line through the mouth corners run parallel.",
    how: "Angle between the outer eye-corner line and the mouth-corner line.",
    limits: "A one-sided smile is enough to change this.",
    higher: "The mouth line runs at a slight angle to the eye line, which is common.", lower: "The eye line and mouth line run parallel.",
    sensitive: ["yaw", "smile"], segments: [[33, 263], [61, 291]],
    compute: (c) => {
      const a = (i: number, j: number) => Math.atan2(c.p[j][1] - c.p[i][1], c.p[j][0] - c.p[i][0]);
      return (Math.abs(a(33, 263) - a(61, 291)) * 180) / Math.PI;
    },
  },
  // ── Structure ─────────────────────────────────────────────
  {
    id: "jaw-width", category: "structure", view: "front", name: "Jaw to cheekbone width", unit: "ratio", source: "measured", tol: 0.035,
    what: "How wide the lower jaw is compared with the widest part of the face.",
    how: "Width between the lower jaw-corner landmarks, divided by the width between the outer cheek landmarks.",
    limits: "Jaw landmarks follow the visible soft-tissue outline, not the bone. Beards and hair can hide it.",
    higher: "Your jaw is wide relative to your cheekbones, giving a squarer outline.", lower: "Your face narrows more from cheekbones to jaw than the reference.",
    sensitive: ["yaw", "mouth"], segments: [[L.jawR, L.jawL], [L.cheekR, L.cheekL]], compute: (c) => x(c, L.jawR, L.jawL) / faceW(c),
  },
  {
    id: "jaw-angle", category: "structure", view: "front", name: "Jaw contour angle", unit: "deg", source: "measured", tol: 4.5,
    what: "How sharply the outline turns from the side of the face toward the chin.",
    how: "Average of the angles at the left and right jaw-corner landmarks, between the lower ear area and the side of the chin.",
    limits: "This is the contour seen from the front. It isn't the clinical gonial angle, which needs an X-ray.",
    higher: "Your jaw outline turns gradually, giving a softer contour.", lower: "Your jaw outline turns sharply, giving a more angular contour.",
    sensitive: ["yaw", "pitch", "mouth"], segments: [[132, 172], [172, 149], [361, 397], [397, 378]],
    compute: (c) => (angle(c.p[132], c.p[172], c.p[149]) + angle(c.p[361], c.p[397], c.p[378])) / 2,
  },
  {
    id: "chin-jaw", category: "structure", view: "front", name: "Chin to jaw width", unit: "ratio", source: "measured", tol: 0.03,
    what: "Breadth of the chin relative to the jaw.",
    how: "Width between the outer chin landmarks, divided by the jaw-corner width.",
    limits: "The mesh smooths the chin outline, so narrow points and clefts are under-represented.",
    higher: "Your chin is broad relative to your jaw.", lower: "Your chin is narrow relative to your jaw.",
    sensitive: ["yaw", "mouth"], segments: [[L.chinR, L.chinL], [L.jawR, L.jawL]], compute: (c) => x(c, L.chinR, L.chinL) / x(c, L.jawR, L.jawL),
  },
  {
    id: "cheek-temple", category: "structure", view: "front", name: "Cheekbone to temple width", unit: "ratio", source: "measured", tol: 0.055,
    what: "How far the cheekbones extend beyond the temples, seen from the front.",
    how: "Width between the outer cheek landmarks, divided by the width between the upper temple landmarks.",
    limits: "Shows width only. Forward cheekbone projection can't be measured from a front photo.",
    higher: "Your cheekbones extend well beyond your temples.", lower: "Your temples and cheekbones are close in width.",
    sensitive: ["yaw"], segments: [[L.cheekR, L.cheekL], [L.templeR, L.templeL]], compute: (c) => faceW(c) / x(c, L.templeR, L.templeL),
  },
  {
    id: "lower-face", category: "structure", view: "front", name: "Lower face height", unit: "pct", source: "measured", tol: 2, proportion: true,
    what: "Share of the face taken up by the area below the nose.",
    how: "Vertical distance from nose base to chin, as a percentage of face height.",
    limits: "An open mouth lengthens this.",
    higher: "The area below your nose takes up more of the face than the reference.", lower: "The area below your nose takes up less of the face than the reference.",
    sensitive: ["pitch", "mouth"], segments: [[L.subnasale, L.chin], [L.top, L.chin]], compute: (c) => (100 * y(c, L.subnasale, L.chin)) / faceH(c),
  },
  {
    id: "chin-projection", category: "structure", view: "profile", name: "Chin projection", unit: "pct", source: "measured", tol: 4,
    what: "How far the chin sits in front of or behind the base of the nose, in side view.",
    how: "Horizontal distance from the nose base to the front of the chin, as a percentage of nasion-to-chin height. Negative means behind.",
    limits: "Depends on the head being level. Beards hide the true outline.",
    higher: "Your chin sits further forward than the reference.", lower: "Your chin sits further back than the reference.",
    sensitive: [], segments: [[L.subnasale, L.pogonion], [L.nasion, L.chin]],
    compute: (c) => (c.s ? (100 * (c.s(L.pogonion)[0] - c.s(L.subnasale)[0])) / Math.abs(c.s(L.chin)[1] - c.s(L.nasion)[1]) : needProfile),
  },
  {
    id: "convexity", category: "structure", view: "profile", name: "Facial convexity", unit: "deg", source: "measured", tol: 5,
    what: "How curved the profile is from forehead to chin.",
    how: "Angle at the nose base between the glabella and the front of the chin. 180° would be a straight profile.",
    limits: "Measured on skin, not bone.",
    higher: "Your profile is straighter than the reference.", lower: "Your profile is more convex than the reference.",
    sensitive: [], segments: [[L.glabella, L.subnasale], [L.subnasale, L.pogonion]],
    compute: (c) => (c.s ? angle(c.s(L.glabella), c.s(L.subnasale), c.s(L.pogonion)) : needProfile),
  },
  // ── Eyes ──────────────────────────────────────────────────
  {
    id: "eye-spacing", category: "eyes", view: "front", name: "Eye spacing", unit: "ratio", source: "measured", tol: 0.16,
    what: "Gap between the eyes compared with the width of one eye.",
    how: "Distance between the inner eye corners, divided by average eye width.",
    limits: "Skin folds at the inner corner shift the landmark, so this varies naturally between populations.",
    higher: "Your eyes are set wider apart than the reference.", lower: "Your eyes are set closer together than the reference.",
    sensitive: ["yaw", "lids"], segments: [[133, 362], [33, 133], [362, 263]], compute: (c) => d(c, 133, 362) / eyeW(c),
  },
  {
    id: "eye-width", category: "eyes", view: "front", name: "Eye width to face width", unit: "pct", source: "measured", tol: 2,
    what: "Size of the eyes relative to the face.",
    how: "Average distance between inner and outer eye corners, as a percentage of face width.",
    limits: "Squinting or a strong smile narrows the visible eye.",
    higher: "Your eyes are wide relative to your face.", lower: "Your eyes are narrow relative to your face.",
    sensitive: ["yaw", "lids"], segments: [[33, 133], [362, 263], [L.cheekR, L.cheekL]], compute: (c) => (100 * eyeW(c)) / faceW(c),
  },
  {
    id: "eye-shape", category: "eyes", view: "front", name: "Eye opening", unit: "ratio", source: "measured", tol: 0.06,
    what: "Rounder or more elongated eye shape.",
    how: "Lid opening height divided by eye width, averaged over both eyes.",
    limits: "Changes from moment to moment with light, tiredness and expression.",
    higher: "Your eyes appear rounder and more open than the reference.", lower: "Your eyes appear more elongated than the reference.",
    sensitive: ["pitch", "lids", "smile"], segments: [[159, 145], [33, 133], [386, 374], [362, 263]], compute: (c) => (aperture(c, "R") + aperture(c, "L")) / 2,
  },
  {
    id: "canthal-tilt", category: "eyes", view: "front", name: "Eye corner tilt", unit: "deg", source: "measured", tol: 2.8,
    what: "Whether the outer eye corners sit higher or lower than the inner corners.",
    how: "Angle of the line from inner to outer corner, averaged over both eyes. Positive means the outer corner is higher.",
    limits: "A few degrees of head tilt can reverse the sign.",
    higher: "Your outer eye corners sit higher than the reference.", lower: "Your outer eye corners sit lower than the reference.",
    sensitive: ["pitch", "yaw", "lids"], segments: [[133, 33], [362, 263]], compute: (c) => (tilt(c, "R") + tilt(c, "L")) / 2,
  },
  {
    id: "brow-height", category: "eyes", view: "front", name: "Brow to eye distance", unit: "ratio", source: "measured", tol: 0.16,
    what: "How high the eyebrows sit above the eyes.",
    how: "Distance from the brow's upper peak to the upper lid, divided by eye width, averaged over both sides.",
    limits: "Grooming, make-up and raised brows all move this.",
    higher: "Your eyebrows sit higher above the eyes than the reference.", lower: "Your eyebrows sit lower over the eyes than the reference.",
    sensitive: ["pitch", "brow", "lids"], segments: [[105, 159], [334, 386]], compute: (c) => (d(c, 105, 159) + d(c, 334, 386)) / 2 / eyeW(c),
  },
  {
    id: "lid-clearance", category: "eyes", view: "front", name: "Upper lid clearance", unit: "ratio", source: "none",
    what: "How much of the iris shows above the pupil. This is the lid characteristic the detector can resolve.",
    how: "Distance from iris centre to the upper lid edge, divided by iris diameter. 0.5 means the whole upper half is visible.",
    limits: "Lid crease and fold type aren't resolved by this landmark model, so they aren't reported.",
    higher: "", lower: "", sensitive: ["lids"], segments: [[468, 159], [473, 386]],
    compute: (c) => (c.p[468][1] - c.p[159][1] + (c.p[473][1] - c.p[386][1])) / 2 / irisD(c),
  },
  {
    id: "eye-diff", category: "eyes", view: "front", name: "Left–right opening difference", unit: "pct", source: "fixed", ref: 5, tol: 6, oneSided: true, weight: 0.6,
    what: "Difference in how open the two eyes are.",
    how: "Difference between left and right lid opening, as a percentage of their average.",
    limits: "On small faces a single pixel can change this by several percent.",
    higher: "One eye is slightly more open than the other in this photo, which is common.", lower: "Both eyes are about equally open.",
    sensitive: ["yaw", "lids"], segments: [[159, 145], [386, 374]],
    compute: (c) => { const r = aperture(c, "R"), l = aperture(c, "L"); return (200 * Math.abs(r - l)) / (r + l); },
  },
  {
    id: "ipd", category: "eyes", view: "front", name: "Pupil distance (estimate)", unit: "mm", source: "none",
    what: "Approximate real-world distance between the pupils, useful for choosing glasses.",
    how: "Pupil distance divided by iris diameter, multiplied by 11.7 mm, the average human iris diameter.",
    limits: "Expect an error of several millimetres. Have an optician measure it before ordering lenses.",
    higher: "", lower: "", sensitive: ["yaw"], segments: [[468, 473]], compute: (c) => (11.7 * d(c, 468, 473)) / irisD(c),
  },
  // ── Nose ──────────────────────────────────────────────────
  {
    id: "nose-width", category: "nose", view: "front", name: "Nose width to eye gap", unit: "ratio", source: "measured", tol: 0.22,
    what: "Nose width compared with the distance between the inner eye corners.",
    how: "Width between the outer nostril landmarks, divided by inner eye-corner distance.",
    limits: "A smile widens the nostrils. Short camera distance enlarges the nose.",
    higher: "Your nose is wider than the gap between your eyes suggests in the reference.", lower: "Your nose is narrower relative to your eye gap than the reference.",
    sensitive: ["yaw", "smile"], segments: [[129, 358], [133, 362]], compute: (c) => x(c, 129, 358) / x(c, 133, 362),
  },
  {
    id: "nose-face", category: "nose", view: "front", name: "Nose width to face width", unit: "pct", source: "measured", tol: 4.5,
    what: "Share of face width taken up by the nose.",
    how: "Width between the outer nostril landmarks, as a percentage of face width.",
    limits: "Selfies taken at arm's length can enlarge the nose noticeably.",
    higher: "Your nose is wide relative to your face.", lower: "Your nose is narrow relative to your face.",
    sensitive: ["yaw", "smile"], segments: [[129, 358], [L.cheekR, L.cheekL]], compute: (c) => (100 * x(c, 129, 358)) / faceW(c),
  },
  {
    id: "nose-length", category: "nose", view: "front", name: "Nose length to face height", unit: "pct", source: "measured", tol: 1.8,
    what: "Share of face height taken up by the nose.",
    how: "Vertical distance from nasion to nose base, as a percentage of face height.",
    limits: "Looking up shortens the nose and looking down lengthens it.",
    higher: "Your nose is long relative to your face.", lower: "Your nose is short relative to your face.",
    sensitive: ["pitch", "mouth"], segments: [[168, 2], [L.top, L.chin]], compute: (c) => (100 * y(c, 168, 2)) / faceH(c),
  },
  {
    id: "nose-align", category: "nose", view: "front", name: "Nose alignment", unit: "pct", source: "fixed", ref: 0.8, tol: 1, oneSided: true,
    what: "Sideways offset of the nose tip from the facial midline.",
    how: "Horizontal distance of the nose tip from the midpoint between paired eye, cheek and mouth landmarks, as a percentage of face width.",
    limits: "The most turn-sensitive value in the report. Even 3° of uncorrected head turn shows up here.",
    higher: "Your nose tip sits slightly to one side of the midline in this photo.", lower: "Your nose tip sits on the midline.",
    sensitive: ["yaw", "smile"], segments: [[168, 4], [4, 2]],
    compute: (c) => (100 * Math.abs(c.p[4][0] - mean([33, 133, 362, 263, 234, 454, 61, 291].map((i) => c.p[i][0])))) / faceW(c),
  },
  {
    id: "nasofrontal", category: "nose", view: "profile", name: "Nose bridge angle", unit: "deg", source: "measured", tol: 7,
    what: "Angle between forehead and nose bridge in side view.",
    how: "Angle at the nasion between the glabella and the nose tip.",
    limits: "The mesh smooths bumps and dips along the bridge, so those aren't captured.",
    higher: "The transition from forehead to nose is flatter than the reference.", lower: "The transition from forehead to nose is deeper than the reference.",
    sensitive: [], segments: [[9, 168], [168, 4]], compute: (c) => (c.s ? angle(c.s(9), c.s(168), c.s(4)) : needProfile),
  },
  {
    id: "nose-projection", category: "nose", view: "profile", name: "Nose projection", unit: "ratio", source: "measured", tol: 0.05,
    what: "How far the tip stands out from the face.",
    how: "Distance of the nose tip from the nasion–nose base line, divided by nasion-to-tip length.",
    limits: "Similar in idea to the Goode ratio, but not identical, because the alar crease isn't visible to the mesh.",
    higher: "Your nose projects further than the reference.", lower: "Your nose projects less than the reference.",
    sensitive: [], segments: [[168, 2], [168, 4]],
    compute: (c) => (c.s ? Math.abs(lineDistance(c.s(4), c.s(168), c.s(2))) / dist(c.s(168), c.s(4)) : needProfile),
  },
  {
    id: "nose-chin", category: "nose", view: "profile", name: "Nose to chin line", unit: "deg", source: "measured", tol: 4,
    what: "Slope of the line from nose tip to chin, relating the projection of both.",
    how: "Angle between the nose tip–chin line and the vertical, after head pose correction.",
    limits: "Depends on both nose and chin, so read it together with their own values.",
    higher: "Your nose sits further ahead of your chin than the reference.", lower: "Your nose and chin project more evenly than the reference.",
    sensitive: [], segments: [[4, 199]],
    compute: (c) => { if (!c.s) return needProfile; const a = c.s(4), b = c.s(199); return (Math.atan2(a[0] - b[0], b[1] - a[1]) * 180) / Math.PI; },
  },
  // ── Lips & lower face ─────────────────────────────────────
  {
    id: "lip-ratio", category: "lips", view: "front", name: "Lower to upper lip height", unit: "ratio", source: "measured", tol: 0.45,
    what: "Fullness of the lower lip compared with the upper lip.",
    how: "Lower lip height divided by upper lip height, both measured on the midline.",
    limits: "Smiling thins both lips unevenly. Lip liner moves the landmark.",
    higher: "Your lower lip is fuller relative to the upper lip than the reference.", lower: "Your lips are closer to equal in height than the reference.",
    sensitive: ["smile", "mouth", "pitch"], segments: [[0, 13], [14, 17]], compute: (c) => d(c, 14, 17) / d(c, 0, 13),
  },
  {
    id: "mouth-width", category: "lips", view: "front", name: "Mouth width to face width", unit: "pct", source: "measured", tol: 5,
    what: "Share of face width taken up by the mouth.",
    how: "Distance between mouth corners, as a percentage of face width.",
    limits: "A smile widens the mouth by a quarter or more.",
    higher: "Your mouth is wide relative to your face.", lower: "Your mouth is narrow relative to your face.",
    sensitive: ["smile", "yaw", "mouth"], segments: [[61, 291], [L.cheekR, L.cheekL]], compute: (c) => (100 * d(c, 61, 291)) / faceW(c),
  },
  {
    id: "mouth-nose", category: "lips", view: "front", name: "Mouth width to nose width", unit: "ratio", source: "measured", tol: 0.15,
    what: "Mouth and nose width compared.",
    how: "Distance between mouth corners, divided by outer nostril width.",
    limits: "Both widths change with a smile.",
    higher: "Your mouth is wide relative to your nose.", lower: "Your mouth is narrow relative to your nose.",
    sensitive: ["smile", "mouth"], segments: [[61, 291], [129, 358]], compute: (c) => d(c, 61, 291) / x(c, 129, 358),
  },
  {
    id: "mouth-position", category: "lips", view: "front", name: "Mouth position", unit: "pct", source: "measured", tol: 3,
    what: "Where the mouth sits between nose base and chin.",
    how: "Distance from nose base to the line between the lips, as a percentage of nose base to chin.",
    limits: "Head tilt and expression both shift it.",
    higher: "Your mouth sits lower between nose and chin than the reference.", lower: "Your mouth sits closer to the nose than the reference.",
    sensitive: ["pitch", "smile", "mouth"], segments: [[2, 13], [2, 152]], compute: (c) => (100 * ((c.p[13][1] + c.p[14][1]) / 2 - c.p[2][1])) / y(c, 2, 152),
  },
  {
    id: "chin-height", category: "lips", view: "front", name: "Chin height", unit: "pct", source: "measured", tol: 5,
    what: "Share of the lower face taken up by the chin.",
    how: "Vertical distance from the bottom of the lower lip to the chin, as a percentage of nose base to chin.",
    limits: "Beards hide the lower edge of the chin.",
    higher: "Your chin is tall relative to your lower face.", lower: "Your chin is short relative to your lower face.",
    sensitive: ["pitch", "mouth"], segments: [[17, 152], [2, 152]], compute: (c) => (100 * y(c, 17, 152)) / y(c, 2, 152),
  },
  {
    id: "lip-symmetry", category: "lips", view: "front", name: "Lip corner balance", unit: "pct", source: "fixed", ref: 4, tol: 5, oneSided: true, weight: 0.7,
    what: "Whether both mouth corners are equally far from the centre of the lips.",
    how: "Difference between the left and right corner-to-centre distances, as a percentage of their average.",
    limits: "Any one-sided expression changes this.",
    higher: "One mouth corner reaches slightly further out than the other in this photo.", lower: "Both mouth corners are evenly spaced around the centre.",
    sensitive: ["yaw", "smile", "mouth"], segments: [[61, 0], [0, 291]],
    compute: (c) => { const r = d(c, 61, 0), l = d(c, 291, 0); return (200 * Math.abs(r - l)) / (r + l); },
  },
  {
    id: "lip-line", category: "lips", view: "profile", name: "Lower lip to nose–chin line", unit: "pct", source: "measured", tol: 2,
    what: "How far the lower lip sits behind the line from nose tip to chin.",
    how: "Distance of the lower lip from the nose tip–chin line, as a percentage of nasion-to-chin height. Negative means behind the line.",
    limits: "Comfortable, closed lips are needed for a meaningful value.",
    higher: "Your lower lip sits closer to, or in front of, the nose–chin line.", lower: "Your lower lip sits further behind the nose–chin line.",
    sensitive: ["mouth"], segments: [[4, 199], [17, 199]],
    compute: (c) => {
      if (!c.s) return needProfile;
      const s = lineDistance(c.s(17), c.s(4), c.s(199));
      return (-100 * s) / Math.abs(c.s(152)[1] - c.s(168)[1]);
    },
  },
];

/** The average-face mesh in the same coordinate convention, with synthetic irises. */
export function canonicalPoints(vertices: number[][] = CANONICAL.vertices): Pt3[] {
  const p = vertices.map(([a, b, c]) => [a, -b, c] as Pt3);
  const r = 1.17 / 2;
  for (const [o, i] of [[33, 133], [263, 362]]) {
    const cx = (p[o][0] + p[i][0]) / 2, cz = (p[o][2] + p[i][2]) / 2 + 0.35;
    const lid = o === 33 ? [159, 145] : [386, 374];
    const cy = (p[lid[0]][1] + p[lid[1]][1]) / 2;
    p.push([cx, cy, cz], [cx + r, cy, cz], [cx, cy - r, cz], [cx - r, cy, cz], [cx, cy + r, cz]);
  }
  return p;
}

const PHOTO = calibrated.metrics as Record<string, { ref: number; tol: number } | undefined>;
export const REFERENCE_PEOPLE = calibrated.people;

export type RefSource = "photos" | "mesh" | "fixed" | "none";
/** Reference, tolerance and origin of every measurement. */
export const REFERENCES: Record<string, { ref: number | null; tol: number | null; source: RefSource }> = (() => {
  const p = canonicalPoints();
  const s = (i: number): Pt => [p[i][2] - p[168][2], p[i][1] - p[168][1]];
  const ctx: Ctx = { p, hairline: null, hairlinePoint: null, hairlineReason: "", s };
  return Object.fromEntries(METRICS.map((m) => {
    if (m.source === "none") return [m.id, { ref: null, tol: null, source: "none" }];
    if (m.source === "fixed") return [m.id, { ref: m.ref!, tol: m.tol!, source: "fixed" }];
    const c = PHOTO[m.id];
    return [m.id, c ? { ...c, source: "photos" } : { ref: m.compute(ctx) as number, tol: m.tol!, source: "mesh" }];
  }));
})();

export const METRIC: Record<string, MetricDef> = Object.fromEntries(METRICS.map((m) => [m.id, m]));
