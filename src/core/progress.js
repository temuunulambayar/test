// Missionen, Tagesaufgaben und Erfolge – alles aus gezählten Statistiken abgeleitet.
import { hashStr, makeRng } from './math.js';
import { DAILY, LINES, ACHIEVEMENTS, MAXED } from '../data/missions.js';
import { CATALOG } from '../data/skins.js';
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export class Progress {
  constructor(save, onDone) { this.save = save; this.onDone = onDone || (() => {}); this.roll(); this.known = new Set(this.ready().map((m) => m.key)); }
  /** Neue Tagesaufgaben um Mitternacht (Ortszeit) */
  roll(date = today()) { const d = this.save.d.daily; if (d.date === date) return; const r = makeRng(hashStr(date)), pool = [...DAILY], ids = []; while (ids.length < 3) ids.push(pool.splice(Math.floor(r() * pool.length), 1)[0].id); this.save.d.daily = { date, ids, stats: {}, claimed: [] }; this.save.write(); }
  add(k, n = 1) { const s = this.save.d; s.stats[k] = (s.stats[k] || 0) + n; s.daily.stats[k] = (s.daily.stats[k] || 0) + n; this.dirty = true; }
  max(k, v) { const s = this.save.d; if (v > (s.stats[k] || 0)) { s.stats[k] = v; this.dirty = true; } if (v > (s.daily.stats[k] || 0)) { s.daily.stats[k] = v; this.dirty = true; } }
  val(k) { const d = this.save.d; if (k === 'owned') return Object.keys(CATALOG).reduce((n, c) => n + d.owned[c].length - 1, 0); if (k === 'species') return d.owned.species.length; if (k === 'chal') return Object.keys(d.chal).length; return d.stats[k] || 0; }
  daily() { const d = this.save.d.daily; return d.ids.map((id) => DAILY.find((m) => m.id === id)).filter(Boolean).map((m) => ({ ...m, key: 'd:' + m.id, cur: Math.min(m.goal, d.stats[m.stat] || 0), claimed: d.claimed.includes(m.id) })); }
  lines() { return LINES.map((l) => { const t = this.save.d.missions[l.id] || 0, i = Math.min(t, l.goals.length - 1); return { id: l.id, stat: l.stat, key: 'm:' + l.id + t, text: l.text(l.goals[i]), goal: l.goals[i], reward: l.rewards[i], tier: t, tiers: l.goals.length, cur: Math.min(l.goals[i], this.val(l.stat)), claimed: t >= l.goals.length }; }); }
  achievements() { return ACHIEVEMENTS.map((a) => ({ ...a, key: 'a:' + a.id, cur: Math.min(a.goal, this.val(a.stat)), claimed: !!this.save.d.ach[a.id] })); }
  ready() { return [...this.daily(), ...this.lines(), ...this.achievements()].filter((m) => !m.claimed && m.cur >= m.goal); }
  check() { if (!this.dirty) return; this.dirty = false; for (const m of this.ready()) if (!this.known.has(m.key)) { this.known.add(m.key); this.onDone(m); } }
  claim(key) { const m = this.ready().find((q) => q.key === key); if (!m) return 0; const d = this.save.d; if (key[0] === 'd') d.daily.claimed.push(m.id); else if (key[0] === 'm') d.missions[m.id] = (d.missions[m.id] || 0) + 1; else d.ach[m.id] = 1; d.coins += m.reward; let bonus = 0; if (key[0] === 'd' && d.daily.claimed.length === 3) { bonus = 250; d.coins += bonus; } this.save.write(); return m.reward + bonus; }
}
/** Tagesbelohnung: sieben Tage, danach von vorn. Wer einen Tag auslässt, beginnt wieder bei Tag 1. Tag 7 enthält zusätzlich ein Überraschungsstück. */
export const GIFTS = [100, 150, 200, 300, 400, 550, 1000];
const dayNo = (s) => (s ? Math.round(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5) : -9);
export function gift(save, date = today()) { const g = save.d.gift, gone = dayNo(date) - dayNo(g.last), can = gone >= 1, day = !can ? g.day : gone === 1 ? (g.day % 7) + 1 : 1; return { can, day, days: GIFTS.map((coins, i) => ({ n: i + 1, coins, special: i === 6, state: i + 1 < day || (!can && i + 1 === day) ? 'got' : can && i + 1 === day ? 'now' : 'next' })) }; }
export function claimGift(save, date = today(), rnd = Math.random) {
  const g = gift(save, date); if (!g.can) return null; const d = save.d, out = { day: g.day, coins: GIFTS[g.day - 1], item: null };
  if (g.day === 7) { const pool = Object.entries(CATALOG).flatMap(([cat, L]) => L.filter((i) => ['rare', 'epic'].includes(i.rar) && !save.owns(cat, i.id)).map((i) => ({ cat, id: i.id, n: i.n, rar: i.rar }))); if (pool.length) { out.item = pool[Math.floor(rnd() * pool.length)]; d.owned[out.item.cat].push(out.item.id); } else out.coins += 1000; }
  d.coins += out.coins; d.gift = { last: date, day: g.day, total: d.gift.total + 1 }; save.write(); return out;
}
export { MAXED };
