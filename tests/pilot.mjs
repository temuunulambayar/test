// Gemeinsame Test-Helfer: Autopilot + Rundenläufer.
import assert from 'node:assert/strict';
import { World, TICK, canEat } from '../src/sim/world.js';

export const player = { species: 'clown', skin: 0, hat: 'none', fin: 'none', trail: 'none', aura: 'none' };
/** Einfacher Autopilot: flieht vor Größeren, jagt Kleinere, wandert nach rechts. */
export function pilot(w, p) {
  let gx = 0, gy = 0, best = 0, boost = false; const use = [];
  for (const f of w.fish) { if (f === p) continue; const dx = f.x - p.x, dy = f.y - p.y, d = Math.hypot(dx, dy) || 1; if (f.kind === 'boss') { const o = f.stun > 0 ? 1 : -1; if (o > 0 || d < 700) { gx += (dx / d) * 5 * o; gy += (dy / d) * 5 * o; } continue; } if ((canEat(f, p) || f.sp.neutral === 'jelly') && d < 500 + f.L) { const k = ((500 + f.L - d) / 260) ** 2; gx -= (dx / d) * k; gy -= (dy / d) * k; if (d < 160 + f.L * 0.6) { boost = true; use.push('dash', 'shield'); } } else if (canEat(p, f)) { const s = f.S / (d + 120); if (s > best) { best = s; p._t = f; } } }
  if (p._t && !p._t.dead && best) { const dx = p._t.x - p.x, dy = p._t.y - p.y, d = Math.hypot(dx, dy); gx += dx / d; gy += dy / d; }
  const nz = w.zones[w.zoneIdx(p.x) + 1]; if (nz && p.S > w.zoneAt(p.x).size[1] * 0.6 && p.stage >= nz.stage) gx += 1.4;
  if (p.y > w.floorAt(p.x) - 200) gy -= 1; if (p.y < 250) gy += 1;
  w.setInput(p.id, { x: gx, y: gy, boost, use });
}
export function run(opts, secs, pre) {
  const w = new World({ seed: 7, ...opts }), p = w.addPlayer(player); pre?.(w, p); const seen = {};
  for (let i = 0; i < secs / TICK && !w.over; i++) { pilot(w, p); w.step(TICK); for (const e of w.events) seen[e.t] = (seen[e.t] || 0) + 1; w.events.length = 0; }
  return { w, p, seen };
}
export const finite = (w) => { for (const f of w.fish) for (const k of ['x', 'y', 'vx', 'vy', 'ang', 'S', 'L', 'hp']) assert.ok(Number.isFinite(f[k]), `${f.sp.id}.${k}`); };

