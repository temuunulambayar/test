import { analyze } from "./analyze";
import { mean, rotationFromPose } from "./geometry";
import { CANONICAL } from "./landmarks";
import { canonicalPoints } from "./metrics";
import type { FaceView, Pose, Pt3, Report } from "./types";

const bump = (v: number, c: number, r: number) => Math.exp(-(((v - c) / r) ** 2));

/** A made-up person: the average mesh, smoothly reshaped and made slightly asymmetric. */
export const SAMPLE_VERTICES: number[][] = CANONICAL.vertices.map(([x, y, z]) => {
  const side = Math.sign(x), ax = Math.abs(x);
  let X = x, Y = y, Z = z;
  Y = Y < -2 ? -2 + (Y + 2) * 1.13 : Y;
  X *= 1 + 0.01 * bump(y, -7, 3.4);
  X += side * 0.12 * bump(ax, 6.6, 2) * bump(y, 0.5, 2.2);
  X *= 1 + 0.22 * bump(y, -4.6, 1.2) * bump(ax, 0, 3.6);
  X *= 1 + 0.17 * bump(y, -1.2, 1.3) * bump(ax, 0, 2.6);
  Y += 0.27 * bump(ax, 4.6, 0.9) * bump(y, 2.6, 0.5);
  Y -= 0.2 * bump(y, 5, 0.9) * bump(ax, 4, 2.2);
  X += side * 0.24 * bump(ax, 4.5, 0.9) * bump(y, 2.6, 0.9) - side * 0.12 * bump(ax, 1.9, 0.7) * bump(y, 2.6, 0.9);
  Y += 0.14 * bump(ax, 3.2, 0.8) * (bump(y, 3.0, 0.2) - bump(y, 2.25, 0.2));
  Z += 0.75 * bump(y, -8, 1.8) * bump(ax, 0, 2.5);
  // Left side of the face: brow a touch higher, mouth corner a touch lower.
  if (x > 0) { Y += 0.3 * bump(y, 4.9, 0.8) - 0.22 * bump(y, -4.4, 0.7) * bump(ax, 2.5, 1); X += 0.24 * bump(y, -6, 2) * bump(ax, 5.5, 2); }
  X += 0.16 * bump(y, -0.6, 1.4) * bump(ax, 0, 1);
  return [X, Y, Z];
});

export const SAMPLE_SIZE = { width: 960, height: 1200, scale: 47, cy: 0.49 };
export const SAMPLE_POSES: { front: Pose; profile: Pose } = { front: { yaw: 2, pitch: 1, roll: -1 }, profile: { yaw: 78, pitch: 1, roll: 0 } };

export function sampleView(pose: Pose, shiftX = 0): FaceView {
  const { width, height, scale, cy } = SAMPLE_SIZE;
  const r = rotationFromPose(pose);
  const pts = canonicalPoints(SAMPLE_VERTICES);
  const mz = mean(pts.map((p) => p[2]));
  const landmarks = pts.map(([x, yd, z0]) => {
    const y = -yd, z = z0 - mz * 0.5;
    const X = r[0] * x + r[1] * y + r[2] * z, Y = r[3] * x + r[4] * y + r[5] * z, Z = r[6] * x + r[7] * y + r[8] * z;
    return [0.5 + shiftX + (X * scale) / width, cy - (Y * scale) / height, (-Z * scale) / width] as Pt3;
  });
  return { width, height, landmarks, rotation: r, pose };
}

/** The sample goes through exactly the same `analyze` call as a real photo. */
export function sampleReport(): Report {
  return analyze({
    id: "sample", createdAt: 0, label: "Sample report", sample: true,
    front: sampleView(SAMPLE_POSES.front), profile: sampleView(SAMPLE_POSES.profile, -0.04),
    expression: { smile: 0, jawOpen: 0, browRaise: 0, squint: 0, blink: 0 },
    mask: null, maskMissing: "The sample is a 3D mesh without hair, so it has no hairline.",
    image: null,
    notices: ["This is a computer-generated face, not a real person. It is measured with the same code as uploaded photos."],
  });
}
