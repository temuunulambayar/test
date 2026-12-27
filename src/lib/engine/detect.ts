import type { FaceLandmarker, FaceLandmarkerResult, ImageSegmenter } from "@mediapipe/tasks-vision";
import { analyze, LIMITS } from "./analyze";
import { poseFromRotation, rotationFromMatrix } from "./geometry";
import { imageStats, scaleForStats, type Mask } from "./image-stats";
import { L } from "./landmarks";
import type { Expression, FaceView, ImageStats, Pt3, Report, ViewId } from "./types";

export type StageId = "prepare" | "detect" | "segment" | "measure" | "quality" | "report";
export const STAGES: { id: StageId; label: string }[] = [
  { id: "prepare", label: "Preparing image" },
  { id: "detect", label: "Detecting facial landmarks" },
  { id: "segment", label: "Separating hair, skin and background" },
  { id: "quality", label: "Checking light, sharpness and skin detail" },
  { id: "measure", label: "Calculating proportions and symmetry" },
  { id: "report", label: "Preparing report" },
];

export class AnalysisError extends Error {
  constructor(public view: ViewId, public title: string, message: string) { super(message); }
}

let models: Promise<{ face: FaceLandmarker; seg: ImageSegmenter }> | null = null;

/** Loads both models once, from this site's own origin. */
export function loadModels() {
  models ??= (async () => {
    const { FilesetResolver, FaceLandmarker, ImageSegmenter } = await import("@mediapipe/tasks-vision");
    const files = await FilesetResolver.forVisionTasks("/mediapipe");
    const [face, seg] = await Promise.all([
      FaceLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: "/models/face_landmarker.task", delegate: "CPU" }, runningMode: "IMAGE", numFaces: 3,
        minFaceDetectionConfidence: 0.35, minFacePresenceConfidence: 0.35, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true,
      }),
      ImageSegmenter.createFromOptions(files, {
        baseOptions: { modelAssetPath: "/models/selfie_multiclass.tflite", delegate: "CPU" }, runningMode: "IMAGE", outputCategoryMask: true, outputConfidenceMasks: false,
      }),
    ]);
    return { face, seg };
  })().catch((e) => { models = null; throw e; });
  return models;
}

const canvas = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = Math.round(w); c.height = Math.round(h); return c; };
const ctx2d = (c: HTMLCanvasElement) => c.getContext("2d", { willReadFrequently: true })!;

export async function decode(file: Blob, view: ViewId): Promise<HTMLCanvasElement> {
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); }
  catch { throw new AnalysisError(view, "This image can't be opened", "The file is damaged or isn't a valid JPG, PNG or WEBP image. Try exporting it again."); }
  const k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
  const c = canvas(bmp.width * k, bmp.height * k);
  const g = ctx2d(c); g.imageSmoothingQuality = "high"; g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  return c;
}

const box = (lm: { x: number; y: number }[], w: number, h: number) => {
  const xs = lm.map((p) => p.x * w), ys = lm.map((p) => p.y * h);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0, size: Math.max(x1 - x0, y1 - y0) };
};

interface Located { canvas: HTMLCanvasElement; view: FaceView; expression: Expression; faces: number }

function toView(res: FaceLandmarkerResult, i: number, c: HTMLCanvasElement): { view: FaceView; expression: Expression } {
  const rotation = rotationFromMatrix(res.facialTransformationMatrixes[i].data);
  const b = Object.fromEntries((res.faceBlendshapes[i]?.categories ?? []).map((k) => [k.categoryName, k.score]));
  const two = (n: string) => ((b[`${n}Left`] ?? 0) + (b[`${n}Right`] ?? 0)) / 2;
  return {
    view: { width: c.width, height: c.height, rotation, pose: poseFromRotation(rotation), landmarks: res.faceLandmarks[i].map((p) => [p.x, p.y, p.z] as Pt3) },
    expression: { smile: two("mouthSmile"), jawOpen: b.jawOpen ?? 0, browRaise: Math.max(b.browInnerUp ?? 0, two("browOuterUp")), squint: two("eyeSquint"), blink: two("eyeBlink") },
  };
}

/** Find the face, then crop to it and detect again at higher effective resolution. */
export function locate(face: FaceLandmarker, src: HTMLCanvasElement, view: ViewId): Located {
  let base = src;
  let res = face.detect(base);
  if (!res.faceLandmarks.length) {
    // Tight crops often fail until there is some space around the head.
    base = canvas(src.width * 1.8, src.height * 1.8);
    const g = ctx2d(base); g.fillStyle = "#808080"; g.fillRect(0, 0, base.width, base.height);
    g.drawImage(src, src.width * 0.4, src.height * 0.4);
    res = face.detect(base);
  }
  if (!res.faceLandmarks.length) {
    throw view === "front"
      ? new AnalysisError(view, "No face found", "We couldn't find a face in the front photo. Use a well-lit photo where the whole face is visible.")
      : new AnalysisError(view, "No profile found", "The detector couldn't find a face in the side photo. Turning the head slightly less, so both eyebrows are just visible, usually helps. You can also continue without it.");
  }
  const boxes = res.faceLandmarks.map((l) => box(l, base.width, base.height));
  const order = boxes.map((_, i) => i).sort((a, b) => boxes[b].size - boxes[a].size);
  if (order.length > 1 && boxes[order[1]].size > boxes[order[0]].size * 0.6) {
    throw new AnalysisError(view, "More than one face", `We found ${order.length} faces of similar size. Use a photo that shows only one person.`);
  }
  const best = order[0], b = boxes[best];
  if (b.size < 90) throw new AnalysisError(view, "The face is too small", `The face is only about ${Math.round(b.size)} pixels in size. Use a closer or higher-resolution photo.`);

  // Upright the crop only when the photo is strongly rotated, so normal photos keep their pixels untouched.
  const roll = toView(res, best, base).view.pose.roll;
  const turn = Math.abs(roll) > 20 ? roll : 0;
  const ch = b.size * 2.05, cw = ch * 0.8;
  const upX = (Math.sin((turn * Math.PI) / 180) * b.size * 0.1), upY = Math.cos((turn * Math.PI) / 180) * b.size * 0.1;
  const k = Math.min(1, 1400 / ch);
  let c: HTMLCanvasElement;
  if (turn) {
    c = canvas(cw * k, ch * k);
    const g = ctx2d(c); g.fillStyle = "#808080"; g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingQuality = "high"; g.translate(c.width / 2, c.height / 2); g.scale(k, k); g.rotate((turn * Math.PI) / 180);
    g.drawImage(base, -(b.cx - upX), -(b.cy - upY));
  } else {
    const x0 = Math.max(0, b.cx - cw / 2), y0 = Math.max(0, b.cy - upY - ch / 2);
    const x1 = Math.min(base.width, b.cx + cw / 2), y1 = Math.min(base.height, b.cy - upY + ch / 2);
    c = canvas((x1 - x0) * k, (y1 - y0) * k);
    const g = ctx2d(c); g.imageSmoothingQuality = "high"; g.drawImage(base, x0, y0, x1 - x0, y1 - y0, 0, 0, c.width, c.height);
  }
  const again = face.detect(c);
  const faces = res.faceLandmarks.length;
  if (again.faceLandmarks.length) {
    const i = again.faceLandmarks.map((l, j) => ({ j, s: box(l, c.width, c.height).size })).sort((p, q) => q.s - p.s)[0].j;
    return { canvas: c, ...toView(again, i, c), faces };
  }
  return { canvas: base, ...toView(res, best, base), faces };
}

export function checkView(l: Located, view: ViewId) {
  const { yaw, pitch } = l.view.pose;
  if (view === "front") {
    if (Math.abs(yaw) > LIMITS.frontYaw) throw new AnalysisError(view, "The head is turned too far", `The head is turned about ${Math.abs(yaw).toFixed(0)}° in the front photo. Look straight into the camera and try again.`);
    if (Math.abs(pitch) > LIMITS.frontPitch) throw new AnalysisError(view, "The head is tilted too far", `The head is tilted about ${Math.abs(pitch).toFixed(0)}° up or down. Hold the camera at eye level and try again.`);
  } else if (Math.abs(yaw) < LIMITS.profileYaw) {
    throw new AnalysisError(view, "This isn't a side view", `The head is turned only about ${Math.abs(yaw).toFixed(0)}° in the side photo. Turn it fully to one side, or continue without this photo.`);
  }
}

function segment(seg: ImageSegmenter, c: HTMLCanvasElement): Mask | null {
  const r = seg.segment(c);
  const m = r.categoryMask;
  const out = m ? { width: m.width, height: m.height, data: Uint8Array.from(m.getAsUint8Array()) } : null;
  r.close();
  return out;
}

function stats(c: HTMLCanvasElement, view: FaceView, mask: Mask | null): ImageStats {
  const { faceW, scale } = scaleForStats(view.landmarks, c.width);
  const s = canvas(c.width * scale, c.height * scale);
  const g = ctx2d(s); g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, s.width, s.height);
  return imageStats(g.getImageData(0, 0, s.width, s.height), view.landmarks, mask, faceW);
}

const toBlob = (c: HTMLCanvasElement) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("encode"))), "image/jpeg", 0.92));
/** Let the browser paint the finished stage before starting the next blocking one. */
const paint = () => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 0)));

export interface Progress { stage: StageId; view?: { image: string; face: FaceView } }
export interface AnalysisOutput { report: Report; images: { front: Blob; profile: Blob | null } }

export async function runAnalysis(input: { front: Blob; profile: Blob | null; label: string }, onProgress: (p: Progress) => void): Promise<AnalysisOutput> {
  onProgress({ stage: "prepare" }); await paint();
  const [m, frontSrc, profileSrc] = await Promise.all([loadModels(), decode(input.front, "front"), input.profile ? decode(input.profile, "profile") : null]);

  onProgress({ stage: "detect" }); await paint();
  const f = locate(m.face, frontSrc, "front"); checkView(f, "front");
  const p = profileSrc ? locate(m.face, profileSrc, "profile") : null; if (p) checkView(p, "profile");
  const [front, profile] = await Promise.all([toBlob(f.canvas), p ? toBlob(p.canvas) : null]);
  const url = URL.createObjectURL(front);

  onProgress({ stage: "segment", view: { image: url, face: f.view } }); await paint();
  const mask = segment(m.seg, f.canvas);

  onProgress({ stage: "quality" }); await paint();
  const image = stats(f.canvas, f.view, mask);

  onProgress({ stage: "measure" }); await paint();
  const notices: string[] = [];
  if (f.faces > 1) notices.push(`${f.faces} faces were found. The largest one was analysed.`);
  if (f.expression.smile > 0.3) notices.push("A smile was detected. Mouth, nose and some eye measurements are marked with lower confidence.");
  if (Math.abs(f.view.landmarks[L.cheekL][0] - f.view.landmarks[L.cheekR][0]) * f.view.width < 200) notices.push("The face is small in this photo, so all values are less precise.");
  const report = analyze({ id: crypto.randomUUID(), createdAt: Date.now(), label: input.label, sample: false, front: f.view, profile: p?.view ?? null, expression: f.expression, mask, image, notices });

  onProgress({ stage: "report" }); await paint();
  return { report, images: { front, profile } };
}
