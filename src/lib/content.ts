import { t } from "./i18n";
import type { CategoryId, Confidence, MetricResult, Report, ScoreId } from "./engine/types";
import { METRIC } from "./engine/metrics";

export const CATEGORIES: Record<CategoryId, { name: string; short: string; intro: string; focus: number[] | null }> = {
  harmony: { name: "Facial harmony", short: "Harmony", intro: "How the parts of the face relate to each other as a whole: length, width, thirds, fifths and spacing.", focus: null },
  symmetry: { name: "Symmetry", short: "Symmetry", intro: "How closely the left and right halves match. Every face is asymmetric to some degree, and small differences are a normal trait.", focus: null },
  structure: { name: "Angularity & structure", short: "Structure", intro: "The outline of jaw, chin and cheekbones, plus chin position if you added a side view.", focus: null },
  eyes: { name: "Eye area", short: "Eyes", intro: "Spacing, size, shape and brow position.", focus: [33, 263, 105, 334, 70, 300, 145, 374] },
  nose: { name: "Nose", short: "Nose", intro: "Width, length and alignment from the front, and angles from the side view.", focus: [168, 2, 129, 358, 50, 280] },
  lips: { name: "Lips & lower face", short: "Lips", intro: "Lip proportions, mouth width and position, and chin height.", focus: [2, 152, 61, 291, 149, 378] },
  skin: { name: "Skin & image quality", short: "Skin & image", intro: "What the camera captured: light, focus and visible surface detail. None of this is a medical assessment.", focus: null },
};

export const SCORE_NAMES: Record<ScoreId, string> = {
  harmony: "Facial harmony", symmetry: "Symmetry", proportions: "Facial proportions", structure: "Structure", eyes: "Eye area", nose: "Nose proportions", lips: "Lower face",
};

export const CONFIDENCE: Record<Confidence, string> = { high: "High confidence", medium: "Medium confidence", low: "Low confidence" };

/** Heading of a report. A name typed by the person is never translated. */
export const title = (r: Report) => (r.sample || !r.label ? t(r.label || "Facial analysis") : r.label);

/** Neutral position label. Never implies good or bad. */
export function position(m: MetricResult): string {
  if (m.value == null) return "Unavailable";
  if (m.z == null) return "Descriptive";
  const d = METRIC[m.id].oneSided ? Math.max(0, m.z) : Math.abs(m.z);
  return d <= 1 ? "Near reference" : d <= 2 ? "Some difference" : "Distinctive";
}

export function reading(m: MetricResult): string {
  const def = METRIC[m.id];
  if (m.value == null) return m.unavailable ?? "";
  if (m.z == null) return def.what;
  if (def.oneSided) return m.z > 0.5 ? def.higher : def.lower;
  if (Math.abs(m.z) <= 0.5) return "Your value sits right at the reference.";
  return m.z > 0 ? def.higher : def.lower;
}
