// Autoritative Simulation – ohne DOM, ohne Rendering. Läuft im Browser und in Node.
// Multiplayer-tauglich: beliebig viele Spieler, Eingaben pro Spieler-ID (setInput), fester Tick (step),
// Änderungen verlassen die Welt ausschließlich über events[] bzw. den lesbaren Zustand.
import { killerInfo } from './killer.js';
import { makeRng, clamp, angDiff, hypot, smooth, TAU } from '../core/math.js';
import { SPECIES, STAGES, stageOf, lengthOf, formAt } from '../data/species.js';
import { ZONES, WORLD_H } from '../data/zones.js';
import { ABILITIES, CLASSIC, HATS } from '../data/skins.js';
import { RIVAL_FORMS } from '../data/creatures.js';
import { MODES } from '../data/modes.js';
import { difficultyAt } from '../data/difficulty.js';
import { TICK, EAT_RATIO, eff, canEat, mouthPos, bodyDist } from './rules.js';
import { think, PERSONA, boost as aiBoost } from './ai.js';
import { spawnBoss, stepBoss, bossBodyHit } from './boss.js';
import { stepSpawner, populate } from './spawner.js';

export class World {
  constructor({ mode = 'classic', challenge = null, seed = Date.now(), assist = 0 } = {}) {
    this.assist = assist; // 0…3, siehe data/difficulty.js
    this.modeId = mode; this.cfg = { ...MODES[mode], ...(challenge || {}) }; this.challenge = challenge;
    this.nextId = 1; this.seed0 = seed >>> 0; this.rng = makeRng(seed); this.t = 0; this.events = []; this.fish = []; this.items = []; this.hazards = []; this.boss = null;
    this.inputs = new Map(); this.players = []; this.over = false; this.difficulty = 1; this.wave = 0;
    this.H = WORLD_H; this.theme = this.cfg.zone ?? 0;
    this.zones = this.cfg.zone === undefined ? ZONES : [{ ...ZONES[this.cfg.zone], x0: 0, x1: this.cfg.w, w: this.cfg.w, stage: 0 }];
    this.W = this.zones[this.zones.length - 1].x1;
    this.ring = this.cfg.ring ? { x: this.W / 2, y: 2000, r: 2500, r0: 2500, min: 420 } : null;
    this.bossState = { cool: 25, done: {} }; this.spawnT = 0; this.huntIdx = 0; this.dark = this.cfg.dark || 0;
  }
  emit(t, d) { this.events.push({ t, ...d }); }
  setInput(id, inp) { this.inputs.set(id, inp); }

  floorAt(x) {
    const Z = this.zones; let f = Z[Z.length - 1].floor;
    for (let i = 0; i < Z.length; i++) if (x < Z[i].x1) { f = Z[i].floor; const n = Z[i + 1], p = Z[i - 1]; if (n && x > n.x0 - 800) f += (n.floor - f) * 0.5 * smooth(n.x0 - 800, n.x0, x); if (p && x < Z[i].x0 + 800) f += (p.floor - f) * 0.5 * (1 - smooth(Z[i].x0, Z[i].x0 + 800, x)); break; }
    return f + 80 * Math.sin(x * 0.0017) + 42 * Math.sin(x * 0.0043 + 1) + 20 * Math.sin(x * 0.011 + 2);
  }
  zoneIdx(x) { for (let i = 0; i < this.zones.length; i++) if (x < this.zones[i].x1) return i; return this.zones.length - 1; }
  zoneAt(x) { return this.zones[this.zoneIdx(x)]; }

  /** Neuer Fisch */
  make(o) {
    const sp = SPECIES[o.sp]; const f = {
      id: this.nextId++, kind: 'npc', sp, S: 5, hp: 100, maxHp: 100, x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, kx: 0, ky: 0, ang: 0, pang: 0, L: 1, energy: 1, dash: 0, dashCd: 0, boosting: false,
      cd: {}, act: {}, inv: 0, biteCd: 0, mouth: 0, slow: 0, weakT: 0, stun: 0, hitT: 9, stage: 0, eaten: 0, score: 0, coins: 0, combo: 0, comboT: 0, frenzy: 0, age: 0, dead: false, gentle: false,
      ai: { t: this.rng() * 0.3, wx: 0, wy: 0, state: 'wander', gx: 1, gy: 0, thr: 0.5, hunt: 0, ban: 0 }, persona: 'timid', perk: null, up: {}, ...o, sp,
    };
    f.gentle = f.gentle || f.persona === 'gentle' || f.persona === 'drift';
    f.stage = stageOf(f.S); this.resize(f); f.px = f.x; f.py = f.y; f.pang = f.ang; f.homeX = f.x; f.homeY = f.y;
    this.fish.push(f); return f;
  }
  resize(f) { f.L = lengthOf(f.S) * f.sp.k; }

  addPlayer(p) {
    const sp = formAt(p.species, stageOf(this.cfg.start)); const z = this.zones[0];
    const x = this.ring ? this.ring.x : this.cfg.zone === undefined ? z.x0 + 2200 : this.W / 2;
    const f = this.make({ kind: 'player', name: p.name || 'Du', sp, startSp: p.species, S: this.cfg.start, x, y: this.ring ? this.ring.y : 1750, skin: p.skin, form: p.form || null, hat: p.hat, fin: p.fin, trail: p.trail, aura: p.aura, perk: SPECIES[p.species].perk?.[0], up: p.upgrades || {}, inv: 3.5, persona: 'player' });
    if (this.cfg.hp) f.hp = f.maxHp = this.cfg.hp;
    f.maxS = f.S; f.chests = 0; f.bosses = 0; f.sharks = 0; f.rivals = 0; f.zonesSeen = new Set(); f.maxCombo = 0; f.restT = 0; f.rush = 0; f.d = this.difficultyFor(f);
    this.players.push(f); populate(this, f); return f;
  }
  /** Aktuelle Zeile der Schwierigkeitskurve für diesen Spieler */
  difficultyFor(p) {
    const a = STAGES[p.stage].s, b = STAGES[p.stage + 1]?.s, d = difficultyAt(p.stage + (b ? clamp((p.S - a) / (b - a), 0, 0.999) : 0) + this.wave * 0.3, this.assist);
    if (this.t < (this.cfg.gates || this.cfg.waves ? 30 : 8)) { d.hunters = 0; d.threat *= 0.3; } // Schonfrist zum Ankommen
    if (this.calm) { d.hunters = 0; d.threat = 0; } // Tutorial
    if (this.cfg.hunters !== undefined) d.hunters = this.cfg.hunters; return d;
  }
  revive(f) { // Wiederbelebung nach dem Tod
    f.dead = false; f.hp = f.maxHp; f.inv = 5; f.kx = f.ky = f.vx = f.vy = 0; f.stun = 0; f.energy = 1; this.over = false; f.act = {};
    if (!this.fish.includes(f)) this.fish.push(f);
    for (const o of this.fish) if (o !== f && o.kind !== 'boss' && hypot(o.x - f.x, o.y - f.y) < 900) { const d = hypot(o.x - f.x, o.y - f.y) || 1; o.kx += ((o.x - f.x) / d) * 1100; o.ky += ((o.y - f.y) / d) * 1100; }
    this.emit('revive', { f });
  }

  speedOf(f) {
    let v = 205 * (f.S / 5) ** 0.155 * f.sp.sp;
    if (f.kind === 'npc') v *= (f.ai.state === 'flee' ? (this.players[0]?.d.flee ?? 0.7) : f.ai.target?.kind === 'player' ? 0.8 * f.ai.target.d.speed : 0.8) * (this.cfg.waves ? 1 + this.wave * 0.012 : 1); else if (f.kind === 'rival') v *= 0.93 * (f.ai.target?.kind === 'player' ? Math.min(1, f.ai.target.d.speed) : 1);
    if (f.rush > 0) v *= 1.28; // Adrenalin nach einem Treffer: echte Chance zu entkommen
    if (f.perk === 'speed') v *= f.sp.id === 'tuna' ? 1.1 : 1.06;
    if (f.frenzy > 0) v *= 1.15;
    if (f.slow > 0) v *= 0.55;
    if (f.boosting) v *= f.kind === 'npc' ? 1.32 : 1.62;
    return v;
  }
  turnOf(f) { return (5.4 * (5 / Math.max(5, f.S)) ** 0.17) * f.sp.turn * (f.perk === 'turn' ? 1.2 : 1); }

  // ───────────── Fähigkeiten
  cooldownOf(f, id) { let c = ABILITIES[id].cd * (1 - 0.08 * (f.up[id] || 0)); if (id === 'dash' && f.perk === 'dash') c *= f.startSp === 'orca' ? 0.65 : 0.8; return c; }
  use(f, id) {
    const A = ABILITIES[id]; if (f.dead || f.stun > 0 || (f.cd[id] || 0) > 0 || (f.kind === 'player' && f.stage < A.stage)) return false;
    f.cd[id] = this.cooldownOf(f, id); const dur = A.dur * (1 + 0.1 * (f.up[id] || 0));
    if (id === 'dash') { const v = this.speedOf(f) * 2.6 + 260; f.dash = dur; f.kx += Math.cos(f.ang) * v; f.ky += Math.sin(f.ang) * v; } else f.act[id] = dur;
    this.emit('ability', { f, id, dur }); return true;
  }

  // ───────────── Haupttick
  step(dt = TICK) {
    if (this.over) return;
    this.t += dt;
    const F = this.fish; for (const p of this.players) p.d = this.difficultyFor(p);
    for (const f of F) { f.px = f.x; f.py = f.y; f.pang = f.ang; }
    for (const f of F) {
      if (f.dead) continue;
      this.timers(f, dt);
      if (f.kind === 'boss') { stepBoss(this, f, dt); continue; }
      let gx = 0, gy = 0, thr = 0;
      if (f.kind === 'player') {
        const i = this.inputs.get(f.id);
        if (i) { const m = hypot(i.x, i.y); if (m > 0.05) { gx = i.x / m; gy = i.y / m; thr = Math.min(1, m); } this.setBoost(f, i.boost && thr > 0, dt); if (i.use) { for (const u of i.use) this.use(f, u); i.use.length = 0; } }
      } else {
        f.ai.t -= dt;
        if (f.ai.t <= 0) { f.ai.t = 0.13 + this.rng() * 0.13; think(this, f); }
        gx = f.ai.gx; gy = f.ai.gy; thr = f.ai.thr; this.setBoost(f, aiBoost(f), dt);
      }
      this.move(f, gx, gy, thr, dt);
    }
    this.bites(dt);
    this.stepItems(dt); this.stepHazards(dt);
    if (this.ring) this.stepRing(dt);
    stepSpawner(this, dt);
    this.rules(dt);
    for (let i = F.length - 1; i >= 0; i--) if (F[i].dead) F.splice(i, 1);
  }

  timers(f, dt) {
    f.age += dt; f.hitT += dt;
    for (const k of ['inv', 'biteCd', 'slow', 'weakT', 'stun', 'frenzy', 'dash', 'rush']) if (f[k] > 0) f[k] -= dt;
    for (const k in f.cd) if (f.cd[k] > 0) f.cd[k] -= dt;
    for (const k in f.act) if ((f.act[k] -= dt) <= 0) { delete f.act[k]; this.emit('abilityEnd', { f, id: k }); }
    if (f.comboT > 0 && (f.comboT -= dt) <= 0) f.combo = 0;
    if (f.hitT > 4 && f.hp < f.maxHp && f.kind !== 'boss') f.hp = Math.min(f.maxHp, f.hp + dt * f.maxHp * (f.kind === 'player' ? 0.075 - 0.007 * f.stage : 0.03) * (f.perk === 'regen' ? 1.5 : 1));
    if (f.act.poison) { const R = this.poisonR(f), k = f.perk === 'poison' ? 2 : 1; for (const o of this.fish) if (o !== f && !o.dead && hypot(o.x - f.x, o.y - f.y) < R + o.L * 0.2) { if (o.weakT <= 0) this.emit('poisoned', { f: o }); o.weakT = 1.2; if (o.kind !== 'boss') o.slow = Math.max(o.slow, 0.4); this.hurt(o, 7 * k * dt, f, true); } }
    if (f.kind === 'player') f.score += dt * (1 + f.stage);
  }
  poisonR(f) { return 230 + f.L * 0.8; }
  setBoost(f, want, dt) {
    const cap = 1 + 0.15 * (f.up.speed || 0) + (f.perk === 'energy' ? 0.25 : 0);
    const on = want && f.energy > (f.boosting ? 0 : 0.12) && f.stun <= 0;
    if (on && !f.boosting) this.emit('boost', { f });
    f.boosting = !!on;
    f.energy = clamp(f.energy + (on ? -dt / (2.6 * cap) : dt / 6.5), 0, 1);
  }

  move(f, gx, gy, thr, dt) {
    const sp = this.speedOf(f);
    if (f.stun > 0) thr = 0;
    if (f.sp.id === 'jelly') { f.ang = -Math.PI / 2; } else if (thr > 0.02) {
      const want = Math.atan2(gy, gx), d = angDiff(f.ang, want), tr = this.turnOf(f) * (f.boosting ? 0.8 : 1);
      f.ang += clamp(d * 9, -tr, tr) * dt * (f.kind === 'player' ? 1.25 : 1);
      f.turn = d;
    } else f.turn = 0;
    const jelly = f.sp.id === 'jelly';
    const align = jelly ? 1 : 0.45 + 0.55 * Math.max(0, Math.cos(f.turn || 0));
    const tx = (jelly ? gx : Math.cos(f.ang)) * sp * thr * align, ty = (jelly ? gy : Math.sin(f.ang)) * sp * thr * align;
    const a = 1 - Math.exp(-dt * (thr > 0.02 ? 5.5 : 2.2)); f.vx += (tx - f.vx) * a; f.vy += (ty - f.vy) * a;
    const kd = Math.exp(-dt * 5); f.kx *= kd; f.ky *= kd;
    f.x += (f.vx + f.kx) * dt; f.y += (f.vy + f.ky) * dt;
    // Grenzen
    const r = f.L * f.sp.h * 0.4, fl = this.floorAt(f.x) - r - 6;
    if (f.y > fl) { f.y = fl; if (f.vy > 0) f.vy *= 0.2; f.ky *= -0.3; }
    if (f.y < 60 + r) { f.y = 60 + r; if (f.vy < 0) f.vy *= 0.2; }
    let x0 = 0, x1 = this.W;
    if (this.cfg.gates) { const zi = this.zoneIdx(f.px), Z = this.zones; if (f.kind === 'npc') { x0 = Z[zi].x0; x1 = Z[zi].x1; } else for (let i = zi + 1; i < Z.length; i++) if (f.stage < Z[i].stage) { x1 = Z[i].x0; break; } }
    const m = f.L * 0.35 + 20;
    if (f.x < x0 + m) { f.x = x0 + m; f.kx = Math.abs(f.kx) * 0.4; } else if (f.x > x1 - m) { f.x = x1 - m; f.kx = -Math.abs(f.kx) * 0.4; if (f.kind === 'player' && x1 < this.W && !(f.gateT > this.t)) { f.gateT = this.t + 2.5; this.emit('gate', { f, zone: this.zoneIdx(x1 + 5) }); } }
  }

  // ───────────── Beißen & Fressen
  bites() {
    const F = this.fish;
    for (const a of F) {
      if (a.dead || a.kind === 'boss' || a.stun > 0) continue;
      if (a.sp.id === 'jelly') { this.jellySting(a); continue; }
      const [mx, my] = mouthPos(a), me = a.kind === 'player', mr = me ? a.L * 0.2 + 13 : a.L * 0.16 + 4; let open = 0;
      for (const b of F) {
        if (b === a || b.dead) continue;
        const reach = a.L * 0.9 + b.L * 0.5; if (Math.abs(b.x - a.x) > reach || Math.abs(b.y - a.y) > reach) { if (b.kind !== 'boss') continue; }
        const d = b.kind === 'boss' ? bossBodyHit(b, mx, my) : bodyDist(b, mx, my);
        const r = eff(a) / eff(b), prey = canEat(a, b);
        const wants = me ? (prey || r > 0.75 || b.kind === 'boss') : a.ai.target === b || (prey && !a.gentle && (b.kind !== 'player' || (b.stage >= 3 && this.t > b.restT)));
        if (!wants) continue;
        const ahead = Math.cos(a.ang) * (b.x - a.x) + Math.sin(a.ang) * (b.y - a.y) > 0;
        if ((prey || b === a.ai.target || b.kind === 'boss') && ahead && d < a.L * 0.55 + 14) open = Math.max(open, 1 - Math.max(0, d) / (a.L * 0.55 + 14));
        if (me && prey && ahead && b.kind === 'npc' && d < a.L * 0.42 + 34 && d > 0) { const q = hypot(mx - b.x, my - b.y) || 1, k = (1 - d / (a.L * 0.42 + 34)) * (900 + a.L * 5) * TICK; b.kx += ((mx - b.x) / q) * k * 5; b.ky += ((my - b.y) / q) * k * 5; } // Sog: Beute wird ins Maul gezogen
        if (d > mr) continue;
        if (b.inv > 0 || b.act.shield) { if (b.act.shield && a.biteCd <= 0) { a.biteCd = 0.6; const q = hypot(a.x - b.x, a.y - b.y) || 1; a.kx += ((a.x - b.x) / q) * 700; a.ky += ((a.y - b.y) / q) * 700; this.emit('block', { f: b, by: a }); } continue; }
        const swallow = b.kind === 'npc' ? prey : b.kind === 'rival' ? r >= (me ? 1.25 : 1.4) : false;
        if (swallow) { this.eat(a, b); open = 1; continue; }
        if (a.biteCd > 0) continue;
        a.biteCd = b.kind === 'boss' ? 0.42 : 0.6; open = 1;
        let dmg = b.kind === 'boss' ? 17 * (a.S / 300) ** 0.35 * (b.stun > 0 ? 1.6 : 1) : 14 * clamp(r, 0.5, 2.3) ** 1.35;
        if (a.perk === 'bite') dmg *= 1 + (+(SPECIES[a.startSp]?.perk[1].match(/\d+/)?.[0]) || 20) / 100;
        if (a.dash > 0) dmg *= a.perk === 'pierce' ? 2.1 : 1.5; if (a.frenzy > 0) dmg *= 1.3;
        if (me) dmg *= 1 + 0.07 * a.stage;
        this.hurt(b, dmg, a);
        if (b.kind === 'player' && !b.dead) { a.ai.ban = this.t + 3 + b.d.rest * 0.4; a.ai.banId = b.id; a.ai.target = null; b.restT = this.t + 1.2 + b.d.rest * 0.35; b.rush = 1.5; b.energy = Math.min(1, b.energy + 0.35); } // Angreifer lässt nach einem Treffer ab
        const q = hypot(b.x - a.x, b.y - a.y) || 1, nx = (b.x - a.x) / q, ny = (b.y - a.y) / q;
        if (b.kind !== 'boss') { b.kx += nx * 420; b.ky += ny * 420; } a.kx -= nx * (b.kind === 'boss' ? 520 : 240); a.ky -= ny * (b.kind === 'boss' ? 520 : 240);
        if (b.dead) { b.eatenBy = a; }
      }
      a.mouth = open;
    }
  }
  jellySting(j) { for (const b of this.fish) if (b !== j && !b.dead && b.sp.id !== 'jelly' && b.kind !== 'boss' && b.biteT !== 1 && b.S < j.S * 1.6 && b.inv <= 0 && !b.act.shield && hypot(b.x - j.x, b.y - (j.y + j.L * 0.15)) < j.L * 0.3 + b.L * 0.2) { this.hurt(b, b.kind === 'player' ? 14 : 24, j); b.slow = 1.4; b.inv = Math.max(b.inv, 0.9); const q = hypot(b.x - j.x, b.y - j.y) || 1; b.kx += ((b.x - j.x) / q) * 380; b.ky += ((b.y - j.y) / q) * 380; this.emit('zap', { f: b, by: j }); } }

  hurt(f, dmg, by, dot = false) {
    if (f.dead || (!dot && f.inv > 0)) return;
    if (f.perk === 'armor') dmg *= f.startSp === 'whaleshark' ? 0.6 : 0.75;
    if (f.kind === 'player' && !dot) dmg = this.cfg.hp ? 99 : Math.min(dmg * (by?.kind === 'boss' ? 0.9 * by.ease : f.d.dmg), f.maxHp * 0.27); // nie aus voller Gesundheit mit wenigen Bissen
    f.hp -= dmg; if (!dot) { f.hitT = 0; if (f.kind === 'player') f.inv = by?.kind === 'boss' ? 1.5 : 1.1; }
    if (!dot) this.emit('hit', { f, by, dmg });
    if (f.ai && by && !dot && f.kind !== 'boss') { f.ai.t = 0; f.ai.attacker = by; f.ai.attT = this.t; }
    if (f.hp <= 0) {
      if (f.kind === 'boss') this.killBoss(f, by);
      else if (by && by.kind !== 'boss' && by.sp && !by.sp.neutral && !by.dead) this.eat(by, f); else this.die(f, by);
    }
  }
  gainFor(S, s) { return Math.min(s, S * 1.6) * 0.2 * S ** -0.3; }
  grow(f, g) {
    if (f.kind === 'rival' && !this.ring) { const p = this.players[0]; if (p && f.S > p.S * p.d.rival[1]) g *= 0.1; }
    if (f.kind === 'npc') { f.S = Math.max(f.S, Math.min(f.S + g * 0.5, f.sp.range[1])); this.resize(f); return; }
    f.S = Math.min(f.S + g * (this.cfg.growth || 1) * (f.perk === 'growth' ? 1.1 : 1), 2500); f.maxS = Math.max(f.maxS || 0, f.S); this.resize(f);
    const st = stageOf(f.S); if (st > f.stage) { f.stage = st; f.hp = f.maxHp; const old = f.sp; f.sp = SPECIES[formAt(f.startSp, st)]; this.resize(f); if (f.kind === 'player') f.inv = Math.max(f.inv, 1.6); this.emit('evolve', { f, stage: st, from: old.id, to: f.sp.id }); }
  }
  eat(a, b) {
    if (b.dead) return;
    const player = a.kind === 'player';
    a.eaten++; a.combo++; a.comboT = 2.6; a.maxCombo = Math.max(a.maxCombo || 0, a.combo);
    if (a.combo && a.combo % 12 === 0 && a.kind !== 'npc') { a.frenzy = 6; this.emit('frenzy', { f: a }); }
    const mul = 1 + Math.min(a.combo - 1, 20) * 0.05;
    const g = this.gainFor(a.S, b.S); a.score += b.S * 6 * mul + 5; a.hp = Math.min(a.maxHp, a.hp + 3 + 14 * clamp(b.S / a.S, 0, 1));
    if (player) { if (b.sp.shark) a.sharks++; if (b.kind === 'rival') a.rivals++; }
    this.emit('eat', { by: a, f: b, combo: a.combo, gain: g });
    if (player || (a.kind === 'rival' && this.rng.chance(0.3))) this.dropCoins(b.x, b.y, b.rare ? b.rare.coins : Math.max(0, Math.round((b.S ** 0.5 * 0.75 + this.rng() * 1.2 - 0.6) * (b.kind === 'rival' ? 2.2 : 1))), a);
    b.dead = true; b.killer = a; this.grow(a, g); this.onDeath(b, a);
  }
  die(f, by) { if (f.dead) return; f.dead = true; f.killer = by; this.emit('die', { f, by }); this.onDeath(f, by); }
  onDeath(f, by) {
    if (f.kind === 'player') { this.emit('playerDead', { f, by, killer: killerInfo(f, by) }); if (this.players.every((p) => p.dead)) this.over = true; }
    if (f.kind === 'rival') this.emit('rivalDead', { f, by });
  }
  killBoss(b, by) {
    b.dead = true; this.boss = null; this.hazards.length = 0; this.dark = this.cfg.dark || 0;
    this.emit('bossDead', { f: b, by }); this.dropCoins(b.x, b.y, b.def.coins * (this.cfg.hunt ? 0.6 : 1), by, 900);
    for (const p of this.players) if (!p.dead) { p.bosses++; p.score += b.def.hp * 6; p.hp = p.maxHp; this.grow(p, p.S * 0.16); }
    this.bossState.cool = 80; this.bossState.done[b.bossId] = (this.bossState.done[b.bossId] || 0) + 1; this.huntIdx++;
  }

  // ───────────── Gegenstände
  dropCoins(x, y, value, by, force = 260) {
    value = Math.round(value * (by?.perk === 'coins' ? (by.startSp === 'angelfish' ? 1.15 : 1.1) : 1)); if (value < 1) return;
    const n = Math.min(26, Math.ceil(value / (value > 60 ? value / 24 : value > 12 ? 4 : 1))), base = Math.floor(value / n); let rest = value - base * n;
    for (let i = 0; i < n; i++) { const a = this.rng() * TAU, v = force * (0.3 + this.rng()); this.items.push({ id: this.nextId++, k: 'coin', v: base + (rest-- > 0 ? 1 : 0), x, y, px: x, py: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 16, age: 0 }); }
  }
  addItem(k, x, y, o = {}) { const it = { id: this.nextId++, k, v: 1, x, y, px: x, py: y, vx: 0, vy: 0, life: 45, age: 0, ...o }; this.items.push(it); return it; }
  stepItems(dt) {
    const I = this.items; const eaters = this.fish.filter((f) => (f.kind === 'player' || f.kind === 'rival') && !f.dead);
    for (let i = I.length - 1; i >= 0; i--) {
      const it = I[i]; it.px = it.x; it.py = it.y; it.age += dt; it.life -= dt;
      if (it.k === 'chest') { if (it.open) { if (it.life <= 0) I.splice(i, 1); continue; } it.life = 9; for (const f of eaters) if (hypot(f.x - it.x, f.y - (it.y - 40)) < 80 + f.L * 0.35) { it.open = true; it.life = 6; this.dropCoins(it.x, it.y - 60, it.v, f, it.small ? 380 : 520); if (f.kind === 'player') f.chests++; this.emit('chest', { f, it }); break; } continue; }
      const dr = Math.exp(-dt * 2.4); it.vx *= dr; it.vy *= dr;
      if (it.k === 'coin') it.vy += 9 * dt; it.x += it.vx * dt; it.y += it.vy * dt;
      const fl = this.floorAt(it.x) - 24; if (it.y > fl) { it.y = fl; it.vy = 0; }
      if (it.age < 0.35 && it.k === 'coin') continue;
      for (const f of eaters) {
        const d = hypot(f.x - it.x, f.y - it.y), pick = f.L * 0.36 + 16;
        const mag = f.act.magnet ? 620 + f.L : f.perk === 'magnet' ? 220 + f.L * 0.5 : f.kind === 'player' ? 60 + f.L * 0.55 : 0;
        if (d < mag) { const p = (f.act.magnet ? 2600 : 900) * dt; it.vx += ((f.x - it.x) / d) * p; it.vy += ((f.y - it.y) / d) * p; }
        if (d < pick) {
          if (it.k === 'coin') { f.coins += it.v; f.score += it.v * 4; } else if (it.k === 'orb') this.grow(f, 0.1 + f.S * 0.0035); else if (it.k === 'heart') { f.hp = Math.min(f.maxHp, f.hp + 35); }
          this.emit('pickup', { f, it }); it.life = -1; break;
        }
      }
      if (it.life <= 0) I.splice(i, 1);
    }
  }

  // ───────────── Gefahrenzonen (Bossangriffe)
  stepHazards(dt) {
    const Hz = this.hazards;
    for (let i = Hz.length - 1; i >= 0; i--) {
      const h = Hz[i]; h.t += dt; let gone = false;
      const hit = (p, dmg) => { if (p.inv > 0 || p.dash > 0) return; if (p.act.shield) { this.emit('block', { f: p }); p.inv = 0.5; return; } p.haz = true; this.hurt(p, dmg, h.by); p.haz = false; };
      const foes = this.fish.filter((f) => f.kind === 'player' && !f.dead);
      if (h.k === 'circle') { if (h.t >= h.warn) { this.emit('burst', { h }); for (const p of foes) if (hypot(p.x - h.x, p.y - h.y) < h.r + p.L * 0.15) { hit(p, h.dmg); p.ky -= 300; } gone = true; } }
      else if (h.k === 'ring') { h.r += h.v * dt; for (const p of foes) { const d = hypot(p.x - h.x, p.y - h.y); if (Math.abs(d - h.r) < 26 + p.L * 0.12 && !h.hit?.has(p.id)) { (h.hit ||= new Set()).add(p.id); if (p.dash <= 0) { hit(p, h.dmg); p.kx += ((p.x - h.x) / d) * 500; p.ky += ((p.y - h.y) / d) * 500; } } } gone = h.r > h.max; }
      else if (h.k === 'bolt') { h.x += h.vx * dt; h.y += h.vy * dt; for (const p of foes) if (bodyDist(p, h.x, h.y) < h.r) { hit(p, h.dmg); gone = true; this.emit('burst', { h: { ...h, r: 90 } }); } gone = gone || h.t > 5; }
      else if (h.k === 'mine') { for (const p of foes) if (hypot(p.x - h.x, p.y - h.y) < h.r * 0.55 + p.L * 0.2 && h.t > 0.8) h.t = Math.max(h.t, h.warn); if (h.t >= h.warn) { this.emit('burst', { h }); for (const p of foes) if (hypot(p.x - h.x, p.y - h.y) < h.r + p.L * 0.15) hit(p, h.dmg); gone = true; } }
      else if (h.k === 'line') gone = h.t > h.warn || h.by?.dead;
      if (gone) Hz.splice(i, 1);
    }
  }
  stepRing(dt) {
    const R = this.ring, k = clamp((this.t - 15) / 165, 0, 1); R.r = R.r0 + (R.min - R.r0) * k;
    for (const f of this.fish) if (!f.dead) { const d = hypot(f.x - R.x, f.y - R.y); if (d > R.r) { this.hurt(f, (f.kind === 'npc' ? 60 : 14) * dt, null, true); f.outside = true; f.kx -= ((f.x - R.x) / d) * 300 * dt; f.ky -= ((f.y - R.y) / d) * 300 * dt; if (f.kind === 'player' && !(f.ringT > this.t)) { f.ringT = this.t + 0.8; this.emit('ringHurt', { f }); } } else f.outside = false; }
  }

  // ───────────── Moduslogik
  stat(p, k) { return { eaten: p.eaten, surviveTime: this.t, chests: p.chests, size: p.S, sharks: p.sharks, coins: p.coins, bosses: p.bosses }[k]; }
  finish(win, reason) { if (this.over) return; this.over = true; this.emit('finish', { win, reason }); }
  rules(dt) {
    const p = this.players[0]; if (!p || p.dead) return; const c = this.cfg;
    const zi = this.zoneIdx(p.x); if (!p.zonesSeen.has(this.zones[zi].id)) { p.zonesSeen.add(this.zones[zi].id); this.emit('zone', { f: p, zone: this.zones[zi], first: true }); p.zi = zi; } else if (p.zi !== zi) { p.zi = zi; this.emit('zone', { f: p, zone: this.zones[zi] }); }
    if (c.goal && this.stat(p, c.goal[0]) >= c.goal[1]) return this.finish(true, 'goal');
    if (c.time && this.t >= c.time) return this.finish(c.goal ? false : true, 'time');
    if (c.waves) { const w = Math.floor(this.t / 40); if (w > this.wave) { this.wave = w; this.difficulty = 1 + w * 0.09; this.emit('wave', { wave: w }); if (w % 5 === 0 && !this.boss) spawnBoss(this, this.rng.pick(['orca', 'squid', 'abyssal', 'megalodon', 'serpent']), p, 0.75 + w * 0.03); } }
    if (c.ring && this.t > 3) { const alive = this.fish.filter((f) => f.kind === 'rival').length; if (!alive) return this.finish(true, 'last'); }
    if (this.boss) return;
    this.bossState.cool -= dt;
    if (c.hunt) { if (this.huntIdx >= c.hunt.length) return this.finish(true, 'hunt'); if (this.bossState.cool > 6) this.bossState.cool = this.huntIdx ? 6 : 3; this.theme = c.themes[this.huntIdx]; if (this.bossState.cool <= 0) spawnBoss(this, c.hunt[this.huntIdx], p, c.goal ? 0.85 : 0.62 + this.huntIdx * 0.05); }
    else if (c.bosses) { // Zonenboss erscheint, wenn der Spieler dem Gebiet gewachsen ist
      const z = this.zones[zi]; let id = z.boss; if (z.boss2 && (this.bossState.done[id] || 0) > (this.bossState.done[z.boss2] || 0)) id = z.boss2;
      if (id && this.bossState.cool <= 0 && !this.bossState.done[id + '_wait'] && p.stage >= Math.max(3, z.stage + 1 - (z.stage > 4 ? 1 : 0)) && p.S > 95 && this.t > 150 && p.x > z.x0 + 1300 && p.x < z.x1 - 900) spawnBoss(this, id, p, 0.8 + 0.35 * (this.bossState.done[id] || 0));
    }
  }
  chasers(p) { let n = 0; for (const f of this.fish) if (!f.dead && f.ai?.target === p) n++; return n; }
  leaderboard(n = 5) {
    const l = this.fish.filter((f) => f.kind === 'player' || f.kind === 'rival').sort((a, b) => b.S - a.S);
    return { total: l.length, top: l.slice(0, n), rank: (f) => l.indexOf(f) + 1 };
  }
  /** Gestalt eines Rivalen: Hash statt Zufallsgenerator, damit Runden mit gleichem Startwert gleich verlaufen */
  disguises() { return [0, 1, 2].map((i) => RIVAL_FORMS[((this.seed0 % RIVAL_FORMS.length) + i) % RIVAL_FORMS.length]); }
  guise() { const h = (this.nextId * 0.61803) % 1, s = this.seed0 % RIVAL_FORMS.length; return h < 0.28 ? RIVAL_FORMS[(s + Math.floor((h / 0.28) * 3)) % RIVAL_FORMS.length] : null; }
  fashion() { const r = this.rng; return { skin: r.chance(0.55) ? r.pick(CLASSIC).shader : 0, form: this.guise(), hat: r.chance(0.3) ? r.pick(HATS).id : 'none', fin: 'none', trail: 'none', aura: 'none' }; }
}
export { STAGES, PERSONA, TICK, EAT_RATIO, eff, canEat, mouthPos, bodyDist };
