// Bühne und Enthüllung: Licht und Effekte hinter dem Schaufisch, abgestuft nach Seltenheit (k = 0 Selten … 5 Superlegendär).
import { hex, clamp } from '../core/math.js';
/** Sekunden bis zur Enthüllung je Stufe */
export const CHARGE = [0.35, 0.55, 0.9, 1.35, 1.7, 2.7];
const out = (u) => 1 - (1 - u) ** 3, mixC = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** Dauerlicht der Bühne */
export function stageLight(b, x, y, L, t, k, c, c2) {
  const p = (kind, dx, dy, s, rot, q, a, par = 0, asp = 1) => b.push(x + dx * L, y + dy * L, s * L, rot, q[0], q[1], q[2], a, kind, par, asp, t);
  p(25, 0, 0, 1.15 + k * 0.16, 0, [0.02, 0.02, 0.13], [0.3, 0.4, 0.6, 0.72, 0.8, 0.9][k], 0, 0.8); p(0, 0, 0, 0.75 + k * 0.06, 0, c, 0.16 + k * 0.02, 0, 0.8);
  if (k === 1) for (let i = 0; i < 2; i++) { const u = (t * 0.2 + i / 2) % 1; p(3, 0, 0, 0.35 + u * 0.5, 0, c, 0.22 * (1 - u) * Math.min(1, u * 5), 0.05, 0.75); }
  if (k === 2) { for (let i = 0; i < 9; i++) { const a = t * 0.4 + i * 0.698; p(0, Math.cos(a) * 0.56, Math.sin(a) * 0.36, 0.025 + 0.012 * Math.sin(t * 3 + i), 0, i % 2 ? c : c2, 0.95); } p(13, 0, 0, 0.62, t * 0.3, c, 0.28); }
  if (k === 3) { p(22, 0, 0, 1.05, 0, c, 0.42, 1); p(20, 0, 0, 0.62, t * 0.2, c2, 0.3, 24); for (let i = 0; i < 2; i++) { const u = (t * 0.16 + i / 2) % 1; p(3, 0, 0, 0.3 + u * 0.7, 0, i ? c : c2, 0.35 * (1 - u) * Math.min(1, u * 5), 0.04, 0.7); } }
  if (k === 4) { p(22, 0, 0, 1.35, 0, c, 0.42); p(20, 0, 0, 0.7, t * 0.16, c, 0.4, 48); p(20, 0, 0, 0.58, -t * 0.22, c2, 0.25, 24); for (let i = 0; i < 12; i++) { const a = t * 0.35 + i * 2.4, r = 0.45 + 0.2 * Math.sin(i * 1.7 + t * 0.5); p(2, Math.cos(a) * r, Math.sin(a) * r * 0.65, 0.04 + 0.03 * Math.abs(Math.sin(t * 2 + i)), a, i % 2 ? [1, 1, 1] : c, 0.95); } }
  if (k === 5) { const h = (o) => { const q = t * 0.5 + o; return [0.6 + 0.4 * Math.cos(q), 0.6 + 0.4 * Math.cos(q - 2.09), 0.6 + 0.4 * Math.cos(q - 4.19)]; }; p(22, 0, 0, 1.7, 0, h(0), 0.36); p(22, 0, 0, 1.4, 0, h(2), 0.26, 7); p(20, 0, 0, 0.84, t * 0.12, c, 0.34, 60); p(20, 0, 0, 0.72, -t * 0.2, h(4), 0.28, 36); for (let i = 0; i < 18; i++) { const a = -t * 0.3 + i * 2.4, r = 0.45 + ((i * 0.37 + t * 0.06) % 1) * 0.5; p(2, Math.cos(a) * r, Math.sin(a) * r * 0.75, 0.045 + 0.035 * Math.abs(Math.sin(t * 2.2 + i)), a, h(i), 1); } }
}
/** Enthüllung: vor ch lädt sich die Bühne auf (der Fisch ist nur Umriss), danach bricht das Licht hervor. */
export function reveal(S, h, x, y, L, t, dt, V) {
  const k = h.show.k, c = hex(h.show.c), c2 = hex(h.show.c2), T = (h.show.t = (h.show.t || 0) + dt), ch = CHARGE[k], b = S.bp, ps = S.ps, u = clamp(T / ch, 0, 1), e = T - ch;
  const p = (kind, dx, dy, s, rot, q, a, par = 0, asp = 1) => b.push(x + dx * L, y + dy * L, s * L, rot, q[0], q[1], q[2], a, kind, par, asp, t), hue = (q) => [0.6 + 0.4 * Math.cos(q), 0.6 + 0.4 * Math.cos(q - 2.09), 0.6 + 0.4 * Math.cos(q - 4.19)];
  if (e < 0) {
    p(25, 0, 0, 1.3, 0, [0.02, 0.02, 0.13], 0.4 + u * 0.4);
    p(0, 0, 0, 0.25 + u * 0.5, 0, c, 0.25 + u * 0.8, 0, 0.8); if (k > 1) for (let i = 0; i < 5 + k * 4; i++) { const v = (T * (0.9 + (i % 3) * 0.25) + i * 0.17) % 1, a = i * 2.4 + v * (k > 2 ? 2.5 : 0.6), r = 1.25 * (1 - v) + 0.1; p(k > 3 && i % 2 ? 21 : 0, Math.cos(a) * r, Math.sin(a) * r * 0.8, 0.045 * (1 - v * 0.6), a, k > 4 ? hue(i + T * 2) : i % 2 ? c : c2, Math.min(1, v * 4), 1); }
    if (k === 3) p(13, 0, 0, 0.95 - u * 0.4, -T * 3, c2, 0.75 * u); if (k > 3) { p(22, 0, 0, 0.5 + u * (k > 4 ? 2 : 1.3), 0, k > 4 ? hue(T * 3) : c, u * 1.4); p(20, 0, 0, 1.1 - u * 0.5, T * 1.6 * u, c, u * 0.8, 48); } if (k > 4) { p(20, 0, 0, 1.45 - u * 0.75, -T * 1.2, hue(T), u * 0.8, 24); p(23, 0, 0, 1.3 - u * 0.4, 0, c2, u * 0.9); }
  } else {
    if (!h.show.hit) { h.show.hit = 1; S.fx.flash = [0.12, 0.2, 0.4, 0.6, 0.9, 1.3][k]; if (S.shakeOn && !S.calm && k > 2) S.cam.sh = [0, 0, 0, 8, 14, 24][k]; const N = [12, 18, 26, 32, 40, 56][k]; ps.burst(x, y, N, c, L * (1.8 + k * 0.5), L * 0.055, { life: 0.9 + k * 0.14 }); if (k > 1) ps.burst(x, y, N >> 1, c2, L * (1.5 + k * 0.5), L * 0.05, { life: 1 + k * 0.14 }); ps.bubbles(x, y, 10 + k * 3, L * 0.35, [V.h * 0.004, V.h * 0.016], L * 0.9); for (let i = 0; i <= Math.min(3, k); i++) ps.ring(x, y, L * 0.1, L * (1.4 + i * 0.8), i % 2 ? c2 : c, 0.6 + i * 0.18, 0.022); if (k > 2) for (let i = 0; i < 14 + k * 4; i++) { const a = i * 0.449; ps.add({ k: 21, x, y, vx: Math.cos(a) * L * (1 + (i % 3) * 0.5), vy: Math.sin(a) * L * (1 + (i % 3) * 0.5), s: L * 0.05, life: 1.5, c: k > 4 ? hue(i) : i % 2 ? c : c2, p: k === 3 ? 0 : 1, vr: 3, rot: a, dr: 1.6 }); } }
    const f = Math.max(0, 1 - e / (0.9 + k * 0.25)); if (k > 2) p(22, 0, 0, 1 + out(1 - f) * (0.7 + k * 0.25), 0, k > 4 ? hue(T * 2) : c, f * 1.3); p(0, 0, 0, 0.9 + k * 0.1, 0, c, f * f * 0.6);
  }
  return e < 0 ? { dark: 1 - 0.12 * u, pop: 0.72 + 0.12 * u + (k > 2 ? Math.sin(T * 40) * 0.012 * u : 0) } : { dark: 0, pop: 1 + Math.exp(-e * 5) * Math.sin(e * 14) * 0.18, lit: Math.max(0, 1 - e * 2), mix: mixC };
}
