// Dynamisches Spawning: hält die Umgebung jedes Spielers belebt und passend zu Größe, Gebiet und Schwierigkeit.
import { clamp, hypot, TAU } from '../core/math.js';
import { RARES } from '../data/rares.js';
import { SPECIES, stageOf, formAt, PLAYABLE } from '../data/species.js';

const NAMES = ['Alphanite', 'Koralline', 'Blubb3r', 'SirBeißalot', 'Nemesis', 'TiefseeTom', 'Finja', 'Kraken42', 'Wellenreiter', 'MobyDuck', 'Haiko', 'Lagune', 'Ultrawatch', 'Seebär', 'Pearl', 'Nautilus', 'Zahnfee', 'Dragonblaze', 'Strudel', 'Poseidina', 'Gischt', 'Crossstar', 'Kaliber', 'Sushi?NEIN', 'Evernite', 'Flossibär', 'Salzig', 'Ozeanus', 'Triton', 'Barrakuta', 'Fangzahn', 'Nixe99', 'Schnapp', 'Atoll', 'Malstrom', 'Käpt’n Iglu', 'Quallentin', 'Lotse', 'Riffraff', 'Anchovis'];
export const viewOf = (S, L) => 640 + 2.5 * L;

function place(w, p, r0, r1) {
  const z = w.zoneAt(p.x), r = w.rng;
  for (let i = 0; i < 16; i++) {
    const a = r() * TAU, d = r.range(r0, r1), x = p.x + Math.cos(a) * d * (w.wide || 1), y = r1 > 2600 && Math.abs(Math.cos(a)) * d > r0 * 0.6 ? r.range(260, 3900) : p.y + Math.sin(a) * d * 0.72;
    if (x < z.x0 + 120 || x > z.x1 - 120 || y < 200 || y > w.floorAt(x) - 90) continue;
    if (w.ring && hypot(x - w.ring.x, y - w.ring.y) > w.ring.r - 80) continue;
    return [x, y];
  }
  return null;
}

function spawnNpc(w, p, near = false) {
  const r = w.rng, z = w.zoneAt(p.x), c = w.cfg, V = viewOf(p.S, p.L);
  const pos = place(w, p, near ? V * 0.45 : V * 1.05, V * 1.75); if (!pos) return 0;
  const thr = c.noThreat ? 0.05 : c.threat ?? p.d.threat, u = r();
  let S = u < thr ? p.S * r.range(...p.d.big) : u < thr + 0.15 ? p.S * r.range(0.86, 1.14) : p.S * (0.14 + 0.72 * r() ** 0.8);
  if (near && S > p.S * 0.9) S = p.S * r.range(0.3, 0.8);
  S = clamp(S, z.size[0], Math.max(z.size[1], c.zone !== undefined ? p.S * 2 : 0));
  let list = Object.keys(z.fish).filter((k) => !c.only || c.only.includes(k));
  const fit = list.filter((k) => S >= SPECIES[k].range[0] * 0.8 && S <= SPECIES[k].range[1] * 1.1);
  if (fit.length) list = fit; else list = [list.sort((a, b) => Math.min(Math.abs(SPECIES[a].range[0] - S), Math.abs(SPECIES[a].range[1] - S)) - Math.min(Math.abs(SPECIES[b].range[0] - S), Math.abs(SPECIES[b].range[1] - S)))[0]];
  if (c.jelly && r.chance(0.5)) { list = ['jelly']; S = r.range(26, 60); }
  if (c.sharks && r.chance(0.16)) { list = ['reefshark', 'hammerhead']; S = p.S * r.range(0.7, 1.25); }
  const id = r.weighted(list, (k) => z.fish[k] || 1), sp = SPECIES[id]; S = clamp(S, sp.range[0] * 0.7, sp.range[1] * 1.15);
  const persona = r.pick(sp.ai), a = r() * TAU, base = { sp: id, persona, ang: a };
  if (persona === 'ambush') pos[1] = w.floorAt(pos[0]) - 120 - r() * 160;
  if (persona === 'school') { const n = r.int(4, 8), school = 's' + w.t + r(); let lead = null; for (let i = 0; i < n; i++) { const f = w.make({ ...base, S: S * r.range(0.85, 1.1), x: pos[0] + r.range(-90, 90), y: pos[1] + r.range(-60, 60), school, schoolLead: lead }); lead ||= f; } return n; }
  w.make({ ...base, S, x: pos[0], y: pos[1] }); return 1;
}

export function spawnRival(w, p, first = false) {
  const r = w.rng, V = viewOf(p.S, p.L), pos = place(w, p, V * (first ? 0.9 : 1.3), V * 2.8) || [w.W / 2, 1500];
  const used = new Set(w.fish.map((f) => f.name)), names = NAMES.filter((n) => !used.has(n));
  const S = w.ring ? w.cfg.start * r.range(0.75, 1.3) : clamp(p.S * r.range(p.d.rival[0], first ? Math.min(1.1, p.d.rival[1]) : p.d.rival[1]), 3, 1400);
  const start = r.pick(PLAYABLE.filter((k) => SPECIES[k].tier <= Math.max(2, stageOf(S) + 2)));
  return w.make({ kind: 'rival', name: r.pick(names), sp: formAt(start, stageOf(S)), startSp: start, S, x: pos[0], y: pos[1], ang: r() * TAU, inv: first ? 0 : 1, persona: r.pick(['aggressive', 'aggressive', 'timid', 'nimble', 'opportunist', 'opportunist', 'territorial']), ...w.fashion() });
}

export function populate(w, p) {
  let n = 0, i = 0; while (n < w.cfg.npc * 0.7 && i++ < 200) n += spawnNpc(w, p, true);
  if (w.ring) for (let k = 0; k < w.cfg.rivals; k++) { const f = spawnRival(w, p, true), a = (k / w.cfg.rivals) * TAU; f.x = w.ring.x + Math.cos(a) * 1500; f.y = w.ring.y + Math.sin(a) * 1250; } else for (let k = 0; k < w.cfg.rivals; k++) spawnRival(w, p, true);
  for (let k = 0; k < 24; k++) orb(w, p, 0.1);
  for (let k = 0; k < (w.cfg.chests || 3); k++) chest(w, p);
}
function orb(w, p, k0 = 0.9) { const V = viewOf(p.S, p.L), q = place(w, p, V * k0, V * 1.5); if (q) w.addItem('orb', q[0], q[1], { hue: w.rng.int(0, 3), life: 60 }); }
/** Kleine Schatzkästchen liegen halb versteckt zwischen den Korallen. */
function stash(w, p) { const z = w.zoneAt(p.x), r = w.rng, x = clamp(p.x + (r.chance(0.5) ? 1 : -1) * r.range(900, 2400), z.x0 + 200, z.x1 - 200); w.addItem('chest', x, w.floorAt(x) + 34, { small: true, v: r.int(9, 16) * (w.zoneIdx(p.x) + 1) }); }
function chest(w, p) { const z = w.zoneAt(p.x), zi = w.zoneIdx(p.x), r = w.rng, x = clamp(p.x + (r.chance(0.5) ? 1 : -1) * r.range(700, 2600), z.x0 + 200, z.x1 - 200); w.addItem('chest', x, w.floorAt(x) + 14, { v: r.int(22, 40) * (zi + 1 + (w.cfg.zone || 0)) * 0.8 }); }

export function stepSpawner(w, dt) {
  w.spawnT -= dt; if (w.spawnT > 0) return; w.spawnT = 0.2;
  const r = w.rng, c = w.cfg;
  for (const p of w.players) {
    if (p.dead) continue; const V = viewOf(p.S, p.L), R = V * 2.3; let npc = 0, riv = 0, chests = 0, small = 0, orbs = 0, coins = 0;
    for (const f of w.fish) { const d = hypot(f.x - p.x, f.y - p.y);
      if (f.kind === 'npc') { if (d > R || (d > V * 1.2 && f.S < p.S * 0.07)) f.dead = true; else npc++; }
      if (f.kind === 'rival') { riv++; if (d > R * 1.3 && !w.ring) { // ferne Rivalen wachsen abstrakt weiter und kehren später zurück
        if (r.chance(0.35)) w.grow(f, f.S * 0.004 * (f.S < p.S * p.d.rival[1] * 0.9 ? 1 : 0.05)); if (r.chance(0.006)) { f.dead = true; } if (d > R * 2 && r.chance(0.03)) { const q = place(w, p, V * 1.3, V * 1.9); if (q) { f.x = f.px = q[0]; f.y = f.py = q[1]; f.homeX = q[0]; f.homeY = q[1]; } } } } }
    for (const it of w.items) { const d = hypot(it.x - p.x, it.y - p.y); if (it.k === 'chest' && !it.open) { if (d > 4200 && !c.chests) it.life = -1, it.open = true; it.small ? small++ : chests++; } else if (it.k === 'orb') { if (d > V * 1.8) it.life = -1; orbs++; } else coins++; }
    let k = 0; while (npc < c.npc && k++ < 3) npc += spawnNpc(w, p) || 0;
    if (!c.noRespawn && riv < c.rivals && r.chance(0.06)) spawnRival(w, p);
    if (orbs < 26) orb(w, p); if (chests < (c.chests || 3) && r.chance(0.02)) chest(w, p); if (small < 3 && !c.chests && r.chance(0.03)) stash(w, p);
    if (c.rush && coins < (c.jelly ? 26 : 70)) { const q = place(w, p, V * 0.4, V * 1.3); if (q) { const n = r.int(3, 8), a = r() * TAU, form = r.int(0, 2); for (let i = 0; i < n; i++) { const t = form === 0 ? [i * 46, 0] : form === 1 ? [Math.cos((i / n) * TAU) * 90, Math.sin((i / n) * TAU) * 90] : [i * 46, Math.sin(i * 0.9) * 50]; w.addItem('coin', q[0] + t[0] * Math.cos(a) - t[1] * Math.sin(a), q[1] + t[0] * Math.sin(a) + t[1] * Math.cos(a), { v: c.jelly ? 1 : r.chance(0.1) ? 3 : 1, life: 25, age: 1, still: true }); } } }
    // Apex-Jäger: seltene, deutlich größere Räuber als Spannungsspitze
    if (!c.noThreat && !w.boss && p.d.apex && w.t > (w.apexT ??= w.t + 12)) { w.apexT = w.t + p.d.apex * r.range(0.8, 1.25); const z = w.zoneAt(p.x), L = Object.keys(z.fish).filter((s) => SPECIES[s].tier >= 4 && !SPECIES[s].neutral && !SPECIES[s].ai.includes('gentle') && SPECIES[s].range[1] > p.S * 2 && SPECIES[s].range[0] < p.S * 7); const q = place(w, p, V * 1.2, V * 1.6); if (!L.length && p.stage > 5) L.push('megalodon', 'greatwhite', 'squid', 'orca'); if (L.length && q) { const s = r.pick(L), giant = p.stage > 5, f = w.make({ sp: s, S: giant ? Math.min(2600, p.S * r.range(1.35, 1.9)) : clamp(p.S * r.range(1.7, 2.5), SPECIES[s].range[0], SPECIES[s].range[1]), persona: 'aggressive', x: q[0], y: q[1], apex: true }); w.emit('apex', { f }); } }
    // Seltene Funde: kurz sichtbar, scheu, wertvoll
    if ((c.gates || c.waves) && w.t > (w.rareT ??= r.range(45, 70))) { const zi = w.zoneIdx(p.x), L = RARES.filter((q) => q.zone === zi || (zi && q.zone === zi - 1)), q = place(w, p, V * 0.75, V * 1.1); w.rareT = w.t + 5; if (L.length && q) { const R = r.pick(L), g = SPECIES[R.sp].range, f = w.make({ sp: R.sp, S: Math.max(2, Math.min(p.S * r.range(0.45, 0.7), g[1])), skin: R.skin, persona: 'timid', x: q[0], y: q[1], rare: R, until: w.t + 45 }); w.rareT = w.t + r.range(75, 120); w.emit('rare', { f }); } }
    for (const f of w.fish) if (f.rare && w.t > f.until && hypot(f.x - p.x, f.y - p.y) > V) f.dead = true;
  }
}
