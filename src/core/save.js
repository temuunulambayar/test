// Dauerhafter Spielstand (localStorage). Fällt still auf den Arbeitsspeicher zurück, wenn der Browser Speichern verbietet.
import { CATALOG } from '../data/skins.js';
const KEY = 'fishio.save';
const fresh = () => ({
  v: 1, coins: 200, xp: 0, name: 'Du', intro: 0, tut: 0, early: 0, rares: {},
  owned: { species: ['clown'], skins: ['none'], hats: ['none'], fins: ['none'], trails: ['none'], auras: ['none'] },
  eq: { species: 'clown', skins: 'none', hats: 'none', fins: 'none', trails: 'none', auras: 'none' },
  up: {}, stats: {}, daily: { date: '', ids: [], stats: {}, claimed: [] }, missions: {}, ach: {}, best: {}, chal: {}, seen: {}, mode: 'classic', gift: { last: '', day: 0, total: 0 },
  set: { music: 0.6, sfx: 0.8, musOn: true, sfxOn: true, haptics: true, calm: false, quality: 'auto', shake: true, labels: true, lefty: false },
});
const merge = (a, b) => { for (const k in b) if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') merge(a[k], b[k]); else if (b[k] !== undefined) a[k] = b[k]; return a; };

export class Save {
  constructor(store) { try { this.store = store || window.localStorage; } catch { this.store = null; } this.d = fresh(); this.persistent = true; try { const s = this.store.getItem(KEY); if (s) merge(this.d, JSON.parse(s)); } catch { this.persistent = !!this.store; } }
  write() { try { this.store.setItem(KEY, JSON.stringify(this.d)); this.persistent = true; } catch { this.persistent = false; } }
  reset() { const s = this.d.set; this.d = fresh(); this.d.set = s; this.write(); }
  owns(cat, id) { return this.d.owned[cat].includes(id); }
  buy(cat, id, price) { if (this.owns(cat, id) || this.d.coins < price) return false; this.d.coins -= price; this.d.owned[cat].push(id); this.write(); return true; }
  equip(cat, id) { if (!this.owns(cat, id)) return false; this.d.eq[cat] = id; this.write(); return true; }
  upgrade(id, price) { if (this.d.coins < price) return false; this.d.coins -= price; this.d.up[id] = (this.d.up[id] || 0) + 1; this.write(); return true; }
  /** Ausrüstung in der Form, die Simulation und Renderer erwarten */
  loadout() { const e = this.d.eq; return { name: this.d.name, species: e.species, skin: CATALOG.skins.find((s) => s.id === e.skins)?.shader || 0, hat: e.hats, fin: e.fins, trail: e.trails, aura: e.auras, upgrades: this.d.up }; }
}
/** Konto-Level aus Gesamt-XP */
export function levelOf(xp) { let l = 1, need = 120, base = 0; while (xp >= base + need) { base += need; l++; need = Math.round(need * 1.16 + 40); } return { level: l, cur: xp - base, need }; }
