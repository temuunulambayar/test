// Prozedurale Malerei für Korallen, Pflanzen, Felsen, Ruinen, Wracks und Kristalle.
// Jeder Pinselstrich schreibt Farbe UND Höhe; daraus entstehen Normal-Maps für echtes Licht.
import { makeRng, hashStr, clamp, spline, TAU } from '../core/math.js';
import { curve } from './fishart.js';

class Brush {
  constructor(size, seed) {
    this.S = size; this.rng = makeRng(seed);
    const mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d', { willReadFrequently: true }); x.scale(size, size); x.lineCap = x.lineJoin = 'round'; return x; };
    this.c = mk(); this.h = mk(); this.g = mk();   // Farbe, Höhe, Leuchten – Koordinaten 0..1, Boden bei y=1
    this.h.fillStyle = '#000';
  }
  /** Röhre/Ast mit runder Höhe. w kann [start, ende] sein. */
  tube(pts, w, cols, z = 0.5) {
    const [w0, w1] = Array.isArray(w) ? w : [w, w], n = Math.max(8, Math.round(pts.length * 9));
    const P = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; const p = spline(pts, t); return [p[0], p[1], w0 + (w1 - w0) * t]; });
    const pass = (ctx, k, col, dx = 0, dy = 0) => { ctx.strokeStyle = ctx.fillStyle = col; for (let i = 0; i < n; i++) { ctx.beginPath(); ctx.lineWidth = Math.max(0.0015, P[i][2] * k); ctx.moveTo(P[i][0] + dx, P[i][1] + dy); ctx.lineTo(P[i + 1][0] + dx, P[i + 1][1] + dy); ctx.stroke(); } };
    const [d, m, l] = cols;
    pass(this.c, 1.0, d); pass(this.c, 0.8, m); pass(this.c, 0.35, l, -w1 * 0.1, -w1 * 0.05);
    for (let k = 0; k < 6; k++) { const q = 1 - k / 6, v = Math.round(255 * z * (0.45 + 0.55 * Math.sqrt(1 - q * q))); pass(this.h, q, `rgb(${v},${v},${v})`); }
  }
  blob(x, y, rx, ry, cols, z = 0.6, rot = 0) {
    const g = this.c.createRadialGradient(x - rx * 0.3, y - ry * 0.4, rx * 0.05, x, y, Math.max(rx, ry));
    g.addColorStop(0, cols[2]); g.addColorStop(0.55, cols[1]); g.addColorStop(1, cols[0]);
    this.c.fillStyle = g; this.c.beginPath(); this.c.ellipse(x, y, rx, ry, rot, 0, TAU); this.c.fill();
    const hg = this.h.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
    for (let k = 0; k <= 8; k++) { const q = k / 8, v = Math.round(255 * z * (0.35 + 0.65 * Math.sqrt(1 - q * q))); hg.addColorStop(q, `rgb(${v},${v},${v})`); }
    this.h.fillStyle = hg; this.h.beginPath(); this.h.ellipse(x, y, rx, ry, rot, 0, TAU); this.h.fill();
  }
  poly(pts, col, z = 0.5, soft = false) {
    for (const [ctx, f] of [[this.c, col], [this.h, `rgb(${z * 255 | 0},${z * 255 | 0},${z * 255 | 0})`]]) { ctx.beginPath(); if (soft) curve(ctx, pts); else pts.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.closePath(); ctx.fillStyle = f; ctx.fill(); }
  }
  line(pts, w, col, z) { this.c.beginPath(); curve(this.c, pts); this.c.strokeStyle = col; this.c.lineWidth = w; this.c.stroke(); if (z !== undefined) { this.h.beginPath(); curve(this.h, pts); this.h.strokeStyle = `rgb(${z * 255 | 0},${z * 255 | 0},${z * 255 | 0})`; this.h.lineWidth = w; this.h.stroke(); } }
  glow(x, y, r, col) { const g = this.g.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); this.g.fillStyle = g; this.g.beginPath(); this.g.arc(x, y, r, 0, TAU); this.g.fill(); }
  /** Fels: Polygon mit Rausch-Relief (in finish angewandt). */
  rock(pts, cols, z = 0.7) {
    this.poly(pts, cols[1], z, true); this.rocky = true;
    const c = this.c; c.save(); c.globalCompositeOperation = 'source-atop';
    const ys = pts.map((p) => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, cols[2]); g.addColorStop(0.4, cols[1]); g.addColorStop(1, cols[0]);
    c.beginPath(); curve(c, pts); c.closePath(); c.clip(); c.fillStyle = g; c.fillRect(0, 0, 1, 1); c.restore();
  }
  moss(n, box, cols, r = 0.012) { const c = this.c; c.save(); c.globalCompositeOperation = 'source-atop'; for (let i = 0; i < n; i++) { c.fillStyle = this.rng.pick(cols); c.globalAlpha = 0.5; c.beginPath(); c.ellipse(this.rng.range(box[0], box[2]), this.rng.range(box[1], box[3]), r * this.rng.range(0.4, 1.6), r * this.rng.range(0.3, 1), 0, 0, TAU); c.fill(); } c.restore(); }

  finish(bump = 1) {
    const S = this.S, A = this.c.getImageData(0, 0, S, S).data, Hd = this.h.getImageData(0, 0, S, S).data, G = this.g.getImageData(0, 0, S, S).data;
    let H = new Float32Array(S * S);
    for (let i = 0; i < H.length; i++) H[i] = (Hd[i * 4] / 255) * (Hd[i * 4 + 3] / 255);
    if (this.rocky) { // Felsrelief: gratiges Rauschen
      const n = noise2(S, this.rng);
      for (let i = 0; i < H.length; i++) if (A[i * 4 + 3]) { const v = n[i]; H[i] += v * 0.34; const k = 0.6 + v * 0.75; A[i * 4] *= k; A[i * 4 + 1] *= k; A[i * 4 + 2] *= k; }
    }
    // Weichzeichnen (2 Durchgänge)
    for (let it = 0; it < 2; it++) { const T = new Float32Array(H.length); for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) { const i = y * S + x; T[i] = (H[i] * 4 + (H[i - 1] + H[i + 1] + H[i - S] + H[i + S]) * 2 + H[i - S - 1] + H[i - S + 1] + H[i + S - 1] + H[i + S + 1]) / 16; } H = T; }
    const col = new Uint8Array(S * S * 4), nor = new Uint8Array(S * S * 4), k = (S / 512) * 14 * bump;
    let x0 = S, y0 = S, x1 = 0, y1 = 0;
    for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
      const o = i * 4, a = A[o + 3] / 255; if (!a) { nor[o] = nor[o + 1] = 128; continue; }
      if (a > 0.1) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const e = G[o + 3] / 255;
      for (let c = 0; c < 3; c++) col[o + c] = clamp((A[o + c] * (A[o + 3] / 255) * (1 - e) + G[o + c] * e), 0, 255 * a);
      col[o + 3] = a * 255;
      let gx = 0, gy = 0;
      if (x > 0 && y > 0 && x < S - 1 && y < S - 1) { gx = (H[i - 1] - H[i + 1]) * k; gy = (H[i - S] - H[i + S]) * k; }
      const l = 1 / Math.hypot(gx, gy, 1); nor[o] = (gx * l * 0.5 + 0.5) * 255; nor[o + 1] = (gy * l * 0.5 + 0.5) * 255; nor[o + 2] = e * 255; nor[o + 3] = 255;
    }
    const pad = 2;
    return { col, nor, uv: [Math.max(0, x0 - pad) / S, Math.max(0, y0 - pad) / S, Math.min(S, x1 + pad) / S, Math.min(S, y1 + pad) / S] };
  }
}
function noise2(S, rng) {
  const out = new Float32Array(S * S);
  let amp = 0.5;
  for (let oct = 5; oct <= 80; oct *= 2) {
    const n = oct + 2, g = Float32Array.from({ length: n * n }, () => rng());
    for (let y = 0; y < S; y++) { const fy = (y / S) * oct, iy = fy | 0; let ty = fy - iy; ty = ty * ty * (3 - 2 * ty); for (let x = 0; x < S; x++) { const fx = (x / S) * oct, ix = fx | 0; let tx = fx - ix; tx = tx * tx * (3 - 2 * tx); const a = g[iy * n + ix], b = g[iy * n + ix + 1], c = g[(iy + 1) * n + ix], d = g[(iy + 1) * n + ix + 1]; const v = a + (b - a) * tx + (c - a + (a - b - c + d) * tx) * ty; out[y * S + x] += (1 - Math.abs(v * 2 - 1)) * amp; } }
    amp *= 0.55;
  }
  return out;
}

const K = { // Farbsätze: dunkel, mittel, hell
  coral: ['#8c1f2e', '#f2524a', '#ffb199'], orange: ['#9c3a08', '#ff8424', '#ffd08a'], purple: ['#4a1a7a', '#a450e0', '#e6b0ff'], pink: ['#8a1f5c', '#f060a8', '#ffc4e0'], yellow: ['#8a6204', '#f4c52a', '#fff0a0'],
  teal: ['#0b4f55', '#22b0a8', '#a8f4e0'], green: ['#164a1e', '#3f9c3a', '#b4e870'], kelp: ['#2b4a0c', '#7a9a1e', '#d6e070'], blue: ['#123a86', '#3f86e8', '#b0dcff'], rock: ['#1b2438', '#4a5a72', '#8a9cb0'], bone: ['#6a6450', '#c8c0a0', '#fbf6dc'],
  wood: ['#1c1209', '#4c3520', '#7c5c38'], gold: ['#7a4a04', '#eeb01e', '#fff0a0'], stone: ['#2c3440', '#6f7c86', '#b4c0c0'], cryst: ['#3a22b0', '#7a68ff', '#e4e0ff'], crystW: ['#8a5a30', '#ffc88a', '#fff6e0'], black: ['#04060c', '#141a2a', '#34405c'],
};

function branch(b, x, y, a, len, w, depth, cols, spread, tip) {
  const n = 3, pts = [[x, y]]; let ang = a;
  for (let i = 0; i < n; i++) { ang += b.rng.range(-0.18, 0.18); x += (Math.cos(ang) * len) / n; y += (Math.sin(ang) * len) / n; pts.push([x, y]); }
  const kids = depth > 0 ? b.rng.int(2, 3) : 0;
  for (let i = 0; i < kids; i++) branch(b, x, y, clamp(ang + (i - (kids - 1) / 2) * spread + b.rng.range(-0.15, 0.15), -3.0, -0.14), len * b.rng.range(0.66, 0.86), w * 0.72, depth - 1, cols, spread, tip);
  b.tube(pts, [w, w * 0.78], cols, 0.45 + 0.1 * depth);
  if (!depth) { b.blob(x, y, w * 0.62, w * 0.62, tip || [cols[1], cols[2], '#fff'], 0.6); }
}

export const DECO = {
  staghorn(b) { for (const [x, a] of [[0.36, -2.0], [0.5, -1.57], [0.64, -1.1]]) branch(b, x, 1, a, 0.25, 0.09, 3, K.orange, 0.62); },
  branching(b) { for (const [x, a] of [[0.4, -1.9], [0.52, -1.5], [0.62, -1.15]]) branch(b, x, 1, a, 0.25, 0.066, 4, K.coral, 0.52); },
  thick(b) { for (const [x, a] of [[0.4, -1.95], [0.5, -1.55], [0.6, -1.2]]) branch(b, x, 1, a, 0.29, 0.12, 2, K.purple, 0.75, ['#a450e0', '#f0d0ff', '#ffffff']); },
  fan(b) { const rec = (x, y, a, l, w, d) => { const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l; if (d) for (const s of [-0.34, 0.02, 0.36]) rec(x2, y2, a + s + b.rng.range(-0.07, 0.07), l * 0.74, w * 0.66, d - 1); b.tube([[x, y], [(x + x2) / 2 + b.rng.range(-0.006, 0.006), (y + y2) / 2], [x2, y2]], [w, w * 0.7], K.pink, 0.4); }; rec(0.5, 1, -1.57, 0.26, 0.055, 5); },
  table(b) { b.tube([[0.5, 1], [0.48, 0.8], [0.5, 0.62]], [0.16, 0.12], K.teal, 0.5); for (const [y, w, x] of [[0.74, 0.3, 0.62], [0.6, 0.46, 0.5], [0.46, 0.27, 0.4]]) { b.blob(x, y + 0.03, w, 0.05, ['#062a30', '#0e5058', '#1a7478'], 0.35); b.blob(x, y, w, 0.042, K.teal, 0.85); for (let i = 0; i < 70; i++) { const a = b.rng() * TAU, r = Math.sqrt(b.rng()); b.blob(x + Math.cos(a) * r * w * 0.96, y - 0.012 + Math.sin(a) * r * 0.03, 0.011, 0.013, ['#22b0a8', '#7ce8d0', '#e8fff4'], 0.95); } } },
  brain(b) { b.blob(0.5, 0.98, 0.42, 0.38, K.yellow, 0.95); b.c.save(); b.c.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 46; i++) { const a = b.rng.range(-3.1, -0.04), r = b.rng.range(0.05, 0.4); let x = 0.5 + Math.cos(a) * r, y = 0.98 + Math.sin(a) * r * 0.9, q = b.rng() * TAU; const P = [[x, y]]; for (let k = 0; k < 5; k++) { q += b.rng.range(-0.9, 0.9); x += Math.cos(q) * 0.034; y += Math.sin(q) * 0.034; P.push([x, y]); } b.line(P, 0.013, 'rgba(110,70,0,.65)'); b.h.save(); b.h.globalCompositeOperation = 'source-atop'; b.h.beginPath(); curve(b.h, P); b.h.lineWidth = 0.013; b.h.strokeStyle = 'rgba(0,0,0,.35)'; b.h.stroke(); b.h.restore(); } b.c.restore(); },
  sponge(b) { for (const [x, h, w] of [[0.3, 0.5, 0.12], [0.7, 0.58, 0.13], [0.42, 0.8, 0.15], [0.57, 0.66, 0.14], [0.2, 0.3, 0.1], [0.82, 0.34, 0.1]]) { const lean = (x - 0.5) * 0.35; b.tube([[0.5 + (x - 0.5) * 0.7, 1], [x, 1 - h * 0.5], [x + lean * 0.4, 1 - h]], [w * 0.75, w], K.purple, 0.75); b.blob(x + lean * 0.4, 1 - h, w * 0.52, w * 0.26, ['#e6b0ff', '#c880f4', '#f2d4ff'], 0.85); b.blob(x + lean * 0.4, 1 - h + 0.004, w * 0.36, w * 0.16, ['#2a0a48', '#1a0630', '#12041f'], 0.2); } },
  barrel(b) { for (const x of [b.c, b.h]) { x.save(); x.beginPath(); x.rect(0, 0.36, 1, 1); x.clip(); } b.tube([[0.5, 1], [0.5, 0.75], [0.5, 0.42]], [0.42, 0.62], K.coral, 0.9); b.c.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 15; i++) { const x = 0.21 + i * 0.0415; b.line([[0.5 + (x - 0.5) * 0.7, 1], [x, 0.7], [x, 0.42]], 0.013, 'rgba(80,5,20,.4)'); b.line([[0.5 + (x - 0.5) * 0.7 + 0.012, 1], [x + 0.012, 0.7], [x + 0.012, 0.42]], 0.008, 'rgba(255,200,180,.45)'); } b.c.restore(); b.h.restore(); b.blob(0.5, 0.36, 0.315, 0.1, ['#f2524a', '#ff9a88', '#ffd8cc'], 0.9); b.blob(0.5, 0.365, 0.23, 0.066, ['#3a0812', '#280610', '#1a040a'], 0.15); },
  anemone(b) { b.tube([[0.5, 1], [0.5, 0.86], [0.5, 0.72]], [0.36, 0.42], K.coral, 0.6); for (let i = 0; i < 74; i++) { const t = b.rng(), a = -1.57 + (t - 0.5) * 3.1, l = b.rng.range(0.26, 0.5), s = b.rng.range(-0.1, 0.1), x = 0.5 + (t - 0.5) * 0.4; const e = [x + Math.cos(a) * l, 0.74 + Math.sin(a) * l * 0.95]; b.tube([[x, 0.76], [x + Math.cos(a) * l * 0.5 + s, 0.75 + Math.sin(a) * l * 0.5], e], [0.034, 0.024], ['#9c3a08', '#ff9a3c', '#ffe0a0'], b.rng.range(0.4, 0.8)); b.blob(e[0], e[1], 0.021, 0.021, ['#ff60b0', '#ffb0e0', '#fff'], 0.9); } },
  kelp(b) { for (const [x, h, s] of [[0.5, 0.98, 1], [0.36, 0.72, -1], [0.64, 0.8, 1]]) { const P = [[x, 1], [x + 0.04 * s, 1 - h * 0.35], [x - 0.04 * s, 1 - h * 0.7], [x + 0.02 * s, 1 - h]]; for (let i = 2; i < 27; i++) { const t = i / 27, p = spline(P, t), d = i % 2 ? 1 : -1, l = 0.17 * (1 - t * 0.55); const e = [p[0] + d * l, p[1] - l * 0.55], m = [p[0] + d * l * 0.5, p[1] - l * 0.12]; b.poly([p, [m[0], m[1] - 0.026], e, [m[0], m[1] + 0.022], p], i % 3 ? '#6f921c' : '#94b02a', 0.4 + (i % 5) * 0.06, true); b.line([p, [m[0], m[1] - 0.002], e], 0.004, 'rgba(230,240,140,.7)', 0.8); b.blob(p[0] + d * 0.014, p[1], 0.012, 0.014, K.kelp, 0.9); } b.tube(P, [0.022, 0.01], K.kelp, 0.8); } },
  grass(b) { for (let i = 0; i < 34; i++) { const x = b.rng.range(0.2, 0.8), h = b.rng.range(0.4, 0.95) * (1 - Math.abs(x - 0.5)), l = (x - 0.5) * 0.7 + b.rng.range(-0.12, 0.12); b.tube([[0.5 + (x - 0.5) * 0.7, 1], [x + l * 0.2, 1 - h * 0.55], [x + l * 0.6, 1 - h]], [0.026, 0.005], b.rng.chance(0.5) ? K.green : ['#0e4a34', '#2aa860', '#a0f4a0'], b.rng.range(0.3, 0.8)); } },
  leafy(b) { for (let k = 0; k < 7; k++) { const a = -1.57 + (k - 3) * 0.27, L = 0.72 - Math.abs(k - 3) * 0.08; const e = [0.5 + Math.cos(a) * L, 1 + Math.sin(a) * L]; const P = [[0.5, 1], [0.5 + Math.cos(a) * L * 0.5 + 0.02, 1 + Math.sin(a) * L * 0.55], e]; for (let i = 3; i < 18; i++) { const t = i / 18, p = spline(P, t); for (const d of [-1, 1]) { const q = a + d * 0.85, l = 0.11 * Math.sin(t * 3); b.tube([p, [p[0] + Math.cos(q) * l * 0.6, p[1] + Math.sin(q) * l * 0.6 - 0.005], [p[0] + Math.cos(q) * l, p[1] + Math.sin(q) * l]], [0.02, 0.008], K.teal, 0.5); } } b.tube(P, [0.018, 0.008], K.teal, 0.8); } },
  bush(b) { for (let i = 0; i < 150; i++) { const a = b.rng.range(-3.14, 0), r = Math.sqrt(b.rng()) * 0.4; b.blob(0.5 + Math.cos(a) * r, 0.96 + Math.sin(a) * r * 1.05, 0.05, 0.046, i > 100 ? ['#c03a90', '#f884c8', '#ffe0f4'] : K.pink, 0.45 + 0.45 * (1 - r)); } },
  rockA(b) { b.rock([[0.04, 1.02], [0.08, 0.7], [0.2, 0.5], [0.36, 0.36], [0.55, 0.3], [0.72, 0.42], [0.88, 0.62], [0.97, 1.02], [0.04, 1.02]], K.rock); b.moss(60, [0.1, 0.3, 0.9, 0.55], ['#3f9c6a', '#b050c0', '#e07a5a', '#58c0b0'], 0.02); },
  rockB(b) { b.rock([[0.02, 1.02], [0.12, 0.8], [0.3, 0.68], [0.5, 0.72], [0.7, 0.64], [0.9, 0.78], [0.99, 1.02], [0.02, 1.02]], K.rock); b.moss(50, [0.1, 0.62, 0.9, 0.8], ['#4aa070', '#7a58c0', '#58c0b0'], 0.016); },
  rockC(b) { b.rock([[0.24, 1.02], [0.26, 0.7], [0.2, 0.45], [0.34, 0.2], [0.48, 0.06], [0.6, 0.18], [0.66, 0.4], [0.78, 0.6], [0.8, 1.02], [0.24, 1.02]], K.rock); b.moss(60, [0.2, 0.05, 0.8, 0.6], ['#3f9c6a', '#58c0b0', '#8a68d0'], 0.018); },
  star(b) { const c = [0.5, 0.75]; for (let k = 0; k < 5; k++) { const a = -1.4 + (k * TAU) / 5; b.tube([c, [c[0] + Math.cos(a) * 0.17, c[1] + Math.sin(a) * 0.12], [c[0] + Math.cos(a + 0.12) * 0.34, c[1] + Math.sin(a + 0.12) * 0.23]], [0.16, 0.05], K.orange, 0.7); for (let i = 1; i < 8; i++) b.blob(c[0] + Math.cos(a + i * 0.014) * i * 0.04, c[1] + Math.sin(a + i * 0.014) * i * 0.027, 0.011, 0.01, ['#ffd08a', '#fff0c8', '#fff'], 0.95); } },
  clam(b) { b.blob(0.5, 0.86, 0.36, 0.15, ['#3c4a60', '#7a90a8', '#d0dce8'], 0.7); b.blob(0.5, 0.74, 0.3, 0.09, ['#5a1040', '#c04890', '#ff98d0'], 0.4); b.blob(0.52, 0.71, 0.062, 0.06, ['#b0a8c8', '#f4f0ff', '#ffffff'], 1); b.glow(0.52, 0.71, 0.06, 'rgba(230,240,255,.7)'); for (let i = 0; i < 11; i++) { const a = -2.95 + i * 0.275; b.tube([[0.5, 0.78], [0.5 + Math.cos(a) * 0.2, 0.7 + Math.sin(a) * 0.17], [0.5 + Math.cos(a) * 0.37, 0.68 + Math.sin(a) * 0.4]], [0.05, 0.1], ['#4a5870', '#94a8c0', '#eaf2fa'], 0.35); } b.blob(0.5, 0.86, 0.35, 0.1, ['#3c4a60', '#8aa0b8', '#e0ecf4'], 0.8); b.blob(0.52, 0.76, 0.058, 0.056, ['#b0a8c8', '#f4f0ff', '#ffffff'], 1); },
  crab(b) { const C = ['#7a1408', '#e8482a', '#ffa070']; for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) b.tube([[0.5 + s * 0.14, 0.76], [0.5 + s * (0.3 + i * 0.03), 0.68 + i * 0.05], [0.5 + s * (0.36 + i * 0.02), 0.94]], [0.035, 0.014], C, 0.4); b.tube([[0.5 + s * 0.15, 0.7], [0.5 + s * 0.3, 0.6], [0.5 + s * 0.31, 0.5]], [0.045, 0.04], C, 0.6); b.blob(0.5 + s * 0.31, 0.42, 0.075, 0.1, C, 0.8, s * 0.3); b.poly([[0.5 + s * 0.31, 0.46], [0.5 + s * 0.25, 0.3], [0.5 + s * 0.33, 0.3]], '#1a0a10', 0.1); b.tube([[0.5 + s * 0.06, 0.66], [0.5 + s * 0.07, 0.6], [0.5 + s * 0.07, 0.55]], [0.018, 0.016], C, 0.7); } b.blob(0.5, 0.76, 0.21, 0.13, C, 0.95); for (const s of [-1, 1]) { b.blob(0.5 + s * 0.07, 0.54, 0.032, 0.034, ['#cfd8e0', '#fff', '#fff'], 0.9); b.blob(0.5 + s * 0.065, 0.542, 0.015, 0.018, ['#000', '#0a0a14', '#223'], 0.9); } b.line([[0.42, 0.82], [0.5, 0.85], [0.58, 0.82]], 0.01, '#5a0c04'); },
  chest(b) { chest(b, false); }, chestOpen(b) { chest(b, true); },
  crystals(b) { for (const [x, a, l, w, c] of [[0.5, -1.5, 0.86, 0.17, 0], [0.34, -1.95, 0.62, 0.14, 0], [0.66, -1.15, 0.6, 0.14, 0], [0.24, -2.35, 0.4, 0.1, 0], [0.77, -0.8, 0.4, 0.1, 0], [0.44, -1.72, 0.45, 0.12, 0], [0.58, -1.3, 0.38, 0.11, 0]]) crystal(b, x, 1, a, l, w, K.cryst, 'rgba(170,150,255,.9)'); },
  crystalBig(b) { crystal(b, 0.42, 1, -1.72, 0.92, 0.2, K.crystW, 'rgba(255,215,160,.95)', true); crystal(b, 0.66, 1, -1.2, 0.62, 0.15, K.crystW, 'rgba(255,215,160,.95)', true); crystal(b, 0.25, 1, -2.2, 0.36, 0.1, K.crystW, 'rgba(255,215,160,.9)', true); },
  shrooms(b) { for (const [x, h, w] of [[0.5, 0.75, 0.2], [0.26, 0.45, 0.14], [0.74, 0.55, 0.15], [0.62, 0.28, 0.09], [0.38, 0.24, 0.08]]) { b.tube([[0.5 + (x - 0.5) * 0.6, 1], [x + 0.02, 1 - h * 0.5], [x, 1 - h]], [w * 0.3, w * 0.2], ['#0c3a5a', '#2a8ab0', '#a0f0ff'], 0.5); b.blob(x, 1 - h, w, w * 0.55, ['#0a3f8a', '#1fa8e8', '#b0ffff'], 0.9); b.glow(x, 1 - h, w * 0.95, 'rgba(60,220,255,.75)'); for (let i = 0; i < 6; i++) b.glow(x + b.rng.range(-0.7, 0.7) * w, 1 - h + b.rng.range(-0.3, 0.2) * w, w * 0.13, 'rgba(230,255,255,.95)'); } },
  worms(b) { for (let i = 0; i < 15; i++) { const x = b.rng.range(0.2, 0.8), h = b.rng.range(0.3, 0.8), e = [x + (x - 0.5) * 0.35, 1 - h]; b.tube([[0.5 + (x - 0.5) * 0.7, 1], [x + b.rng.range(-0.04, 0.04), 1 - h * 0.5], e], [0.035, 0.04], K.bone, 0.6); b.tube([e, [e[0] + 0.01, e[1] - 0.05], [e[0] + (x - 0.5) * 0.1, e[1] - 0.13]], [0.045, 0.02], ['#7a0420', '#ff2a4a', '#ffb0a0'], 0.8); b.glow(e[0] + (x - 0.5) * 0.05, e[1] - 0.07, 0.06, 'rgba(255,60,90,.6)'); } },
  vent(b) { b.rock([[0.18, 1.02], [0.3, 0.6], [0.36, 0.3], [0.38, 0.12], [0.6, 0.1], [0.64, 0.34], [0.72, 0.62], [0.86, 1.02], [0.18, 1.02]], ['#0a0c12', '#2a2830', '#54484a']); b.blob(0.49, 0.12, 0.11, 0.03, ['#ff5a10', '#ffb040', '#fff0a0'], 0.3); b.glow(0.49, 0.12, 0.12, 'rgba(255,140,40,.9)'); for (let i = 0; i < 6; i++) { const y = 0.25 + i * 0.12, x = b.rng.range(0.4, 0.6); b.g.strokeStyle = 'rgba(255,110,30,.8)'; b.g.lineWidth = 0.008; b.g.beginPath(); curve(b.g, [[x, y], [x + b.rng.range(-0.05, 0.05), y + 0.07], [x + b.rng.range(-0.08, 0.08), y + 0.13]]); b.g.stroke(); } },
  amphora(b) { b.tube([[0.5, 0.98], [0.5, 0.8], [0.5, 0.55]], [0.14, 0.42], ['#5a2410', '#c86a34', '#f8b880'], 0.9); b.tube([[0.5, 0.6], [0.5, 0.42], [0.5, 0.3]], [0.36, 0.13], ['#5a2410', '#c86a34', '#f8b880'], 0.85); b.blob(0.5, 0.28, 0.1, 0.03, ['#e08a50', '#ffc090', '#fff0d0'], 0.9); for (const s of [-1, 1]) b.tube([[0.5 + s * 0.06, 0.34], [0.5 + s * 0.22, 0.36], [0.5 + s * 0.18, 0.54]], [0.03, 0.03], ['#5a2410', '#c86a34', '#f8b880'], 0.7); b.c.save(); b.c.globalCompositeOperation = 'source-atop'; b.line([[0.28, 0.6], [0.5, 0.64], [0.72, 0.6]], 0.03, '#2c1408'); b.line([[0.3, 0.68], [0.5, 0.72], [0.7, 0.68]], 0.012, '#2c1408'); b.c.restore(); },
  anchor(b) { const C = ['#1a1614', '#5a4a40', '#a08870']; b.tube([[0.44, 0.2], [0.5, 0.55], [0.55, 0.92]], [0.055, 0.07], C, 0.8); b.tube([[0.26, 0.36], [0.45, 0.31], [0.64, 0.28]], [0.045, 0.045], C, 0.7); b.tube([[0.16, 0.7], [0.3, 0.92], [0.55, 0.96], [0.8, 0.84], [0.88, 0.58]], [0.06, 0.05], C, 0.75); b.poly([[0.1, 0.74], [0.14, 0.58], [0.26, 0.7]], '#5a4a40', 0.7); b.poly([[0.78, 0.6], [0.89, 0.46], [0.96, 0.64]], '#5a4a40', 0.7); b.c.strokeStyle = '#5a4a40'; b.c.lineWidth = 0.028; b.c.beginPath(); b.c.arc(0.43, 0.14, 0.06, 0, 7); b.c.stroke(); b.moss(50, [0.1, 0.1, 0.95, 1], ['#3f7c4a', '#b0603a'], 0.014); },
  pearls(b) { for (let i = 0; i < 9; i++) { const x = 0.15 + b.rng() * 0.7, r = b.rng.range(0.035, 0.075); b.blob(x, 1 - r, r, r, i % 3 ? ['#2a5a6a', '#8ac8d0', '#f4ffff'] : ['#5a4a7a', '#c0a8e0', '#fff'], 1); } },
  spire(b) { for (const [x, h, w] of [[0.5, 0.96, 0.09], [0.4, 0.7, 0.07], [0.6, 0.76, 0.07], [0.68, 0.5, 0.055], [0.33, 0.42, 0.05]]) b.tube([[0.5 + (x - 0.5) * 0.8, 1], [x + 0.015, 1 - h * 0.5], [x - 0.01, 1 - h]], [w, w * 0.45], ['#2a1a4a', '#5a4a90', '#a8a0e0'], 0.7); },
};
// Kopfschmuck & Zierflossen (Vorderseite rechts, Ansatz unten Mitte)
Object.assign(DECO, {
  hat_party(b) { b.poly([[0.28, 0.98], [0.5, 0.18], [0.72, 0.98]], '#ff3f8e', 0.7); b.c.save(); b.c.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 6; i++) b.line([[0.2, 0.98 - i * 0.17], [0.5, 0.9 - i * 0.17], [0.8, 0.82 - i * 0.17]], 0.05, i % 2 ? '#ffd83a' : '#3ad0ff'); b.c.restore(); b.tube([[0.27, 0.96], [0.5, 1.0], [0.73, 0.96]], [0.05, 0.05], ['#a0a0b0', '#fff', '#fff'], 0.9); for (let i = 0; i < 30; i++) b.blob(0.5 + b.rng.range(-0.07, 0.07), 0.16 + b.rng.range(-0.07, 0.07), 0.035, 0.035, ['#c89a10', '#ffe04a', '#fff8c0'], 0.9); },
  hat_snorkel(b) { b.tube([[0.3, 0.98], [0.26, 0.6], [0.28, 0.2], [0.4, 0.08]], [0.09, 0.08], ['#8a3a04', '#ff8a1c', '#ffd8a0'], 0.8); b.tube([[0.29, 0.2], [0.33, 0.12], [0.42, 0.08]], [0.1, 0.09], ['#701020', '#ff3a4a', '#ffb0b0'], 0.9); b.tube([[0.2, 0.96], [0.5, 0.86], [0.9, 0.94]], [0.06, 0.06], K.black, 0.7); b.blob(0.72, 0.84, 0.2, 0.15, ['#0a2a3a', '#103a50', '#1a5a70'], 0.8); b.blob(0.72, 0.84, 0.155, 0.11, ['#3aa0c8', '#8ae0ff', '#f0ffff'], 0.95); },
  hat_captain(b) { b.blob(0.48, 0.62, 0.4, 0.22, ['#c8d0dc', '#ffffff', '#ffffff'], 0.8); b.tube([[0.18, 0.84], [0.5, 0.88], [0.8, 0.84]], [0.17, 0.17], ['#081024', '#14244a', '#2a4478'], 0.85); b.poly([[0.5, 0.94], [0.84, 0.88], [0.98, 0.99], [0.62, 1.0]], '#0a0e18', 0.9, true); b.blob(0.6, 0.75, 0.085, 0.1, K.gold, 1); b.line([[0.6, 0.69], [0.6, 0.8]], 0.018, '#5a3400'); b.line([[0.55, 0.76], [0.6, 0.81], [0.65, 0.76]], 0.016, '#5a3400'); b.tube([[0.22, 0.91], [0.5, 0.95], [0.78, 0.91]], [0.022, 0.022], K.gold, 1); },
  hat_pirate(b) { const C = '#15131c'; b.poly([[0.04, 0.9], [0.12, 0.62], [0.3, 0.5], [0.5, 0.26], [0.7, 0.5], [0.88, 0.62], [0.96, 0.9], [0.7, 0.96], [0.5, 0.98], [0.3, 0.96], [0.04, 0.9]], C, 0.7, true); b.tube([[0.05, 0.88], [0.14, 0.62], [0.3, 0.5], [0.5, 0.27], [0.7, 0.5], [0.86, 0.62], [0.95, 0.88]], [0.03, 0.03], K.gold, 0.95); b.blob(0.5, 0.64, 0.085, 0.08, K.bone, 1); b.poly([[0.46, 0.7], [0.54, 0.7], [0.53, 0.78], [0.47, 0.78]], '#f0e8d0', 0.95); for (const s of [-1, 1]) { b.blob(0.5 + s * 0.032, 0.645, 0.022, 0.026, ['#000', '#0a0810', '#151018'], 0.2); b.tube([[0.5 - s * 0.14, 0.72], [0.5, 0.8], [0.5 + s * 0.14, 0.88]], [0.028, 0.028], K.bone, 0.9); } },
  hat_tophat(b) { b.tube([[0.5, 0.9], [0.5, 0.6], [0.5, 0.36]], [0.46, 0.5], ['#0a0a12', '#1c1c2a', '#4a4a66'], 0.8); b.blob(0.5, 0.14, 0.25, 0.05, ['#1a1a28', '#30304a', '#50506e'], 0.9); b.tube([[0.27, 0.8], [0.5, 0.83], [0.73, 0.8]], [0.11, 0.11], ['#701020', '#e02a48', '#ff9aa8'], 0.95); b.blob(0.5, 0.94, 0.44, 0.06, ['#0a0a12', '#222234', '#5a5a78'], 0.9); },
  hat_viking(b) { b.blob(0.5, 0.86, 0.32, 0.4, ['#3a4454', '#8a98aa', '#eef4fa'], 0.9); b.tube([[0.18, 0.9], [0.5, 0.94], [0.82, 0.9]], [0.1, 0.1], K.gold, 0.95); b.tube([[0.5, 0.9], [0.52, 0.66], [0.5, 0.48]], [0.07, 0.05], K.gold, 0.95); for (const s of [-1, 1]) b.tube([[0.5 + s * 0.28, 0.76], [0.5 + s * 0.44, 0.6], [0.5 + s * 0.42, 0.34], [0.5 + s * 0.34, 0.2]], [0.13, 0.015], K.bone, 0.8); for (let i = 0; i < 5; i++) b.blob(0.24 + i * 0.13, 0.92, 0.022, 0.022, K.gold, 1); },
  hat_halo(b) { b.c.lineWidth = 0.07; b.c.strokeStyle = '#ffe27a'; b.c.beginPath(); b.c.ellipse(0.5, 0.5, 0.36, 0.11, 0, 0, 7); b.c.stroke(); b.g.lineWidth = 0.065; b.g.strokeStyle = '#fff0a8'; b.g.beginPath(); b.g.ellipse(0.5, 0.5, 0.36, 0.11, 0, 0, 7); b.g.stroke(); b.poly([[0.49, 0.99], [0.51, 0.99], [0.51, 0.995]], 'rgba(255,240,170,.2)', 0.1); },
  hat_crown(b) { crown(b, K.gold, ['#ff2a4a', '#2ab0ff', '#3ae07a']); }, hat_crystalcrown(b) { for (const [x, l, a] of [[0.3, 0.52, -1.8], [0.7, 0.52, -1.34], [0.5, 0.82, -1.57], [0.16, 0.36, -2.0], [0.84, 0.36, -1.14]]) crystal(b, x, 0.94, a, l, 0.15, ['#1a50b8', '#5ac0ff', '#e8fcff'], 'rgba(140,235,255,.95)', true); b.tube([[0.12, 0.92], [0.5, 0.97], [0.88, 0.92]], [0.1, 0.1], ['#5a6a8a', '#c8d8f0', '#ffffff'], 0.95); b.blob(0.5, 0.93, 0.06, 0.06, ['#7a10c0', '#d05aff', '#fff0ff'], 1); b.glow(0.5, 0.93, 0.07, 'rgba(230,140,255,.9)'); },
  fin_coral(b) { for (let i = 0; i < 6; i++) branch(b, 0.16 + i * 0.135, 1, -1.75 - (5 - i) * 0.05, 0.2 + Math.sin(i * 0.6 + 0.3) * 0.12, 0.05, 2, K.coral, 0.6); },
  fin_dragon(b) { const P = [[0.94, 1], [0.8, 0.62], [0.7, 0.52], [0.6, 0.78], [0.52, 0.3], [0.42, 0.2], [0.36, 0.66], [0.24, 0.28], [0.12, 0.24], [0.14, 0.7], [0.04, 0.72], [0.04, 1]]; b.poly(P, '#a01830', 0.4); b.c.save(); b.c.globalCompositeOperation = 'source-atop'; const g = b.c.createLinearGradient(0, 0.2, 0, 1); g.addColorStop(0, '#ff8a2a'); g.addColorStop(0.6, '#d0203a'); g.addColorStop(1, '#5a0a2a'); b.c.fillStyle = g; b.c.fillRect(0, 0, 1, 1); b.c.restore(); for (const [x, e] of [[0.9, [0.7, 0.52]], [0.66, [0.42, 0.2]], [0.4, [0.12, 0.24]], [0.16, [0.04, 0.72]]]) b.tube([[x, 1], [(x + e[0]) / 2 + 0.05, (1 + e[1]) / 2], e], [0.06, 0.012], ['#3a0614', '#f0a04a', '#fff0c0'], 0.95); },
  fin_jet(b) { b.poly([[0.95, 1], [0.7, 0.5], [0.4, 0.22], [0.2, 0.22], [0.34, 0.6], [0.2, 1]], '#5a6a7e', 0.6); b.poly([[0.95, 1], [0.7, 0.5], [0.4, 0.22], [0.5, 0.6], [0.6, 1]], '#93a6bc', 0.8); b.tube([[0.72, 0.8], [0.45, 0.78], [0.16, 0.78]], [0.24, 0.2], ['#1a222e', '#6a7a90', '#e0ecf8'], 0.95); b.blob(0.76, 0.8, 0.07, 0.12, ['#ff5a10', '#c03008', '#3a0a02'], 0.5); b.glow(0.1, 0.78, 0.13, 'rgba(90,210,255,.95)'); b.blob(0.08, 0.78, 0.05, 0.085, ['#2ab0ff', '#a0ecff', '#fff'], 0.9); b.glow(0.09, 0.78, 0.12, 'rgba(120,225,255,1)'); b.line([[0.86, 0.9], [0.5, 0.36], [0.3, 0.25]], 0.02, '#ff7a1a', 0.9); },
  fin_angel(b) { for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) { const a = -1.75 - i * 0.155, l = (0.92 - r * 0.24) * (1 - Math.abs(i - 3) * 0.055), x = 0.8 - i * 0.045; b.tube([[x, 0.98], [x + Math.cos(a) * l * 0.5, 0.98 + Math.sin(a) * l * 0.52], [x + Math.cos(a - 0.12) * l, 0.98 + Math.sin(a - 0.12) * l]], [0.05, 0.085], r === 2 ? ['#c8b070', '#fff0b8', '#fff'] : ['#8fa8d0', '#f2f7ff', '#ffffff'], 0.4 + r * 0.25); } },
  fin_flame(b) { for (let k = 0; k < 3; k++) { const c = [['#7a0a04', '#ff3a0a', '#ff8a2a'], ['#d04a04', '#ff9a1c', '#ffd060'], ['#ffb020', '#ffe890', '#ffffff']][k]; for (let i = 0; i < 8; i++) { const x = 0.12 + i * 0.105, h = (0.55 + 0.38 * Math.sin(i * 1.9 + 1)) * (1 - k * 0.28); b.tube([[x, 1], [x - 0.02, 1 - h * 0.45], [x - 0.12 * h, 1 - h * 0.75], [x - 0.2 * h, 1 - h]], [0.17 - k * 0.045, 0.01], c, 0.4 + k * 0.25); b.g.globalAlpha = 0.5; b.glow(x - 0.03, 1 - h * 0.35, 0.12, ['rgba(255,60,10,.5)', 'rgba(255,160,40,.6)', 'rgba(255,240,170,.9)'][k]); b.g.globalAlpha = 1; } } },
});
function crown(b, C, gems) { const P = [[0.14, 0.94], [0.08, 0.36], [0.29, 0.62], [0.5, 0.2], [0.71, 0.62], [0.92, 0.36], [0.86, 0.94]]; b.poly(P, C[1], 0.7); b.c.save(); b.c.globalCompositeOperation = 'source-atop'; const g = b.c.createLinearGradient(0.1, 0, 0.9, 0); g.addColorStop(0, C[0]); g.addColorStop(0.3, C[2]); g.addColorStop(0.55, C[1]); g.addColorStop(1, C[0]); b.c.fillStyle = g; b.c.globalAlpha = 0.65; b.c.fillRect(0, 0, 1, 1); b.c.restore(); b.tube([[0.12, 0.9], [0.5, 0.95], [0.88, 0.9]], [0.11, 0.11], C, 0.95); for (const [x, y] of [[0.08, 0.34], [0.5, 0.17], [0.92, 0.34]]) b.blob(x, y, 0.05, 0.05, ['#a0a0c0', '#fff', '#fff'], 1); gems.forEach((q, i) => { b.blob(0.28 + i * 0.22, 0.915, 0.045, 0.042, ['#20101a', q, '#ffffff'], 1); b.glow(0.28 + i * 0.22, 0.915, 0.03, q + 'aa'); }); }
function crystal(b, x, y, a, l, w, C, glow, soft) {
  const dx = Math.cos(a), dy = Math.sin(a), nx = -dy * w * 0.5, ny = dx * w * 0.5, sx = x + dx * l * 0.84, sy = y + dy * l * 0.84, tx = x + dx * l, ty = y + dy * l;
  const L = [x + nx, y + ny], R = [x - nx, y - ny], L2 = [sx + nx, sy + ny], R2 = [sx - nx, sy - ny], m = [x + nx * 0.25, y + ny * 0.25], m2 = [sx + nx * 0.25, sy + ny * 0.25];
  b.poly([L, L2, m2, m], C[0], 0.35); b.poly([m, m2, R2, R], C[1], 0.7); b.poly([L2, [tx, ty], m2], C[1], 0.5); b.poly([m2, [tx, ty], R2], C[2], 0.85);
  b.line([m, m2, [tx, ty]], 0.006, 'rgba(255,255,255,.8)'); b.line([L, L2, [tx, ty], R2, R], 0.005, 'rgba(255,255,255,.45)');
  b.glow(sx, sy, w * (soft ? 0.75 : 0.5), glow); b.glow(x + dx * l * 0.4, y + dy * l * 0.4, w * 0.45, glow.replace(/[\d.]+\)$/, '.3)'));
}
function chest(b, open) {
  const plank = (x0, y0, x1, y1, col) => { b.poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], col, 0.55); };
  if (open) { b.poly([[0.13, 0.56], [0.1, 0.34], [0.2, 0.2], [0.8, 0.2], [0.9, 0.34], [0.87, 0.56]], '#2c1a0c', 0.3, false); for (let i = 0; i < 4; i++) b.line([[0.13, 0.3 + i * 0.07], [0.87, 0.3 + i * 0.07]], 0.006, '#120a04'); b.tube([[0.1, 0.4], [0.13, 0.25], [0.24, 0.19], [0.76, 0.19], [0.87, 0.25], [0.9, 0.4]], [0.04, 0.04], K.gold, 0.8);
    for (let i = 0; i < 90; i++) { const x = b.rng.range(0.16, 0.84), y = 0.58 - (0.5 - Math.abs(x - 0.5)) * b.rng() * 0.36; b.blob(x, y, 0.034, 0.02, K.gold, 0.9, b.rng.range(-0.5, 0.5)); } b.blob(0.36, 0.45, 0.04, 0.04, ['#7a0420', '#ff2a4a', '#ffc0c0'], 1); b.blob(0.62, 0.43, 0.036, 0.036, ['#04507a', '#2ab0ff', '#d0f4ff'], 1); b.glow(0.5, 0.46, 0.4, 'rgba(255,205,80,.5)'); }
  else {
    const lid = [[0.12, 0.6], [0.12, 0.44], [0.17, 0.36], [0.28, 0.31], [0.5, 0.295], [0.72, 0.31], [0.83, 0.36], [0.88, 0.44], [0.88, 0.6]];
    b.poly(lid, '#7a5230', 0.7); b.c.save(); b.c.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 4; i++) b.line([[0.1, 0.41 + i * 0.055], [0.5, 0.35 + i * 0.065], [0.9, 0.41 + i * 0.055]], 0.007, '#24140a'); b.c.restore();
    b.tube(lid.slice(1, 8), [0.035, 0.035], K.gold, 0.9); for (const [x, y] of [[0.28, 0.32], [0.72, 0.32]]) b.tube([[x, 0.6], [x, 0.46], [x, y]], [0.055, 0.05], K.gold, 0.92);
  }
  plank(0.12, 0.58, 0.88, 0.98, '#6a4424'); for (let i = 1; i < 4; i++) b.line([[0.12, 0.58 + i * 0.1], [0.88, 0.58 + i * 0.1]], 0.008, '#24140a', 0.35);
  for (let i = 0; i < 40; i++) { const x = b.rng.range(0.14, 0.8), y = b.rng.range(0.6, 0.97); b.line([[x, y], [x + 0.04, y + 0.003], [x + 0.08, y]], 0.003, 'rgba(20,10,0,.35)'); }
  for (const x of [0.14, 0.86, 0.5]) b.tube([[x, 0.97], [x, 0.8], [x, 0.6]], [x === 0.5 ? 0.08 : 0.06, x === 0.5 ? 0.08 : 0.06], K.gold, 0.85); b.tube([[0.12, 0.6], [0.5, 0.6], [0.88, 0.6]], [0.045, 0.045], K.gold, 0.85); b.tube([[0.12, 0.96], [0.5, 0.96], [0.88, 0.96]], [0.045, 0.045], K.gold, 0.85);
  b.blob(0.5, 0.68, 0.06, 0.07, K.gold, 1); b.blob(0.5, 0.67, 0.015, 0.02, ['#000', '#100', '#210'], 0.2); b.poly([[0.49, 0.67], [0.51, 0.67], [0.515, 0.72], [0.485, 0.72]], '#100804', 0.2);
}

/** Großobjekte (1024er-Textur). */
export const BIG = {
  wreck(b) {
    const W = K.wood; // Rumpf
    const mast = (x, y0, y1, w) => b.tube([[x, y0], [x + 0.008, (y0 + y1) / 2], [x + 0.014, y1]], [w, w * 0.6], W, 0.6);
    const yard = (x, y, l) => { b.tube([[x - l, y + 0.012], [x, y], [x + l, y - 0.008]], [0.012, 0.012], W, 0.7); for (let i = 0; i < 16; i++) { const u = b.rng.range(-0.95, 0.95), px = x + u * l, h = b.rng.range(0.015, 0.075); b.tube([[px, y], [px + b.rng.range(-0.01, 0.01), y + h * 0.5], [px + b.rng.range(-0.012, 0.012), y + h]], [0.014, 0.003], ['#141c12', '#2c3c24', '#5a7440'], 0.5); } b.poly([[x - l * 0.9, y + 0.01], [x + l * 0.7, y], [x + l * 0.55, y + 0.045], [x + l * 0.2, y + 0.03], [x - l * 0.1, y + 0.06], [x - l * 0.45, y + 0.035], [x - l * 0.7, y + 0.055]], 'rgba(120,120,92,.75)', 0.4, true); };
    for (const [x, t, k] of [[0.72, 0.2, 0.75], [0.38, 0.05, 1], [0.56, 0.1, 0.9]]) { mast(x, 0.64, t, 0.028); for (let i = 0; i < 3; i++) yard(x + 0.005, t + 0.05 + i * 0.13 * k, (0.075 + i * 0.03) * k); b.line([[x, t + 0.06], [x - 0.12, 0.4], [x - 0.17, 0.63]], 0.0025, 'rgba(40,40,30,.8)'); b.line([[x, t + 0.06], [x + 0.1, 0.4], [x + 0.14, 0.63]], 0.0025, 'rgba(40,40,30,.8)'); }
    b.tube([[0.22, 0.6], [0.1, 0.48], [0.0, 0.38]], [0.034, 0.014], W, 0.7); for (let i = 0; i < 14; i++) { const t = b.rng(), x = 0.22 - t * 0.21, y = 0.6 - t * 0.21; b.tube([[x, y], [x, y + 0.03], [x + 0.005, y + b.rng.range(0.04, 0.09)]], [0.012, 0.003], ['#141c12', '#2c3c24', '#5a7440'], 0.5); }
    const hull = [[0.15, 0.58], [0.3, 0.655], [0.55, 0.67], [0.74, 0.63], [0.8, 0.54], [0.93, 0.5], [0.95, 0.7], [0.9, 0.88], [0.84, 1.02], [0.3, 1.02], [0.22, 0.84], [0.15, 0.58]];
    b.poly(hull, '#3a2818', 0.7, false); const c = b.c; c.save(); c.beginPath(); hull.forEach((p) => c.lineTo(...p)); c.clip();
    const g = c.createLinearGradient(0, 0.55, 0, 1); g.addColorStop(0, '#6a4e30'); g.addColorStop(0.5, '#38261a'); g.addColorStop(1, '#140e0a'); c.fillStyle = g; c.fillRect(0, 0, 1, 1.1);
    for (let i = 0; i < 17; i++) { const y = 0.6 + i * 0.027; const P = [[0.1, y - 0.03], [0.3, y + 0.03], [0.55, y + 0.04], [0.78, y - 0.0], [1, y - 0.07]]; b.line(P, 0.004, '#0c0806', 0.35); b.line(P.map(([a, d]) => [a, d + 0.004]), 0.002, 'rgba(190,150,100,.35)'); }
    for (const [x, y, r] of [[0.42, 0.86, 0.075], [0.7, 0.8, 0.05]]) { b.poly(Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * TAU, q = r * (0.7 + ((i * 37) % 10) / 18); return [x + Math.cos(a) * q, y + Math.sin(a) * q * 0.7]; }), '#050406', 0.1); } c.restore();
    for (let i = 0; i < 5; i++) { b.poly([[0.33 + i * 0.095, 0.71], [0.37 + i * 0.095, 0.712], [0.37 + i * 0.095, 0.745], [0.33 + i * 0.095, 0.743]], '#08060a', 0.2); b.tube([[0.352 + i * 0.095, 0.732], [0.34 + i * 0.095, 0.735], [0.32 + i * 0.095, 0.74]], [0.018, 0.016], K.black, 0.9); }
    for (let i = 0; i < 3; i++) { const x = 0.82 + i * 0.038; b.poly([[x, 0.56 - i * 0.012], [x + 0.022, 0.553 - i * 0.012], [x + 0.022, 0.6 - i * 0.012], [x, 0.607 - i * 0.012]], '#4a3410', 0.3); b.glow(x + 0.011, 0.58 - i * 0.012, 0.022, 'rgba(255,190,90,.85)'); }
    b.tube([[0.15, 0.575], [0.3, 0.65], [0.55, 0.665], [0.74, 0.625], [0.8, 0.535], [0.93, 0.495]], [0.016, 0.016], ['#2c1e10', '#8a6a40', '#d0a870'], 0.95);
    b.moss(260, [0.12, 0.45, 0.96, 1], ['#3a6a3a', '#5a8a4a', '#284a34', '#8a5a3a'], 0.012);
    for (let i = 0; i < 40; i++) { const x = b.rng.range(0.2, 0.92), y = 0.64 + b.rng() * 0.05; b.tube([[x, y], [x + 0.003, y + 0.03], [x, y + b.rng.range(0.03, 0.11)]], [0.01, 0.002], ['#16281a', '#3c6a3a', '#8ab860'], 0.8); }
  },
  temple(b) {
    const col = (x, h, w, broken) => { b.tube([[x, 0.94], [x, 0.94 - h / 2], [x, 0.94 - h]], [w, w * 0.88], K.stone, 0.85); for (let i = -2; i <= 2; i++) { b.line([[x + i * w * 0.17, 0.94], [x + i * w * 0.155, 0.94 - h]], 0.005, 'rgba(20,30,40,.5)'); b.line([[x + i * w * 0.17 + 0.005, 0.94], [x + i * w * 0.155 + 0.005, 0.94 - h]], 0.003, 'rgba(230,240,240,.35)'); } b.poly([[x - w * 0.75, 0.95], [x + w * 0.75, 0.95], [x + w * 0.62, 0.905], [x - w * 0.62, 0.905]], '#8c989c', 0.9); if (broken) b.poly([[x - w * 0.46, 0.945 - h], [x - w * 0.2, 0.91 - h], [x + w * 0.1, 0.955 - h], [x + w * 0.46, 0.92 - h], [x + w * 0.46, 0.99 - h], [x - w * 0.46, 0.99 - h]], '#7c888c', 0.8); else b.poly([[x - w * 0.8, 0.915 - h], [x + w * 0.8, 0.915 - h], [x + w * 0.55, 0.965 - h], [x - w * 0.55, 0.965 - h]], '#a4b0b0', 0.95); };
    b.poly([[0.02, 1.02], [0.06, 0.96], [0.94, 0.96], [0.99, 1.02]], '#5a666c', 0.6); b.poly([[0.08, 0.965], [0.1, 0.935], [0.9, 0.935], [0.92, 0.965]], '#7a868a', 0.8);
    col(0.17, 0.52, 0.085); col(0.34, 0.52, 0.085); col(0.51, 0.52, 0.085); col(0.68, 0.36, 0.085, true); col(0.84, 0.2, 0.085, true);
    b.poly([[0.07, 0.4], [0.6, 0.4], [0.57, 0.345], [0.07, 0.34]], '#8c989c', 0.85); b.poly([[0.08, 0.34], [0.34, 0.2], [0.44, 0.25], [0.47, 0.3], [0.56, 0.345]], '#74808a', 0.7); b.line([[0.08, 0.34], [0.34, 0.2], [0.44, 0.25]], 0.014, '#b4c0c0', 0.95);
    b.poly([[0.66, 0.95], [0.72, 0.84], [0.95, 0.88], [0.93, 0.95]], '#6a767c', 0.7); b.blob(0.3, 0.295, 0.035, 0.035, ['#0a4a5a', '#30d0d8', '#e0ffff'], 0.9); b.glow(0.3, 0.295, 0.055, 'rgba(80,250,240,.8)');
    b.rocky = true; b.moss(320, [0.02, 0.18, 0.98, 1], ['#2f6a4a', '#4a8a5a', '#1f4a44'], 0.013); for (let i = 0; i < 30; i++) { const x = b.rng.range(0.1, 0.6); b.tube([[x, 0.4], [x + 0.004, 0.44], [x, 0.4 + b.rng.range(0.05, 0.16)]], [0.012, 0.002], ['#123422', '#2f7a4a', '#7ac070'], 0.8); }
  },
  pillar(b) { // Riffpfeiler mit Tellerkorallen
    b.rock([[0.26, 1.02], [0.3, 0.8], [0.27, 0.62], [0.34, 0.44], [0.32, 0.28], [0.4, 0.1], [0.52, 0.03], [0.62, 0.12], [0.62, 0.3], [0.7, 0.46], [0.66, 0.66], [0.74, 0.84], [0.78, 1.02], [0.26, 1.02]], ['#0e1e3c', '#2c4a70', '#5a86a8']);
    const cs = [K.orange, K.teal, K.purple, K.pink, K.yellow];
    for (let i = 0; i < 17; i++) {
      const s = i % 2 ? 1 : -1, y = 0.12 + i * 0.05, x = 0.48 + s * (0.1 + y * 0.1), w = b.rng.range(0.1, 0.24), t = b.rng.range(0.018, 0.034), C = cs[(i * 7) % 5];
      const edge = Array.from({ length: 9 }, (_, k) => [x + s * w * (k / 8), y + b.rng.range(-0.006, 0.006) - (k / 8) * 0.012]);
      b.poly([[x - s * 0.03, y + t * 2.6], ...edge, [x + s * w * 1.03, y + 0.004], [x + s * w * 0.7, y + t * 0.8], [x + s * w * 0.3, y + t * 1.7], [x - s * 0.03, y + t * 2.6]], '#1a3454', 0.45, true);
      b.tube(edge, [0.02, 0.012], i % 3 ? ['#7a5a3a', '#d0b088', '#fff0d0'] : C, 0.95);
      for (let k = 0; k < 16; k++) { const u = b.rng(); b.tube([[x + s * w * u, y - 0.004], [x + s * w * u + 0.003, y - 0.016], [x + s * w * u + b.rng.range(-0.01, 0.01), y - b.rng.range(0.02, 0.045)]], [0.011, 0.006], b.rng.chance(0.7) ? C : cs[(i + 2) % 5], 0.95); }
    }
    for (let i = 0; i < 34; i++) { const y = b.rng.range(0.08, 0.98), x = b.rng.range(0.36, 0.64), C = b.rng.pick(cs), a = b.rng.range(-2.6, -0.5); if (i % 2) { for (let k = 0; k < 5; k++) b.tube([[x, y], [x + Math.cos(a + k * 0.3 - 0.6) * 0.02, y - 0.02], [x + Math.cos(a + k * 0.3 - 0.6) * 0.05, y + Math.sin(a + k * 0.3 - 0.6) * 0.055]], [0.012, 0.008], C, 0.9); } else for (let k = 0; k < 9; k++) b.blob(x + b.rng.range(-0.035, 0.035), y + b.rng.range(-0.02, 0.02), 0.015, 0.014, C, 0.9); }
  },
  arch(b) { b.rock([[0.02, 1.02], [0.04, 0.7], [0.1, 0.45], [0.22, 0.26], [0.42, 0.15], [0.62, 0.17], [0.8, 0.3], [0.92, 0.52], [0.97, 1.02], [0.74, 1.02], [0.72, 0.74], [0.66, 0.54], [0.54, 0.42], [0.4, 0.44], [0.3, 0.58], [0.27, 0.78], [0.28, 1.02], [0.02, 1.02]], ['#101a30', '#33465e', '#7290a4']); b.moss(260, [0.03, 0.12, 0.97, 0.6], ['#2f7a5a', '#58c0a0', '#a050b0', '#e07a5a'], 0.014); for (let i = 0; i < 26; i++) { const x = b.rng.range(0.32, 0.68), y = 0.44 + Math.abs(x - 0.48) * 0.35; b.tube([[x, y - 0.02], [x + 0.006, y + 0.05], [x, y + b.rng.range(0.05, 0.2)]], [0.012, 0.002], ['#123422', '#2f8a5a', '#8ae090'], 0.8); } for (let i = 0; i < 16; i++) { const a = -2.7 + i * 0.14, x = 0.5 + Math.cos(a) * 0.4, y = 0.62 + Math.sin(a) * 0.44; for (let k = 0; k < 5; k++) b.tube([[x, y], [x + (k - 2) * 0.012, y - 0.03], [x + (k - 2) * 0.022, y - 0.06]], [0.012, 0.008], [K.coral, K.orange, K.purple][i % 3], 0.9); } },
  ribs(b) { b.tube([[0.04, 0.66], [0.25, 0.4], [0.5, 0.32], [0.75, 0.38], [0.97, 0.6]], [0.04, 0.03], K.bone, 0.8); for (let i = 0; i < 20; i++) { const t = 0.05 + i * 0.046, p = spline([[0.04, 0.66], [0.25, 0.4], [0.5, 0.32], [0.75, 0.38], [0.97, 0.6]], t); b.blob(p[0], p[1], 0.018, 0.03, K.bone, 0.95); } for (let i = 0; i < 11; i++) { const t = 0.2 + i * 0.062, p = spline([[0.04, 0.66], [0.25, 0.4], [0.5, 0.32], [0.75, 0.38], [0.97, 0.6]], t), h = 0.5 * Math.sin((i / 10) * 2.4 + 0.45); b.tube([p, [p[0] + 0.07, p[1] + h * 0.45], [p[0] + 0.045, p[1] + h], [p[0] - 0.03, p[1] + h * 1.32]], [0.03, 0.012], K.bone, 0.85); } b.poly([[0.0, 0.82], [0.02, 0.62], [0.1, 0.56], [0.2, 0.6], [0.24, 0.72], [0.2, 0.84], [0.1, 0.9]], '#c8c0a0', 0.8, true); b.blob(0.11, 0.7, 0.035, 0.04, ['#0a0a10', '#14141c', '#1c1c26'], 0.1); for (let i = 0; i < 6; i++) b.tube([[0.02 + i * 0.03, 0.85], [0.02 + i * 0.03, 0.9], [0.025 + i * 0.03, 0.94]], [0.02, 0.004], K.bone, 0.9); b.moss(120, [0, 0.3, 1, 1], ['#4a7a6a', '#2f5a6a'], 0.01); },
  crystalArch(b) { b.rock([[0.0, 1.02], [0.03, 0.62], [0.14, 0.34], [0.34, 0.2], [0.58, 0.18], [0.8, 0.32], [0.94, 0.6], [1.0, 1.02], [0.78, 1.02], [0.74, 0.7], [0.62, 0.5], [0.44, 0.48], [0.3, 0.62], [0.24, 1.02], [0, 1.02]], ['#0c0a24', '#2a2450', '#5a4c90']); for (const [x, y, a, l, w, q] of [[0.3, 0.26, -2.0, 0.24, 0.05, 0], [0.48, 0.2, -1.5, 0.2, 0.045, 1], [0.64, 0.22, -1.1, 0.24, 0.05, 0], [0.12, 0.42, -2.5, 0.2, 0.04, 1], [0.86, 0.42, -0.6, 0.18, 0.04, 0], [0.46, 0.48, 1.7, 0.2, 0.04, 0], [0.58, 0.48, 1.35, 0.15, 0.035, 1], [0.36, 0.55, 1.9, 0.14, 0.03, 0], [0.1, 0.98, -1.2, 0.3, 0.06, 1], [0.88, 0.98, -1.8, 0.28, 0.06, 0], [0.2, 1, -1.6, 0.2, 0.05, 0], [0.8, 1, -1.4, 0.2, 0.05, 1]]) crystal(b, x, y, a, l, w, q ? K.crystW : K.cryst, q ? 'rgba(255,215,160,.95)' : 'rgba(180,150,255,.95)', true); for (let i = 0; i < 120; i++) { const x = b.rng.range(0.05, 0.95), y = 0.2 + Math.abs(x - 0.5) * 0.8 + b.rng.range(0, 0.12); b.blob(x, y, 0.012, 0.012, ['#5a30c0', '#a070ff', '#f0d0ff'], 0.9); } },
  throne(b) { // versunkener Wächter-Obelisk
    const S = ['#0e1524', '#303c54', '#6a7c96']; b.rocky = true; b.poly([[0.3, 1.02], [0.33, 0.3], [0.42, 0.08], [0.5, 0.02], [0.58, 0.08], [0.67, 0.3], [0.7, 1.02]], S[1], 0.7); b.poly([[0.5, 0.02], [0.58, 0.08], [0.67, 0.3], [0.7, 1.02], [0.56, 1.02], [0.55, 0.3]], S[0], 0.5); b.poly([[0.16, 1.02], [0.2, 0.62], [0.3, 0.56], [0.31, 1.02]], S[1], 0.6); b.poly([[0.69, 1.02], [0.7, 0.56], [0.8, 0.62], [0.84, 1.02]], S[0], 0.55); b.line([[0.33, 0.3], [0.42, 0.08], [0.5, 0.02]], 0.01, '#8ea2bc', 0.9);
    b.g.strokeStyle = '#7ef0ff'; b.g.lineWidth = 0.008; const L = (P) => { b.g.beginPath(); P.forEach((p) => b.g.lineTo(...p)); b.g.stroke(); }; L([[0.44, 0.2], [0.44, 0.4], [0.4, 0.46], [0.4, 0.8]]); L([[0.48, 0.14], [0.48, 0.5], [0.52, 0.56], [0.52, 0.9]]); L([[0.37, 0.4], [0.37, 0.6]]); L([[0.24, 0.66], [0.24, 0.9]]); L([[0.76, 0.66], [0.76, 0.9]]); b.glow(0.46, 0.28, 0.05, 'rgba(180,250,255,1)'); b.g.beginPath(); b.g.arc(0.46, 0.28, 0.045, 0, 7); b.g.stroke(); b.moss(120, [0.15, 0.5, 0.85, 1], ['#2a5a5a', '#5a40a0'], 0.014);
  },
};

export function bakeDeco(name, size) { const b = new Brush(size, hashStr(name) + 5); (DECO[name] || BIG[name])(b); return b.finish(BIG[name] ? 0.8 : 1); }
export const DECO_NAMES = Object.keys(DECO);
export const BIG_NAMES = Object.keys(BIG);
