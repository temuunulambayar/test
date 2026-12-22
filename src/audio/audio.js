// Vollständig synthetisiertes Sounddesign (WebAudio): Effekte, adaptive Musik je Gebiet, Boss-Musik.
import { clamp } from '../core/math.js';
const midi = (n) => 440 * 2 ** ((n - 69) / 12);
export class GameAudio {
  constructor(set) { this.set = set; this.mode = 'menu'; this.scale = [0, 3, 7, 10, 14]; this.root = 45; this.step = 0; this.coinN = 0; }
  /** Darf erst nach einer Nutzeraktion laufen (Browser-Regel). */
  start() {
    if (this.c) { if (this.c.state === 'suspended' && !this.muted) this.c.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const c = (this.c = new AC());
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.connect(c.destination);
    this.sfx = c.createGain(); this.mus = c.createGain(); this.sfx.connect(comp); this.musF = c.createBiquadFilter(); this.musF.type = 'lowpass'; this.musF.frequency.value = 2600; this.mus.connect(this.musF); this.musF.connect(comp);
    const len = c.sampleRate * 2.6, ir = c.createBuffer(2, len, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let l = 0; for (let i = 0; i < len; i++) { l += ((Math.random() * 2 - 1) - l) * 0.35; d[i] = l * (1 - i / len) ** 2.6; } }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.75; this.rev.connect(rg); rg.connect(comp);
    this.revS = c.createGain(); this.revS.gain.value = 0.3; this.sfx.connect(this.revS); this.revS.connect(this.rev); this.revM = c.createGain(); this.revM.gain.value = 0.55; this.mus.connect(this.revM); this.revM.connect(this.rev);
    const nb = (this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    // Schwimmgeräusch: gefiltertes Rauschen, Lautstärke folgt dem Tempo
    const s = c.createBufferSource(); s.buffer = nb; s.loop = true; this.swF = c.createBiquadFilter(); this.swF.type = 'bandpass'; this.swF.frequency.value = 300; this.swF.Q.value = 0.8; this.swG = c.createGain(); this.swG.gain.value = 0; s.connect(this.swF); this.swF.connect(this.swG); this.swG.connect(this.sfx); s.start();
    this.volume(); this.next = c.currentTime + 0.1; this.timer = setInterval(() => this.tick(), 90);
  }
  volume() { if (!this.c) return; const t = this.c.currentTime; this.sfx.gain.setTargetAtTime(this.set.sfx * 0.9, t, 0.05); this.mus.gain.setTargetAtTime(this.set.music * 0.62, t, 0.1); }
  pause(p) { this.muted = p; if (this.c) p ? this.c.suspend() : this.c.resume(); }
  swim(speed, boost) { if (!this.c) return; const t = this.c.currentTime; this.swG.gain.setTargetAtTime(clamp(speed / 4200, 0, 0.1) * (boost ? 1.8 : 1), t, 0.12); this.swF.frequency.setTargetAtTime(220 + speed * 0.7 + (boost ? 350 : 0), t, 0.12); }

  osc(f0, f1, dur, vol, type = 'sine', when = 0, bus = this.sfx, att = 0.004) { const c = this.c; if (!c) return; const t = c.currentTime + when, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(Math.max(20, f0), t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.05); }
  hiss(dur, vol, f0, f1, q = 1, type = 'bandpass', when = 0, bus = this.sfx) { const c = this.c; if (!c) return; const t = c.currentTime + when, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + dur + 0.05); }

  play(id, a = 0, b = 0) {
    if (!this.c || this.muted) return; const S = this;
    ({
      eat() { const p = clamp(1.5 - a / 260, 0.45, 1.5) * (1 + Math.min(b, 14) * 0.035); S.osc(330 * p, 95 * p, 0.12, 0.34, 'triangle'); S.hiss(0.09, 0.26, 1500 * p, 380 * p, 1.4); S.osc(140 * p, 420 * p, 0.09, 0.16, 'sine', 0.07); if (b > 2) S.osc(midi(72 + Math.min(b, 16)), midi(72 + Math.min(b, 16)), 0.16, 0.07, 'triangle', 0.03); },
      coin() { const now = S.c.currentTime; S.coinN = now - (S.coinT || 0) < 0.5 ? Math.min(S.coinN + 1, 12) : 0; if (now - (S.coinT || 0) < 0.035) return; S.coinT = now; const n = 83 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28][S.coinN]; S.osc(midi(n), midi(n), 0.09, 0.09, 'square'); S.osc(midi(n + 5), midi(n + 5), 0.26, 0.1, 'triangle', 0.055); },
      orb() { S.osc(620, 940, 0.09, 0.07, 'sine'); }, hit() { S.osc(180, 48, 0.28, 0.5, 'sawtooth'); S.hiss(0.2, 0.4, 900, 160, 0.8); }, bite() { S.osc(240, 70, 0.16, 0.4, 'square'); S.hiss(0.12, 0.35, 2200, 500, 1); },
      level() { [0, 4, 7, 12, 16, 19].forEach((n, i) => { S.osc(midi(64 + n), midi(64 + n), 0.5, 0.15, 'triangle', i * 0.075); S.osc(midi(76 + n), midi(76 + n), 0.35, 0.05, 'sine', i * 0.075); }); S.hiss(0.9, 0.12, 400, 6000, 0.7); },
      dash() { S.hiss(0.34, 0.5, 2600, 260, 0.9); S.osc(520, 110, 0.22, 0.16, 'sine'); }, boost() { S.hiss(0.3, 0.16, 300, 1500, 0.8); }, shield() { S.osc(220, 660, 0.4, 0.18, 'sine'); S.osc(331, 990, 0.5, 0.1, 'triangle', 0.04); }, magnet() { for (let i = 0; i < 4; i++) S.osc(300 + i * 90, 620 + i * 120, 0.16, 0.1, 'triangle', i * 0.07); },
      invis() { S.osc(1200, 240, 0.7, 0.1, 'sine'); S.osc(900, 180, 0.8, 0.08, 'triangle', 0.05); }, poison() { for (let i = 0; i < 7; i++) S.osc(150 + Math.random() * 200, 320 + Math.random() * 300, 0.12, 0.12, 'sine', i * 0.06); S.hiss(0.6, 0.16, 500, 200, 2); }, block() { S.osc(880, 700, 0.3, 0.2, 'triangle'); S.osc(1330, 1200, 0.25, 0.12, 'sine'); },
      zap() { for (let i = 0; i < 5; i++) S.osc(900 + Math.random() * 1600, 180, 0.06, 0.16, 'sawtooth', i * 0.035); }, chest() { S.osc(110, 160, 0.3, 0.25, 'square'); [0, 4, 7, 11, 14, 19].forEach((n, i) => S.osc(midi(72 + n), midi(72 + n), 0.5, 0.11, 'triangle', 0.14 + i * 0.06)); },
      frenzy() { [0, 3, 6, 10, 12].forEach((n, i) => S.osc(midi(57 + n), midi(57 + n), 0.24, 0.16, 'sawtooth', i * 0.055)); }, boss() { S.osc(58, 34, 2.4, 0.6, 'sawtooth', 0, S.sfx, 0.4); S.osc(87, 41, 2.2, 0.35, 'square', 0.1, S.sfx, 0.3); S.hiss(2, 0.3, 160, 60, 1); }, roar() { S.osc(120, 38, 1.2, 0.6, 'sawtooth', 0, S.sfx, 0.08); S.osc(170, 52, 1.1, 0.35, 'square', 0, S.sfx, 0.1); S.hiss(1.1, 0.5, 700, 140, 0.7); },
      sonar() { S.osc(1500, 520, 0.8, 0.22, 'sine'); S.osc(1520, 540, 0.8, 0.12, 'sine', 0.1); }, burst() { S.osc(120, 34, 0.4, 0.5, 'sine'); S.hiss(0.35, 0.42, 1200, 90, 0.6); }, bolts() { for (let i = 0; i < 3; i++) S.osc(700 - i * 120, 160, 0.2, 0.14, 'sawtooth', i * 0.04); }, warn() { S.osc(392, 392, 0.13, 0.14, 'square'); S.osc(392, 392, 0.13, 0.14, 'square', 0.18); },
      bossDead() { S.osc(200, 26, 2, 0.6, 'sawtooth'); S.hiss(1.8, 0.5, 1600, 60, 0.5); [0, 7, 12, 16, 19, 24].forEach((n, i) => S.osc(midi(60 + n), midi(60 + n), 1.2, 0.16, 'triangle', 0.7 + i * 0.1)); }, over() { [12, 8, 5, 0].forEach((n, i) => { S.osc(midi(50 + n), midi(49.7 + n), 0.8, 0.2, 'triangle', i * 0.24); S.osc(midi(38 + n), midi(38 + n), 0.9, 0.12, 'sine', i * 0.24); }); S.osc(130, 40, 1.4, 0.3, 'sine', 0.1); }, win() { [0, 4, 7, 12, 7, 12, 16, 24].forEach((n, i) => S.osc(midi(64 + n), midi(64 + n), 0.5, 0.17, 'triangle', i * 0.11)); },
      ui() { S.osc(520, 720, 0.06, 0.1, 'triangle'); }, buy() { S.osc(880, 880, 0.08, 0.12, 'square'); S.osc(1320, 1320, 0.3, 0.14, 'triangle', 0.07); S.osc(1760, 1760, 0.4, 0.08, 'sine', 0.12); }, no() { S.osc(200, 150, 0.16, 0.2, 'square'); }, zone() { [0, 7, 14].forEach((n, i) => S.osc(midi(52 + n), midi(52 + n), 2, 0.13, 'sine', i * 0.12, S.sfx, 0.15)); }, revive() { [0, 5, 9, 12, 17].forEach((n, i) => S.osc(midi(60 + n), midi(60 + n), 0.6, 0.14, 'sine', i * 0.09)); }, gate() { S.osc(90, 70, 0.4, 0.3, 'square'); },
    })[id]?.();
  }
  /** Stimmung setzen: menu | zone | boss */
  mood(mode, scale, root) { if (mode !== this.mode) this.step = 0; this.mode = mode; if (scale) this.scale = scale; if (root) this.root = root; if (this.c) this.musF.frequency.setTargetAtTime(mode === 'boss' ? 5200 : 2600, this.c.currentTime, 0.6); }
  tick() {
    const c = this.c; if (!c || c.state !== 'running') { if (c) this.next = c.currentTime + 0.1; return; } if (this.next < c.currentTime - 0.5) this.next = c.currentTime + 0.05;
    const boss = this.mode === 'boss', spb = boss ? 60 / 138 / 2 : 60 / 74 / 2;
    while (this.next < c.currentTime + 0.35) { this.note(this.step++, this.next - c.currentTime, spb, boss); this.next += spb; }
  }
  note(s, w, spb, boss) {
    const M = this.mus, sc = this.scale, R = this.root, bar = Math.floor(s / 16), k = s % 16, prog = boss ? [0, 0, -4, -2] : [0, -4, 3, -2], tr = prog[bar % 4], r = R + tr;
    if (boss) {
      if (k % 4 === 0) { this.osc(130, 38, 0.2, 0.6, 'sine', w, M); } if (k % 8 === 4) this.hiss(0.16, 0.3, 1900, 700, 0.7, 'bandpass', w, M); if (k % 2) this.hiss(0.04, 0.09, 7000, 6000, 1, 'highpass', w, M);
      const o = [0, 0, 12, 0, 0, 10, 0, 7, 0, 0, 12, 0, 13, 0, 10, 7][k]; this.osc(midi(r - 12 + o), midi(r - 12 + o), spb * 0.95, 0.2, 'sawtooth', w, M); if (k === 0) for (const n of [0, 3, 7]) this.osc(midi(r + 12 + n), midi(r + 12 + n), spb * 15, 0.055, 'sawtooth', w, M, 0.2); if (bar % 2 && k % 4 === 2) this.osc(midi(r + 24 + sc[(k >> 2) % 5]), midi(r + 24 + sc[(k >> 2) % 5]), spb * 3, 0.07, 'square', w, M); return;
    }
    if (k === 0) { this.osc(midi(r - 12), midi(r - 12), spb * 17, 0.24, 'sine', w, M, 0.6); for (const n of sc.slice(0, 4)) { this.osc(midi(r + 12 + n), midi(r + 12 + n), spb * 18, 0.05, 'triangle', w, M, 1.4); this.osc(midi(r + 12 + n) * 1.004, midi(r + 12 + n) * 1.004, spb * 18, 0.035, 'sawtooth', w, M, 1.8); } }
    const h = (Math.sin(s * 12.9898 + bar * 4.1) * 43758.5453) % 1, a = Math.abs(h); if ((k % 4 === 0 && a < 0.8) || a < 0.3) { const n = r + 24 + sc[Math.floor(a * 97) % 5] + (a > 0.6 ? 12 : 0); this.osc(midi(n), midi(n), spb * 5, 0.09, 'sine', w, M); this.osc(midi(n) * 2.01, midi(n) * 2, spb * 1.4, 0.022, 'sine', w, M); this.osc(midi(n), midi(n), spb * 3, 0.03, 'sine', w + spb * 1.5, M); }
    if (this.mode === 'zone' && k % 8 === 0) this.osc(80, 42, 0.26, 0.2, 'sine', w, M); if (this.mode === 'zone' && k % 4 === 2) this.hiss(0.05, 0.03, 5200, 4000, 1, 'highpass', w, M); if (a > 0.93) this.osc(420 + a * 300, 900 + a * 300, 0.12, 0.05, 'sine', w, M);
  }
}
