import { decode, loadModels, locate } from "../src/lib/engine/detect";
import { dist, fitSimilarity, mean, frontalise } from "../src/lib/engine/geometry";
import { CANONICAL, MIRROR } from "../src/lib/engine/landmarks";
import { METRICS, STABLE, type Ctx } from "../src/lib/engine/metrics";

/** Same thresholds at which the app itself would start lowering confidence. */
export async function measureAll(files: string[]) {
  const { face } = await loadModels();
  const out: { why?: string; values?: Record<string, number>; shape?: number[][] }[] = [];
  for (const f of files) {
    try {
      const l = locate(face, await decode(await (await fetch("/p/" + encodeURI(f))).blob(), "front"), "front");
      const { yaw, pitch } = l.view.pose, e = l.expression;
      if (Math.abs(yaw) > 6 || Math.abs(pitch) > 10) { out.push({ why: "pose" }); continue; }
      if (e.smile > 0.3 || e.jawOpen > 0.06 || e.browRaise > 0.4 || e.squint > 0.5 || e.blink > 0.4) { out.push({ why: "expression" }); continue; }
      const p = frontalise(l.view);
      const ctx: Ctx = { p, hairline: null, hairlinePoint: null, hairlineReason: "", s: null };
      const values: Record<string, number> = {};
      for (const m of METRICS) if (m.source !== "none") { const v = m.compute(ctx); if (typeof v === "number") values[m.id] = v; }
      const fit = fitSimilarity(STABLE.map((i) => p[i]), STABLE.map((i) => [CANONICAL.vertices[i][0], -CANONICAL.vertices[i][1]]));
      const shape = STABLE.map((i) => fit(p[i]));
      out.push({ values, shape });
    } catch { out.push({ why: "not detected or several faces" }); }
  }
  return out;
}

/** Average layout of all faces, made symmetric, and each face's distance from it in % of face width. */
export function averageShape(shapes: number[][][]) {
  const avg = STABLE.map((_, k) => [0, 1].map((c) => mean(shapes.map((s) => s[k][c]))));
  const at = (i: number) => avg[STABLE.indexOf(i)];
  const shape = STABLE.map((i) => { const a = at(i), b = at(MIRROR[i]); return [(a[0] - b[0]) / 2, (a[1] + b[1]) / 2].map((v) => +v.toFixed(4)); });
  const [r, l] = [STABLE.indexOf(234), STABLE.indexOf(454)];
  const distances = shapes.map((s) => { const f = fitSimilarity(shape, s); return (100 * Math.sqrt(mean(shape.map((q, k) => dist(f(q), s[k]) ** 2)))) / Math.abs(s[l][0] - s[r][0]); });
  return { shape, distances };
}
