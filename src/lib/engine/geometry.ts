import type { FaceView, Pose, Pt, Pt3 } from "./types";

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / (a.length || 1);
export const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const mid = (a: number[], b: number[]): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const DEG = 180 / Math.PI;

/** Interior angle ABC in degrees. */
export function angle(a: number[], b: number[], c: number[]) {
  const u = [a[0] - b[0], a[1] - b[1]], v = [c[0] - b[0], c[1] - b[1]];
  return Math.acos(clamp((u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...(u as Pt)) * Math.hypot(...(v as Pt))), -1, 1)) * DEG;
}

/** Signed distance of p from the line a→b. */
export function lineDistance(p: number[], a: number[], b: number[]) {
  return ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / dist(a, b);
}

/** Column-major 4x4 → normalised row-major 3x3. */
export function rotationFromMatrix(d: ArrayLike<number>): number[] {
  const r = new Array<number>(9);
  for (let c = 0; c < 3; c++) {
    const n = Math.hypot(d[c * 4], d[c * 4 + 1], d[c * 4 + 2]) || 1;
    for (let k = 0; k < 3; k++) r[k * 3 + c] = d[c * 4 + k] / n;
  }
  return r;
}

export function poseFromRotation(r: number[]): Pose {
  return {
    yaw: Math.atan2(r[2], r[8]) * DEG,
    pitch: Math.asin(clamp(-r[5], -1, 1)) * DEG,
    roll: Math.atan2(r[3], r[4]) * DEG,
  };
}

/** R = Ry(yaw)·Rx(pitch)·Rz(roll) in degrees. */
export function rotationFromPose({ yaw, pitch, roll }: Pose): number[] {
  const [y, p, z] = [yaw / DEG, pitch / DEG, roll / DEG];
  const [cy, sy, cp, sp, cz, sz] = [Math.cos(y), Math.sin(y), Math.cos(p), Math.sin(p), Math.cos(z), Math.sin(z)];
  return [
    cy * cz + sy * sp * sz, -cy * sz + sy * sp * cz, sy * cp,
    cp * sz, cp * cz, -sp,
    -sy * cz + cy * sp * sz, sy * sz + cy * sp * cz, cy * cp,
  ];
}

/** Undo head rotation. Result: pixel units, y pointing DOWN, face looking at the camera. */
export function frontalise(v: FaceView): Pt3[] {
  const r = v.rotation, W = v.width, H = v.height;
  const cx = mean(v.landmarks.map((p) => p[0])) * W, cy = mean(v.landmarks.map((p) => p[1])) * H;
  const cz = mean(v.landmarks.map((p) => p[2])) * W;
  return v.landmarks.map(([x, y, z]) => {
    const a = x * W - cx, b = -(y * H - cy), c = -(z * W - cz);
    return [
      r[0] * a + r[3] * b + r[6] * c,
      -(r[1] * a + r[4] * b + r[7] * c),
      r[2] * a + r[5] * b + r[8] * c,
    ];
  });
}

/**
 * Recover true side-view coordinates (forward, down) of midline landmarks from
 * their visible pixels. Midline points have X = 0 in head space, so
 * (x, y)image = [R01 R02; R11 R12]·(Y, Z), which is inverted here. Only the
 * photographed outline is used, not the model's estimated depth.
 */
export function sagittal(v: FaceView, index: number): Pt {
  const r = v.rotation;
  const o = v.landmarks[168], p = v.landmarks[index];
  const dx = (p[0] - o[0]) * v.width, dy = -(p[1] - o[1]) * v.height;
  const det = r[1] * r[5] - r[2] * r[4];
  const Y = (dx * r[5] - r[2] * dy) / det;
  const Z = (r[1] * dy - r[4] * dx) / det;
  return [Z, -Y];
}

/** Least-squares similarity transform (2D) mapping a → b, returned as a function. */
export function fitSimilarity(a: number[][], b: number[][]): (p: number[]) => Pt {
  const ax = mean(a.map((p) => p[0])), ay = mean(a.map((p) => p[1]));
  const bx = mean(b.map((p) => p[0])), by = mean(b.map((p) => p[1]));
  let s1 = 0, s2 = 0, n = 0;
  a.forEach((p, i) => {
    const x = p[0] - ax, y = p[1] - ay, u = b[i][0] - bx, w = b[i][1] - by;
    s1 += x * u + y * w; s2 += x * w - y * u; n += x * x + y * y;
  });
  const c = s1 / n, s = s2 / n;
  return (p) => [c * (p[0] - ax) - s * (p[1] - ay) + bx, s * (p[0] - ax) + c * (p[1] - ay) + by];
}

/** Total-least-squares line through points, clipped to their extent along the line. */
export function fitLine(p: Pt[]): [Pt, Pt] {
  const mx = mean(p.map((q) => q[0])), my = mean(p.map((q) => q[1]));
  let xx = 0, xy = 0, yy = 0;
  for (const [x, y] of p) { xx += (x - mx) ** 2; xy += (x - mx) * (y - my); yy += (y - my) ** 2; }
  const t = 0.5 * Math.atan2(2 * xy, xx - yy);
  let d: Pt = [Math.cos(t), Math.sin(t)];
  if (d[1] < 0) d = [-d[0], -d[1]];
  const s = p.map(([x, y]) => (x - mx) * d[0] + (y - my) * d[1]);
  const a = Math.min(...s), b = Math.max(...s);
  return [[mx + a * d[0], my + a * d[1]], [mx + b * d[0], my + b * d[1]]];
}
