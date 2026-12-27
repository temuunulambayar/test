export type CategoryId = "harmony" | "symmetry" | "structure" | "eyes" | "nose" | "lips" | "skin";
export type ScoreId = "harmony" | "symmetry" | "proportions" | "structure" | "eyes" | "nose" | "lips";
export type Confidence = "high" | "medium" | "low";
export type Unit = "ratio" | "deg" | "pct" | "mm" | "px" | "count" | "score";
export type ViewId = "front" | "profile";

/** x / y normalised to the stored crop (0–1); z in the same scale as x. */
export type Pt3 = [number, number, number];
export type Pt = [number, number];

/** A line drawn on the photo: landmark index or a normalised point. */
export type Anchor = number | Pt;
export type Segment = [Anchor, Anchor];

export interface Pose { yaw: number; pitch: number; roll: number }
export interface Expression { smile: number; jawOpen: number; browRaise: number; squint: number; blink: number }

export interface FaceView {
  width: number;
  height: number;
  landmarks: Pt3[];
  /** Row-major 3x3 head rotation (y up, z toward camera). */
  rotation: number[];
  pose: Pose;
}

export interface MetricResult {
  id: string;
  category: CategoryId;
  view: ViewId;
  value: number | null;
  score: number | null;
  /** Signed distance from the reference in tolerance units. */
  z: number | null;
  ref: number | null;
  tol: number | null;
  confidence: Confidence | null;
  /** Reasons confidence was lowered. */
  caveats: string[];
  unavailable?: string;
  segments: Segment[];
}

export interface CategoryScore { id: ScoreId; score: number | null; used: number; total: number }

export interface SideComparison { id: string; label: string; right: number; left: number }
export interface SymmetryRegion { id: string; label: string; deviation: number }

export interface SkinStats {
  spots: { x: number; y: number }[];
}

export interface ImageStats {
  faceWidthPx: number;
  sharpness: number;
  brightness: number;
  clipped: number;
  lightingDifference: number;
  texture: number | null;
  colorVariation: number | null;
  skinCoverage: number;
  spots: { x: number; y: number; r: number }[];
}

export type HairlineResult = { point: Pt } | { reason: string };

export type FaceShape = "Oval" | "Round" | "Square" | "Oblong" | "Rectangular" | "Heart" | "Triangle";

export interface Report {
  id: string;
  createdAt: number;
  label: string;
  engine: string;
  sample: boolean;
  front: FaceView;
  profile: FaceView | null;
  expression: Expression;
  hairline: HairlineResult;
  image: ImageStats | null;
  metrics: MetricResult[];
  scores: CategoryScore[];
  sides: SideComparison[];
  regions: SymmetryRegion[];
  /** Midline fitted through the central landmarks, normalised image coordinates. */
  axis: [Pt, Pt];
  shape: { name: FaceShape; reason: string };
  notices: string[];
}
