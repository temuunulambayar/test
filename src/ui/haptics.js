// Vibration als kurze, unterschiedlich starke Muster. Läuft ohne Fehler weiter, wo Browser sie nicht anbieten (z. B. Safari auf dem iPhone).
// Muster: [an, aus, an, …] in Millisekunden · p = Rang (Wichtigeres unterbricht) · gap = Mindestabstand, damit nichts dauerhaft brummt
export const PATTERNS = {
  tap: { v: [8], p: 0, gap: 60 }, coin: { v: [5], p: 0, gap: 140 }, bite: { v: [10], p: 0, gap: 160 }, bigbite: { v: [26], p: 1, gap: 200 },
  ability: { v: [16, 20, 10], p: 2, gap: 120 }, ready: { v: [7], p: 0, gap: 200 }, no: { v: [22, 40, 22], p: 1, gap: 200 }, buy: { v: [12, 30, 24], p: 2, gap: 200 },
  hit: { v: [45], p: 3, gap: 250 }, danger: { v: [14, 60, 14], p: 1, gap: 4000 }, reward: { v: [14, 34, 14, 34, 40], p: 3, gap: 300 }, level: { v: [22, 40, 34, 40, 70], p: 4, gap: 300 },
  boss: { v: [60, 70, 60, 70, 140], p: 4, gap: 500 }, win: { v: [30, 40, 30, 40, 30, 60, 120], p: 5, gap: 500 }, eaten: { v: [95, 60, 45, 60, 190], p: 6, gap: 500 },
};
export class Haptics {
  constructor(set, dev = globalThis.navigator, now = () => performance.now()) { this.set = set; this.dev = dev; this.now = now; this.end = 0; this.p = -1; this.last = {}; }
  get ok() { return typeof this.dev?.vibrate === 'function'; }
  play(id) {
    const P = PATTERNS[id]; if (!P || !this.ok || this.set.haptics === false) return false; const t = this.now();
    if (t - (this.last[id] ?? -1e9) < P.gap || (t < this.end && P.p <= this.p)) return false;
    this.last[id] = t; this.p = P.p; this.end = t + P.v.reduce((a, b) => a + b, 0); try { return this.dev.vibrate(P.v) !== false; } catch { return false; }
  }
  stop() { this.end = 0; if (this.ok) try { this.dev.vibrate(0); } catch { /* egal */ } }
}
