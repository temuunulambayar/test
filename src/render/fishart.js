// Prozedurale Fisch-Malerei.
// Jede Art wird einmalig in zwei Texturen gebacken: Farbe (Albedo) und Normalen/Material.
// Lokales Koordinatensystem: x ∈ [-1, 1] (Kopf rechts), y ∈ [-0.5, 0.5] (oben negativ).
import { spline, clamp, makeRng, hashStr, TAU } from '../core/math.js';
import { ART } from './fishspecs.js';

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

function ctxFor(W, H) {
  const c = mk(W, H).getContext('2d', { willReadFrequently: true });
  c.setTransform(W / 2, 0, 0, H, W / 2, H / 2);
  c.lineCap = c.lineJoin = 'round';
  return c;
}

/** Weicher Pfad durch Punkte (Catmull-Rom). */
export function curve(c, pts, steps = 10, move = true) {
  const n = (pts.length - 1) * steps;
  for (let i = 0; i <= n; i++) {
    const p = spline(pts, i / n);
    if (i === 0 && move) c.moveTo(p[0], p[1]); else c.lineTo(p[0], p[1]);
  }
}

/** Flosse mit Strahlen, Farbverlauf und optionalem Rand. */
function drawFin(c, f) {
  const [a, b] = f.r;
  const edge = [a, ...f.e, b];
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let far = 0, fp = mid;
  for (const p of f.e) { const d = Math.hypot(p[0] - mid[0], p[1] - mid[1]); if (d > far) { far = d; fp = p; } }
  c.save();
  c.beginPath(); curve(c, edge); c.closePath();
  const g = c.createRadialGradient(mid[0], mid[1], 0, mid[0], mid[1], far);
  g.addColorStop(0, f.c[0]); g.addColorStop(0.45, f.c[1] || f.c[0]); g.addColorStop(1, f.c[2] || f.c[1] || f.c[0]);
  c.globalAlpha = f.a ?? 0.94;
  c.fillStyle = g; c.fill();
  c.clip();
  const n = f.n ?? 12;
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const e = spline(edge, t);
    const rx = a[0] + (b[0] - a[0]) * t, ry = a[1] + (b[1] - a[1]) * t;
    const mx = (rx + e[0]) / 2 + (fp[1] - mid[1]) * 0.05, my = (ry + e[1]) / 2 + 0.01, u = spline(edge, t - 0.34 / n), v = spline(edge, t + 0.34 / n), qx = rx * 0.16 + mx * 0.48 + e[0] * 0.36, qy = ry * 0.16 + my * 0.48 + e[1] * 0.36;
    for (const [w, col, o] of [[0.009, 'rgba(0,0,24,.26)', 0], [0.0045, 'rgba(255,255,255,.42)', 0.005]]) {
      c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(rx + o, ry); c.quadraticCurveTo(mx + o, my, e[0] + o, e[1]); c.stroke();
      c.lineWidth = w * 0.6; for (const q of [u, v]) { c.beginPath(); c.moveTo(qx + o, qy); c.quadraticCurveTo((qx + q[0]) / 2 + o, (qy + q[1]) / 2, q[0] + o, q[1]); c.stroke(); } // Strahlen gabeln sich zum Saum hin
    }
  }
  if (n && (f.a ?? 0.94) < 1) { c.save(); c.globalCompositeOperation = 'destination-out'; const q = c.createRadialGradient(mid[0], mid[1], far * 0.45, mid[0], mid[1], far * 1.02); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,.42)'); c.fillStyle = q; c.fillRect(-1, -0.5, 2, 1); c.restore(); }
  { const q = c.createRadialGradient(mid[0], mid[1], 0, mid[0], mid[1], far * 0.5); q.addColorStop(0, 'rgba(0,4,30,.34)'); q.addColorStop(1, 'rgba(0,4,30,0)'); c.fillStyle = q; c.fillRect(-1, -0.5, 2, 1); }
  if (f.m) {
    c.beginPath(); curve(c, edge); c.strokeStyle = f.m[0]; c.lineWidth = f.m[1] * 2; c.stroke();
    if (f.m[2]) { c.beginPath(); curve(c, edge); c.strokeStyle = f.m[2]; c.lineWidth = f.m[1] * 0.6; c.stroke(); }
  }
  if (f.p) f.p(c);
  // Lichtkante
  c.beginPath(); curve(c, edge); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 0.008; c.stroke();
  c.restore();
}

function drawEye(c, e) {
  const [x, y, r, o = {}] = e;
  const circ = (cx, cy, rr) => { c.beginPath(); c.ellipse(cx, cy, rr, rr, 0, 0, TAU); };
  // Höhle
  let g = c.createRadialGradient(x, y, r * 0.8, x, y, r * 1.35);
  g.addColorStop(0, 'rgba(0,0,15,.75)'); g.addColorStop(1, 'rgba(0,0,15,0)');
  c.fillStyle = g; circ(x, y, r * 1.35); c.fill();
  // Augapfel
  g = c.createRadialGradient(x - r * 0.2, y - r * 0.35, r * 0.1, x, y, r);
  const sc = o.scl || '#ffffff';
  g.addColorStop(0, sc); g.addColorStop(0.7, sc); g.addColorStop(1, o.scl2 || '#a9bccb');
  c.fillStyle = g; circ(x, y, r); c.fill();
  c.save(); circ(x, y, r); c.clip();
  // Iris
  const ix = x + r * (o.dx ?? 0.18), iy = y + r * (o.dy ?? 0.04), ir = r * (o.ir ?? 0.62);
  g = c.createRadialGradient(ix, iy + ir * 0.3, ir * 0.2, ix, iy, ir);
  g.addColorStop(0, o.i2 || '#ffffff'); g.addColorStop(0.35, o.i || '#3a86c8'); g.addColorStop(1, '#08101c');
  c.fillStyle = g; circ(ix, iy, ir); c.fill();
  c.lineWidth = ir * 0.05;
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU;
    c.strokeStyle = i % 2 ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.22)';
    c.beginPath(); c.moveTo(ix + Math.cos(a) * ir * 0.45, iy + Math.sin(a) * ir * 0.45); c.lineTo(ix + Math.cos(a) * ir * 0.9, iy + Math.sin(a) * ir * 0.9); c.stroke();
  }
  c.fillStyle = '#04060c';
  if (o.slit) { c.beginPath(); c.ellipse(ix, iy, ir * 0.17, ir * 0.72, 0, 0, TAU); c.fill(); } else { circ(ix, iy, ir * (o.pr ?? 0.52)); c.fill(); }
  // Lidschatten / böser Blick
  if (o.lid) {
    c.fillStyle = o.lid; c.beginPath();
    const s = o.ang ?? 0.55;
    c.moveTo(x - r * 1.3, y - r * 1.4); c.lineTo(x + r * 1.3, y - r * 1.4);
    c.lineTo(x + r * 1.3, y - r * (0.5 - s)); c.lineTo(x - r * 1.3, y - r * (0.5 + s)); c.fill();
    c.strokeStyle = 'rgba(0,0,10,.6)'; c.lineWidth = r * 0.12;
    c.beginPath(); c.moveTo(x + r * 1.3, y - r * (0.5 - s)); c.lineTo(x - r * 1.3, y - r * (0.5 + s)); c.stroke();
  }
  c.restore();
  // Glanzlichter
  c.fillStyle = 'rgba(255,255,255,.96)'; circ(ix - ir * 0.32, iy - ir * 0.42, r * 0.2); c.fill();
  c.fillStyle = 'rgba(255,255,255,.55)'; circ(ix + ir * 0.35, iy + ir * 0.38, r * 0.09); c.fill();
}

let GRAIN;
function skinGrain() { if (GRAIN) return GRAIN; const r = makeRng(7), N = 256, g = new Float32Array(N * N); for (const [oct, a] of [[16, 0.45], [32, 0.3], [64, 0.25]]) { const q = Float32Array.from({ length: oct * oct }, () => r()); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const fx = (x / N) * oct, fy = (y / N) * oct, ix = fx | 0, iy = fy | 0, u = fx - ix, v = fy - iy, at = (i, j) => q[(j % oct) * oct + (i % oct)]; g[y * N + x] += a * ((at(ix, iy) * (1 - u) + at(ix + 1, iy) * u) * (1 - v) + (at(ix, iy + 1) * (1 - u) + at(ix + 1, iy + 1) * u) * v); } } return (GRAIN = g); }

function* paintSteps(id, W, H) {
  const A = ART[id];
  const rng = makeRng(hashStr(id));
  const S = 220;
  const prof = [];
  for (let i = 0; i <= S; i++) prof.push(spline(A.prof, i / S));
  // Nachschlagetabelle oben/unten je Pixelspalte
  const top = new Float32Array(W).fill(9), bot = new Float32Array(W).fill(-9);
  const px = (x) => ((x + 1) / 2) * W;
  for (let i = 0; i < S; i++) {
    const p = prof[i], q = prof[i + 1];
    let a = px(q[0]), b = px(p[0]), P = q, Q = p;
    if (a > b) { [a, b] = [b, a]; [P, Q] = [Q, P]; }
    for (let x = Math.max(0, Math.floor(a)); x <= Math.min(W - 1, Math.ceil(b)); x++) {
      const t = b - a < 1e-4 ? 0 : clamp((x - a) / (b - a), 0, 1);
      top[x] = Math.min(top[x], P[1] + (Q[1] - P[1]) * t);
      bot[x] = Math.max(bot[x], P[2] + (Q[2] - P[2]) * t);
    }
  }
  const bodyPath = (c) => {
    c.beginPath();
    prof.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
    for (let i = S; i >= 0; i--) c.lineTo(prof[i][0], prof[i][2]);
    c.closePath();
  };
  const h = {
    rng, bodyPath, curve, fin: drawFin, eye: drawEye,
    at: (x) => { const i = clamp(Math.round(px(x)), 0, W - 1); return [top[i], bot[i]]; },
    /** gebogenes Querband */
    band(c, x, w, col, bend = 0.05, edge) {
      const draw = (ww, cc) => {
        c.beginPath(); c.moveTo(x - ww / 2, -0.5); c.quadraticCurveTo(x - ww / 2 + bend * 2, 0, x - ww / 2, 0.5);
        c.lineTo(x + ww / 2, 0.5); c.quadraticCurveTo(x + ww / 2 + bend * 2, 0, x + ww / 2, -0.5); c.fillStyle = cc; c.fill();
      };
      if (edge) draw(w + edge[1] * 2, edge[0]);
      draw(w, col);
    },
    spots(c, n, r0, r1, col, box = [-0.8, -0.45, 0.8, 0.45], ring) {
      for (let i = 0; i < n; i++) {
        const x = rng.range(box[0], box[2]), y = rng.range(box[1], box[3]), r = rng.range(r0, r1);
        c.beginPath(); c.ellipse(x, y, r, r * rng.range(0.75, 1), rng() * 3, 0, TAU);
        c.fillStyle = Array.isArray(col) ? rng.pick(col) : col; c.fill();
        if (ring) { c.strokeStyle = ring; c.lineWidth = r * 0.35; c.stroke(); }
      }
    },
    line(c, pts, w, col) { c.beginPath(); curve(c, pts); c.lineWidth = w; c.strokeStyle = col; c.stroke(); },
    fill(c, pts, col) { c.beginPath(); curve(c, pts); c.closePath(); c.fillStyle = col; c.fill(); },
  };

  // Ebene 1: Flossen hinter dem Körper
  const cf = ctxFor(W, H);
  if (A.back) A.back(cf, h);
  for (const f of A.fins || []) drawFin(cf, f);
  if (!A.noShadow) { // weicher Kontaktschatten Körper → Flosse
    cf.globalCompositeOperation = 'source-atop';
    for (let i = 5; i > 0; i--) { bodyPath(cf); cf.strokeStyle = 'rgba(0,5,25,.10)'; cf.lineWidth = i * 0.022; cf.stroke(); }
    cf.globalCompositeOperation = 'source-over';
  }

  yield;
  // Ebene 2: Körper
  const cb = ctxFor(W, H);
  bodyPath(cb); cb.save(); cb.fillStyle = A.cols[1]; cb.fill(); cb.clip();
  {
    // Verlauf folgt der Körperkontur (spaltenweise)
    for (let x = 0; x < W; x++) {
      if (top[x] > bot[x]) continue;
      const g = cb.createLinearGradient(0, top[x], 0, bot[x]);
      const st = A.stops || [0, 0.5, 1];
      A.cols.forEach((k, i) => g.addColorStop(st[i] ?? 1, k));
      cb.fillStyle = g; cb.fillRect((x / W) * 2 - 1 - 1 / W, top[x] - 0.01, 4 / W, bot[x] - top[x] + 0.02);
    }
    if (A.pat) A.pat(cb, h);
    if (A.gill) {
      const [gx, g0, g1, slits = 1] = A.gill;
      for (let i = 0; i < slits; i++) {
        const x = gx - i * 0.032, k = (g1 - g0) * (1 - i * 0.06), m = (g0 + g1) / 2, b = slits > 1 ? -0.018 : -0.06;
        h.line(cb, [[x + 0.02, m - k / 2], [x + b, m], [x + 0.02, m + k / 2]], slits > 1 ? 0.012 : 0.022, 'rgba(0,0,20,.42)');
        h.line(cb, [[x + 0.032, m - k / 2], [x + b + 0.012, m], [x + 0.032, m + k / 2]], 0.006, 'rgba(255,255,255,.35)');
      }
    }
    if (A.mouth) {
      const [mx, my, ml] = A.mouth;
      cb.beginPath(); cb.moveTo(mx - 0.015, my + 0.012); cb.quadraticCurveTo(mx, my, mx + 0.03, my); cb.lineTo(mx + ml * 1.1, my);
      cb.strokeStyle = 'rgba(25,0,15,.75)'; cb.lineWidth = 0.012; cb.stroke();
      cb.beginPath(); cb.moveTo(mx + 0.01, my + 0.012); cb.lineTo(mx + ml * 1.1, my + 0.012);
      cb.strokeStyle = 'rgba(255,255,255,.25)'; cb.lineWidth = 0.006; cb.stroke();
    }
  }
  cb.restore();

  yield;
  // Ebene 3: Brustflossen & Aufsätze, Ebene 4: Auge
  const ct = ctxFor(W, H);
  if (A.over) A.over(ct, h);
  for (const f of A.pecs || []) {
    ct.save(); ct.shadowColor = 'rgba(0,5,25,.55)'; ct.shadowBlur = W * 0.012; ct.shadowOffsetY = H * 0.012; drawFin(ct, f); ct.restore();
  }
  const ce = ctxFor(W, H);
  for (const e of A.eyes || (A.eye ? [A.eye] : [])) drawEye(ce, e);
  if (A.top) A.top(ce, h);
  const cg = ctxFor(W, H); // Leuchtmaske
  if (A.glow) A.glow(cg, h);

  yield;
  // Zusammensetzen
  const D = [cf, cb, ct, ce, cg].map((c) => c.getImageData(0, 0, W, H).data);
  const col = new Uint8Array(W * H * 4), nor = new Uint8Array(W * H * 4);
  const [ss, sk] = A.scale || [0.05, 0.35];
  const headX = A.gill ? A.gill[0] : 0.45;
  const lum = new Float32Array(W * H);
  const flat = A.flat ?? 0;
  const rgb = [0, 0, 0], grain = skinGrain(), P0 = A.prof[0], P1 = A.prof[A.prof.length - 1], soft = P1[2] - P1[1] > 0.06 && !A.hard ? 0.09 : 0; // Schwanzstiel läuft weich in die Flosse aus
  void P0;
  for (let y = 0, i = 0; y < H; y++) {
    if (y % 12 === 11) yield;
    const ly = (y + 0.5) / H - 0.5;
    for (let x = 0; x < W; x++, i++) {
      const o = i * 4, lx = ((x + 0.5) / W) * 2 - 1;
      let r = 0, g = 0, b = 0, a = 0, nx = 0, ny = 0, mask = 1;
      const over = (d, k, q = 1) => {
        const s = (d[o + 3] / 255) * q; if (!s) return 0;
        const inv = 1 - s;
        r = r * inv + (d[o] / 255) * s; g = g * inv + (d[o + 1] / 255) * s; b = b * inv + (d[o + 2] / 255) * s; a = a * inv + s;
        nx *= inv; ny *= inv; if (k) mask = mask * inv;
        return s;
      };
      over(D[0]);
      const sb = over(D[1], false, soft ? clamp((lx - P1[0]) / soft, 0, 1) : 1);
      if (sb) {
        const t = top[x], bo = bot[x], half = Math.max((bo - t) / 2, 1e-3), v = clamp((ly - (t + bo) / 2) / half, -1, 1);
        const xl = Math.max(0, x - 3), xr = Math.min(W - 1, x + 3);
        const hl = Math.max(0, bot[xl] - top[xl]) / 2, hr = Math.max(0, bot[xr] - top[xr]) / 2;
        const slope = ((hr - hl) / ((xr - xl) / W)) * 0.5;
        const q = Math.sqrt(Math.max(0, 1 - v * v));
        let gx = -slope * q * 0.75, gy = (v / (q + 0.16)) * 0.85;
        if (flat) { gx *= 1 - flat; gy *= 1 - flat; }
        let sh = 0;
        if (sk && lx < headX) { // Überlappende Rundschuppen: jede trägt Rand, Glanz und Neigung
          const fade = clamp((headX - lx) / 0.14, 0, 1) * (1 - Math.abs(v) ** 5) * (0.55 + 0.45 * clamp((lx + 0.75) / 0.5, 0, 1)), hh = ss * 0.42; let bd = 9, bx = 0, by = 0;
          const row0 = Math.floor(ly / hh); for (let k = -1; k < 2; k++) { const row = row0 + k, off = (row & 1) * 0.5, cx = (Math.floor(lx / ss - off) + off + 1) * ss, cy = (row + 0.5) * hh; for (let m = 0; m < 2; m++) { const X = cx - m * ss, dx = (lx - X) / ss, dy = (ly - cy) / ss, d = Math.hypot(dx, dy); if (d < 0.62 && X < bd) { bd = X; bx = dx; by = dy; } } }
          if (bd < 9) { const d = Math.hypot(bx, by) / 0.62, e = clamp((d - 0.72) * 3.6, 0, 1); sh = (e * 0.62 - (1 - d) * 0.32 + (Math.abs(by) < 0.03 ? 0.07 : 0)) * fade * sk; gx += (bx * 1.3 + 0.12) * fade * sk * (1 - e * 1.6); gy += by * 1.1 * fade * sk; }
        }
        { const m = grain[((y * 2) % 256) * 256 + ((x * 2) % 256)] * 0.6 + grain[((y >> 1) % 256) * 256 + ((x >> 1) % 256)] * 0.4 - 0.5; sh -= m * 0.13; } // lebendige Haut statt Plastik
        r *= 1 - sh; g *= 1 - sh; b *= 1 - sh;
        const l = 1 / Math.hypot(gx, gy, 1);
        nx += gx * l * sb; ny += gy * l * sb;
      }
      over(D[2]);
      if (over(D[3], true)) {
        for (const e of A.eyes || (A.eye ? [A.eye] : [])) {
          const dx = (lx - e[0]) / e[2], dy = (ly - e[1]) / e[2];
          if (dx * dx + dy * dy < 1) { nx = dx * 0.85; ny = dy * 0.85; }
        }
      }
      const e = D[4][o + 3] / 255;
      if (e) { rgb[0] = D[4][o] / 255; rgb[1] = D[4][o + 1] / 255; rgb[2] = D[4][o + 2] / 255; r = r * (1 - e) + rgb[0] * e; g = g * (1 - e) + rgb[1] * e; b = b * (1 - e) + rgb[2] * e; a = Math.max(a, e); }
      lum[i] = (r * 0.3 + g * 0.59 + b * 0.11);
      // r,g,b sind bereits vormultipliziert (Start mit 0)
      col[o] = clamp(r, 0, a) * 255; col[o + 1] = clamp(g, 0, a) * 255; col[o + 2] = clamp(b, 0, a) * 255; col[o + 3] = a * 255;
      nor[o] = (nx * 0.5 + 0.5) * 255; nor[o + 1] = (ny * 0.5 + 0.5) * 255; nor[o + 2] = e * 255; nor[o + 3] = mask * 255;
    }
  }
  // Feines Relief aus Helligkeitsunterschieden
  const em = 40 * (W / 1024);
  for (let y = 1; y < H - 1; y++) { if (y % 64 === 0) yield; for (let x = 1; x < W - 1; x++) {
    const i = y * W + x, o = i * 4;
    if (!col[o + 3] || nor[o + 3] < 128) continue;
    nor[o] = clamp(nor[o] - (lum[i + 1] - lum[i - 1]) * em, 0, 255);
    nor[o + 1] = clamp(nor[o + 1] - (lum[i + W] - lum[i - W]) * em, 0, 255);
  } }
  return { col, nor };
}
/** In Häppchen malen (für den laufenden Betrieb): next() so oft aufrufen, bis done */
export const startBake = (id, W, H) => paintSteps(id, W, H);
export const bakeFish = (id, W, H) => { const g = paintSteps(id, W, H); let r; do r = g.next(); while (!r.done); return r.value; };
