// Rebuilds src/data/reference.json: medians and spreads of neutral, frontal faces,
// measured with the app's own code. Only summary numbers are written, never photos.
// Usage: node scripts/calibrate.mjs <folder with one subfolder per person> [max people]
// Needs Playwright and the files that `npm run assets` copies.
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { rolldown } from "rolldown";
const { chromium } = createRequire(import.meta.url)("playwright");
const [dir, max = "2800"] = process.argv.slice(2);
const ROOT = process.cwd(), WORKERS = 3;

const b = await rolldown({ input: "scripts/calibrate-entry.ts", tsconfig: "tsconfig.json", external: ["@mediapipe/tasks-vision"] });
const { output } = await b.generate({ format: "esm", codeSplitting: false });
const js = output[0].code;

// One photo per person, in a fixed pseudo-random order, so famous people don't dominate.
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const people = (await readdir(dir)).sort((x, y) => hash(x) - hash(y)).slice(0, +max);
const files = await Promise.all(people.map(async (p) => path.join(p, (await readdir(path.join(dir, p))).sort()[0])));

const TYPES = { ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm" };
const srv = createServer(async (q, r) => {
  const u = decodeURIComponent(q.url);
  if (u === "/") return r.setHeader("content-type", "text/html").end('<script type="importmap">{"imports":{"@mediapipe/tasks-vision":"/tv/vision_bundle.mjs"}}</script>');
  if (u === "/entry.js") return r.setHeader("content-type", "text/javascript").end(js);
  const f = u.startsWith("/p/") ? path.join(dir, u.slice(3)) : u.startsWith("/tv/") ? path.join(ROOT, "node_modules/@mediapipe/tasks-vision", u.slice(4)) : path.join(ROOT, "public", u);
  try { const d = await readFile(f); r.setHeader("content-type", TYPES[path.extname(f)] ?? "application/octet-stream").end(d); } catch { r.writeHead(404).end(); }
}).listen(0, "127.0.0.1");
await new Promise((r) => srv.once("listening", r));
const url = `http://127.0.0.1:${srv.address().port}/`;
const browser = await chromium.launch();
const rows = (await Promise.all(Array.from({ length: WORKERS }, async (_, w) => {
  const p = await (await browser.newContext()).newPage(); await p.route(/odml\.pa/, (r) => r.abort()); await p.goto(url);
  return p.evaluate(async (list) => (await import("/entry.js")).measureAll(list), files.filter((_, i) => i % WORKERS === w));
}))).flat();
const ok = rows.filter((r) => r.values);
const pg = await browser.newPage(); await pg.goto(url);
const { shape, distances } = await pg.evaluate(async (x) => (await import("/entry.js")).averageShape(x), ok.map((r) => r.shape));
ok.forEach((r, i) => (r.values.shape = distances[i]));
await browser.close(); srv.close();

const q = (a, t) => { const s = [...a].sort((x, y) => x - y), i = (s.length - 1) * t, k = Math.floor(i); return s[k] + (s[Math.min(k + 1, s.length - 1)] - s[k]) * (i - k); };
const metrics = {};
for (const id of Object.keys(ok[0].values)) { const v = ok.map((r) => r.values[id]).filter(Number.isFinite); metrics[id] = { ref: +q(v, 0.5).toPrecision(5), tol: +((q(v, 0.75) - q(v, 0.25)) / 1.349).toPrecision(3) }; }
const reasons = {}; for (const r of rows) reasons[r.why ?? "used"] = (reasons[r.why ?? "used"] ?? 0) + 1;
await writeFile("src/data/reference.json", JSON.stringify({ people: ok.length, screened: rows.length, metrics, shape }, null, 1) + "\n");
console.log(reasons); console.table(metrics);
