// Boss-Kämpfe: jede Kreatur spielt eine eigene Folge aus angekündigten Angriffen; danach ist sie kurz erschöpft.
import { clamp, hypot, angDiff, TAU } from '../core/math.js';
import { BOSSES } from '../data/bosses.js';

const SEG = 26;
export function spawnBoss(w, id, p, power = 1) {
  const def = BOSSES[id], side = p.x > w.W * 0.6 || w.rng.chance(0.5) ? -1 : 1;
  let x = clamp(p.x + side * 1900, 300, w.W - 300); if (w.cfg.gates) { const z = w.zoneAt(p.x); x = clamp(x, z.x0 + 200, z.x1 - 200); }
  const b = w.make({ kind: 'boss', sp: 'greatwhite', S: 1200, x, y: clamp(p.y, 700, w.floorAt(x) - 500), persona: 'boss', def, bossId: id, name: def.n });
  b.L = def.len; b.maxHp = b.hp = def.hp * power * (0.55 + 0.45 * clamp(p.S / 300, 0.3, 1.6)); b.ang = side > 0 ? Math.PI : 0; b.sp = { ...b.sp, h: def.h, id: 'boss', upright: false, neutral: false, shark: 0 };
  b.state = 'intro'; b.st = 2.2; b.pi = 0; b.n = 0; b.alpha = 1; b.inv = 2.2; b.act = {}; b.touch = 0;
  if (id === 'serpent') b.spine = Array.from({ length: SEG }, (_, i) => [b.x - Math.cos(b.ang) * i * (def.len / SEG), b.y]);
  // Die ersten Bosse der Klassik-Runde sind ein sanfter Einstieg: weniger Schaden, längere Vorwarnung und Pausen
  b.ease = w.cfg.gates ? [0.5, 0.64, 0.78, 0.9, 1][Math.min(4, Object.values(w.bossState.done).reduce((q, v) => q + v, 0))] * (1 - 0.1 * w.assist) : 1; b.far = 0;
  w.boss = b; w.emit('boss', { f: b }); return b;
}
export function bossBodyHit(b, x, y) {
  if (b.spine) { let m = 1e9; for (let i = 0; i < b.spine.length - 2; i++) m = Math.min(m, hypot(b.spine[i][0] - x, b.spine[i][1] - y) - b.L * 0.055 * (1 - (i / SEG) * 0.6)); return m; }
  const c = Math.cos(b.ang), s = Math.sin(b.ang), h = b.L * 0.36, t = clamp((x - b.x) * c + (y - b.y) * s, -h, h);
  return hypot(x - b.x - c * t, y - b.y - s * t) - b.L * b.def.h * 0.36 * (1 - Math.abs(t / h) * 0.45);
}
const steer = (b, want, rate, dt) => { const d = angDiff(b.ang, want); b.turn = d; b.ang += clamp(d * 6, -rate, rate) * dt; };
const go = (b, v, dt, k = 3.5) => { const a = 1 - Math.exp(-dt * k); b.vx += (Math.cos(b.ang) * v - b.vx) * a; b.vy += (Math.sin(b.ang) * v - b.vy) * a; };

/** Wer nicht kämpfen will, darf wegschwimmen: der Boss zieht sich zurück und kommt später wieder. */
function retreat(w, b) { b.dead = true; w.boss = null; w.hazards.length = 0; w.dark = w.cfg.dark || 0; w.bossState.cool = 75; w.emit('bossGone', { f: b }); }

export function stepBoss(w, b, dt) {
  const p = w.players.filter((q) => !q.dead).sort((q, r) => hypot(q.x - b.x, q.y - b.y) - hypot(r.x - b.x, r.y - b.y))[0]; if (!p) return;
  const rage = b.hp < b.maxHp * 0.5; if (rage && !b.raged) { b.raged = true; w.emit('rage', { f: b }); }
  const sp = (330 + p.S ** 0.5 * 4) * b.def.sp * (rage ? 1.18 : 1) * (b.weakT > 0 ? 0.85 : 1), d = hypot(p.x - b.x, p.y - b.y), to = Math.atan2(p.y - b.y, p.x - b.x), dmg = (k) => k * (0.85 + 0.15 * w.difficulty);
  if (w.cfg.gates && b.state !== 'rush' && b.state !== 'lunge') { b.far = d > 1500 + b.L * 0.5 ? b.far + dt : Math.max(0, b.far - dt * 2); if (b.far > 5) return retreat(w, b); }
  b.st -= dt; b.t2 = (b.t2 || 0) + dt; b.touch -= dt; b.mouth = 0;
  const next = (s, t) => { b.state = s; b.st = t; b.t2 = 0; b.n = 0; b.flag = 0; };
  const rest = (q) => { const t = q * (1.9 - 0.9 * b.ease); next('rest', t); b.stun = t; w.emit('bossRest', { f: b }); };
  switch (b.state) {
    case 'intro': steer(b, to, 1.2, dt); go(b, sp * 0.4, dt); if (b.st <= 0) next('stalk', 1.6); break;
    case 'stalk': { // Umkreisen und Position suchen
      const off = b.L * 0.45 + 330, k = clamp((d - off) / off, -1, 1); steer(b, to + (1 - Math.abs(k)) * 1.25 * (b.id % 2 ? 1 : -1) + (k < 0 ? Math.PI * 0.55 : 0), 1.7, dt); go(b, sp * (d > off * 2 ? (w.cfg.gates ? 1.05 : 1.5) : 0.85), dt);
      b.mouth = d < b.L * 0.6 ? 0.55 : 0.15; if (b.st <= 0) { const P = b.def.pat; next(P[b.pi++ % P.length], 9); } break; }
    case 'rest': go(b, sp * 0.12, dt); b.mouth = 0.35; if (b.st <= 0) next('stalk', rage ? 1.1 : 1.9); break;
    case 'rush': case 'lunge': { const reps = b.state === 'lunge' ? 3 : rage ? 2 : 1, warn = (b.state === 'lunge' ? 0.6 : 0.95) * (1.4 - 0.4 * b.ease);
      if (!b.flag) { b.flag = 1; b.t2 = 0; b.line = { k: 'line', x: b.x, y: b.y, ang: to, len: 1700, w: b.L * 0.13, t: 0, warn, by: b }; w.hazards.push(b.line); w.emit('warn', { f: b }); }
      if (b.flag === 1) { if (b.t2 < warn * 0.65) { b.line.ang = to; } steer(b, b.line.ang, 6, dt); b.line.x = b.x; b.line.y = b.y; go(b, -90, dt); b.mouth = 0.4 + b.t2; if (b.t2 >= warn) { b.flag = 2; b.t2 = 0; b.ang = b.line.ang; w.emit('rush', { f: b }); } } else {
        b.mouth = 1; b.dash = 0.1; go(b, 1650 + (rage ? 200 : 0), dt, 12); if (b.t2 > (b.state === 'lunge' ? 0.62 : 0.95)) { b.vx *= 0.3; b.vy *= 0.3; if (++b.n >= reps) rest(rage ? 1.7 : 2.3); else { b.flag = 0; } } } break; }
    case 'sonar': steer(b, to, 1.4, dt); go(b, 60, dt); if (b.t2 > 0.5 + b.n * 0.75) { w.hazards.push({ k: 'ring', x: b.x + Math.cos(b.ang) * b.L * 0.3, y: b.y + Math.sin(b.ang) * b.L * 0.3, r: 60, v: 640, max: 1700, t: 0, dmg: dmg(16), by: b }); w.emit('sonar', { f: b }); if (++b.n >= (rage ? 5 : 3)) rest(2); } break;
    case 'tailwave': steer(b, to, 1.2, dt); go(b, sp * 0.4, dt); if (b.t2 > 0.3 + b.n * 0.32) { const q = w.rng.range(0.2, 0.7), a = w.rng() * TAU, r = b.n % 3 ? w.rng.range(120, 380) : 0; w.hazards.push({ k: 'circle', x: p.x + p.vx * q + Math.cos(a) * r, y: p.y + p.vy * q + Math.sin(a) * r, r: 170 + p.L * 0.25, t: 0, warn: 1.05, dmg: dmg(22), by: b, col: b.def.col }); if (++b.n >= (rage ? 11 : 7)) rest(1.9); } break;
    case 'tentacles': steer(b, to, 1, dt); go(b, 50, dt); b.mouth = 0.6; if (b.t2 > 0.2 + b.n * 0.42) { const lead = b.n % 2 ? 0.55 : 0; w.hazards.push({ k: 'circle', x: p.x + p.vx * lead, y: p.y + p.vy * lead, r: 185 + p.L * 0.25, t: 0, warn: 0.95, dmg: dmg(24), by: b, col: '#e06aff', tent: true }); if (++b.n >= (rage ? 9 : 6)) rest(2.1); } break;
    case 'ink': steer(b, to, 1.4, dt); go(b, sp * 0.6, dt); if (!b.flag) { b.flag = 1; w.inkT = 5.5; w.emit('ink', { f: b }); } if (b.t2 > 1) next('lunge', 9); break;
    case 'vanish': { if (!b.flag) { b.flag = 1; w.emit('vanish', { f: b }); } b.alpha = clamp(b.t2 < 3 ? b.alpha - dt * 1.6 : 0.04, 0.04, 1); w.dark = Math.min(0.97, w.dark + dt * 1.5); steer(b, to + 1.4 * (b.id % 2 ? 1 : -1), 2, dt); go(b, sp * 1.3, dt); if (b.t2 > 3.2) { next('rush', 9); } break; }
    case 'mines': steer(b, to, 1, dt); go(b, sp * 0.5, dt); if (b.t2 > 0.12 * b.n) { const a = b.n * 2.4, r = 220 + b.n * 46; w.hazards.push({ k: 'mine', x: p.x + Math.cos(a) * r, y: clamp(p.y + Math.sin(a) * r, 200, w.floorAt(p.x) - 80), r: 165, t: 0, warn: 5 + b.n * 0.12, dmg: dmg(20), by: b, col: '#48f0ff' }); if (++b.n >= (rage ? 14 : 9)) rest(2); } break;
    case 'roar': steer(b, to, 1, dt); go(b, 40, dt); b.mouth = 1; if (!b.flag && b.t2 > 0.7) { b.flag = 1; w.emit('roar', { f: b }); const q = hypot(p.x - b.x, p.y - b.y) || 1; p.kx += ((p.x - b.x) / q) * 900; p.ky += ((p.y - b.y) / q) * 900; for (let i = 0; i < (rage ? 5 : 3); i++) { const a = w.rng() * TAU; w.make({ sp: 'reefshark', S: Math.min(380, p.S * w.rng.range(0.45, 0.8)), x: b.x + Math.cos(a) * 300, y: b.y + Math.sin(a) * 200, persona: 'aggressive' }); } } if (b.t2 > 1.5) rest(1.4); break;
    case 'bolts': steer(b, to, 1.6, dt); go(b, sp * 0.35, dt); b.mouth = 0.8; if (b.t2 > 0.7 + b.n * 0.75) { const N = rage ? 9 : 7; for (let i = 0; i < N; i++) { const a = to + (i - (N - 1) / 2) * 0.2 + (b.n % 2 ? 0.1 : 0); w.hazards.push({ k: 'bolt', x: b.x + Math.cos(b.ang) * 90, y: b.y + Math.sin(b.ang) * 90, vx: Math.cos(a) * 560, vy: Math.sin(a) * 560, r: 30, t: 0, dmg: dmg(15), by: b, col: '#5affd0' }); } w.emit('bolts', { f: b }); if (++b.n >= (rage ? 4 : 3)) rest(1.9); } break;
    case 'coil': { const R = 470 + p.L * 0.4, a = Math.atan2(b.y - p.y, b.x - p.x), tx = p.x + Math.cos(a + 0.6) * R, ty = p.y + Math.sin(a + 0.6) * R; steer(b, Math.atan2(ty - b.y, tx - b.x), 4.2, dt); go(b, sp * 2.1, dt, 5); if (b.t2 > 0.9 + b.n * 0.5) { w.hazards.push({ k: 'bolt', x: b.x, y: b.y, vx: Math.cos(to) * 460, vy: Math.sin(to) * 460, r: 28, t: 0, dmg: dmg(13), by: b, col: '#5affd0' }); b.n++; } if (b.t2 > 5) next('lunge', 9); break; }
    default: next('stalk', 1);
  }
  if (b.state !== 'vanish') { b.alpha = Math.min(1, b.alpha + dt * (b.state === 'rush' ? 1.3 : 2)); w.dark = Math.max(w.cfg.dark || 0, w.dark - dt * 0.6); }
  b.kx *= 0.9; b.ky *= 0.9; b.x += (b.vx + b.kx) * dt; b.y += (b.vy + b.ky) * dt;
  b.x = clamp(b.x, b.L * 0.25, w.W - b.L * 0.25); b.y = clamp(b.y, 260, w.floorAt(b.x) - b.L * b.def.h * 0.4);
  if (b.spine) { const S = b.spine, gap = b.L / SEG; S[0] = [b.x + Math.cos(b.ang) * b.L * 0.03, b.y + Math.sin(b.ang) * b.L * 0.03]; for (let i = 1; i < SEG; i++) { let dx = S[i][0] - S[i - 1][0], dy = S[i][1] - S[i - 1][1]; const l = hypot(dx, dy) || 1; const wv = Math.sin(w.t * 4 - i * 0.55) * 1.6 * (1 - 1 / i); S[i] = [S[i - 1][0] + (dx / l) * gap - (dy / l) * wv, S[i - 1][1] + (dy / l) * gap + (dx / l) * wv]; } }
  // Kontakt: Maul beißt hart, Körper der Schlange schrammt
  if (b.touch <= 0 && b.stun <= 0 && b.state !== 'intro' && b.alpha > 0.3) {
    for (const f of w.fish) { if (f === b || f.dead || f.kind === 'boss' || f.inv > 0) continue; const k = b.spine ? 0.02 : 0.34, mx = b.x + Math.cos(b.ang) * b.L * k, my = b.y + Math.sin(b.ang) * b.L * k, dd = hypot(f.x - mx, f.y - my) - f.L * 0.22;
      if (dd < b.L * (b.spine ? 0.055 : 0.1)) { if (f.kind !== 'player') { w.die(f, b); w.emit('eat', { by: b, f, combo: 0, gain: 0 }); continue; } if (f.dash > 0) continue; if (f.act.shield) { w.emit('block', { f, by: b }); f.inv = 0.6; } else { w.hurt(f, dmg(b.state === 'rush' || b.state === 'lunge' ? 34 : 22), b); } b.touch = 0.8; const q = hypot(f.x - b.x, f.y - b.y) || 1; f.kx += ((f.x - b.x) / q) * 900; f.ky += ((f.y - b.y) / q) * 900; break; } }
  }
}
