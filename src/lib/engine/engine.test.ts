import { describe, expect, it } from "vitest";
import { analyze, scoreFromZ } from "./analyze";
import { frontalise, mean, rotationFromPose, poseFromRotation, sagittal } from "./geometry";
import { imageStats } from "./image-stats";
import { CANONICAL, MIRROR } from "./landmarks";
import { asymmetry, canonicalPoints, METRICS, REFERENCES } from "./metrics";
import { recommend } from "./recommendations";
import { sampleReport } from "./sample";
import type { FaceView, Pose, Pt3 } from "./types";

/** Orthographic "photo" of the average mesh in a given pose. */
function view(pose: Pose, vertices = CANONICAL.vertices): FaceView {
  const r = rotationFromPose(pose), k = 40, width = 1000, height = 1200;
  const landmarks = canonicalPoints(vertices).map(([x, yd, z]) => {
    const y = -yd;
    return [0.5 + ((r[0] * x + r[1] * y + r[2] * z) * k) / width, 0.5 - ((r[3] * x + r[4] * y + r[5] * z) * k) / height, (-(r[6] * x + r[7] * y + r[8] * z) * k) / width] as Pt3;
  });
  return { width, height, landmarks, rotation: r, pose };
}
const neutral = { smile: 0, jawOpen: 0, browRaise: 0, squint: 0, blink: 0 };
const run = (front: FaceView, profile: FaceView | null = null, expression = neutral) =>
  analyze({ id: "t", createdAt: 0, label: "", sample: false, front, profile, expression, mask: null, image: null, notices: [] });

describe("geometry", () => {
  it("round-trips pose through the rotation matrix", () => {
    const p = poseFromRotation(rotationFromPose({ yaw: 31, pitch: -12, roll: 7 }));
    expect(p.yaw).toBeCloseTo(31); expect(p.pitch).toBeCloseTo(-12); expect(p.roll).toBeCloseTo(7);
  });
  it("undoes head rotation", () => {
    const a = frontalise(view({ yaw: 0, pitch: 0, roll: 0 })), b = frontalise(view({ yaw: 18, pitch: 9, roll: -11 }));
    expect(Math.max(...a.map((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1])))).toBeLessThan(1e-6);
  });
  it("recovers side-view coordinates at any profile angle, on either side", () => {
    for (const yaw of [50, 75, 90, -60, -85]) {
      const s = sagittal(view({ yaw, pitch: 6, roll: -4 }), 4);
      expect(s[0]).toBeCloseTo((CANONICAL.vertices[4][2] - CANONICAL.vertices[168][2]) * 40, 4);
      expect(s[1]).toBeCloseTo((CANONICAL.vertices[168][1] - CANONICAL.vertices[4][1]) * 40, 4);
    }
  });
  it("mirror map is an involution including irises", () => { MIRROR.forEach((m, i) => expect(MIRROR[m]).toBe(i)); expect(MIRROR).toHaveLength(478); });
});

describe("measurements", () => {
  it("gives the same values in every pose, and mesh-based references score 100 on the mesh itself", () => {
    const flat = run(view({ yaw: 0, pitch: 0, roll: 0 }), view({ yaw: 90, pitch: 0, roll: 0 }));
    const r = run(view({ yaw: 12, pitch: -8, roll: 5 }), view({ yaw: -72, pitch: 4, roll: 3 }));
    r.metrics.forEach((m, i) => {
      if (m.value != null) expect(m.value, m.id).toBeCloseTo(flat.metrics[i].value!, 4);
      if (REFERENCES[m.id].source === "mesh") expect(m.score, m.id).toBeCloseTo(100, 3);
    });
  });
  it("every scored measurement has a usable reference", () => {
    for (const m of METRICS) { const r = REFERENCES[m.id]; if (m.source !== "none") { expect(Number.isFinite(r.ref), m.id).toBe(true); expect(r.tol, m.id).toBeGreaterThan(0); } }
    expect(METRICS.filter((m) => m.source === "measured" && m.view === "front").every((m) => REFERENCES[m.id].source === "photos")).toBe(true);
  });
  it("detects a known asymmetry on the correct region and ignores size", () => {
    const v = CANONICAL.vertices.map(([x, y, z]) => [x, x > 0 && y > 4 && y < 5.6 && Math.abs(x) < 6 ? y + 0.6 : y, z]);
    const a = asymmetry(canonicalPoints(v)), big = asymmetry(canonicalPoints(v.map((p) => p.map((c) => c * 7))));
    expect(a[105]).toBeGreaterThan(2); expect(a[61]).toBeLessThan(0.8); expect(big[105]).toBeCloseTo(a[105]);
    expect(Math.max(...asymmetry(canonicalPoints()))).toBeLessThan(1e-9);
  });
  it("widening the eyes' spacing moves only the right metrics in the right direction", () => {
    const v = CANONICAL.vertices.map(([x, y, z]) => [Math.abs(x) < 5 && y > 1.8 && y < 3.6 && Math.abs(x) > 1.2 ? x + Math.sign(x) * 0.4 : x, y, z]);
    const pose = { yaw: 0, pitch: 0, roll: 0 }, before = run(view(pose)), after = run(view(pose, v));
    const change = (id: string) => after.metrics.find((m) => m.id === id)!.z! - before.metrics.find((m) => m.id === id)!.z!;
    expect(change("eye-spacing")).toBeGreaterThan(1); expect(Math.abs(change("lip-ratio"))).toBeLessThan(0.01);
  });
  it("never invents values: no profile, no hairline, open mouth", () => {
    const r = run(view({ yaw: 0, pitch: 0, roll: 0 }), null, { ...neutral, jawOpen: 0.5 });
    for (const id of ["chin-projection", "nasofrontal", "upper-third", "lip-ratio"]) {
      const m = r.metrics.find((k) => k.id === id)!; expect(m.value).toBeNull(); expect(m.score).toBeNull(); expect(m.unavailable).toBeTruthy();
    }
    expect(r.scores.find((s) => s.id === "lips")!.score).toBeNull();
  });
  it("scores fall smoothly and stay in range", () => {
    expect(scoreFromZ(0)).toBe(100); expect(scoreFromZ(1)).toBeCloseTo(94.1, 1); expect(scoreFromZ(-2)).toBeCloseTo(64, 1); expect(scoreFromZ(-9, true)).toBe(100);
    for (let z = 0; z < 20; z += 0.5) expect(scoreFromZ(z + 0.5)).toBeLessThanOrEqual(scoreFromZ(z));
  });
  it("sample report is deterministic and individual", () => {
    const a = sampleReport(); expect(a).toEqual(sampleReport());
    for (const s of a.scores) { expect(s.score).toBeGreaterThan(40); expect(s.score).toBeLessThanOrEqual(100); }
    console.log(a.scores.map((s) => `${s.id} ${s.score!.toFixed(0)}`).join(", "), a.shape.name);
    console.log(a.metrics.map((m) => `${m.id}=${m.value?.toFixed(2)} (z ${m.z?.toFixed(1)})`).join("  "));
  });
});

describe("image statistics", () => {
  const lm = canonicalPoints().map(([x, y]) => [0.5 + x / 30, 0.5 + y / 30, 0] as Pt3);
  const img = (fn: (x: number, y: number) => number[]) => {
    const w = 600, h = 600, data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set([...fn(x, y), 255], (y * w + x) * 4);
    return { width: w, height: h, data };
  };
  const mask = (c: number) => ({ width: 10, height: 10, data: new Uint8Array(100).fill(c) });
  it("flat skin has no spots, a planted spot is found where it was planted", () => {
    expect(imageStats(img(() => [200, 150, 130]), lm, mask(3), 300).spots).toHaveLength(0);
    const [cx, cy] = [lm[50][0] * 600, lm[50][1] * 600];
    const s = imageStats(img((x, y) => (Math.hypot(x - cx, y - cy) < 4 ? [190, 90, 80] : [200, 150, 130])), lm, mask(3), 300).spots;
    expect(s).toHaveLength(1); expect(Math.hypot(s[0].x * 600 - cx, s[0].y * 600 - cy)).toBeLessThan(3);
  });
  it("measures uneven light, and reports skin as unavailable when covered", () => {
    expect(imageStats(img((x) => (x < 300 ? [200, 150, 130] : [100, 75, 65])), lm, mask(3), 300).lightingDifference).toBeGreaterThan(20);
    const hidden = imageStats(img(() => [200, 150, 130]), lm, mask(1), 300); expect(hidden.texture).toBeNull(); expect(hidden.spots).toHaveLength(0);
  });
});

describe("recommendations", () => {
  it("cite real measurements and avoid medical or surgical advice", () => {
    const r = sampleReport(), recs = recommend(r);
    expect(new Set(recs.map((x) => x.group)).size).toBe(4);
    for (const x of recs) { expect(x.why.length).toBeGreaterThan(20); for (const id of x.metrics) expect(r.metrics.find((m) => m.id === id)!.value).not.toBeNull(); }
    expect(JSON.stringify(recs)).not.toMatch(/surg|filler|botox|mewing|calorie|fasting|diet/i);
    expect(mean(recs.map((x) => +(x.basis === "measured")))).toBeGreaterThan(0.2);
  });
});
