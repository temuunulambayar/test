// Szenen-Renderer: liest den Weltzustand (schreibt ihn nie) und zeichnet Wasser, Kulisse, Fische, Effekte.
import { createGL, program, Batch, grid, texArray, setLayer, setMips, tex2d, fbo, freeFbo } from './gl.js';
import * as SH from './shaders.js';
import { bakeFish, startBake } from './fishart.js';
import { FISH_LAYERS, ART } from './fishspecs.js';
import { bakeDeco, freeDeco, DECO_NAMES, BIG_NAMES } from './decoart.js';
import { Particles, P, emitTrail, drawAura } from './particles.js';
import { SPECIES, ANIM, TEETH, lengthOf } from '../data/species.js';
import { ZONES, WORLD_H, WORLD_W } from '../data/zones.js';
import { FORMS } from '../data/creatures.js';
import { CART3 } from './creatureart3.js';
import { formAura, formTrail, hasBands, ribbons } from './creaturefx.js';
import { reveal, stageLight } from './showcase.js';
import { makeRng, hex, lerp, damp, clamp, smooth, angDiff, hypot, TAU, spline } from '../core/math.js';
import { viewOf } from '../sim/spawner.js';
import { ratioFor } from '../sim/rules.js';

const PKEYS = ['top', 'mid', 'bot', 'ray', 'sun', 'amb', 'rim', 'g1', 'g2', 'glow'], NKEYS = ['caveK', 'caveP', 'caveG', 'caveR', 'rays', 'surf', 'stars', 'sunK', 'ambK', 'rimK', 'caus'];
const PAL = ZONES.map((z) => { const p = {}; for (const k of PKEYS) p[k] = hex(z[k]); for (const k of NKEYS) p[k] = z[k]; return p; });
const mixPal = (a, b, t) => { const o = {}; for (const k of PKEYS) o[k] = a[k].map((v, i) => lerp(v, b[k][i], t)); for (const k of NKEYS) o[k] = lerp(a[k], b[k], t); return o; };
const EMISSIVE = new Set(['shrooms', 'worms', 'vent', 'crystals', 'crystalBig', 'throne', 'crystalArch', 'temple', 'wreck', 'clam', 'chestOpen']);
const SWAY = { kelp: 1.6, grass: 1.3, anemone: 0.5, fan: 0.35, leafy: 0.7, branching: 0.12, staghorn: 0.1, shrooms: 0.35, worms: 0.4, spire: 0.12, thick: 0.08, bush: 0.08 };
const SLOTS = 8; // Texturplätze für Kreaturen; die am längsten ungenutzte weicht
for (const c of Object.values(FORMS)) { ANIM[c.id] = c.anim; if (c.teeth) TEETH[c.id] = c.teeth; } void CART3;
const tick = () => new Promise((r) => setTimeout(r));

// Ansatzpunkte für Hüte und Zierflossen aus der Körperkontur
const ANCHOR = {};
for (const id of FISH_LAYERS) {
  const A = ART[id], prof = A.prof, at = (x) => { let b = 0, bd = 9; for (let i = 0; i <= 60; i++) { const p = spline(prof, i / 60), d = Math.abs(p[0] - x); if (d < bd) { bd = d; b = p[1]; } } return b; };
  const e = (A.eye || A.eyes?.[0] || [0.4, 0]), hx = id === 'seahorse' ? 0.05 : id === 'jelly' ? 0 : id === 'ray' ? 0.42 : e[0] - 0.09;
  ANCHOR[id] = { hx, hy: id === 'seahorse' ? -0.37 : id === 'jelly' ? -0.46 : id === 'ray' ? -0.12 : id === 'hammerhead' ? at(0.55) : at(hx) + 0.012, hs: id === 'seahorse' ? 0.17 : id === 'moray' || id === 'viper' || id === 'barracuda' ? 0.22 : 0.29, fx: 0.02, fy: id === 'ray' ? -0.2 : at(0.02) + 0.02 };
}
for (const id of ['moray', 'viper', 'barracuda', 'swordfish']) ANCHOR[id].fx = 0.1;

/** Ansatzpunkte einer Kreatur; Wesen ohne passenden Kopf tragen nichts */
const anchorOf = (o) => (o.form ? (ANCHOR[o.form] ||= (() => { const A = ART[o.form], f = A.finAt || [0.02, null]; let y = f[1]; if (y === null) { let d = 9; for (let i = 0; i <= 60; i++) { const p = spline(A.prof, i / 60), q = Math.abs(p[0] - f[0]); if (q < d) { d = q; y = p[1] + 0.02; } } } return { hx: A.hat?.[0] ?? null, hy: A.hat?.[1], hs: A.hat?.[2], fx: f[0], fy: y }; })()) : ANCHOR[o.layer]);

// Nur niedrige Deko steht vor den Fischen – Gegner dürfen nie hinter Korallen verschwinden.
const inFront = (i) => i.z >= 0.66 && i.h < 125 && !/^(rock|reef)/.test(i.n);

export class Scene {
  constructor(canvas) { this.canvas = canvas; this.gl = createGL(canvas); this.cam = { x: 2600, y: 1900, h: 1000, sh: 0, vx: 0, vy: 0 }; this.time = 0; this.ps = new Particles(); this.vis = new Map(); this.ghosts = []; this.texts = []; this.fx = { hurt: 0, ink: 0, flash: 0 }; this.pal = PAL[0]; this.q = { scale: 1, bloom: true, bg: 0.5 }; this.thumbs = []; this.labels = true; this.shakeOn = true; }
  get ok() { return !!this.gl; }

  async init(onProgress, small) {
    const gl = this.gl; const FW = small ? 512 : 1024, FH = FW / 2, DS = small ? 256 : 512, BS = small ? 512 : 1024;
    this.pr = {}; for (const [k, v, f] of [['fish', SH.FISH_VS, SH.FISH_FS], ['deco', SH.DECO_VS, SH.DECO_FS], ['terr', SH.TERR_VS, SH.TERR_FS], ['bg', SH.FULL_VS, SH.BG_FS], ['part', SH.PART_VS, SH.PART_FS], ['text', SH.TEXT_VS, SH.TEXT_FS], ['copy', SH.FULL_VS, SH.COPY_FS], ['down', SH.FULL_VS, SH.DOWN_FS], ['up', SH.FULL_VS, SH.UP_FS], ['post', SH.FULL_VS, SH.POST_FS]]) { this.pr[k] = program(gl, v, f); onProgress(0.02 * Object.keys(this.pr).length, 'Wasser wird eingelassen'); await tick(); }
    const jobs = FISH_LAYERS.length + DECO_NAMES.length + BIG_NAMES.length; let done = 0; const step = async (m) => { onProgress(0.2 + 0.8 * (++done / jobs), m); await tick(); };
    this.fcol = texArray(gl, FW, FH, FISH_LAYERS.length + SLOTS); this.fnor = texArray(gl, FW, FH, FISH_LAYERS.length + SLOTS); this.tcol = texArray(gl, 512, 256, 1); this.tnor = texArray(gl, 512, 256, 1); this.layer = {}; this.FW = FW; this.slots = Array.from({ length: SLOTS }, (_, i) => ({ i: FISH_LAYERS.length + i, id: null, t: -1 })); this.cards = new Map(); this.jobs = []; this.coming = [];
    for (const [i, id] of FISH_LAYERS.entries()) { const b = bakeFish(id, FW, FH); setLayer(gl, this.fcol, FW, FH, i, b.col); setLayer(gl, this.fnor, FW, FH, i, b.nor); this.layer[id] = i; await step('Fische schlüpfen'); }
    this.dcol = texArray(gl, DS, DS, DECO_NAMES.length); this.dnor = texArray(gl, DS, DS, DECO_NAMES.length); this.deco = {};
    for (const [i, id] of DECO_NAMES.entries()) { const b = bakeDeco(id, DS); setLayer(gl, this.dcol, DS, DS, i, b.col); setLayer(gl, this.dnor, DS, DS, i, b.nor); this.deco[id] = { i, uv: b.uv, big: 0, asp: (b.uv[2] - b.uv[0]) / (b.uv[3] - b.uv[1]) }; await step('Korallen wachsen'); }
    this.bcol = texArray(gl, BS, BS, BIG_NAMES.length); this.bnor = texArray(gl, BS, BS, BIG_NAMES.length);
    for (const [i, id] of BIG_NAMES.entries()) { const b = bakeDeco(id, BS); setLayer(gl, this.bcol, BS, BS, i, b.col); setLayer(gl, this.bnor, BS, BS, i, b.nor); this.deco[id] = { i, uv: b.uv, big: 1, asp: (b.uv[2] - b.uv[0]) / (b.uv[3] - b.uv[1]) }; await step('Wracks sinken'); } freeDeco();
    for (const t of [this.fcol, this.fnor, this.dcol, this.dnor, this.bcol, this.bnor]) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }
    this.bf = new Batch(gl, ...grid(26, 8, -1, 1, -0.5, 0.5), 6, 256); this.bs = new Batch(gl, ...grid(90, 4, -1, 1, -0.5, 0.5), 6, 4);
    const dg = grid(1, 7, -0.5, 0.5, 0, 1), qd = grid(1, 1, -1, 1, -1, 1);
    this.bd = new Batch(gl, ...dg, 5, 256); this.bb = new Batch(gl, ...dg, 5, 64); this.bp = new Batch(gl, ...qd, 3, 1024); this.bt = new Batch(gl, ...qd, 3, 512);
    this.terr = { vao: gl.createVertexArray(), buf: gl.createBuffer(), d: new Float32Array(3 * 2 * 130) };
    gl.bindVertexArray(this.terr.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.terr.buf); gl.bufferData(gl.ARRAY_BUFFER, this.terr.d.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 12, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 12, 8); gl.bindVertexArray(null); this.empty = gl.createVertexArray();
    this.initGlyphs(); this.setWorld(null); this.resize();
  }
  initGlyphs() {
    const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'); x.font = 'italic 800 56px Kanit, "Arial Black", sans-serif'; x.textBaseline = 'alphabetic'; x.lineJoin = 'round';
    const chars = ' ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789ÄÖÜäöüß.,!?+-−×%:’\'"()/&#_★♥'; this.gly = {}; let px = 6, py = 6;
    for (const ch of chars) { const w = x.measureText(ch).width; if (px + w + 22 > 1018) { px = 6; py += 88; } x.strokeStyle = '#000'; x.lineWidth = 15; x.strokeText(ch, px + 9, py + 62); x.fillStyle = '#fff'; x.fillText(ch, px + 9, py + 62); this.gly[ch] = { u: px / 1024, v: py / 1024, w: (w + 18) / 1024, h: 84 / 1024, a: w }; px += w + 22; }
    this.tGly = tex2d(this.gl, c);
  }
  /** Text in Weltkoordinaten; px = Bildschirmgröße */
  text(s, x, y, px, col, al = 1) { const k = (px / 58) * this.upx; let w = 0; s = String(s); for (const c of s) w += (this.gly[c] || this.gly['?']).a; let cx = x - (w * k) / 2; for (const c of s) { const g = this.gly[c] || this.gly['?'], gw = (g.a + 18) * k, gh = 84 * k; if (c !== ' ') this.bt.push(cx + (g.a * k) / 2, y, gw / 2, gh / 2, g.u, g.v, g.u + g.w, g.v + g.h, col[0], col[1], col[2], al); cx += g.a * k; } }

  resize() {
    const gl = this.gl, c = this.canvas, dpr = Math.min(window.devicePixelRatio || 1, 2) * this.q.scale, W = Math.max(2, Math.round(c.clientWidth * dpr)), H = Math.max(2, Math.round(c.clientHeight * dpr));
    if (this.f0 && W === this.W && H === this.H && this.fq === this.q.bloom) return; this.W = W; this.H = H; this.fq = this.q.bloom; c.width = W; c.height = H; this.css = c.clientHeight || 1;
    [this.f0, this.fbg, ...(this.mip || [])].forEach((f) => freeFbo(gl, f)); this.f0 = fbo(gl, W, H, gl.hdr); this.fbg = fbo(gl, Math.max(2, W * this.q.bg | 0), Math.max(2, H * this.q.bg | 0), gl.hdr); this.mip = []; let w = W, h = H; for (let i = 0; i < 5; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); this.mip.push(fbo(gl, w, h, gl.hdr)); }
  }

  // ───────────── Kulisse erzeugen (deterministisch pro Welt)
  setWorld(w) {
    this.w = w; this.vis.clear(); this.ghosts.length = 0; this.texts.length = 0; this.ps.a.length = 0; this.fx = { hurt: 0, ink: 0, flash: 0 };
    this.zones = w ? w.zones : ZONES; this.W0 = w ? w.W : WORLD_W; const themes = w && w.cfg.zone !== undefined;
    this.floor = w ? (x) => w.floorAt(x) : (x) => 3350 + 80 * Math.sin(x * 0.0017) + 42 * Math.sin(x * 0.0043 + 1) + 20 * Math.sin(x * 0.011 + 2);
    const r = makeRng(4711 + (w?.cfg.zone ?? 9)), items = [];
    for (const z of this.zones) {
      const names = Object.keys(z.deco); let x = z.x0 - (z.x0 === 0 ? 900 : 0); const end = z.x1 + (z.x1 === this.W0 ? 900 : 0);
      while (x < end) { // Gruppen statt Gleichverteilung – wirkt natürlicher
        const cl = r.int(2, 6), theme = [r.weighted(names, (n) => z.deco[n]), r.weighted(names, (n) => z.deco[n]), r.weighted(names, (n) => z.deco[n])];
        for (let i = 0; i < cl; i++) { const n = r.pick(theme), giant = r.chance(0.13) ? (/^(rock|reef)/.test(n) ? r.range(1.2, 1.6) : r.range(1.8, 2.7)) : 1, h = r.range(95, 235) * giant * (n === 'kelp' ? 2 : n === 'star' || n === 'pearls' || n === 'clam' || n === 'amphora' ? 0.55 : n.startsWith('rock') ? 1.3 : n.startsWith('reef') ? 1.9 : 1); items.push(this.item(r, n, x + r.range(-90, 120), h, r())); }
        if (r.chance(0.12)) items.push({ ...this.item(r, 'crab', x, r.range(44, 74), 0.75), crab: r() * 9, sway: 0 });
        x += (r.range(130, 330) * cl) / 4 / z.dens;
      }
      for (let bx = z.x0 + r.range(300, 900), prev = ''; bx < z.x1 - 200; bx += r.range(1300, 2300)) { const n = r.pick(z.big.length > 1 ? z.big.filter((q) => q !== prev) : z.big); prev = n; const it = this.item(r, n, bx, r.range(820, 1350) * (n === 'wreck' ? 1.25 : 1), 0.02); it.rot = n === 'wreck' ? r.range(-0.09, 0.09) : r.range(-0.03, 0.03); it.hue = 0; items.push(it); }
    }
    this.items = items.sort((a, b) => a.x - b.x);
    // Parallax-Ebenen: Positionen in Ebenen-Koordinaten
    this.lay = [[0.12, 0.84, 600, 0.7], [0.26, 0.64, 470, 0.56], [0.46, 0.4, 330, 0.42]].map(([par, fog, gap, hh], li) => { const a = []; for (let x = -1800; x < this.W0 * par + 1800; x += gap * r.range(0.35, 1.3)) { const z = this.zones[clamp(this.zi((x / par)), 0, this.zones.length - 1)], big = r.chance([0.75, 0.5, 0.2][li]), n = big ? r.pick(z.far) : r.weighted(Object.keys(z.deco), (k) => z.deco[k]); const it = this.item(r, n, x, (big ? r.range(0.7, 1.35) : r.range(0.22, 0.42) * (li > 1 ? 1.3 : 1)) * hh * 1000, r()); it.rot = 0; a.push(it); } return { par, fog, a, seed: r() * 100 }; });
    this.front = []; for (let x = -2000; x < this.W0 * 1.45 + 2000; x += r.range(420, 1000)) { const z = this.zones[clamp(this.zi(x / 1.45), 0, this.zones.length - 1)]; this.front.push(this.item(r, r.weighted(Object.keys(z.deco), (k) => (k === 'kelp' ? 6 : ['grass', 'leafy', 'fan', 'spire', 'shrooms', 'worms', 'crystals'].includes(k) ? 1 : 0) * z.deco[k]), x, r.range(330, 620), 0)); }
    this.vents = Array.from({ length: Math.round(this.W0 / 420) }, () => r() * this.W0);
    this.schools = Array.from({ length: 6 }, (_, i) => ({ i, off: Array.from({ length: 14 }, () => [r.range(-1, 1), r.range(-1, 1), r()]), y: r.range(-0.36, 0.22), sp: r.range(26, 60) * (r.chance(0.5) ? 1 : -1), x: r() * 3000, s: r.range(15, 30), pick: r() }));
    this.themed = themes; this.palReady = false; this.spirit = null;
  }
  zi(x) { for (let i = 0; i < this.zones.length; i++) if (x < this.zones[i].x1) return i; return this.zones.length - 1; }
  item(r, n, x, h, z) { const d = this.deco[n]; return { n, d, x, h, w: h * d.asp, z, y: z * 95 + 24, flip: r.chance(0.5) ? 1 : -1, rot: r.range(-0.1, 0.1), sway: SWAY[n] || 0, ph: r() * 9, hue: ['rockA', 'rockB', 'rockC', 'vent', 'anchor', 'amphora', 'clam', 'chest'].includes(n) ? 0 : r.range(-0.55, 0.55), em: EMISSIVE.has(n) ? 1 : 0 }; }

  palette(dt) {
    let t; if (this.w && this.themed) t = PAL[this.w.theme]; else { const x = this.cam.x, i = this.zi(x), z = this.zones[i], idx = (k) => ZONES.findIndex((q) => q.id === this.zones[k].id); t = PAL[idx(i)]; if (i < this.zones.length - 1 && x > z.x1 - 900) t = mixPal(t, PAL[idx(i + 1)], 0.5 * smooth(z.x1 - 900, z.x1, x)); if (i > 0 && x < z.x0 + 900) t = mixPal(t, PAL[idx(i - 1)], 0.5 * (1 - smooth(z.x0, z.x0 + 900, x))); }
    this.pal = this.palReady ? mixPal(this.pal, t, 1 - Math.exp(-dt * 2.5)) : t; this.palReady = true;
  }

  // ───────────── Ereignisse → Effekte
  onEvent(e, me) {
    const ps = this.ps, f = e.f, big = f ? f.L : 50, C = (h) => hex(h);
    const near = (o) => o && Math.abs(o.x - this.cam.x) < this.cam.h * this.asp * 0.7 + 300 && Math.abs(o.y - this.cam.y) < this.cam.h * 0.7 + 300;
    const shake = (v) => { if (this.shakeOn && !this.calm) this.cam.sh = Math.min(30, Math.max(this.cam.sh, v)); };
    switch (e.t) {
      case 'eat': { if (!near(f)) break; const v = this.vis.get(f.id); this.ghosts.push({ f, v: v || {}, by: e.by, t: 0, x: f.x, y: f.y });
        const mx = e.by.x + Math.cos(e.by.ang) * e.by.L * 0.4, my = e.by.y + Math.sin(e.by.ang) * e.by.L * 0.4; ps.bubbles(mx, my, 6 + Math.min(10, big / 14), big * 0.3, [2 + big * 0.012, 4 + big * 0.035], big * 1.5 + 60);
        const col = hex(ART[f.sp.id === 'boss' ? 'orca' : f.sp.id]?.cols?.[1] || '#ffffff'); for (let i = 0; i < 6; i++) ps.add({ k: 6, x: mx, y: my, vx: (Math.random() - 0.5) * big * 4, vy: (Math.random() - 0.5) * big * 4, s: big * (0.02 + Math.random() * 0.035) + 1.5, life: 0.8, c: col, p: Math.random(), vr: 5, up: -70 });
        const vv = this.vis.get(e.by.id); if (vv) { vv.gulp = 1; }
        if (e.by === me) { ps.ring(mx, my, big * 0.2 + 8, big * 3 + 120, [0.8, 1, 0.95], 0.35, 0.2); this.pop('+' + Math.max(0.1, e.gain).toFixed(1), f.x, f.y - big * 0.3, [0.55, 1, 0.6], 20); if (e.combo > 2) this.pop('×' + e.combo, mx, my - e.by.L * 0.35 - 20, e.combo > 9 ? [1, 0.55, 0.2] : [1, 0.9, 0.35], Math.min(40, 20 + e.combo * 1.3)); if (f.S > me.S * 0.8) shake(6); } break; }
      case 'hit': if (!near(f)) break; { const v = this.vis.get(f.id); if (v) v.flash = 1; ps.burst(f.x, f.y, 9, [1, 0.85, 0.7], big * 2 + 260, big * 0.09 + 9); ps.bubbles(f.x, f.y, 8, big * 0.25, [3, 8], 130); if (e.dmg >= 1) this.pop('−' + Math.round(e.dmg), f.x, f.y - big * 0.32, f === me ? [1, 0.32, 0.28] : [1, 0.9, 0.5], f === me ? 26 : 20); if (f === me) { this.fx.hurt = 1; shake(14); } else if (e.by === me) shake(5); } break;
      case 'pickup': if (!near(f)) break; if (e.it.k === 'coin') { ps.burst(e.it.x, e.it.y, 5, [1, 0.8, 0.25], 160, 13); if (f === me && e.it.v > 4) this.pop('+' + e.it.v, e.it.x, e.it.y - 20, [1, 0.85, 0.25], 19); } else ps.burst(e.it.x, e.it.y, 3, [0.5, 1, 0.8], 90, 9); break;
      case 'chest': ps.burst(e.it.x, e.it.y - 50, 34, [1, 0.8, 0.3], 620, 26); ps.ring(e.it.x, e.it.y - 50, 20, 620, [1, 0.8, 0.3], 0.6); ps.bubbles(e.it.x, e.it.y - 50, 22, 40, [4, 13], 220); break;
      case 'rare': ps.ring(f.x, f.y, 20, 700, [1, 0.8, 0.3], 0.8, 0.12); break;
      case 'bossGone': ps.bubbles(f.x, f.y, 40, big * 0.3, [5, 20], 300); break;
      case 'zone': if (e.first && this.time > 1) { const V = this.view; if (V) for (let i = 0; i < 46; i++) ps.add({ k: 1, x: V.x + (Math.random() - 0.5) * V.w, y: V.y + V.h * (0.3 + Math.random() * 0.5), s: (3 + Math.random() * 12) * (V.h / 1000), life: 2.4, up: 330 + Math.random() * 380, dr: 0.8, c: [0.85, 0.98, 1], al: 0.75, rot: Math.random() }); } break;
      case 'evolve': if (!near(f)) break; if (f === me) for (let i = 0; i < 30; i++) { const a = (i / 30) * TAU; ps.add({ k: 2, x: f.x + Math.cos(a) * big * (1.6 + (i % 3) * 0.4), y: f.y + Math.sin(a) * big * (1.6 + (i % 3) * 0.4), s: big * 0.11 + 9, life: 0.7 + (i % 5) * 0.07, c: i % 2 ? [1, 0.88, 0.45] : [0.5, 1, 0.92], vr: 4, to: f }); } ps.ring(f.x, f.y, big * 0.3, big * 3, [0.22, 0.5, 0.48], 0.7, 0.07); ps.ring(f.x, f.y, big * 0.1, big * 2, [0.5, 0.42, 0.2], 0.9, 0.09); ps.burst(f.x, f.y, f === me ? 46 : 12, [0.6, 1, 0.95], big * 5 + 300, big * 0.12 + 12); ps.bubbles(f.x, f.y, 30, big * 0.5, [4, 14], 260); { const v = this.vis.get(f.id); if (v) v.evo = 1; } if (f === me) { this.fx.flash = 0.45; shake(10); } break;
      case 'ability': { if (!near(f)) break; const c = C({ dash: '#7fe8ff', magnet: '#ffcf3a', shield: '#5ab8ff', invis: '#c8a8ff', poison: '#8aff3a' }[e.id]); ps.ring(f.x, f.y, big * 0.2, big * 2.6 + 200, c, 0.5); if (e.id === 'dash') { for (let i = 0; i < 9; i++) ps.add({ k: 14, x: f.x - Math.cos(f.ang) * big * 0.4 + (Math.random() - 0.5) * big * 0.35, y: f.y - Math.sin(f.ang) * big * 0.4 + (Math.random() - 0.5) * big * 0.35, vx: Math.cos(f.ang) * 380, vy: Math.sin(f.ang) * 380, s: big * 0.55 + 30, asp: 0.05, rot: f.ang, life: 0.42, c, back: true }); ps.bubbles(f.x, f.y, 14, big * 0.25, [3, 10], 160); if (f === me) shake(5); } if (e.id === 'invis') ps.burst(f.x, f.y, 20, c, big * 2 + 150, big * 0.1 + 9); break; }
      case 'block': if (near(f)) { ps.ring(f.x, f.y, big * 0.5, 500, [0.4, 0.75, 1], 0.35, 0.3); ps.burst(f.x, f.y, 14, [0.5, 0.8, 1], 520, 16); if (f === me) this.pop('BLOCK', f.x, f.y - big * 0.4, [0.5, 0.85, 1], 24); } break;
      case 'zap': if (near(f)) { for (let i = 0; i < 12; i++) ps.add({ k: 2, x: f.x + (Math.random() - 0.5) * big, y: f.y + (Math.random() - 0.5) * big * 0.6, s: 22 + big * 0.1, life: 0.25 + Math.random() * 0.3, c: [0.5, 1, 0.95], rot: Math.random() * 3 }); } break;
      case 'frenzy': if (near(f)) { ps.ring(f.x, f.y, big * 0.3, big * 4, [1, 0.6, 0.15], 0.7, 0.3); if (f === me) this.pop('FRESSRAUSCH!', f.x, f.y - big * 0.5 - 30, [1, 0.62, 0.15], 40, 1.6); } break;
      case 'die': case 'playerDead': if (!near(f)) break; ps.bubbles(f.x, f.y, 30, big * 0.4, [4, 16], 200); if (f === me) { shake(22); this.fx.hurt = 1; this.spirit = { f, t: 0, x: f.x, y: f.y }; ps.ring(f.x, f.y, big * 0.3, big * 4 + 200, [1, 0.45, 0.35], 0.6, 0.14); for (let i = 0; i < 16; i++) ps.add({ k: 6, x: f.x, y: f.y, vx: (Math.random() - 0.5) * big * 7, vy: (Math.random() - 0.5) * big * 6, s: big * 0.05 + 2, life: 1.2, c: hex(ART[f.sp.id]?.cols?.[1] || '#ffffff'), p: Math.random(), vr: 4, up: -50 }); } break;
      case 'burst': { const h = e.h; if (h.tent) { ps.ring(h.x, h.y, h.r * 0.3, h.r * 2.6, [0.85, 0.4, 1], 0.45, 0.35); for (let i = 0; i < 10; i++) ps.add({ k: 4, x: h.x + (Math.random() - 0.5) * h.r, y: h.y + (Math.random() - 0.5) * h.r, s: h.r * 0.3, g: h.r * 0.5, life: 0.8, c: [0.25, 0.06, 0.4], al: 0.8, p: Math.random() }); } const c = C(h.col || '#7fe8ff'); ps.ring(h.x, h.y, h.r * 0.2, h.r * 2.6, c, 0.42, 0.3); ps.burst(h.x, h.y, 16, c, h.r * 4, h.r * 0.13 + 6); ps.bubbles(h.x, h.y, 18, h.r * 0.6, [4, 14], h.r * 2); ps.add({ k: 0, x: h.x, y: h.y, s: h.r * 1.5, life: 0.35, c, al: 0.9 }); shake(8); break; }
      case 'boss': shake(16); break; case 'roar': ps.ring(f.x, f.y, 100, 2600, [1, 0.5, 0.25], 0.9, 0.2); ps.ring(f.x, f.y, 60, 2000, [1, 0.8, 0.5], 0.9, 0.2); shake(26); break;
      case 'rush': shake(12); ps.ring(f.x, f.y, big * 0.2, 1400, [1, 0.75, 0.6], 0.4); break; case 'sonar': shake(6); break; case 'rage': shake(18); ps.burst(f.x, f.y, 40, [1, 0.35, 0.2], 1100, 50); break;
      case 'bossDead': shake(30); this.fx.flash = 1; for (let i = 0; i < 6; i++) ps.ring(f.x + (Math.random() - 0.5) * big * 0.6, f.y + (Math.random() - 0.5) * big * 0.2, 40, 1100 + i * 260, i % 2 ? [1, 0.85, 0.4] : C(f.def.col), 0.8 + i * 0.12, 0.16); ps.burst(f.x, f.y, 90, C(f.def.col), 1500, 60, { life: 1.6 }); ps.bubbles(f.x, f.y, 70, big * 0.35, [6, 24], 500); break;
      case 'revive': ps.ring(f.x, f.y, 20, big * 5, [0.6, 1, 0.8], 0.9); ps.burst(f.x, f.y, 40, [0.7, 1, 0.8], 700, 24); ps.bubbles(f.x, f.y, 40, big * 0.6, [4, 14], 260); break;
      case 'gate': case 'ringHurt': if (f === me) shake(4); break;
    }
  }
  pop(s, x, y, c, px, life = 0.95) { if (this.texts.length > 26) this.texts.shift(); this.texts.push({ s, x, y, c, px, t: 0, life }); }

  // ───────────── Frame
  light(x, y, r, c, k = 1) { if (this.nl >= 14) return; this.lp.set([x, y, r, k], this.nl * 4); this.lc.set(c, this.nl * 3); this.nl++; }
  use(name) {
    const gl = this.gl, { p, u } = this.pr[name]; gl.useProgram(p); const V = this.view;
    if (u.uCam) gl.uniform2f(u.uCam, V.x, V.y); if (u.uView) gl.uniform2f(u.uView, 2 / V.w, -2 / V.h); if (u.uTime) gl.uniform1f(u.uTime, this.time);
    if (u.uSun) { const L = this.L || this.pal, k3 = (c, k) => c.map((v) => v * k); gl.uniform3fv(u.uSun, k3(L.sun, L.sunK)); gl.uniform3fv(u.uAmb, k3(L.amb, L.ambK)); gl.uniform3fv(u.uRim, k3(L.rim, L.rimK)); gl.uniform3fv(u.uFogA, this.fogA); gl.uniform3fv(u.uFogB, this.fogB); gl.uniform1f(u.uCaus, L.caus); gl.uniform1i(u.uLn, this.nl); if (this.nl) { gl.uniform4fv(u.uL, this.lp.subarray(0, this.nl * 4)); gl.uniform3fv(u.uLc, this.lc.subarray(0, this.nl * 3)); } }
    if (u.uPar) gl.uniform1f(u.uPar, 1); return u;
  }
  bind2(a, b, u) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, a); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, b); gl.uniform1i(u.uCol, 0); gl.uniform1i(u.uNor, 1); }
  drawDeco(blur = 0, base = 0) { const gl = this.gl, u = this.use('deco'); gl.uniform1f(u.uBlur, blur); gl.uniform1f(u.uBase, base); if (this.bb.count) { this.bind2(this.bcol, this.bnor, u); this.bb.flush(); } if (this.bd.count) { this.bind2(this.dcol, this.dnor, u); this.bd.flush(); } }
  putDeco(it, x, y, s, fog, tint = 1, al = 1, hueOff = 0) { const b = it.d.big ? this.bb : this.bd, uv = it.d.uv; b.push(x, y, it.w * s, it.h * s, it.rot, it.flip, it.d.i, it.sway, uv[0], uv[1], uv[2], uv[3], tint, tint, tint, fog, it.ph, it.hue + hueOff, it.em, al); }
  drawFish(small) { const gl = this.gl, u = this.use('fish'); if (small) this.bind2(this.tcol, this.tnor, u); else this.bind2(this.fcol, this.fnor, u); gl.uniform1i(u.uSpineN, 0); this.bf.flush(); for (const v of this.snakes || []) { gl.uniform2fv(u.uSpine, v.spine); gl.uniform1i(u.uSpineN, v.spine.length / 2); this.bs.push(...v.data); this.bs.flush(); } this.snakes = []; }
  /** Texturplatz einer Kreatur; −1, solange sie noch gemalt wird. now = sofort fertigstellen */
  formLayer(id, now) {
    const e = this.slots.find((q) => q.id === id); if (e) { e.t = this.frameNo; return e.i; }
    const b = now ? bakeFish(id, this.FW, this.FW / 2) : this.request(id, this.FW, 'b'); if (!b) return -1;
    const o = this.slots.reduce((a, q) => (q.t < a.t ? q : a)); setMips(this.gl, this.fcol, this.FW, this.FW / 2, o.i, b.col); setMips(this.gl, this.fnor, this.FW, this.FW / 2, o.i, b.nor); o.id = id; o.t = this.frameNo; return o.i;
  }
  /** Malauftrag: liefert das Bild, sobald es fertig ist. Große Bilder (Bühne, Spiel) gehen vor Vorschaubildern. */
  request(id, W, kind) { const J = this.jobs, i = J.findIndex((q) => q.id === id && q.kind === kind); if (i >= 0) { const q = J[i]; q.t = this.frameNo; if (!q.res) return null; J.splice(i, 1); return q.res; } J.push({ id, kind, t: this.frameNo, g: startBake(id, W, W / 2) }); J.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'b' ? -1 : 1)); return null; }
  /** Je Bild nur wenige Millisekunden malen, damit nichts ruckelt */
  paintJobs(ms) { const end = performance.now() + ms; this.jobs = this.jobs.filter((q) => q.keep || q.t > this.frameNo - 90); for (const q of this.jobs) while (!q.res) { const r = q.g.next(); if (r.done) q.res = r.value; if (performance.now() > end) return; } }
  /** Vor dem Tauchgang: eigene Gestalt sofort, die der Rivalen nach und nach */
  warm(me, others) { if (me) this.formLayer(me, true); this.coming = others; }
  terrain(fn, x0, x1, fogK) { const gl = this.gl, T = this.terr, n = 128, d = T.d; for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, y = fn(x); d.set([x, y, 0, x, y + 1900, 1900], i * 6); } const u = this.use('terr'); gl.uniform1f(u.uFogK, fogK); gl.uniform3fv(u.uG1, this.pal.g1); gl.uniform3fv(u.uG2, this.pal.g2); gl.bindVertexArray(T.vao); gl.bindBuffer(gl.ARRAY_BUFFER, T.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, (n + 1) * 6); gl.drawArrays(gl.TRIANGLE_STRIP, 0, (n + 1) * 2); }
  full(name, target, set) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.f : null); gl.viewport(0, 0, target ? target.w : this.W, target ? target.h : this.H); const u = this.use(name); set(u); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); }

  /** Eine Fisch-Instanz in den Batch schreiben */
  putFish(o) {
    const C = o.form && FORMS[o.form], li = C ? (o.small ? 0 : this.formLayer(o.form)) : -1; if (C && li < 0) o.form = null; const id = o.form || o.layer, an = o.form || o.anim, A = ART[id] || {}, m = A.mouth || [0, 0, 0], L = o.L * (o.form ? C.k : 1), out = [o.x, o.y, o.ang, o.flip, L / 1.72, o.form ? li : this.layer[o.layer], o.soul ? 7 : o.form ? C.style : o.skin || 0, ANIM[an] || 0, o.phase, o.amp, o.bend || 0, o.mouth || 0, m[0], m[1], m[2], TEETH[an] || 0, ...(o.tint || [1, 1, 1]), o.alpha ?? 1, o.flash || 0, o.glow ?? 1, o.fog || 0, o.status || 0];
    if (o.spine) (this.snakes ||= []).push({ spine: o.spine, data: out }); else this.bf.push(...out);
  }
  /** Wirbelkette einer Schlangenkreatur: Kopf vorn, Leib folgt der Bahn H. Der Kopf bleibt unverzerrt, nur der Leib streckt sich. */
  snake(form, H, hx, hy, ang, L, T, amp = 1) {
    const A = ART[form], s = (L * FORMS[form].k) / 1.72, n = 30, sp = new Float32Array(n * 2), head = A.headStretch || 0, len = s * 1.94 * (A.spine || 1), h0 = head * 1.94 * s; let i = 0, px = hx, py = hy, acc = 0; const ux = Math.cos(ang), uy = Math.sin(ang);
    for (let k = 0; k < n; k++) { const f = k / (n - 1), d = f < head ? f * 1.94 * s : h0 + ((f - head) / (1 - head)) * (len - h0); let x, y, dx, dy; for (;;) { const q = H[i]; if (!q) { const e = H.length > 1 ? H[H.length - 2] : null, l = H[H.length - 1]; let vx = -ux, vy = -uy; if (e) { const m = hypot(l[0] - e[0], l[1] - e[1]) || 1; vx = (l[0] - e[0]) / m; vy = (l[1] - e[1]) / m; } dx = vx; dy = vy; x = px + vx * (d - acc); y = py + vy * (d - acc); break; } const l = hypot(q[0] - px, q[1] - py); if (acc + l >= d && l > 0) { const u = (d - acc) / l; x = lerp(px, q[0], u); y = lerp(py, q[1], u); dx = (q[0] - px) / l; dy = (q[1] - py) / l; break; } acc += l; px = q[0]; py = q[1]; i++; } const w = Math.sin(f * 11 - T * 4.2) * L * 0.045 * amp * smooth(0.1, 0.5, f); sp[k * 2] = x - dy * w; sp[k * 2 + 1] = y + dx * w; }
    return sp;
  }
  /** Hut & Zierflosse passend zur Pose */
  putWear(o) {
    if (o.spine) return; const an = anchorOf(o); if (!an) return; const s = (o.L * (o.form ? FORMS[o.form].k : 1)) / 1.72, anim = ANIM[o.form || o.anim] || 0, c = Math.cos(o.ang), sn = Math.sin(o.ang), up = o.flip < 0 ? Math.PI : 0;
    const put = (id, lx, ly, h, sway, wob) => { const d = this.deco[id]; if (!d) return; const t = clamp((0.72 - lx) / 1.7, 0, 1); let y = ly; if (anim === 0) y += Math.sin(o.phase - t * 3.1) * o.amp * (0.012 + t * t * 0.9) * 0.17; y += (o.bend || 0) * o.flip * t * t * 0.55; const px = lx * s, py = y * o.flip * s; this.bd.push(o.x + px * c - py * sn, o.y + px * sn + py * c, h * d.asp * s, h * s * Math.abs(o.flip), o.ang + up + wob * o.flip, up ? -1 : 1, d.i, sway, ...d.uv, 1, 1, 1, 0, o.phase * 0.1, 0, 1, o.alpha ?? 1); };
    if (o.fin && o.fin !== 'none') put('fin_' + o.fin, an.fx, an.fy, 0.34, o.fin === 'flame' ? 2.4 : 0.5, -0.12); if (o.hat && o.hat !== 'none' && an.hx !== null) { const halo = o.hat === 'halo'; put('hat_' + o.hat, an.hx, an.hy - (halo ? 0.02 : 0), an.hs * (halo ? 1.1 : 1), 0, halo ? 0 : -0.1); }
  }

  frame(dt, me, alpha, hero) {
    this.frameNo = (this.frameNo || 0) + 1; this.snakes = []; if (this.coming.length && this.formLayer(this.coming[0]) >= 0) this.coming.shift(); this.paintJobs(hero ? clamp(dt * 400, 7, 45) : clamp(dt * 200, 3, 20));
    const gl = this.gl, w = this.w, cam = this.cam, ps = this.ps; this.time += dt; this.asp = this.W / this.H; const T = this.time;
    if (this.thumbs.length) this.runThumbs(); const fin = !!(hero && w); if (fin) { me = null; this.texts.length = 0; } // Niederlage: nur der Räuber im abgedunkelten Meer
    // Kamera
    if (me) {
      const x = lerp(me.px, me.x, alpha), y = lerp(me.py, me.y, alpha); let th = viewOf(me.S, me.L) * (w.boss ? 1.22 : 1) * (this.asp < 1 ? 1.32 : this.asp < 1.4 ? 1.12 : innerHeight < 520 ? 0.82 : 1); if (me.boosting) th *= 1.05;
      if (this.snap) { cam.x = x; cam.y = y; cam.h = th * 0.55; this.snap = false; } cam.h = damp(cam.h, th, 1.6, dt); cam.lx = damp(cam.lx || 0, me.vx * 0.22, 2, dt); cam.ly = damp(cam.ly || 0, me.vy * 0.16, 2, dt); cam.x = damp(cam.x, x + cam.lx, 7, dt); cam.y = damp(cam.y, y + cam.ly, 7, dt);
      const hw = (cam.h * this.asp) / 2; cam.x = clamp(cam.x, Math.min(hw - 500, this.W0 / 2), Math.max(this.W0 - hw + 500, this.W0 / 2)); cam.y = clamp(cam.y, cam.h / 2 - 30, WORLD_H + 260 - cam.h / 2);
    } else if (!w) { cam.x = 2600 + Math.sin(T * 0.028) * 1500; cam.h = this.asp < 1 ? 1250 : 1000; cam.y = damp(cam.y, this.floor(cam.x) - (this.asp < 1 ? 420 : 330), 3, dt); }
    cam.sh = Math.max(0, cam.sh - dt * (cam.sh * 3 + 6)); const sh = cam.sh * (cam.h / 1000);
    const V = (this.view = { x: cam.x + Math.sin(T * 47) * sh, y: cam.y + Math.cos(T * 53) * sh, h: cam.h, w: cam.h * this.asp }); this.upx = V.h / (this.css || 700); const X0 = V.x - V.w / 2, X1 = V.x + V.w / 2, Y0 = V.y - V.h / 2, Y1 = V.y + V.h / 2;
    this.palette(dt); const pal = this.pal, dk = fin ? 0.62 : w ? w.dark : 0; this.L = dk > 0 ? { ...pal, sunK: pal.sunK * (1 - dk * 0.75), ambK: pal.ambK * (1 - dk * 0.6), caus: pal.caus * (1 - dk) } : pal;
    const dep = clamp(V.y / WORLD_H, 0, 1), fk = 1 - dk * 0.8; this.fogA = pal.mid.map((v, i) => lerp(lerp(v, pal.top[i], 0.35), v, dep) * fk); this.fogB = pal.bot.map((v, i) => lerp(pal.mid[i], v, 0.45 + dep * 0.4) * fk);
    // Lichter
    this.nl = 0; this.lp ||= new Float32Array(56); this.lc ||= new Float32Array(42);
    if (me && !me.dead) { const lk = me.perk === 'light' ? 1.7 : 1, dark = 1 - this.L.sunK; this.light(me.x, me.y, 320 * lk + me.L * 2.4, me.frenzy > 0 ? [1, 0.6, 0.25] : [0.65, 0.85, 1], (0.15 + dark * 0.75) * lk); const C = FORMS[me.form]; if (C) this.light(me.x, me.y, 260 + me.L * 2.2, hex(C.c[0]), 0.35 + dark * 0.5); if (me.act.shield) this.light(me.x, me.y, me.L * 2, [0.3, 0.6, 1], 1); if (me.act.poison) this.light(me.x, me.y, me.L * 3, [0.4, 1, 0.1], 1); }
    if (w && !fin) { if (w.boss) this.light(w.boss.x, w.boss.y, w.boss.L * 1.1, hex(w.boss.def.col), 0.75 * w.boss.alpha); for (const h of w.hazards) if (h.k === 'bolt' || h.k === 'mine') this.light(h.x, h.y, h.r * 5, hex(h.col), 0.9); for (const f of w.fish) if ((f.sp.id === 'jelly' || f.sp.id === 'angler' || f.sp.id === 'lantern') && f.x > X0 - 300 && f.x < X1 + 300 && f.y > Y0 - 300 && f.y < Y1 + 300) this.light(f.x, f.y, f.L * 2.6 + 120, f.sp.id === 'angler' ? [0.5, 1, 0.85] : [0.25, 0.95, 0.9], 0.75); for (const it of w.items) if (it.open) this.light(it.x, it.y - 60, 420, [1, 0.75, 0.25], 1.2); }

    // 1) Wasser
    this.full('bg', this.fbg, (u) => { gl.uniform2f(u.uSize, V.w, V.h); gl.uniform1f(u.uRay, pal.rays * fk); gl.uniform1f(u.uSurf, pal.surf); gl.uniform1f(u.uStars, pal.stars); gl.uniform3fv(u.uTop, pal.top.map((v) => v * fk)); gl.uniform3fv(u.uMid, pal.mid.map((v) => v * fk)); gl.uniform3fv(u.uBot, pal.bot.map((v) => v * fk)); gl.uniform3fv(u.uRayC, pal.ray); gl.uniform3fv(u.uGlow, pal.glow); gl.uniform4f(u.uCave, this.q.scale < 0.6 ? 0 : pal.caveK * (fin ? 0.4 : 1), pal.caveP, pal.caveG, pal.caveR); gl.uniform1f(u.uH, WORLD_H); });
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.fbg.t); this.full('copy', this.f0, (u) => gl.uniform1i(u.uT, 0));

    // 2) Ferne Kulissen
    const fd = clamp((this.floor(cam.x) - V.y - V.h * 0.5) / 2600, 0, 1), us = V.h / 1000;
    this.lay.forEach((l, li) => { if (li === 0 && this.q.scale < 0.6) return; const base = V.y + V.h * (0.38 + li * 0.045) + fd * V.h * (0.12 + li * 0.24), ox = V.x * l.par, gy = (x) => base + (Math.sin(x * 0.0031 + l.seed) * 46 + Math.sin(x * 0.0083 + l.seed * 2) * 22) * us, sx = (x) => V.x + (x - ox) * us, lx = (x) => (x - V.x) / us + ox; for (const it of l.a) { const x = sx(it.x); if (x < X0 - it.w * us || x > X1 + it.w * us) continue; this.putDeco(it, x, gy(it.x) + 30 * us, us, l.fog); } this.drawDeco([1.4, 0.7, 0][li], 4); if (base < Y1 + 80 * us) this.terrain((x) => gy(lx(x)), X0 - 20, X1 + 20, l.fog); if (li === 0) this.giants(V, us); if (li === 1) { this.bgSchools(dt, V, us); this.lanterns(V, us); } });
    // Dunst zwischen Kulisse und Spielebene

    // 3) Meeresboden + Deko dahinter
    const vis = this.items.filter((it) => it.x > X0 - it.w && it.x < X1 + it.w), showFloor = Y1 > this.floor(V.x) - 1700;
    if (showFloor) { for (const it of vis) if (it.d.big) this.putDeco(it, it.x, this.floor(it.x) + 40, 1, 0.4); this.drawDeco(0, 1); this.terrain(this.floor, X0 - 20, X1 + 20, 0); const back = vis.filter((i) => !i.d.big && !inFront(i)).sort((a, b) => a.z - b.z); for (const it of vis) if (!it.d.big && !it.crab) this.shadow(it.x, this.floor(it.x) + it.y + 2, it.w * 0.62, 0.42); if (w && !fin) { for (const f of w.fish) { if (f.dead || f.x < X0 - f.L || f.x > X1 + f.L) continue; const fy = this.floor(f.x), g = fy + 62 - f.y; if (g < 640) this.shadow(f.x, fy + 62, f.L * (0.42 + g * 0.0004), 0.5 * (1 - g / 640) * (f.kind === 'boss' ? f.alpha : 1)); } for (const it of w.items) if (it.k === 'chest') this.shadow(it.x, it.y + 14, 70, 0.5); } this.flushParts(); for (const it of back) this.putFloor(it, T); if (w) for (const it of w.items) if (it.k === 'chest') { const d = this.deco[it.open ? 'chestOpen' : 'chest'], h = (it.small ? 58 : 105) * (it.open ? 1.12 : 1) * (1 + (it.open ? 0 : 0.025 * Math.sin(T * 3))); this.bd.push(it.x, it.y + 16, h * d.asp, h, 0, 1, d.i, 0, ...d.uv, 1, 1, 1, 0, 0, 0, 1, it.open ? Math.min(1, it.life / 1.5) : 1); } this.drawDeco(0, 1); }

    // 4) Effekte hinter Fischen, Fische, Aufsätze
    if (w && !fin) this.worldBack(w, me, T); this.ambient(dt, V, X0, X1, Y0, Y1); ps.update(dt); ps.draw(this.bp, true); this.flushParts();
    const labels = [];
    if (w && !fin) this.worldFish(w, me, dt, alpha, X0, X1, Y0, Y1, labels); if (hero) this.hero(hero, dt, V); else this.hk = 0;
    this.flushParts(); this.drawFish(); this.wear.forEach((o) => this.putWear(o)); this.drawDeco();
    // 5) Deko davor, Effekte davor
    if (showFloor) { for (const it of vis.filter((i) => !i.d.big && inFront(i)).sort((a, b) => a.z - b.z)) this.putFloor(it, T); this.drawDeco(0, 1); }
    if (w && !fin) this.worldFront(w, me, T, V); if (!this.calm) this.motes(V, T); ps.draw(this.bp, false); this.flushParts();
    { const ox = V.x * 1.45, f0 = V.y + (this.floor(V.x) - V.y) * 1.22 + 250 * us, fy = Math.max(f0, Y1 + 30 * us); if (f0 - 640 * us < Y1) { for (const it of this.front) { const x = V.x + (it.x - ox); if (x > X0 - 500 && x < X1 + 500) this.putDeco(it, x, fy, Math.min(1.5, us), 0.35, 0.16, w ? 0.7 : 0.96); } this.drawDeco(2.2); } }

    // 6) Nachbearbeitung
    if (this.q.bloom) { let src = this.f0; for (let i = 0; i < 5; i++) { const m = this.mip[i]; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.t); gl.disable(gl.BLEND); this.full('down', m, (u) => { gl.uniform1i(u.uT, 0); gl.uniform2f(u.uPx, 1 / src.w, 1 / src.h); gl.uniform1f(u.uTh, i ? 0 : 0.92); }); src = m; } gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = 4; i > 0; i--) { gl.bindTexture(gl.TEXTURE_2D, this.mip[i].t); this.full('up', this.mip[i - 1], (u) => { gl.uniform1i(u.uT, 0); gl.uniform2f(u.uPx, 0.5 / this.mip[i].w, 0.5 / this.mip[i].h); gl.uniform1f(u.uK, 0.85); }); } gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
    const fx = this.fx; fx.hurt = Math.max(0, fx.hurt - dt * 2); fx.flash = Math.max(0, fx.flash - dt * 1.8); fx.ink = damp(fx.ink, w && w.inkT > 0 ? 1 : 0, 2.5, dt); if (w && w.inkT > 0) w.inkT -= dt; const low = me && !me.dead && me.hp < me.maxHp * 0.3 && me.maxHp > 1 ? 0.35 + 0.2 * Math.sin(T * 7) : 0;
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.mip[0].t); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.f0.t); gl.disable(gl.BLEND);
    this.full('post', null, (u) => { gl.uniform1i(u.uT, 0); gl.uniform1i(u.uB, 1); gl.uniform1f(u.uBloom, this.q.bloom ? 0.34 : 0); gl.uniform1f(u.uHurt, Math.max(fx.hurt, low)); gl.uniform1f(u.uInk, fx.ink < 0.01 ? 0 : fx.ink); gl.uniform1f(u.uDark, dk); const fl = fx.flash * 0.6; gl.uniform3f(u.uTintC, fl * 0.5 + (me?.frenzy > 0 ? 0.35 : 0), fl + (me?.frenzy > 0 ? 0.12 : 0), fl); gl.uniform2f(u.uCenter, fin ? hero.x : me ? (me.x - V.x) / V.w + 0.5 : 0.5, fin ? 1 - hero.y : me ? 0.5 - (me.y - V.y) / V.h : 0.5); gl.uniform1f(u.uAsp, this.asp); gl.uniform4f(u.uRf, this.q.scale < 0.6 ? 0 : pal.rays * fk * 0.5 * (1 - dep * 0.6), V.x * 0.00006, dep, V.w); gl.uniform3fv(u.uRayC, pal.ray); }); gl.enable(gl.BLEND);
    // 7) Beschriftung (über allem, ohne Bloom)
    for (const l of labels) this.text(...l); for (let i = this.texts.length - 1; i >= 0; i--) { const t = this.texts[i]; t.t += dt; if (t.t > t.life) { this.texts.splice(i, 1); continue; } const k = t.t / t.life, s = t.px * (k < 0.15 ? 0.5 + (k / 0.15) * 0.65 : 1.15 - Math.min(0.15, (k - 0.15) * 0.6)); this.text(t.s, t.x, t.y - k * 60 * this.upx, s, t.c, 1 - k ** 3); }
    if (this.bt.count) { const u = this.use('text'); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tGly); gl.uniform1i(u.uT, 0); this.bt.flush(); }
  }
  /** weicher Schatten am Meeresgrund */
  shadow(x, y, s, a) { this.bp.push(x, y, s, 0, 0, 0, 0, a, 16, 0, 0.2, 0); }
  flushParts() { if (!this.bp.count) return; this.use('part'); this.bp.flush(); }
  putFloor(it, T) { let x = it.x, r = it.rot; if (it.crab) { x += Math.sin(T * 0.35 + it.crab) * 150; r = Math.sin(T * 9 + it.crab) * 0.05 * Math.abs(Math.cos(T * 0.35 + it.crab)); const o = it.rot; it.rot = r; this.putDeco(it, x, this.floor(x) + it.y, 1, 0); it.rot = o; return; } this.putDeco(it, x, this.floor(x) + it.y, 1, (1 - it.z) * 0.14, 0.84 + it.z * 0.2); }

  zoneAt() { return ZONES[this.themed && this.w ? this.w.theme : ZONES.findIndex((q) => q.id === this.zones[this.zi(this.view.x)].id)]; }
  /** Riesen, die weit hinten vorbeiziehen: im Riff Schildkröten und Rochen, in der Tiefe Kalmare und Wale */
  giants(V, us) {
    const T = this.time, life = this.zoneAt().life; life.forEach(([sp, size, n], k) => { for (let i = 0; i < n; i++) { const q = k * 7.3 + i * 3.1, dir = k % 2 ? -1 : 1, up = SPECIES[sp]?.upright, span = V.w / us + 1800, sx = (((q * 977 + dir * T * (14 + (q % 3) * 6) - V.x * 0.2) % span) + span) % span - span / 2, y = -0.3 + ((q * 0.37) % 1) * 0.42 + Math.sin(T * 0.13 + q) * 0.05; this.putFish({ layer: sp, anim: sp, x: V.x + (sx + (i % 2) * 90) * us, y: V.y + y * V.h, ang: up ? 0 : (dir > 0 ? 0 : Math.PI) + Math.sin(T * 0.21 + q) * 0.09, flip: dir, L: size * (1 - i * 0.17) * us, phase: T * 1.7 + q, amp: 0.7, fog: 0.72, glow: 1.4 }); } }); this.drawFish();
  }
  /** Leuchtende Wesen der Tiefe: Quallenschwärme und lange Lichterketten (Staatsquallen) */
  lanterns(V, us) {
    const st = this.pal.stars; if (st < 0.3) return; const T = this.time, c = this.pal.glow, r = this.pal.rim, span = V.w / us + 700;
    for (let i = 0; i < 9; i++) { const q = i * 0.618, sx = ((((q * 1900 + Math.sin(T * 0.1 + i) * 60 - V.x * 0.34) % span) + span) % span) - span / 2, x = V.x + sx * us, y = V.y + (((i * 0.37) % 1) * 0.62 - 0.4 + Math.sin(T * 0.35 + i * 2) * 0.03) * V.h, L = (34 + ((i * 29) % 40)) * us; this.bp.push(x, y, L * 1.5, 0, ...(i % 2 ? c : r), (0.4 + 0.16 * Math.sin(T * 1.3 + i)) * st, 0, 0, 1, T); this.putFish({ layer: 'jelly', anim: 'jelly', x, y, ang: Math.sin(T * 0.4 + i) * 0.2, flip: 1, L, phase: T * 3 + i * 2, amp: 0.8, fog: 0.1, glow: 1.9, tint: i % 2 ? c.map((v) => 0.5 + v * 0.6) : undefined }); }
    if (!this.calm) for (let k = 0; k < 2; k++) { const sx = ((((k * 1130 + 300 + T * (k ? -9 : 7) - V.x * 0.3) % span) + span) % span) - span / 2, y0 = -0.24 + k * 0.2; for (let i = 0; i < 26; i++) { const u = i / 25, x = V.x + (sx + (u - 0.5) * 620) * us, y = V.y + (y0 + Math.sin(u * 5 + T * 0.35 + k * 2) * 0.07) * V.h, p = 0.35 + 0.65 * Math.max(0, Math.sin(u * 12 - T * 2.4)) ** 2; this.bp.push(x, y, (9 + 5 * p) * us, 0, ...(k ? r : c), p * st * 0.8, 0, 0, 1, T); if (i % 2) this.bp.push(x, y + 26 * us, 22 * us, 1.57 + Math.sin(T + i) * 0.2, ...(k ? r : c), 0.13 * st, 17, 0.1, 0.12, T); } }
    this.flushParts(); this.drawFish();
  }
  bgSchools(dt, V, us) {
    const z = this.zoneAt(), small = Object.keys(z.fish).filter((k) => !SPECIES[k].upright && SPECIES[k].tier <= 5).sort((a, b) => SPECIES[a].tier - SPECIES[b].tier); const span = V.w / us + 900;
    for (const s of this.schools) { s.x += s.sp * dt; let sx = (s.x - V.x * 0.42) % span; if (sx < 0) sx += span; const big = s.i > 4, sp = big ? Object.keys(z.fish).filter((k) => SPECIES[k].tier >= 5 && !SPECIES[k].upright)[0] || small[0] : small[Math.floor(s.pick * Math.min(4, small.length))]; const n = big ? 1 : s.off.length;
      for (let i = 0; i < n; i++) { const o = s.off[i], x = V.x + (sx - span / 2 + o[0] * 130 + Math.sin(this.time * 0.6 + o[2] * 9) * 12) * us, y = V.y + (s.y * 1000 + o[1] * 60 + Math.sin(this.time * 0.8 + o[2] * 20) * 9) * us; this.putFish({ layer: sp, anim: sp, x, y, ang: s.sp > 0 ? 0 : Math.PI, flip: s.sp > 0 ? 1 : -1, L: (big ? 230 : s.s * (1.4 + o[2] * 0.6)) * us, phase: this.time * (big ? 3 : 9) + o[2] * 9, amp: 0.55, fog: big ? 0.74 : 0.52 }); } }
    this.drawFish();
  }
  motes(V, T) { const n = 60, k = V.h / 1000, W = V.w * 1.2, H = V.h * 1.2, st = this.pal.stars; for (let i = 0; i < n; i++) { const a = (i * 0.61803) % 1, b = (i * 0.41421) % 1, d = 0.6 + ((i * 7) % 10) / 14; let x = (a * W - V.x * d * 0.9 + T * 14 * (b - 0.5) * k) % W, y = (b * H - V.y * d * 0.9 - T * (6 + a * 14) * k) % H; if (x < 0) x += W; if (y < 0) y += H; const g = i % 3 === 0; this.bp.push(V.x - W / 2 + x, V.y - H / 2 + y, (g ? 5.5 : 3) * k * d, 0, g && st > 0.3 ? 0.3 : 0.75, 0.95, 1, (0.16 + 0.14 * Math.sin(T * (1 + a) + i)) * (g ? 1.5 : 1), 0, 0, 1, 0); } }
  ambient(dt, V, X0, X1, Y0, Y1) { const ps = this.ps; for (const x of this.vents) if (x > X0 && x < X1 && Math.random() < dt * 5 && Math.sin(this.time * 0.4 + x) > -0.2) { const y = this.floor(x); if (y < Y1 + 300) ps.add({ k: 1, x: x + (Math.random() - 0.5) * 18, y: y - 6, s: 2.5 + Math.random() * 8, life: 6, up: 120, dr: 1.2, c: [0.8, 0.97, 1], al: 0.8, rot: Math.random(), back: Math.random() < 0.6 }); } if (Math.random() < dt * 4) ps.add({ k: 1, x: lerp(X0, X1, Math.random()), y: lerp(V.y, Y1, Math.random()), s: (1.5 + Math.random() * 6) * (V.h / 1000), life: 4.5, up: 90, dr: 1.3, c: [0.8, 0.97, 1], al: 0.55, rot: Math.random() }); }

  worldBack(w, me, T) {
    const b = this.bp;
    if (w.cfg.gates && me) for (const z of w.zones) if (z.x0 > 0 && Math.abs(z.x0 - this.view.x) < this.view.w * 0.6 + 200) { const lock = me.stage < z.stage, H = 2300; b.push(z.x0, 2100, lock ? 130 : 80, 0, ...(lock ? [1, 0.32, 0.22] : [0.25, 1, 0.85]), lock ? 0.95 : 0.35, 10, 0, H / 130, T); }
    if (w.ring) b.push(w.ring.x, w.ring.y, w.ring.r * 1.0, 0, 0.8, 0.35, 1, 0.95, 13, 0, 1, T);
    for (const it of w.items) { const v = it; if (v.k === 'orb') { const c = [[0.3, 1, 0.75], [1, 0.75, 0.3], [0.45, 0.8, 1], [1, 0.5, 0.85]][v.hue || 0], s = 17 + 2 * Math.sin(T * 3 + v.id); b.push(v.x, v.y + Math.sin(T * 1.5 + v.id) * 5, s * Math.max(1, this.view.h / 1500), 0, ...c, Math.min(1, v.age * 2), 11, 0, 1, T); } else if (v.k === 'coin') { const s = (13 + Math.min(16, v.v ** 0.6 * 1.8)) * Math.max(1, this.view.h / 1350), al = v.life < 3 ? 0.5 + 0.5 * Math.sin(T * 14) : 1; b.push(v.x, v.y, s * 1.9, 0, 1, 0.7, 0.2, 0.28 * al, 0, 0, 1, 0); b.push(v.x, v.y + (v.still ? Math.sin(T * 2 + v.id) * 4 : 0), s, 0, 1, 1, 1, al, 5, 0, 1, T * 4 + v.id * 1.3); } else if (v.k === 'chest' && !v.open) b.push(v.x, v.y - (v.small ? 20 : 40), v.small ? 70 : 150, 0, 1, 0.75, 0.25, 0.3 + 0.12 * Math.sin(T * 2.4), 0, 0, 1, 0); }
    for (const h of w.hazards) { const c = hex(h.col || h.by?.def?.col || '#ff5040'); if (h.k === 'circle') { const k = clamp(h.t / h.warn, 0, 1); b.push(h.x, h.y, h.r, 0, 1, 0.25 + 0.2 * (1 - k), 0.2, 0.95, 7, 0, 1, k); } else if (h.k === 'line') { b.push(h.x + (Math.cos(h.ang) * h.len) / 2, h.y + (Math.sin(h.ang) * h.len) / 2, h.len / 2, h.ang, 1, 0.3, 0.22, 0.85, 9, 0, h.w / (h.len / 2), clamp((h.t / h.warn) * 1.4, 0, 1)); } }
  }
  worldFish(w, me, dt, alpha, X0, X1, Y0, Y1, labels) {
    this.wear = []; const list = w.fish.filter((f) => !f.dead).sort((a, b) => a.S - b.S || a.id - b.id), seen = new Set(), T = this.time;
    for (const f of list) {
      seen.add(f.id); let v = this.vis.get(f.id); if (!v) this.vis.set(f.id, (v = { ph: Math.random() * 9, flip: Math.cos(f.ang) < 0 ? -1 : 1, mouth: 0, bend: 0, L: f.L * (f.age < 0.5 ? 0.3 : 1), flash: 0, amp: 0.5, a: 0, layer: f.sp.id }));
      const x = lerp(f.px, f.x, alpha), y = lerp(f.py, f.y, alpha); let ang = f.pang + angDiff(f.pang, f.ang) * alpha; const sp = hypot(f.vx + f.kx, f.vy + f.ky);
      v.a = Math.min(1, v.a + dt * 2.5); v.L = damp(v.L, f.L, 6, dt); v.flash = Math.max(0, v.flash - dt * 5); v.gulp = Math.max(0, (v.gulp || 0) - dt * 4.5); v.evo = Math.max(0, (v.evo || 0) - dt * 1.4);
      const wantA = clamp(0.3 + sp / 420, 0.3, f.boosting ? 1.5 : 1.15); const glide = f.boosting || f.dash > 0 ? 1 : 0.72 + 0.38 * Math.sin(T * (0.7 + (f.id % 7) * 0.09) + f.id * 1.7); v.amp = damp(v.amp, wantA * glide, 5, dt); v.ph += dt * (3.2 + sp * 0.026) * clamp((90 / f.L) ** 0.38, 0.42, 1.3) * (f.boosting ? 1.35 : 1); v.bend = damp(v.bend, clamp((f.turn || 0) * 0.9, -0.75, 0.75), 6, dt);
      const cs = Math.cos(ang); if (Math.abs(cs) > 0.12) v.fl = cs < 0 ? -1 : 1; v.flip = damp(v.flip, v.fl || 1, 13, dt); v.mouth = damp(v.mouth, v.gulp > 0.4 ? 0.1 : f.mouth, f.mouth > v.mouth ? 16 : 11, dt);
      if (x < X0 - v.L || x > X1 + v.L || y < Y0 - v.L || y > Y1 + v.L) { if (!f.spine) continue; }
      let flip = Math.abs(v.flip) < 0.12 ? 0.12 * Math.sign(v.flip || 1) : v.flip, C = f.form && FORMS[f.form], up = C ? ART[f.form].upright : f.sp.upright; if (up) { ang = f.sp.id === 'jelly' ? 0 : clamp(f.vy * 0.0006, -0.4, 0.4) * (v.fl || 1); if (f.sp.id === 'jelly') flip = 1; }
      const boss = f.kind === 'boss', idle = TEETH[f.sp.id] ? 0.1 : 0, invis = f.act.invis ? (f === me ? 0.38 + 0.06 * Math.sin(T * 5) : 0.06) : 1, blink = f.inv > 0 && f.inv < 90 && !boss && f.age > 0.4 ? 0.88 + 0.12 * Math.sin(T * 22) : 1;
      const o = { form: boss ? null : f.form, layer: boss ? f.def.layer : f.sp.id, anim: boss ? f.def.anim : f.sp.id, x, y, ang, flip, L: v.L * (1 + Math.sin(v.gulp * Math.PI) * 0.07 + v.evo * 0.16 * Math.sin(v.evo * 20)), skin: f.skin || 0, phase: v.ph, amp: v.amp, bend: up ? 0 : v.bend, mouth: Math.max(v.mouth, idle, boss ? f.mouth : 0), flash: Math.max(v.flash, v.evo * 0.9, boss && f.stun > 0 ? 0.12 + 0.1 * Math.sin(T * 10) : 0), glow: 1 + (f.frenzy > 0 ? 0.6 : 0) + (boss ? 0.5 + 0.3 * Math.sin(T * 3) : 0), status: f.weakT > 0 ? 1 : f.frenzy > 0 ? 2 : me && f !== me && !boss ? this.mark(f, me, x, y) : 0, alpha: v.a * invis * blink * (boss ? f.alpha : 1), hat: f.hat, fin: f.fin, tint: f.kind === 'npc' ? this.npcTint(f) : undefined };
      if (up && !C && f.sp.id === 'seahorse' && (v.fl || 1) < 0) { o.ang = Math.PI + ang; }
      if (f.spine) { o.flip = v.fl || 1; o.L = f.L * 0.62; o.spine = new Float32Array(f.spine.flat()); }
      const pow = C ? 0.75 + (f.stage || 0) * 0.08 : 1; if (C && (C.spine || hasBands(C))) { // Bahn merken: Schlangenleib und Lichtbänder
        const hx = x + Math.cos(ang) * v.L * (C.spine ? 0.5 : 0.1), hy = y + Math.sin(ang) * v.L * (C.spine ? 0.5 : 0.1), H = (v.path ||= []), l = H[0]; if (l && hypot(l[0] - hx, l[1] - hy) > v.L * 3) H.length = 0; if (!H.length || hypot(H[0][0] - hx, H[0][1] - hy) > v.L * 0.07) { H.unshift([hx, hy]); if (H.length > 46) H.pop(); }
        if (C.spine) { o.spine = this.snake(f.form, H, hx, hy, ang, v.L, T); o.flip = v.fl || 1; o.ang = 0; } if (invis === 1 && hasBands(C) && !this.calm) ribbons(this.bp, C, [[hx, hy], ...H.slice(0, 26)], v.L, T, pow); }
      if (C && invis === 1 && (!f.aura || f.aura === 'none')) formAura(this.bp, C, x, y, v.L * C.k * 0.95, T, pow, v.fl || 1);
      if (f.aura && f.aura !== 'none' && invis === 1) drawAura(this.bp, f.aura, x, y, v.L, T); this.putFish(o); if (f.hat !== undefined || f.fin !== undefined) if (!f.spine) this.wear.push(o);
      const tx = x - Math.cos(ang) * v.L * 0.45, ty = y - Math.sin(ang) * v.L * 0.45; if ((f.kind !== 'npc' || f.boosting) && invis === 1 && sp > 60) { if (!(C && (!f.trail || f.trail === 'none') && formTrail(this.ps, C, tx, ty, v.L, ang, T, dt * (f.boosting ? 48 : 26)))) emitTrail(this.ps, f.trail || 'none', tx, ty, v.L, ang, T, dt * (f.boosting ? 60 : f.trail && f.trail !== 'none' ? 32 : 9)); }
      if (f.boosting && Math.random() < dt * 26) this.ps.add({ k: 14, x: tx + (Math.random() - 0.5) * v.L * 0.3, y: ty + (Math.random() - 0.5) * v.L * 0.3, vx: f.vx * 0.3, vy: f.vy * 0.3, s: v.L * 0.4, asp: 0.045, rot: ang, life: 0.35, c: [0.7, 0.95, 1], al: 0.5, back: true });
      if (f.rare && Math.random() < dt * 22) this.ps.add({ k: 2, x: x + (Math.random() - 0.5) * v.L, y: y + (Math.random() - 0.5) * v.L * 0.5, s: 14 + v.L * 0.08, life: 0.9, c: [1, 0.85, 0.35], vr: 2, up: 30 });
      if (f.ai?.target === me && me && !boss && invis > 0.2 && f.S > me.S) this.text('!', x, y - v.L * (up ? 0.3 : f.sp.h * 0.5 + 0.03) - 46 * this.upx, 34 + 5 * Math.sin(T * 12), [1, 0.3, 0.22], v.a);
      if (this.labels && !boss && me && invis > 0.2) this.label(f, me, x, y, v, labels, up);
    }
    for (let i = this.ghosts.length - 1; i >= 0; i--) { const g = this.ghosts[i]; g.t += dt / 0.17; if (g.t >= 1 || !this.layer[g.f.sp.id] && this.layer[g.f.sp.id] !== 0) { this.ghosts.splice(i, 1); continue; } const b = g.by, k = g.t, m = b.L * (0.34 - 0.2 * k), mx = b.x + Math.cos(b.ang) * m, my = b.y + Math.sin(b.ang) * m; g.x = lerp(g.f.x, mx, k); g.y = lerp(g.f.y, my, k); this.putFish({ form: g.f.form, layer: g.f.sp.id, anim: g.f.sp.id, x: g.x, y: g.y, ang: g.f.ang + k * 0.6, flip: g.v.fl || 1, L: g.f.L * (1 - k * 0.8), skin: g.f.skin, phase: this.time * 30, amp: 1.2, mouth: 0.6, alpha: 1 - k * k }); }
    if (this.spirit) { // Der eigene Fisch steigt als Geist mit Heiligenschein auf
      const s = this.spirit; s.t += dt * 1.6; if (s.t > 3.2 || !me?.dead) this.spirit = null; else { const o = { form: s.f.form, soul: 1, layer: s.f.sp.id, anim: s.f.sp.id, x: s.x + Math.sin(s.t * 2.4) * s.f.L * 0.12, y: s.y - s.t * (60 + s.f.L * 0.35), ang: Math.cos(s.f.ang) < 0 ? Math.PI : 0, flip: Math.cos(s.f.ang) < 0 ? -1 : 1, L: s.f.L, skin: 7, phase: s.t * 7, amp: 0.5, alpha: Math.min(1, s.t * 2) * clamp((3.2 - s.t) / 1.2, 0, 1), glow: 1.4, hat: 'halo' }; this.putFish(o); this.wear.push(o); } }
    if (this.vis.size > 400) for (const id of this.vis.keys()) if (!seen.has(id)) this.vis.delete(id);
  }
  /** Umrandung: 3 = gefährlich, 4 = Beute, 5 = selten; Nachkommateil = Stärke (nah = deutlicher) */
  mark(f, me, x, y) {
    const e = (q) => q.S * (q.weakT > 0 ? 0.75 : 1), k = f.rare ? 5 : !f.gentle && !f.sp.neutral && e(f) >= e(me) * ratioFor(f, me) ? 3 : e(me) >= e(f) * ratioFor(me, f) ? 4 : 0; if (!k) return 0;
    const n = 1 - clamp((hypot(x - me.x, y - me.y) - f.L * 0.4) / (this.view.h * (k === 3 ? 0.75 : 0.55)), 0, 1); return k + clamp((k === 3 ? 0.4 : 0.48) + n * 0.5, 0, 0.94);
  }
  npcTint(f) { return (f._tint ||= (() => { const h = (f.id * 0.618) % 1, k = 0.12; return [1 - k / 2 + k * h, 1 - k / 2 + k * ((h * 7) % 1), 1 - k / 2 + k * ((h * 13) % 1)]; })()); }
  label(f, me, x, y, v, out, up) {
    const oy = y - v.L * (up ? 0.3 : f.sp.h * 0.5 + 0.03) - 15 * this.upx, n = Math.max(1, Math.round(f.S)); let c = [1, 1, 1];
    if (f !== me) { const q = Math.floor(this.mark(f, me, x, y)), danger = q === 3, eat = q > 3; c = f.sp.id === 'jelly' && me.S < f.S * 1.6 ? [0.5, 1, 0.95] : danger ? [1, 0.36, 0.3] : eat ? [0.62, 1, 0.5] : f.gentle ? [0.8, 0.9, 1] : [1, 0.86, 0.35]; }
    out.push([n, x, oy, f === me ? 21 : f.kind === 'rival' ? 18 : clamp(12 + (v.L / this.view.h) * 40, 12, 20), c, v.a * (f.kind === 'npc' ? 0.88 : 1)]);
    if (f.kind === 'rival') out.push([f.name, x, oy - 19 * this.upx, 14, [0.92, 0.97, 1], 0.95 * v.a]);
    if (f.kind !== 'npc' && f !== me && f.hp < f.maxHp) { const w = 26 * this.upx; this.bp.push(x, oy + 16 * this.upx, w, 0, 0.1, 0.1, 0.15, 0.7, 14, 0, 0.1, 0); this.bp.push(x - w * (1 - f.hp / f.maxHp), oy + 16 * this.upx, w * (f.hp / f.maxHp), 0, 1, 0.4, 0.3, 1, 14, 0, 0.12, 0); }
  }
  worldFront(w, me, T, V) {
    const b = this.bp;
    for (const f of w.fish) { if (f.dead) continue; const v = this.vis.get(f.id); if (!v) continue;
      if (f.act.shield) b.push(f.x, f.y, v.L * 0.68, 0, 0.35, 0.72, 1, 0.95 * Math.min(1, f.act.shield * 2), 8, 0, 1, T); else if (f.kind === 'player' && f.inv > 0.8 && f.inv < 90) b.push(f.x, f.y, v.L * 0.66, 0, 0.5, 1, 0.85, 0.5, 8, 0, 1, T);
      if (f.act.magnet) for (let i = 0; i < 3; i++) { const k = 1 - ((T * 0.9 + i / 3) % 1); b.push(f.x, f.y, (560 + f.L) * k + v.L * 0.3, 0, 1, 0.78, 0.2, 0.55 * (1 - k) * Math.min(1, k * 5), 3, 0.08, 1, T); }
      if (f.act.poison) { const R = w.poisonR(f); b.push(f.x, f.y, R * 1.12, T * 0.35, 0.28, 0.72, 0.05, 0.34, 4, 0.3, 1, T); b.push(f.x, f.y, R, -T * 0.5, 0.5, 1, 0.1, 0.2, 4, 0.7, 1, T); if (Math.random() < 0.5) this.ps.add({ k: 1, x: f.x + (Math.random() - 0.5) * R * 1.5, y: f.y + (Math.random() - 0.5) * R * 1.5, s: 4 + Math.random() * 9, life: 1.2, up: 90, c: [0.6, 1, 0.2], rot: Math.random() }); }
      if (f.act.invis && f === me && Math.random() < 0.3) this.ps.add({ k: 2, x: f.x + (Math.random() - 0.5) * f.L * 0.8, y: f.y + (Math.random() - 0.5) * f.L * 0.4, s: 12 + f.L * 0.06, life: 0.6, c: [0.8, 0.7, 1] });
      if (f.stun > 0 && f.kind === 'boss') for (let i = 0; i < 5; i++) { const a = T * 3 + (i / 5) * TAU, hx = f.x + Math.cos(f.ang) * f.L * (f.spine ? 0 : 0.3), hy = f.y + Math.sin(f.ang) * f.L * (f.spine ? 0 : 0.3) - f.L * f.def.h * 0.55; b.push(hx + Math.cos(a) * 95, hy + Math.sin(a) * 26, 34, T * 2, 1, 0.9, 0.35, 1, 2, 0, 1, T); }
      if (me && me.perk === 'smell' && f !== me && f.hp < f.maxHp * 0.6 && f.kind !== 'boss') b.push(f.x, f.y, v.L * 0.7, 0, 1, 0.1, 0.1, 0.35 + 0.2 * Math.sin(T * 6), 3, 0.15, 1, T); }
    for (const h of w.hazards) { const c = hex(h.col || h.by?.def?.col || '#7fe8ff'); if (h.k === 'ring') { b.push(h.x, h.y, h.r, 0, ...c, clamp((h.max - h.r) / 300, 0, 1), 3, 60 / h.r, 1, T); b.push(h.x, h.y, h.r * 0.93, 0, ...c, 0.4 * clamp((h.max - h.r) / 300, 0, 1), 3, 40 / h.r, 1, T); } else if (h.k === 'bolt') { b.push(h.x, h.y, h.r * 2.6, h.t * 3, ...c, 1, 12, 0, 1, T); if (Math.random() < 0.6) this.ps.add({ k: 0, x: h.x, y: h.y, s: 18, life: 0.4, c, al: 0.6 }); } else if (h.k === 'mine') { const k = h.warn - h.t < 1 ? 0.5 + 0.5 * Math.sin(T * 26) : 0.5 + 0.2 * Math.sin(T * 5); b.push(h.x, h.y, 54, T, ...c, 1, 12, 0, 1, T); b.push(h.x, h.y, h.r, 0, c[0], c[1], c[2], 0.22 + 0.3 * k, 3, 0.05, 1, T); } }
  }

  // ───────────── Menü-Fisch & Vorschaubilder
  hero(h, dt, V) {
    this.wear = []; const T = this.time, s = (this.hs ||= { x: h.x, y: h.y, s: h.s, ph: 0 }); if (this.hk !== h.key) { if (!this.hk || h.jump) Object.assign(s, { x: h.x, y: h.y, s: h.s * (h.jump ? 0.6 : 1) }); this.hk = h.key; s.pop = 1; this.ps.bubbles(V.x + (h.x - 0.5) * V.w, V.y + (h.y - 0.5) * V.h, 18, V.h * 0.1, [V.h * 0.003, V.h * 0.01], V.h * 0.2); }
    for (const k of ['x', 'y', 's']) s[k] = damp(s[k], h[k], h.jump ? 2.6 : 6, dt); s.pop = Math.max(0, (s.pop || 0) - dt * 2.2); s.ph += dt * (h.jump ? 3.4 : 5.2);
    const F = h.flip || 1, L = s.s * V.h * (1 + 0.12 * Math.sin(s.pop * 9) * s.pop), x = V.x + (s.x - 0.5) * V.w + Math.sin(T * 0.7) * V.h * 0.012, y = V.y + (s.y - 0.5) * V.h + Math.sin(T * 1.1) * V.h * 0.014, C = h.form && FORMS[h.form], up = C ? ART[h.form].upright : SPECIES[h.sp]?.upright, ang = (F < 0 && !up ? Math.PI : 0) + (up ? 0 : Math.sin(T * 0.6) * 0.06), bite = h.jump ? 0.3 + 0.55 * Math.max(0, Math.sin(T * 1.3)) ** 3 : Math.max(0, Math.sin(T * 0.8) - 0.8) * 4;
    if (C && this.formLayer(h.form) < 0) { if (h.rar) stageLight(this.bp, x, y, L, T, h.rar.k, hex(h.rar.c), hex(h.rar.c2)); this.bp.push(x, y, L * 0.2, T * 4, 0.6, 0.95, 1, 0.6, 13, 0, 1, T); s.pop = 1; this.nl = 0; return; } // Bild entsteht noch
    const rv = h.show && reveal(this, h, x, y, L, T, dt, V), o = { form: h.form, layer: h.layer || h.sp, anim: h.anim || h.sp, x, y, ang, flip: F, L: L * (rv ? rv.pop : 1), tint: rv?.dark ? [0.05, 0.05, 0.12].map((v) => v * (1 - rv.dark * 0.7)) : undefined, flash: rv?.lit || 0, skin: h.skin, phase: s.ph, amp: h.jump ? 0.42 : 0.55, bend: Math.sin(T * 0.5) * 0.12, mouth: up ? 0 : Math.max(bite, TEETH[h.anim || h.sp] ? 0.12 : 0), glow: rv?.dark ? 0 : 1.1, hat: h.hat, fin: h.fin };
    if (h.spine) { const n = 26, len = L * 1.62; const spine = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const k = i / (n - 1); spine[i * 2] = x + F * len * (0.5 - k) * 0.82; spine[i * 2 + 1] = y + Math.sin(k * 7.5 - T * 1.8) * L * 0.13 * (0.25 + k); } o.spine = spine; }
    if (C && (C.spine || hasBands(C))) { const H = [], l = L * C.k; for (let i = 0; i < 40; i++) H.push([x + F * l * (0.52 - i * 0.068), y + Math.sin(i * 0.26 - T * 1.5) * l * 0.12 * Math.min(1, i / 8)]); if (C.spine) { o.spine = this.snake(h.form, H.map((q, i) => (i ? q : [x + F * l * 0.52, y])), x + F * l * 0.52, y, ang, L * 0.78, T, 0.6); o.ang = 0; } if (!rv?.dark && !this.calm && (!h.trail || h.trail === 'none')) ribbons(this.bp, C, H.slice(0, 26), L, T, 0.8); }
    // Seltene Stücke bekommen eine Bühne aus Licht
    if (h.rar && !rv?.dark) stageLight(this.bp, x, y, L, T, h.rar.k, hex(h.rar.c), hex(h.rar.c2));
    if (!rv?.dark) { if (h.aura && h.aura !== 'none') drawAura(this.bp, h.aura, x, y, L, T); else if (C) formAura(this.bp, C, x, y, L * C.k * 0.92, T, 1, F); } this.bp.push(x, y, L * 0.8, 0, 0.5, 0.9, 1, 0.16, 0, 0, 0.7, 0); this.putFish(o); if (!rv?.dark) this.wear.push(o); if (!rv?.dark && !(C && (!h.trail || h.trail === 'none') && formTrail(this.ps, C, x - F * L * 0.46, y, L, ang, T, dt * 18))) emitTrail(this.ps, h.trail || 'none', x - F * L * 0.46, y, L, ang, T, dt * (h.trail && h.trail !== 'none' ? 34 : 8));
    this.nl = 0; if (h.jump) { const c = hex(h.rim || '#ff4a5a'); this.light(x + F * L * 0.3, y - L * 0.45, L * 1.3, [1, 0.95, 0.9], 1.5); this.light(x - F * L * 0.35, y + L * 0.4, L * 1.2, c, 1.6); }
  }
  /** Vorschaubild in ein 2D-Canvas zeichnen (gesammelt vor dem nächsten Frame) */
  thumb(canvas, o) { this.thumbs = this.thumbs.filter((q) => q[0] !== canvas); this.thumbs.push([canvas, o]); }
  /** Nächstes Bild der Warteschlange: Sichtbares zuerst, höchstens eine frisch gemalte Kreatur je Bild */
  nextThumb(fresh) { this.thumbs = this.thumbs.filter((q) => q[0].isConnected); let b = -1, bs = 9; for (const [i, [c, o]] of this.thumbs.entries()) { const isNew = o.form && !this.cards.has(o.form + (o.dark ? 'd' : '') + (o.big ? 'b' : '')); if (isNew && fresh) continue; const q = isNew ? c.getBoundingClientRect() : null, s = isNew ? (q.bottom > 0 && q.top < innerHeight && q.right > 0 && q.left < innerWidth ? 1 : 2) : 0; if (s < bs) { bs = s; b = i; if (!s) break; } } return b < 0 ? null : this.thumbs.splice(b, 1)[0]; }
  runThumbs() {
    const gl = this.gl, keep = [this.view, this.fogA, this.fogB, this.L, this.time]; let n = 0; this.view = { x: 0, y: 0, w: 2, h: 1 }; this.fogA = this.fogB = [0, 0, 0]; this.L = { ...PAL[0], caus: 0.25, sunK: 1.05 }; this.lp ||= new Float32Array(56); this.lc ||= new Float32Array(42); this.nl = 0; this.time = 2.2;
    for (let fresh = false; n < 7; n++) {
      const job = this.nextThumb(fresh); if (!job) break; const [c, o] = job, key = o.form && o.form + (o.dark ? 'd' : '') + (o.big ? 'b' : ''), old = key && this.cards.get(key); if (old) { c.width = old.width; c.height = old.height; c.getContext('2d').drawImage(old, 0, 0); continue; } if (o.form) { fresh = true; const b = this.request(o.form, 512, 't'); if (!b) { this.thumbs.unshift(job); continue; } setMips(gl, this.tcol, 512, 256, 0, b.col); setMips(gl, this.tnor, 512, 256, 0, b.nor); } const W = 2 * Math.floor(Math.min(this.W, o.big ? 640 : 320, this.H * 2) / 2), H = W / 2; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.SCISSOR_TEST);
      this.wear = [];
      if (o.trail) { const tmp = new Particles(200); for (let i = 0; i < 70; i++) { emitTrail(tmp, o.trail, 0.25, 0, 0.9, 0, 0, 1); tmp.update(0.024); for (const p of tmp.a) p.x -= 0.022; } for (const p of tmp.a) p.back = false; tmp.draw(this.bp, false); this.flushParts(); }
      if (o.aura) { drawAura(this.bp, o.aura, 0, 0, 0.85, 2.2); this.flushParts(); }
      if (o.deco) { const d = this.deco[o.deco], h = 0.84, a = Math.min(h * d.asp, 1.6), hh = a / d.asp; this.bd.push(0, 0.44, a, hh, 0, 1, d.i, 0, ...d.uv, 1, 1, 1, 0, 0, 0, 1, 1); this.drawDeco(); } else { const C = o.form && FORMS[o.form], up = C ? ART[o.form].upright : SPECIES[o.sp].upright; if (C?.spine) { const H = []; for (let i = 0; i < 40; i++) H.push([0.82 - i * 0.055 + Math.sin(i * 0.3) * 0.05, -0.1 + Math.sin(i * 0.33 + 0.4) * 0.2 * Math.min(1, i / 7)]); this.putFish({ form: o.form, small: 1, layer: o.sp, anim: o.sp, x: 0, y: 0, ang: 0, flip: 1, L: 1.02, spine: this.snake(o.form, H, 0.82, -0.1, 0, 1.02, 0, 0), phase: 2.2, amp: 0.2, mouth: 0.25, tint: o.dark ? [0.02, 0.05, 0.1] : undefined, glow: o.dark ? 0 : 1 }); } else this.putFish({ form: o.form, small: 1, layer: o.sp, anim: o.sp, x: o.trail ? 0.42 : 0, y: 0, ang: 0, flip: 1, L: C ? (up ? 1.62 : 1.64) / C.k : (o.trail ? 0.95 : up ? 1.62 : 1.56) * (o.aura ? 0.6 : 1), skin: o.skin || 0, phase: 2.2, amp: 0.4, mouth: TEETH[o.form || o.sp] ? 0.35 : 0, tint: o.dark ? [0.02, 0.05, 0.1] : undefined, glow: o.dark ? 0 : 1 }); this.drawFish(!!C); }
      const x = c.getContext('2d'); const cw = clamp(Math.ceil((c.clientWidth || 160) * devicePixelRatio), 48, o.big ? 640 : 320); c.width = cw; c.height = Math.round(cw / 2); x.imageSmoothingQuality = 'high'; x.drawImage(this.canvas, 0, this.H - H, W, H, 0, 0, c.width, c.height); if (key) { const k = document.createElement('canvas'); k.width = c.width; k.height = c.height; k.getContext('2d').drawImage(c, 0, 0); this.cards.set(key, k); }
    }
    [this.view, this.fogA, this.fogB, this.L, this.time] = keep;
  }
}
