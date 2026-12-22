// Gegner-KI: Persönlichkeiten + Kontext-Steuerung.
// Jede Entscheidung bewertet Beute, Bedrohungen, Schwarm, Revier und Umgebung; danach wird aus 16 Richtungen
// diejenige gewählt, die dem Ziel am nächsten kommt, ohne in Gefahr, Boden oder Ringgrenze zu führen.
import { clamp, hypot, angDiff, TAU } from '../core/math.js';
import { canEat, eff, ratioFor } from './rules.js';

// see: Sichtweite · fear: Fluchtneigung · hunger: Jagdtrieb · stamina: Verfolgungsdauer · fight: greift auch Ebenbürtige an
export const PERSONA = {
  aggressive: { see: 1.25, fear: 0.7, hunger: 1.5, stamina: 9, fight: 0.9, de: 'Aggressiver Jäger' },
  timid: { see: 1.15, fear: 1.6, hunger: 0.55, stamina: 3, fight: 0, de: 'Überlebenskünstler' },
  nimble: { see: 1, fear: 1.1, hunger: 1, stamina: 5, fight: 0.1, zig: 1, de: 'Wendiger Flitzer' },
  territorial: { see: 1, fear: 0.6, hunger: 0.8, stamina: 6, fight: 0.8, home: 750, de: 'Revierverteidiger' },
  opportunist: { see: 1.35, fear: 1.15, hunger: 1.1, stamina: 5, fight: 0.25, vulture: 1, de: 'Opportunist' },
  ambush: { see: 0.95, fear: 0.8, hunger: 1.2, stamina: 2.4, fight: 0.4, lurk: 1, home: 500, de: 'Lauerjäger' },
  school: { see: 1, fear: 1.3, hunger: 0.35, stamina: 2, fight: 0, school: 1, de: 'Schwarmfisch' },
  gentle: { see: 0.6, fear: 0.2, hunger: 0, stamina: 0, fight: 0, de: 'Sanfter Riese' },
  drift: { see: 0.3, fear: 0, hunger: 0, stamina: 0, fight: 0, de: 'Treiber' },
};
const DIRS = Array.from({ length: 16 }, (_, i) => [Math.cos((i / 16) * TAU), Math.sin((i / 16) * TAU)]);

export function boost(f) { return f.ai.boost; }

function visible(f, o, d) {
  if (o.act.invis) return d < f.L * 0.35;
  return o.perk !== 'stealth' || d < (420 + f.L * 1.8) * 0.65;
}

export function think(w, f) {
  const a = f.ai, P = PERSONA[f.persona] || PERSONA.timid, r = w.rng, F = w.fish;
  a.boost = false;
  if (f.persona === 'drift') { if (r.chance(0.05) || !a.init) { a.init = 1; const q = r() * TAU; a.gx = Math.cos(q); a.gy = Math.sin(q) * 0.7; } a.thr = 0.6 + 0.4 * Math.sin(w.t * 1.5 + f.id); const fl = w.floorAt(f.x); if (f.y > fl - 500) a.gy = -0.5; if (f.y < 500) a.gy = 0.5; return; }

  const V = (420 + f.L * 1.8) * P.see;
  const danger = new Float32Array(16), interest = new Float32Array(16);
  const add = (arr, dx, dy, v, sharp = 1) => { for (let i = 0; i < 16; i++) { const c = DIRS[i][0] * dx + DIRS[i][1] * dy; if (c > 0) arr[i] += v * c ** sharp; } };

  // 1) Wahrnehmung
  let fear = 0, near = 1e9, best = null, bs = 0, sx = 0, sy = 0, ax = 0, ay = 0, cx = 0, cy = 0, sn = 0;
  const mine = eff(f), hurt = 1 - f.hp / f.maxHp;
  for (const o of F) {
    if (o === f || o.dead) continue;
    const dx = o.x - f.x, dy = o.y - f.y; if (Math.abs(dx) > V + o.L || Math.abs(dy) > V + o.L) continue;
    const d = Math.max(1, hypot(dx, dy) - (f.L + o.L) * 0.28); if (d > V) continue;
    const ux = dx / (d + 1), uy = dy / (d + 1);
    if (P.school && o.school === f.school && f.school) { sn++; cx += o.x; cy += o.y; ax += o.vx; ay += o.vy; if (d < f.L * 0.7) { sx -= ux * (1 - d / (f.L * 0.7)); sy -= uy * (1 - d / (f.L * 0.7)); } continue; }
    const jelly = o.sp.id === 'jelly' && f.S < o.S * 1.6;
    if (o.kind === 'boss' || canEat(o, f) || jelly) {
      const vis = visible(f, o, d); if (!vis) continue;
      const closing = (o.vx * -ux + o.vy * -uy) / 300, k = (1 - d / V) ** 2 * (jelly ? 0.6 : 1) * (o.ai?.target === f || o.kind === 'player' ? 1.8 : 1) * (1 + clamp(closing, 0, 1));
      fear += k; near = Math.min(near, d); add(danger, ux, uy, k * 2.2, jelly ? 3 : 1); if (d < (o.L + f.L) * 0.9) add(danger, ux, uy, 3);
      continue;
    }
    // Große halten zu jungen Spielern von sich aus Abstand
    if (o.kind === 'player' && a.target !== o && o.d.avoid > 0.05 && f.S > o.S * 1.15 && d < 520 + f.L) add(danger, ux, uy, o.d.avoid * (1 - d / (560 + f.L)) * 2);
    // Beute bewerten
    if (P.hunger <= 0 || o.inv > 1 || (a.ban > w.t && a.banId === o.id) || !visible(f, o, d)) continue;
    const ratio = mine / eff(o), fight = P.fight * (1 - hurt) * (o.kind === 'npc' ? 0.35 : 1);
    if (ratio < ratioFor(f, o) && !(ratio > 0.92 - fight * 0.12 && fight > 0.3 && (o.kind !== 'player' || (o.stage >= 3 && ratio > 1)))) continue;
    if (o.sp.neutral) continue;
    if (o.kind === 'player' && a.target !== o && (w.t < o.restT || d > V * o.d.see || w.chasers(o) >= o.d.hunters)) continue; // Jagd auf Spieler: begrenzt, mit Pausen, nie quer über die Karte
    let s = (w.gainFor(f.S, o.S) + 0.3) / (d + 90 + f.L * 0.4) * P.hunger;
    if (P.vulture) s *= 1 + (o.hp < o.maxHp * 0.6 ? 1.6 : 0) + (o.stun > 0 || o.slow > 0 ? 1.2 : 0) + (o.hitT < 2 ? 0.8 : 0);
    if (P.home && hypot(o.x - f.homeX, o.y - f.homeY) > P.home * 1.7 && o !== a.target) s *= 0.15; else if (P.home && !P.lurk) s *= 1.5;
    if (o.kind === 'player') s *= 1.3; if (o === a.target) s *= 1.5; // Zielstrebigkeit
    if (P.lurk && d > V * 0.6 && o !== a.target) continue;
    if (o.act.shield) s *= 0.2;
    if (s > bs) { bs = s; best = [o, dx, dy, d]; }
  }
  // Rache: wer angegriffen wurde und mithalten kann, dreht um
  if (a.attacker && w.t - a.attT < 3 && !a.attacker.dead && P.fight > 0.3 && mine > eff(a.attacker) * 0.85 && !best) { const o = a.attacker, dx = o.x - f.x, dy = o.y - f.y; best = [o, dx, dy, hypot(dx, dy)]; bs = 1; }

  const scared = fear * P.fear * (1 + hurt * 0.8) > (best && a.state === 'hunt' ? 0.42 : 0.16);
  const rival = f.kind === 'rival';

  // 2) Zustand
  if (scared) {
    a.state = 'flee'; a.target = null; a.thr = 1; a.boost = near < 130 + f.L * 1.6;
    for (let i = 0; i < 16; i++) interest[i] += 0.55; if (P.zig) { const s = Math.sin(w.t * 6 + f.id) > 0 ? 1 : -1; add(interest, -Math.sin(f.ang) * s, Math.cos(f.ang) * s, 0.7); }
    if (rival && near < 90 + f.L * 0.6) { if (!w.use(f, 'dash') && r.chance(0.08)) w.use(f, 'shield'); }
  } else if (best) {
    const [o, dx, dy, d] = best; if (a.target !== o) { a.target = o; a.hunt = w.t; } a.state = 'hunt';
    const pl = o.kind === 'player' ? o.d : null;
    if (w.t - a.hunt > P.stamina * (pl ? pl.stam : 1)) { a.ban = w.t + (pl ? pl.rest : 3.5); if (pl) o.restT = w.t + pl.rest * 0.6; a.banId = o.id; a.target = null; } else {
      const lead = clamp(d / (w.speedOf(f) + 60), 0, 0.8), tx = dx + (o.vx || 0) * lead, ty = dy + (o.vy || 0) * lead, q = hypot(tx, ty) || 1; // vorhalten
      add(interest, tx / q, ty / q, 2.2, 2); a.thr = P.lurk && d > V * 0.5 ? 0.35 : 1; a.boost = d < 200 + f.L * 1.5 && f.energy > 0.35 && (pl ? o.stage >= 2 : P.hunger > 0.9);
      if ((!pl || o.stage >= 2) && P.lurk && d < f.L * 1.3 + 160 && Math.abs(angDiff(f.ang, Math.atan2(ty, tx))) < 0.4) w.use(f, 'dash');
      if (rival && (!pl || o.stage >= 2) && d < 140 + f.L * 0.7 && r.chance(0.25)) w.use(f, 'dash');
    }
  } else {
    a.state = 'wander'; a.target = null;
    if (rival || (f.kind === 'npc' && P.vulture)) { // Futterperlen, Münzen und Truhen einsammeln
      let bi = null, bd = V; for (const it of w.items) if (!it.open) { const d = hypot(it.x - f.x, it.y - f.y) * (it.k === 'chest' ? 0.5 : 1); if (d < bd) { bd = d; bi = it; } }
      if (bi && rival) { const d = hypot(bi.x - f.x, bi.y - f.y) || 1; add(interest, (bi.x - f.x) / d, (bi.y - f.y) / d, 1.6, 2); a.thr = 0.85; a.state = 'gather'; }
    }
    if (a.state === 'wander') {
      const lead = f.schoolLead || f;
      if (w.t > (a.wt || 0) || hypot(a.wx - f.x, a.wy - f.y) < 140) { a.wt = w.t + r.range(3, 8); pickWander(w, f, P); }
      let tx = a.wx - f.x, ty = a.wy - f.y;
      if (P.school && sn) { tx = lead.dead ? tx : lead.ai.wx - f.x; ty = lead.dead ? ty : lead.ai.wy - f.y; }
      const q = hypot(tx, ty) || 1; add(interest, tx / q, ty / q, 1); a.thr = P.lurk ? (q < 200 ? 0.12 : 0.5) : P.school ? 0.62 : 0.5;
    }
  }
  if (sn && P.school) { cx = cx / sn - f.x; cy = cy / sn - f.y; const q = hypot(cx, cy) || 1, m = hypot(ax, ay) || 1, k = scared ? 0.35 : 1; add(interest, cx / q, cy / q, clamp(q / (f.L * 4), 0, 1.2) * k); add(interest, ax / m, ay / m, 1.1 * k); const sm = hypot(sx, sy); if (sm > 0.01) add(interest, sx / sm, sy / sm, Math.min(1.6, sm * 1.8)); }

  // 3) Umgebung
  const look = 170 + f.L * 0.8, fl = w.floorAt(f.x + Math.cos(f.ang) * look * 0.6), hb = f.L * f.sp.h * 0.5;
  if (f.y > fl - look - hb) add(danger, 0, 1, 3 * (1 - (fl - f.y - hb) / look)); if (f.y < 150 + look) add(danger, 0, -1, 2.5 * (1 - (f.y - 100) / (look + 50)));
  let x0 = 0, x1 = w.W; if (w.cfg.gates) { const z = w.zoneAt(f.x); if (f.kind === 'npc') { x0 = z.x0; x1 = z.x1; } else if (f.stage < (w.zones[w.zoneIdx(f.x) + 1]?.stage ?? 0)) x1 = z.x1; }
  if (f.x < x0 + look) add(danger, -1, 0, 3 * (1 - (f.x - x0) / look)); if (f.x > x1 - look) add(danger, 1, 0, 3 * (1 - (x1 - f.x) / look));
  if (w.ring) { const dx = f.x - w.ring.x, dy = f.y - w.ring.y, d = hypot(dx, dy) || 1, m = w.ring.r - 260 - f.L * 0.5; if (d > m) { const k = 3.5 * clamp((d - m) / 260, 0, 1.6); add(danger, dx / d, dy / d, k); add(interest, -dx / d, -dy / d, k); a.thr = 1; } }
  for (const h of w.hazards) if (h.r && h.k !== 'ring') { const dx = h.x - f.x, dy = h.y - f.y, d = hypot(dx, dy) || 1; if (d < h.r + f.L) add(danger, dx / d, dy / d, 2); }

  // 4) Beste Richtung
  let bi = 0, bv = -1e9; const cA = Math.cos(f.ang), sA = Math.sin(f.ang);
  for (let i = 0; i < 16; i++) { const v = interest[i] - danger[i] * 1.15 + (DIRS[i][0] * cA + DIRS[i][1] * sA) * 0.16 - Math.abs(DIRS[i][1]) * (scared ? 0 : 0.12); if (v > bv) { bv = v; bi = i; } }
  const l = (bi + 15) % 16, n = (bi + 1) % 16, wl = Math.max(0, interest[l] - danger[l]), wn = Math.max(0, interest[n] - danger[n]), wc = Math.max(0.2, interest[bi] - danger[bi]);
  const gx = DIRS[bi][0] * wc + DIRS[l][0] * wl * 0.6 + DIRS[n][0] * wn * 0.6, gy = DIRS[bi][1] * wc + DIRS[l][1] * wl * 0.6 + DIRS[n][1] * wn * 0.6, q = hypot(gx, gy) || 1;
  a.gx = gx / q; a.gy = gy / q;
}

function pickWander(w, f, P) {
  const a = f.ai, r = w.rng, z = w.zoneAt(f.x);
  if (P.home) { const q = r() * TAU, d = r() * P.home; a.wx = f.homeX + Math.cos(q) * d; a.wy = f.homeY + Math.sin(q) * d * 0.5; } else {
    let dir = f.vx >= 0 ? 1 : -1; if (r.chance(0.3)) dir *= -1; a.wx = f.x + dir * r.range(400, 1300); a.wy = f.y + r.range(-420, 420);
    if (f.kind === 'rival') { const nx = w.zones[w.zoneIdx(f.x) + 1]; if (nx && f.stage >= Math.max(1, nx.stage) && f.S > z.size[1] * 0.7) a.wx = f.x + 1500; }
  }
  a.wx = clamp(a.wx, z.x0 + 200, f.kind === 'rival' ? w.W - 200 : z.x1 - 200); a.wy = clamp(a.wy, 350, w.floorAt(a.wx) - 180 - f.L * 0.3);
}
