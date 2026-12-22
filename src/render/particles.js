// CPU-Partikelsystem; gezeichnet wird alles mit einem einzigen Instanz-Batch (Formen siehe PART_FS).
import { TAU, hex, lerp } from '../core/math.js';
export const P = { glow: 0, bubble: 1, spark: 2, ring: 3, ink: 4, coin: 5, chunk: 6, circle: 7, shield: 8, line: 9, gate: 10, orb: 11, bolt: 12, vortex: 13, streak: 14, leaf: 15 };
const R = (a, b) => a + Math.random() * (b - a);

export class Particles {
  constructor(max = 900) { this.max = max; this.a = []; }
  add(o) { if (this.calm && Math.random() < 0.6) return; if (this.a.length >= this.max) this.a.splice(0, 20); this.a.push({ k: 0, x: 0, y: 0, vx: 0, vy: 0, life: 1, s: 10, g: 0, rot: 0, vr: 0, c: [1, 1, 1], al: 1, p: 0, dr: 1.5, up: 0, t: 0, asp: 1, back: false, ...o }); }
  update(dt) {
    for (let i = this.a.length - 1; i >= 0; i--) {
      const p = this.a[i]; p.t += dt; if (p.t >= p.life) { this.a[i] = this.a[this.a.length - 1]; this.a.pop(); continue; }
      const d = Math.exp(-dt * p.dr); p.vx *= d; p.vy = p.vy * d - p.up * dt; p.x += p.vx * dt + (p.k === 1 ? Math.sin(p.t * 5 + p.rot * 9) * 12 * dt : 0); p.y += p.vy * dt; p.s += p.g * dt; p.rot += p.vr * dt;
      if (p.to) { const k = Math.min(1, dt * 9); p.x = lerp(p.x, p.to.x, k); p.y = lerp(p.y, p.to.y, k); }
    }
  }
  draw(b, back) { for (const p of this.a) { if (p.back !== back) continue; const u = p.t / p.life, a = p.al * Math.min(1, u * 12) * (p.k === 1 ? (u > 0.85 ? (1 - u) / 0.15 : 1) : 1 - u * u); b.push(p.x, p.y, Math.max(0.1, p.s), p.k === 1 ? 0 : p.rot, p.c[0], p.c[1], p.c[2], a, p.k, p.p, p.asp, p.t); } }

  bubbles(x, y, n, spread = 20, size = [2, 7], v = 60) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, q = Math.random() * v; this.add({ k: 1, x: x + R(-spread, spread), y: y + R(-spread, spread), vx: Math.cos(a) * q, vy: Math.sin(a) * q, s: R(size[0], size[1]), life: R(0.9, 2.6), up: R(60, 150), c: [0.8, 0.97, 1], dr: 1.6, rot: Math.random() }); } }
  burst(x, y, n, col, v, s, o = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, q = v * R(0.25, 1); this.add({ k: 2, x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, s: s * R(0.5, 1.2), life: R(0.35, 0.9), c: col, dr: 2.6, rot: R(0, 3), vr: R(-4, 4), ...o }); } }
  ring(x, y, s, g, col, life = 0.5, w = 0.18) { this.add({ k: 3, x, y, s, g, life, c: col, p: w, dr: 0 }); }
}

/** Schwimmspuren (Kosmetik) – pro Frame aufgerufen; q = Emissionsmenge */
export function emitTrail(ps, id, x, y, L, ang, t, q) {
  const w = L * 0.09, bx = -Math.cos(ang), by = -Math.sin(ang);
  const n = q > Math.random() ? 1 : 0; if (!n) return;
  const j = () => R(-w, w), B = { x: x + j(), y: y + j(), vx: bx * L * 0.25, vy: by * L * 0.25, back: true };
  if (id === 'none') { if (Math.random() < 0.35) ps.bubbles(x, y, 1, w, [L * 0.008 + 1.5, L * 0.022 + 2.5], 20); }
  else if (id === 'spark') { ps.add({ ...B, k: 2, s: L * R(0.06, 0.15), life: 1.1, c: Math.random() < 0.5 ? [1, 0.9, 0.5] : [0.6, 0.9, 1], vr: 2 }); }
  else if (id === 'ink') ps.add({ ...B, k: 4, s: L * 0.1, g: L * 0.18, life: 1.3, c: [0.16, 0.07, 0.36], al: 0.75, p: Math.random(), rot: R(0, 6) });
  else if (id === 'fire') { ps.add({ ...B, k: 4, s: L * 0.09, g: L * 0.05, life: 0.65, c: [1, R(0.25, 0.7), 0.08], al: 0.85, p: Math.random(), up: 60 }); ps.add({ ...B, k: 0, s: L * 0.16, life: 0.5, c: [1, 0.35, 0.05], al: 0.6 }); }
  else if (id === 'ice') { ps.add({ ...B, k: 2, s: L * R(0.08, 0.16), life: 1.2, c: [0.7, 0.95, 1], vr: 1 }); ps.add({ ...B, k: 0, s: L * 0.15, g: L * 0.06, life: 0.9, c: [0.3, 0.7, 1], al: 0.28 }); }
  else if (id === 'rainbow') for (let i = 0; i < 6; i++) { const o = (i - 2.5) * w * 0.6; ps.add({ x: x - by * o, y: y + bx * o, vx: 0, vy: 0, back: true, k: 0, s: L * 0.05, life: 0.9, c: [[1, 0.2, 0.25], [1, 0.6, 0.1], [1, 0.95, 0.2], [0.2, 1, 0.4], [0.2, 0.6, 1], [0.75, 0.3, 1]][i], al: 0.75, dr: 5 }); }
  else if (id === 'void') { ps.add({ ...B, k: 4, s: L * 0.12, g: -L * 0.05, life: 1, c: [0.02, 0, 0.06], al: 0.9, p: Math.random(), rot: R(0, 6) }); ps.add({ ...B, k: 2, s: L * 0.1, life: 0.8, c: [0.8, 0.2, 1] }); }
}
export function drawAura(b, id, x, y, L, t) {
  const C = { glow: [0.4, 0.85, 1], gold: [1, 0.72, 0.15], orbit: [0.8, 0.95, 1], storm: [0.4, 0.5, 1], cosmic: [0.75, 0.3, 1] }[id]; if (!C) return;
  b.push(x, y, L * (0.62 + 0.03 * Math.sin(t * 2.5)), 0, ...C, id === 'glow' ? 0.4 : 0.34, 0, 0, 0.8, t);
  if (id === 'gold') for (let i = 0; i < 7; i++) { const a = t * 0.8 + (i / 7) * TAU, r = L * (0.42 + 0.08 * Math.sin(t * 2 + i * 2)); b.push(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.75, L * 0.06, t + i, 1, 0.85, 0.4, 0.9, 2, 0, 1, t); }
  if (id === 'orbit') for (let i = 0; i < 6; i++) { const a = t * 1.6 + (i / 6) * TAU; b.push(x + Math.cos(a) * L * 0.55, y + Math.sin(a) * L * 0.24, L * 0.045 * (1 + 0.3 * Math.sin(a)), 0, 0.85, 0.95, 1, 1, 11, 0, 1, t); }
  if (id === 'storm') { for (let i = 0; i < 5; i++) { const a = Math.floor(t * 9 + i * 1.7) * 2.4 + i, r = L * 0.45; b.push(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.7, L * 0.13, a, 0.65, 0.8, 1, 0.9, 2, 0, 1, t); } b.push(x, y, L * 0.56, t, 0.4, 0.55, 1, 0.5, 13, 0, 1, t); }
  if (id === 'cosmic') { b.push(x, y, L * 0.6, t * 0.7, 0.75, 0.3, 1, 0.6, 13, 0, 1, t); for (let i = 0; i < 9; i++) { const a = -t * 0.9 + (i / 9) * TAU, r = L * (0.35 + 0.22 * ((i * 0.37 + t * 0.1) % 1)); b.push(x + Math.cos(a) * r, y + Math.sin(a) * r, L * 0.055, a, i % 2 ? 0.4 : 1, 0.6, 1, 0.95, 2, 0, 1, t); } }
}
export { hex };
