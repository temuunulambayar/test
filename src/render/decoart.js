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
  /** kleiner Rand, damit ausladende Äste nicht abgeschnitten werden */
  fit() { for (const x of [this.c, this.h, this.g]) { x.translate(0.06, 0.12); x.scale(0.88, 0.88); } }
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
  /** Findling: unregelmäßige Kuppel mit eigener Schattierung – viele davon ergeben glaubwürdigen Fels. */
  boulder(x, y, r, cols, z = 0.6, sq = 0.8) {
    const n = 7, a0 = this.rng() * TAU, P = Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((i % n) / n) * TAU, q = r * (i % n === 0 ? 1 : 0.7 + 0.5 * (((i * 7919 + Math.floor(a0 * 1e3)) % 13) / 13)); return [x + Math.cos(a) * q, y + Math.sin(a) * q * sq]; });
    const c = this.c.createRadialGradient(x - r * 0.35, y - r * 0.5, r * 0.05, x, y, r * 1.1); c.addColorStop(0, cols[2]); c.addColorStop(0.5, cols[1]); c.addColorStop(1, cols[0]);
    const h = this.h.createRadialGradient(x, y - r * 0.1, 0, x, y, r * 1.1); for (let k = 0; k <= 6; k++) { const q = k / 6, v = Math.round(255 * z * (0.5 + 0.5 * (1 - q ** 3))); h.addColorStop(q, `rgb(${v},${v},${v})`); }
    for (const [ctx, f] of [[this.c, c], [this.h, h]]) { ctx.beginPath(); curve(ctx, P, 3); ctx.closePath(); ctx.fillStyle = f; ctx.fill(); }
  }
  /** Fels entlang einer Linie aus Findlingen aufschichten; w(t) = halbe Breite */
  pile(path, w, n, cols, z = 0.62) {
    const L = Array.from({ length: n }, () => { const t = this.rng(), p = spline(path, t), q = w(t), o = this.rng.range(-1, 1), d = path[path.length - 1], e = path[0], a = Math.atan2(spline(path, Math.min(1, t + 0.02))[1] - spline(path, Math.max(0, t - 0.02))[1], spline(path, Math.min(1, t + 0.02))[0] - spline(path, Math.max(0, t - 0.02))[0]) + Math.PI / 2; void d; void e; return [p[0] + Math.cos(a) * o * q * 0.72, p[1] + Math.sin(a) * o * q * 0.72, q * this.rng.range(0.3, 0.62) * (1.15 - Math.abs(o) * 0.45)]; });
    for (let i = 0; i <= 40; i++) { const p = spline(path, i / 40); this.boulder(p[0], p[1], w(i / 40) * 0.98, [cols[0], cols[0], cols[1]], z * 0.55, 1); }
    L.sort((a, b) => b[2] - a[2]); for (const [x, y, r] of L) this.boulder(x, y, r, cols, z * this.rng.range(0.75, 1.1));
  }
  /** Felsrauschen sofort einbrennen, damit danach gemalte Korallen glatt bleiben. */
  stone(k = 1, tint = ['#3f9a78', '#a85a8a', '#c0784a']) {
    const S = this.S, n = field(S), m = field(S, 1), T = tint.map((q) => [1, 3, 5].map((i) => parseInt(q.slice(i, i + 2), 16))), ox = this.rng.int(0, S - 1), I = this.c.getImageData(0, 0, S, S), J = this.h.getImageData(0, 0, S, S), A = I.data, B = J.data;
    for (let y = 0, i = 0; y < S; y++) { const r = ((y + ox) % S) * S; for (let x = 0; x < S; x++, i += 4) { if (!A[i + 3]) continue; const v = n[r + ((x + ox) % S)], q = 0.52 + v * 0.98; A[i] *= q; A[i + 1] *= q; A[i + 2] *= q; for (let j = 0; j < T.length; j++) { const c = T[j], w = clamp((m[((y * 2 + j * 97) % S) * S + ((x * 2 + j * 211 + ox) % S)] - 0.56 - j * 0.03) * 5, 0, 1) * (0.2 + 0.75 * v); if (w > 0.01) { const l = 0.35 + (A[i] + A[i + 1] + A[i + 2]) / 420; A[i] += (c[0] * l - A[i]) * w; A[i + 1] += (c[1] * l - A[i + 1]) * w; A[i + 2] += (c[2] * l - A[i + 2]) * w; } } const e = (v - 0.45) * 150 * k; B[i] += e; B[i + 1] += e; B[i + 2] += e; } }
    this.c.putImageData(I, 0, 0); this.h.putImageData(J, 0, 0);
  }
  /** Fertig gemalte Koralle als Stempel aufsetzen, mit weichem Kontaktschatten */
  stamp(name, x, y, h, rot = 0, flip = 1, sh = 0.5) {
    const q = sprite(name); if (sh) { const c = this.c; c.save(); c.globalCompositeOperation = 'source-atop'; const g = c.createRadialGradient(x, y, 0, x, y, h * 0.55); g.addColorStop(0, `rgba(2,10,24,${sh})`); g.addColorStop(1, 'rgba(2,10,24,0)'); c.fillStyle = g; c.fillRect(x - h, y - h, h * 2, h * 2); c.restore(); }
    for (const [ctx, im] of [[this.c, q.c], [this.h, q.h], [this.g, q.g]]) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(flip * h, h); ctx.drawImage(im.canvas, -0.5, -1, 1, 1); ctx.restore(); }
  }
  /** Hirnkoralle: Kuppel mit gewundenen Rillen aus Rausch-Höhenlinien */
  labyrinth(cx, cy, rx, ry, cols, f = 34) {
    const S = this.S, n = field(S, 1), C = cols.map((q) => [1, 3, 5].map((i) => parseInt(q.slice(i, i + 2), 16))), x0 = Math.floor((cx - rx) * S), y0 = Math.floor((cy - ry) * S), w = Math.ceil(rx * 2 * S), hh = Math.ceil(ry * 2 * S), T = this.c.getTransform(), k = T.a / S; const cv = [0, 1].map(() => { const e = document.createElement('canvas'); e.width = w; e.height = hh; return e.getContext('2d'); }), I = cv[0].createImageData(w, hh), J = cv[1].createImageData(w, hh); void x0; void y0; void k;
    for (let y = 0, i = 0; y < hh; y++) for (let x = 0; x < w; x++, i += 4) { const u = (x / w) * 2 - 1, v = (y / hh) * 2 - 1, d = u * u + v * v; if (d > 1) continue; const z = Math.sqrt(1 - d), bend = 1 + d * 0.5, sx = (((x - w / 2) * bend + S * 1.5) | 0) % S, sy = (((y - hh / 2) * bend + S * 1.5) | 0) % S, r = 0.5 + 0.5 * Math.sin(n[sy * S + sx] * f), t = r * (0.45 + 0.55 * z); const a = t < 0.5 ? C[0] : C[1], b = t < 0.5 ? C[1] : C[2], m = t < 0.5 ? t * 2 : t * 2 - 1; for (let q = 0; q < 3; q++) I.data[i + q] = a[q] + (b[q] - a[q]) * m; I.data[i + 3] = clamp((1 - d) * w * 0.35, 0, 1) * 255; const H = 255 * (0.25 + 0.55 * z + 0.16 * r); J.data[i] = J.data[i + 1] = J.data[i + 2] = H; J.data[i + 3] = I.data[i + 3]; }
    cv[0].putImageData(I, 0, 0); cv[1].putImageData(J, 0, 0); this.c.drawImage(cv[0].canvas, cx - rx, cy - ry, rx * 2, ry * 2); this.h.drawImage(cv[1].canvas, cx - rx, cy - ry, rx * 2, ry * 2);
  }
  moss(n, box, cols, r = 0.012) { const c = this.c; c.save(); c.globalCompositeOperation = 'source-atop'; for (let i = 0; i < n; i++) { c.fillStyle = this.rng.pick(cols); c.globalAlpha = 0.5; c.beginPath(); c.ellipse(this.rng.range(box[0], box[2]), this.rng.range(box[1], box[3]), r * this.rng.range(0.4, 1.6), r * this.rng.range(0.3, 1), 0, 0, TAU); c.fill(); } c.restore(); }

  finish(bump = 1) {
    const S = this.S, A = this.c.getImageData(0, 0, S, S).data, Hd = this.h.getImageData(0, 0, S, S).data, G = this.g.getImageData(0, 0, S, S).data;
    let H = new Float32Array(S * S);
    for (let i = 0; i < H.length; i++) H[i] = (Hd[i * 4] / 255) * (Hd[i * 4 + 3] / 255);
    if (this.rocky) { // Felsrelief: gratiges Rauschen
      const n = field(S);
      for (let i = 0; i < H.length; i++) if (A[i * 4 + 3]) { const v = n[i]; H[i] += v * 0.34; const k = 0.6 + v * 0.75; A[i * 4] *= k; A[i * 4 + 1] *= k; A[i * 4 + 2] *= k; }
    }
    // Weichzeichnen (2 Durchgänge)
    for (let it = 0; it < 2; it++) { const T = new Float32Array(H.length); for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) { const i = y * S + x; T[i] = (H[i] * 4 + (H[i - 1] + H[i + 1] + H[i - S] + H[i + S]) * 2 + H[i - S - 1] + H[i - S + 1] + H[i + S - 1] + H[i + S + 1]) / 16; } H = T; }
    // Verdeckungsschatten: Mulden dunkeln ab, Kuppen fangen Licht; dazu feine Poren
    { const R = Math.max(2, Math.round(S / 34)), W = blur(H, S, R), n = field(S, 1), g = this.rocky ? 0 : this.grain ?? 0.1; for (let i = 0; i < H.length; i++) { const o = i * 4; if (!A[o + 3]) continue; const ao = clamp(1 + (H[i] - W[i]) * 1.9 - 0.02, 0.42, 1.16) * (1 - g / 2 + g * n[(i * 3) % H.length]); A[o] *= ao; A[o + 1] *= ao; A[o + 2] *= ao; } }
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
/** Kasten-Weichzeichner (laufende Summe) */
function blur(H, S, R) { const T = new Float32Array(H.length), O = new Float32Array(H.length), k = 1 / (2 * R + 1); for (let y = 0; y < S; y++) { let a = 0; const r = y * S; for (let x = -R; x < S; x++) { if (x + R < S) a += H[r + x + R]; if (x - R - 1 >= 0) a -= H[r + x - R - 1]; if (x >= 0) T[r + x] = a * k; } } for (let x = 0; x < S; x++) { let a = 0; for (let y = -R; y < S; y++) { if (y + R < S) a += T[(y + R) * S + x]; if (y - R - 1 >= 0) a -= T[(y - R - 1) * S + x]; if (y >= 0) O[y * S + x] = a * k; } } return O; }
const FIELD = {};
/** Rauschfelder einmal je Größe berechnen. art 0: gratig (Fels), 1: weich (Rillen, Poren) */
function field(S, art = 0) { return (FIELD[S + '_' + art] ||= art ? smoothNoise(S, makeRng(77)) : noise2(S, makeRng(78))); }
function smoothNoise(S, rng) { const out = new Float32Array(S * S); for (const [oct, amp] of [[7, 0.7], [15, 0.3]]) { const g = Float32Array.from({ length: oct * oct }, () => rng()); for (let y = 0; y < S; y++) { const fy = (y / S) * oct, iy = fy | 0; let ty = fy - iy; ty = ty * ty * (3 - 2 * ty); const a0 = iy * oct, a1 = ((iy + 1) % oct) * oct; for (let x = 0; x < S; x++) { const fx = (x / S) * oct, ix = fx | 0; let tx = fx - ix; tx = tx * tx * (3 - 2 * tx); const i1 = (ix + 1) % oct, a = g[a0 + ix], b = g[a0 + i1], c = g[a1 + ix], d = g[a1 + i1]; out[y * S + x] += (a + (b - a) * tx + (c - a + (a - b - c + d) * tx) * ty) * amp; } } } return out; }
const SPRITE = {};
function sprite(name) { if (!SPRITE[name]) { const b = new Brush(256, hashStr(name) + 5); b.fit(); DECO[name](b); SPRITE[name] = b; } return SPRITE[name]; }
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

const ROCK = ['#18233c', '#43566c', '#86988e'], ROCKV = ['#1a1040', '#54429c', '#b0a0f0'];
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
  brain(b) { b.labyrinth(0.5, 0.98, 0.44, 0.44, K.yellow); },
  sponge(b) { for (const [x, h, w] of [[0.3, 0.5, 0.12], [0.7, 0.58, 0.13], [0.42, 0.8, 0.15], [0.57, 0.66, 0.14], [0.2, 0.3, 0.1], [0.82, 0.34, 0.1]]) { const lean = (x - 0.5) * 0.35; b.tube([[0.5 + (x - 0.5) * 0.7, 1], [x, 1 - h * 0.5], [x + lean * 0.4, 1 - h]], [w * 0.75, w], K.purple, 0.75); b.blob(x + lean * 0.4, 1 - h, w * 0.52, w * 0.26, ['#e6b0ff', '#c880f4', '#f2d4ff'], 0.85); b.blob(x + lean * 0.4, 1 - h + 0.004, w * 0.36, w * 0.16, ['#2a0a48', '#1a0630', '#12041f'], 0.2); } },
  barrel(b) { for (const x of [b.c, b.h]) { x.save(); x.beginPath(); x.rect(0, 0.36, 1, 1); x.clip(); } b.tube([[0.5, 1], [0.5, 0.75], [0.5, 0.42]], [0.42, 0.62], K.coral, 0.9); b.c.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 15; i++) { const x = 0.21 + i * 0.0415; b.line([[0.5 + (x - 0.5) * 0.7, 1], [x, 0.7], [x, 0.42]], 0.013, 'rgba(80,5,20,.4)'); b.line([[0.5 + (x - 0.5) * 0.7 + 0.012, 1], [x + 0.012, 0.7], [x + 0.012, 0.42]], 0.008, 'rgba(255,200,180,.45)'); } b.c.restore(); b.h.restore(); b.blob(0.5, 0.36, 0.315, 0.1, ['#f2524a', '#ff9a88', '#ffd8cc'], 0.9); b.blob(0.5, 0.365, 0.23, 0.066, ['#3a0812', '#280610', '#1a040a'], 0.15); },
  anemone(b) { b.tube([[0.5, 1], [0.5, 0.86], [0.5, 0.72]], [0.36, 0.42], K.coral, 0.6); for (let i = 0; i < 74; i++) { const t = b.rng(), a = -1.57 + (t - 0.5) * 3.1, l = b.rng.range(0.26, 0.5), s = b.rng.range(-0.1, 0.1), x = 0.5 + (t - 0.5) * 0.4; const e = [x + Math.cos(a) * l, 0.74 + Math.sin(a) * l * 0.95]; b.tube([[x, 0.76], [x + Math.cos(a) * l * 0.5 + s, 0.75 + Math.sin(a) * l * 0.5], e], [0.034, 0.024], ['#9c3a08', '#ff9a3c', '#ffe0a0'], b.rng.range(0.4, 0.8)); b.blob(e[0], e[1], 0.021, 0.021, ['#ff60b0', '#ffb0e0', '#fff'], 0.9); } },
  kelp(b) { for (const [x, h, s] of [[0.5, 0.98, 1], [0.36, 0.72, -1], [0.64, 0.8, 1]]) { const P = [[x, 1], [x + 0.04 * s, 1 - h * 0.35], [x - 0.04 * s, 1 - h * 0.7], [x + 0.02 * s, 1 - h]]; for (let i = 2; i < 27; i++) { const t = i / 27, p = spline(P, t), d = i % 2 ? 1 : -1, l = 0.17 * (1 - t * 0.55); const e = [p[0] + d * l, p[1] - l * 0.55], m = [p[0] + d * l * 0.5, p[1] - l * 0.12]; b.poly([p, [m[0], m[1] - 0.026], e, [m[0], m[1] + 0.022], p], i % 3 ? '#6f921c' : '#94b02a', 0.4 + (i % 5) * 0.06, true); b.line([p, [m[0], m[1] - 0.002], e], 0.004, 'rgba(230,240,140,.7)', 0.8); b.blob(p[0] + d * 0.014, p[1], 0.012, 0.014, K.kelp, 0.9); } b.tube(P, [0.022, 0.01], K.kelp, 0.8); } },
  grass(b) { for (let i = 0; i < 34; i++) { const x = b.rng.range(0.2, 0.8), h = b.rng.range(0.4, 0.95) * (1 - Math.abs(x - 0.5)), l = (x - 0.5) * 0.7 + b.rng.range(-0.12, 0.12); b.tube([[0.5 + (x - 0.5) * 0.7, 1], [x + l * 0.2, 1 - h * 0.55], [x + l * 0.6, 1 - h]], [0.026, 0.005], b.rng.chance(0.5) ? K.green : ['#0e4a34', '#2aa860', '#a0f4a0'], b.rng.range(0.3, 0.8)); } },
  leafy(b) { for (let k = 0; k < 7; k++) { const a = -1.57 + (k - 3) * 0.27, L = 0.72 - Math.abs(k - 3) * 0.08; const e = [0.5 + Math.cos(a) * L, 1 + Math.sin(a) * L]; const P = [[0.5, 1], [0.5 + Math.cos(a) * L * 0.5 + 0.02, 1 + Math.sin(a) * L * 0.55], e]; for (let i = 3; i < 18; i++) { const t = i / 18, p = spline(P, t); for (const d of [-1, 1]) { const q = a + d * 0.85, l = 0.11 * Math.sin(t * 3); b.tube([p, [p[0] + Math.cos(q) * l * 0.6, p[1] + Math.sin(q) * l * 0.6 - 0.005], [p[0] + Math.cos(q) * l, p[1] + Math.sin(q) * l]], [0.02, 0.008], K.teal, 0.5); } } b.tube(P, [0.018, 0.008], K.teal, 0.8); } },
  bush(b) { for (let i = 0; i < 150; i++) { const a = b.rng.range(-3.14, 0), r = Math.sqrt(b.rng()) * 0.4; b.blob(0.5 + Math.cos(a) * r, 0.96 + Math.sin(a) * r * 1.05, 0.05, 0.046, i > 100 ? ['#c03a90', '#f884c8', '#ffe0f4'] : K.pink, 0.45 + 0.45 * (1 - r)); } },
  rockA(b) { b.pile([[0.24, 0.92], [0.42, 0.62], [0.58, 0.55], [0.78, 0.92]], (t) => 0.3 - Math.abs(t - 0.5) * 0.1, 60, ROCK); b.stone(); },
  rockB(b) { b.pile([[0.14, 0.98], [0.34, 0.88], [0.56, 0.94], [0.72, 0.86], [0.88, 1]], () => 0.19, 60, ROCK); b.stone(); },
  rockC(b) { b.pile([[0.5, 0.98], [0.44, 0.7], [0.52, 0.42], [0.47, 0.16]], (t) => 0.23 - t * 0.12, 44, ROCK); b.stone(); },
  bluebrain(b) { b.labyrinth(0.34, 0.98, 0.3, 0.42, K.blue, 40); b.labyrinth(0.72, 1, 0.25, 0.3, K.purple, 36); },
  lettuce(b) { // Salatkoralle: überlappende gewellte Blätter
    for (let r = 0; r < 4; r++) { const n = 9 - r, q = 0.44 - r * 0.085, z = 0.42 + r * 0.13; for (let i = 0; i < n; i++) { const a = -2.95 + (i / (n - 1)) * 2.76, x = 0.5 + Math.cos(a) * q * 0.95, y = 0.97 + Math.sin(a) * q * 1.25, w = 0.085, C = r % 2 ? ['#7a2a10', '#f0843c', '#ffd49a'] : ['#6e1c4c', '#ea5c94', '#ffc0d8']; const nx = Math.cos(a), ny = Math.sin(a), P = [[0.5 + nx * q * 0.3, 0.99], [x - ny * w * 1.3, y + nx * w * 1.3 + 0.03]]; for (let k = 0; k <= 6; k++) { const u = k / 6 - 0.5, e = 0.02 * Math.sin(k * 2.4 + i); P.push([x - ny * -u * w * 2.4 + nx * (0.045 - u * u * 0.12 + e), y + nx * -u * w * 2.4 + ny * (0.045 - u * u * 0.12 + e)]); } P.push([0.5 + nx * q * 0.3, 0.99]); b.poly(P, C[1], z, true); for (let k = 1; k < 6; k++) b.line([[0.5 + nx * q * 0.45, 0.97 + ny * q * 0.5], P[k + 2]], 0.006, C[0] + '88'); b.line(P.slice(2, 9), 0.016, C[2], z + 0.12); } } },
  tubes(b) { for (const [x, h, w] of [[0.24, 0.5, 0.11], [0.76, 0.44, 0.1], [0.4, 0.82, 0.13], [0.6, 0.66, 0.12], [0.5, 0.36, 0.1]]) { const C = K.yellow, y = 1 - h; b.tube([[x + (0.5 - x) * 0.5, 1], [x, 1 - h * 0.5], [x + (x - 0.5) * 0.12, y]], [w * 0.8, w], C, 0.7); const tx = x + (x - 0.5) * 0.12; b.blob(tx, y, w * 0.54, w * 0.26, [C[1], C[2], '#fffbe0'], 0.95); b.blob(tx, y + 0.004, w * 0.38, w * 0.16, ['#241400', '#3a2204', '#5a3606'], 0.12); } },
  // Riffgruppen: Felsblöcke dicht bewachsen mit vielen Arten
  reefA(b) { b.pile([[0.18, 0.96], [0.4, 0.84], [0.56, 0.8], [0.84, 0.97]], (t) => 0.27 - Math.abs(t - 0.5) * 0.2, 60, ROCK); b.stone(); const P = [['staghorn', 0.26, 0.68, 0.4, -0.2], ['fan', 0.6, 0.52, 0.42, 0.12], ['table', 0.8, 0.78, 0.34, 0.12], ['lettuce', 0.42, 0.66, 0.26, 0], ['brain', 0.58, 0.8, 0.26, 0], ['bush', 0.2, 0.92, 0.24, -0.1], ['tubes', 0.4, 0.94, 0.26, 0], ['anemone', 0.74, 0.97, 0.26, 0.1], ['leafy', 0.9, 0.99, 0.2, 0.2], ['bluebrain', 0.55, 1, 0.2, 0]]; P.forEach((q, i) => b.stamp(q[0], q[1], q[2], q[3], q[4], i % 2 ? -1 : 1)); },
  reefB(b) { b.pile([[0.12, 1], [0.36, 0.95], [0.62, 0.92], [0.88, 1]], () => 0.17, 50, ROCK); b.stone(); const P = [['branching', 0.7, 0.78, 0.42, 0.15], ['sponge', 0.5, 0.78, 0.4, 0], ['leafy', 0.3, 0.84, 0.36, -0.2], ['tubes', 0.16, 0.95, 0.3, -0.15], ['bluebrain', 0.62, 0.92, 0.28, 0], ['lettuce', 0.84, 0.95, 0.26, 0.15], ['bush', 0.36, 0.98, 0.24, 0], ['staghorn', 0.92, 1, 0.24, 0.2], ['brain', 0.12, 1.02, 0.2, 0], ['anemone', 0.52, 1.01, 0.22, 0]]; P.forEach((q, i) => b.stamp(q[0], q[1], q[2], q[3], q[4], i % 2 ? -1 : 1)); },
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
  pillar(b) { // Riffpfeiler: Felsnadel mit bewachsenen Simsen
    b.pile([[0.52, 1], [0.46, 0.78], [0.55, 0.55], [0.47, 0.32], [0.52, 0.14]], (t) => 0.21 - t * 0.1, 90, ROCK); const L = Array.from({ length: 11 }, (_, i) => { const s = i % 2 ? 1 : -1, y = 0.2 + i * 0.074 + b.rng.range(-0.02, 0.02); return [0.5 + s * (0.1 + y * 0.11), y, s, 0.055 + b.rng() * 0.04]; }); for (const [x, y, s, r] of L) { b.boulder(x, y, r, ROCK, 0.7, 0.5); b.boulder(x + s * r * 0.9, y - 0.004, r * 0.7, ROCK, 0.62, 0.45); } b.stone(1.2);
    const T = ['table', 'staghorn', 'lettuce', 'bush', 'fan', 'branching', 'tubes', 'leafy', 'thick', 'sponge', 'brain', 'bluebrain']; for (let i = 0; i < 22; i++) b.stamp(b.rng.pick(T), 0.5 + b.rng.range(-0.12, 0.12), 0.24 + i * 0.034, b.rng.range(0.07, 0.12), b.rng.range(-0.6, 0.6), i % 2 ? 1 : -1, 0.6); L.forEach(([x, y, s, r], i) => { b.stamp(T[(i * 5) % 12], x + s * r * 0.8, y - r * 0.2, 0.13 + r * 0.9, s * 0.25, s); b.stamp(T[(i * 7 + 3) % 12], x, y - r * 0.25, 0.1 + r * 0.7, s * 0.1, -s); }); b.stamp('fan', 0.5, 0.09, 0.1, 0); b.stamp('staghorn', 0.55, 0.13, 0.12, 0.3); b.stamp('bush', 0.45, 0.14, 0.09, -0.2);
  },
  arch(b) { // Felsbogen, oben dicht bewachsen, unten hängende Ranken
    const A = [[0.17, 1.02], [0.18, 0.72], [0.22, 0.46], [0.42, 0.3], [0.6, 0.31], [0.76, 0.47], [0.82, 0.74], [0.82, 1.02]]; b.pile(A, (t) => 0.115 + 0.035 * Math.sin(t * 9) + Math.abs(t - 0.5) * 0.05, 130, ROCK); b.stone(1.2);
    for (let i = 0; i < 20; i++) { const x = b.rng.range(0.3, 0.7), y = 0.4 + Math.abs(x - 0.5) * 0.5; b.tube([[x, y - 0.02], [x + 0.008, y + 0.05], [x - 0.004, y + b.rng.range(0.08, 0.2)]], [0.013, 0.003], ['#123422', '#2f8a5a', '#8ae090'], 0.7); }
    const T = ['staghorn', 'table', 'fan', 'lettuce', 'bush', 'branching', 'leafy', 'tubes', 'thick', 'sponge', 'anemone', 'brain', 'bluebrain']; for (let i = 0; i < 26; i++) { const t = b.rng.range(0.06, 0.94), p = spline(A, t); b.stamp(b.rng.pick(T), p[0] + b.rng.range(-0.05, 0.05), p[1] + b.rng.range(-0.03, 0.08), b.rng.range(0.06, 0.11), b.rng.range(-0.7, 0.7), i % 2 ? 1 : -1, 0.6); }
    for (let i = 0; i < 21; i++) { const t = 0.2 + (i / 20) * 0.6 + b.rng.range(-0.012, 0.012), p = spline(A, t), q = spline(A, t + 0.01), a = Math.atan2(q[1] - p[1], q[0] - p[0]); b.stamp(T[(i * 5 + 1) % 13], p[0] + Math.sin(a) * 0.1, p[1] - Math.cos(a) * 0.1, b.rng.range(0.1, 0.19), a * 0.55, i % 2 ? 1 : -1); }
  },
  ribs(b) { b.tube([[0.04, 0.66], [0.25, 0.4], [0.5, 0.32], [0.75, 0.38], [0.97, 0.6]], [0.04, 0.03], K.bone, 0.8); for (let i = 0; i < 20; i++) { const t = 0.05 + i * 0.046, p = spline([[0.04, 0.66], [0.25, 0.4], [0.5, 0.32], [0.75, 0.38], [0.97, 0.6]], t); b.blob(p[0], p[1], 0.018, 0.03, K.bone, 0.95); } for (let i = 0; i < 11; i++) { const t = 0.2 + i * 0.062, p = spline([[0.04, 0.66], [0.25, 0.4], [0.5, 0.32], [0.75, 0.38], [0.97, 0.6]], t), h = 0.5 * Math.sin((i / 10) * 2.4 + 0.45); b.tube([p, [p[0] + 0.07, p[1] + h * 0.45], [p[0] + 0.045, p[1] + h], [p[0] - 0.03, p[1] + h * 1.32]], [0.03, 0.012], K.bone, 0.85); } b.poly([[0.0, 0.82], [0.02, 0.62], [0.1, 0.56], [0.2, 0.6], [0.24, 0.72], [0.2, 0.84], [0.1, 0.9]], '#c8c0a0', 0.8, true); b.blob(0.11, 0.7, 0.035, 0.04, ['#0a0a10', '#14141c', '#1c1c26'], 0.1); for (let i = 0; i < 6; i++) b.tube([[0.02 + i * 0.03, 0.85], [0.02 + i * 0.03, 0.9], [0.025 + i * 0.03, 0.94]], [0.02, 0.004], K.bone, 0.9); b.moss(120, [0, 0.3, 1, 1], ['#4a7a6a', '#2f5a6a'], 0.01); },
  crystalArch(b) { // Kristallgrotte
    const A = [[0.21, 1.02], [0.22, 0.74], [0.29, 0.52], [0.43, 0.4], [0.58, 0.41], [0.71, 0.53], [0.78, 0.75], [0.79, 1.02]]; b.pile(A, (t) => 0.1 + 0.025 * Math.sin(t * 8 + 1), 120, ROCKV); b.stone(1, ['#4a5ae0', '#c060d0']);
    const C1 = K.cryst, C2 = K.crystW, C3 = ['#1a6ab0', '#58d0ff', '#e0fbff']; for (let i = 0; i < 24; i++) { const t = 0.06 + (i / 23) * 0.88, p = spline(A, t), q = spline(A, t + 0.01), a = Math.atan2(q[1] - p[1], q[0] - p[0]) - Math.PI / 2, up = i % 4 !== 3, k = up ? 1 : -1, x = p[0] + Math.cos(a) * 0.075 * k, y = p[1] + Math.sin(a) * 0.075 * k, C = [C1, C3, C2][(i * 5) % 3]; for (let j = 0; j < 3; j++) crystal(b, x + (j - 1) * 0.02, y, a + (up ? 0 : Math.PI) + (j - 1) * 0.42, (j === 1 ? 0.17 : 0.1) * (up ? 1 : 0.7) * b.rng.range(0.8, 1.2), 0.034, C, C === C2 ? 'rgba(255,200,130,.75)' : C === C3 ? 'rgba(120,230,255,.75)' : 'rgba(150,120,255,.8)', true); }
    for (let i = 0; i < 90; i++) { const p = spline(A, b.rng()); b.blob(p[0] + b.rng.range(-0.08, 0.08), p[1] + b.rng.range(-0.06, 0.06), 0.006, 0.006, ['#5a3ac0', '#a890ff', '#fff'], 0.95); if (i % 3 === 0) b.glow(p[0], p[1], 0.02, 'rgba(180,150,255,.5)'); }
  },
  throne(b) { // versunkener Wächter-Obelisk
    const S = ['#0e1524', '#303c54', '#6a7c96']; b.rocky = true; b.poly([[0.3, 1.02], [0.33, 0.3], [0.42, 0.08], [0.5, 0.02], [0.58, 0.08], [0.67, 0.3], [0.7, 1.02]], S[1], 0.7); b.poly([[0.5, 0.02], [0.58, 0.08], [0.67, 0.3], [0.7, 1.02], [0.56, 1.02], [0.55, 0.3]], S[0], 0.5); b.poly([[0.16, 1.02], [0.2, 0.62], [0.3, 0.56], [0.31, 1.02]], S[1], 0.6); b.poly([[0.69, 1.02], [0.7, 0.56], [0.8, 0.62], [0.84, 1.02]], S[0], 0.55); b.line([[0.33, 0.3], [0.42, 0.08], [0.5, 0.02]], 0.01, '#8ea2bc', 0.9);
    b.g.strokeStyle = '#7ef0ff'; b.g.lineWidth = 0.008; const L = (P) => { b.g.beginPath(); P.forEach((p) => b.g.lineTo(...p)); b.g.stroke(); }; L([[0.44, 0.2], [0.44, 0.4], [0.4, 0.46], [0.4, 0.8]]); L([[0.48, 0.14], [0.48, 0.5], [0.52, 0.56], [0.52, 0.9]]); L([[0.37, 0.4], [0.37, 0.6]]); L([[0.24, 0.66], [0.24, 0.9]]); L([[0.76, 0.66], [0.76, 0.9]]); b.glow(0.46, 0.28, 0.05, 'rgba(180,250,255,1)'); b.g.beginPath(); b.g.arc(0.46, 0.28, 0.045, 0, 7); b.g.stroke(); b.moss(120, [0.15, 0.5, 0.85, 1], ['#2a5a5a', '#5a40a0'], 0.014);
  },
};

/** Zwischenspeicher nach dem Laden freigeben */
export function freeDeco() { for (const o of [FIELD, SPRITE]) for (const k in o) delete o[k]; }
export function bakeDeco(name, size) { const b = new Brush(size, hashStr(name) + 5); if (DECO[name] && !/^(hat|fin)_/.test(name)) b.fit(); (DECO[name] || BIG[name])(b); return b.finish(BIG[name] ? 0.8 : 1); }
export const DECO_NAMES = Object.keys(DECO);
export const BIG_NAMES = Object.keys(BIG);
