// Klangzentrale: Mischpult, Musikablauf mit weichen Übergängen, Gefahrenebene, Effekte.
import { clamp } from '../core/math.js';
import { buildBank, hz } from './bank.js';
import { THEMES, chord } from './music.js';
import { SFX } from './sfx.js';

export class GameAudio {
  constructor(set) { this.set = set; this.theme = 'menu'; this.rate = 1; this.dk = 0; this.chords = []; }
  /** Klangbank beim Laden berechnen; der AudioContext selbst darf erst nach einer Berührung entstehen (Browser-Regel). */
  async prepare(pause) { try { this.B = await buildBank(pause); } catch (e) { console.warn('Ton nicht verfügbar', e); } }
  get now() { return this.c ? this.c.currentTime : 0; }
  start(ctx) {
    if (this.c) { if (this.c.state === 'suspended' && !this.muted) this.c.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!this.B || (!ctx && !AC)) return; const c = (this.c = ctx || new AC({ latencyHint: 'interactive' })), G = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -11; lim.knee.value = 8; lim.ratio.value = 7; lim.attack.value = 0.004; lim.release.value = 0.16; const out = G(0.88, c.destination); lim.connect(out);
    this.sfx = G(0, lim); this.mus = G(0, lim); this.duckG = G(1, this.mus); this.musF = c.createBiquadFilter(); this.musF.type = 'lowpass'; this.musF.Q.value = 0.4; this.musF.frequency.value = 9000; const eq = (type, f, g) => { const q = c.createBiquadFilter(); q.type = type; q.frequency.value = f; q.gain.value = g; return q; }, lowS = eq('lowshelf', 130, -6), highS = eq('highshelf', 1500, 6); this.musF.connect(lowS); lowS.connect(highS); highS.connect(this.duckG); // Bass zähmen, Brillanz heben: trägt auch über Handylautsprecher
    const SR = c.sampleRate, len = Math.round(SR * 2.4), ir = c.createBuffer(2, len, SR); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let l = 0; for (let i = 0; i < len; i++) { const s = i / len; l += (Math.random() * 2 - 1 - l) * (0.6 - 0.45 * s); d[i] = l * (1 - s) ** 2.8 * Math.min(1, i / (SR * 0.012)); } }
    const room = (to) => { const r = c.createConvolver(); r.buffer = ir; const g = G(0.9, to); r.connect(g); return r; }; this.revM = room(this.duckG); this.revS = room(this.sfx);
    const echo = (to) => { const i = G(0.42), a = c.createDelay(1), b = c.createDelay(1), f = G(0.36), l = c.createStereoPanner(), r = c.createStereoPanner(); a.delayTime.value = 0.31; b.delayTime.value = 0.31; l.pan.value = -0.7; r.pan.value = 0.7; i.connect(a); a.connect(l); a.connect(b); b.connect(r); b.connect(f); f.connect(a); l.connect(to); r.connect(to); return i; }; this.echM = echo(this.duckG); this.echS = echo(this.sfx);
    // Dauergeräusche: Schwimmen und das Rauschen der Tiefe
    const loop = (type, fc, to) => { const n = c.createBuffer(1, SR * 2, SR), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = c.createBufferSource(), f = c.createBiquadFilter(), g = G(0, to); s.buffer = n; s.loop = true; f.type = type; f.frequency.value = fc; f.Q.value = 0.7; s.connect(f); f.connect(g); s.start(); return [f, g]; };
    [this.swF, this.swG] = loop('bandpass', 300, this.sfx); this.amG = loop('lowpass', 210, this.sfx)[1]; this.amG.gain.setTargetAtTime(0.1, c.currentTime, 1.5);
    this.volume(); if (!ctx) this.timer = setInterval(() => this.tick(), 110); this.swap(0.1);
  }
  volume() { if (!this.c) return; const s = this.set, t = this.now; this.sfx.gain.setTargetAtTime(s.sfxOn === false ? 0 : s.sfx ** 1.5 * 1.05, t, 0.05); this.mus.gain.setTargetAtTime(s.musOn === false ? 0 : s.music ** 1.5 * 1.5, t, 0.1); }
  pause(p) { this.muted = p; if (this.c) p ? this.c.suspend() : this.c.resume(); }
  swim(speed, boost) { if (!this.c) return; const t = this.now; this.swG.gain.setTargetAtTime(clamp(speed / 4800, 0, 0.08) * (boost ? 1.9 : 1), t, 0.12); this.swF.frequency.setTargetAtTime(220 + speed * 0.7 + (boost ? 350 : 0), t, 0.12); }

  /** Einen Klang der Bank abspielen */
  v(id, o = {}) {
    const c = this.c, S = this.B[id]; if (!c || !S) return; const M = o.deck, t = Math.max(c.currentTime, M ? o.at : c.currentTime + (o.when || 0)), s = c.createBufferSource(), g = c.createGain(), vol = o.vol ?? 0.5, rate = (o.n !== undefined && S.n ? hz(o.n) / hz(S.n) : 1) * (o.rate || 1); s.buffer = S.b; s.playbackRate.value = rate; s.loop = S.loop; let last = s;
    if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; s.connect(f); last = f; } last.connect(g); let end = g; if (o.pan) { end = c.createStereoPanner(); end.pan.value = clamp(o.pan, -1, 1); g.connect(end); }
    const dur = o.dur ?? (S.loop ? 1 : S.b.duration / rate), rel = o.rel ?? (S.loop ? 0.35 : 0.08), att = o.att ?? (S.loop ? 0.05 : 0); if (att) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + att); } else g.gain.setValueAtTime(vol, t); if (S.loop || o.dur) { g.gain.setValueAtTime(vol, t + Math.max(att, dur)); g.gain.setTargetAtTime(0, t + Math.max(att, dur), rel / 3); }
    const wet = o.wet ?? 0.12, bus = M ? M.dry : this.sfx; end.connect(bus); if (wet > 0.05) { const w = c.createGain(); w.gain.value = wet * 0.6; end.connect(w); w.connect(M ? M.wet : this.revS); } if (o.echo) { const e = c.createGain(); e.gain.value = o.echo; end.connect(e); e.connect(M ? M.ech : this.echS); }
    s.start(t, S.loop ? Math.random() * 1.5 : 0); s.stop(t + Math.max(att, dur) + rel * (S.loop || o.dur ? 2.2 : 1));
  }
  play(id, o) { if (!this.c || !this.B || this.muted || this.set.sfxOn === false) return; const k = `t_${id}`, t = this.now; if (t - (this[k] ?? -1) < 0.03) return; this[k] = t; SFX[id]?.(this, o || {}); }
  /** Musik kurz zurücknehmen, damit große Momente Platz haben */
  duck(k, sec) { if (!this.c) return; const g = this.duckG.gain, t = this.now; g.cancelScheduledValues(t); g.setTargetAtTime(1 - k, t, 0.03); g.setTargetAtTime(1, t + sec, 0.35); }
  /** Nächster Ton, der zum gerade klingenden Akkord passt */
  fit(n) { const t = this.now; let c = this.chords[0]; for (const q of this.chords) if (q.t <= t) c = q; if (!c) return Math.round(n); n = Math.round(n); for (let d = 0; d < 7; d++) for (const m of [n + d, n - d]) if (c.pcs.includes(((m % 12) + 12) % 12)) return m; return n; }

  // ───────────── Musik
  mood(theme) { if (!THEMES[theme]) theme = 'reef'; if (theme === this.theme && this.deck) return; const boss = theme === 'boss' || this.theme === 'boss'; this.theme = theme; this.rate = 1; if (this.c) this.swap(boss ? 0.5 : 1.6); }
  /** Boss in Rage: schneller */
  heat(k) { this.rate = k; }
  swap(fade) { const c = this.c, t = this.now, o = this.deck; if (o) { for (const g of [o.dry, o.wet, o.ech]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, fade / 3); } setTimeout(() => [o.dry, o.wet, o.ech].forEach((g) => g.disconnect()), fade * 1000 + 4000); } const mk = (to) => { const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + (o ? fade : 0.4)); g.connect(to); return g; }; this.deck = { dry: mk(this.musF), wet: mk(this.revM), ech: mk(this.echM) }; this.bar = 0; this.next = t + (o ? fade * 0.55 : 0.12); this.chords = []; }
  tick(until) {
    const c = this.c; if (!c) return; if (!until) { if (c.state !== 'running') return; this.pulse(); if (this.set.musOn === false) { this.next = Math.max(this.next, c.currentTime + 0.2); return; } } const end = until || c.currentTime + 0.5; if (this.next < c.currentTime - 0.1) this.next = c.currentTime + 0.1;
    while (this.next < end) {
      const T = THEMES[this.theme], st = 60 / (T.bpm * this.rate) / 4, t0 = this.next, D = this.deck, ch = chord(T.chords[this.bar % T.chords.length]); this.chords.push({ t: t0, pcs: ch.pcs }); if (this.chords.length > 4) this.chords.shift();
      const go = (id, s, vol, o) => this.v(id, { ...o, vol: vol * (0.93 + Math.random() * 0.14), at: t0 + s * st + Math.random() * 0.008, deck: D }); T.bar(this.bar % T.bars, ch, { hit: (id, s, vol, o) => go(id, s, vol, o), note: (id, s, n, vol, o = {}) => go(id, s, vol, { ...o, n, dur: o.len && (this.B[id].loop || id === 'bassP') ? o.len * st : undefined }) }); this.bar++; this.next += st * 16;
    }
  }
  /** Gefahr 0–1: dumpfere Musik, Herzschlag, zitternde Streicher. Bei Bossen übernimmt deren Musik. */
  danger(k) { this.dk += (k - this.dk) * 0.12; if (!this.c) return; const f = this.theme === 'boss' ? 14000 : 11000 - 9200 * clamp((this.dk - 0.2) * 1.4, 0, 1); if (Math.abs(f - (this.lf || 0)) > 120) { this.lf = f; this.musF.frequency.setTargetAtTime(f, this.now, 0.25); } }
  pulse() { const k = this.dk, t = this.now; if (k < 0.3 || this.theme === 'boss' || this.set.sfxOn === false) return; if (t < (this.hb || 0)) return; const gap = 1.05 - 0.5 * k; this.hb = t + gap; this.v('heart', { vol: 0.3 + 0.5 * k }); this.v('heart', { vol: 0.2 + 0.35 * k, when: gap * 0.3, rate: 0.92 }); if (k > 0.55) this.v('strings', { n: 77 + (Math.random() < 0.5 ? 1 : 0), vol: 0.05 * k, dur: gap, att: gap * 0.4, pan: Math.random() - 0.5 }); }
}
