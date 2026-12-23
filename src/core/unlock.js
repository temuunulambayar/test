// Freischaltbedingungen: welche Zähler ein Stück verlangt und wie weit der Spieler ist.
import { CATALOG } from '../data/skins.js';
import { CREATURES } from '../data/creatures.js';
/** Konto-Level aus Gesamt-XP */
export function levelOf(xp) { let l = 1, need = 120, base = 0; while (xp >= base + need) { base += need; l++; need = Math.round(need * 1.16 + 40); } return { level: l, cur: xp - base, need }; }
/** Wert eines Zählers aus dem Spielstand; abgeleitete Zähler werden hier berechnet. */
export function statOf(d, k) {
  if (k === 'owned') return Object.keys(CATALOG).reduce((n, c) => n + d.owned[c].length - 1, 0); if (k === 'species') return d.owned.species.length; if (k === 'chal') return Object.keys(d.chal).length;
  if (k === 'creatures') return CREATURES.filter((c) => d.owned.skins.includes(c.id)).length; if (k === 'level') return levelOf(d.xp).level; if (k === 'rares') return Math.max(d.stats.rares || 0, Object.values(d.rares).reduce((a, b) => a + b, 0)); return d.stats[k] || 0;
}
/** Bedingungen eines Stücks mit aktuellem Stand */
export const needsOf = (d, item) => (item?.need || []).map(([stat, goal, text]) => { const cur = Math.min(goal, statOf(d, stat)); return { stat, goal, text, cur, ok: cur >= goal }; });
export const unlocked = (d, item) => needsOf(d, item).every((n) => n.ok);
