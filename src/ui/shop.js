// Sammlungs-Shop: Regal mit Filtern, Karten, Bühne, Großansicht und Enthüllung nach dem Kauf.
import { I } from './icons.js';
import { RARITY, SPECIES, evoLine } from '../data/species.js';
import { CREATURES, FORMS, GROUPS } from '../data/creatures.js';
import { needsOf, unlocked } from '../core/unlock.js';
import { CHARGE } from '../render/showcase.js';
import { sparks, still } from './ornament.js';
import { coin, esc, itemThumb, num, paint, thumb, time } from './moments.js';

export const RKEYS = Object.keys(RARITY);
export const bestOf = (id) => FORMS[id];
const DOWN = [...RKEYS].reverse(), kOf = (i) => RKEYS.indexOf(i.rar), plain = (i) => i.id === 'none', css = (i) => (plain(i) ? '--r:#8fb4e8;--r2:#4a6ac8' : `--r:${RARITY[i.rar].c};--r2:${RARITY[i.rar].c2}`);
const val = (n, v) => (n.stat === 'maxTime' ? time(v) : num(v)), pct = (n) => Math.round((n.cur / n.goal) * 100);

/** Sammelkarte. Gesperrte Stücke bleiben sichtbar und zeigen, wie weit der Weg noch ist. */
export function cardHtml(ui, tab, i) {
  const d = ui.save.d, own = ui.save.owns(tab, i.id), eq = d.eq[tab] === i.id, N = needsOf(d, i), lock = !own && N.some((n) => !n.ok), k = kOf(i);
  return `<button class="card r${plain(i) ? 'x' : k} ${i.form ? 'crea' : ''} ${lock ? 'locked' : ''}" data-i="${i.id}" style="${css(i)}" data-a="pick|${tab}|${i.id}"><i class="fr"></i><span class="gem">${plain(i) ? 'Standard' : RARITY[i.rar].n}</span>${thumb(itemThumb(tab, i, d.eq.species))}<h3>${i.n}</h3><span class="st ${eq ? 'eq' : own ? 'own' : lock ? 'lk' : d.coins < i.price ? 'poor' : 'can'}">${eq ? `${I.check}Ausgerüstet` : own ? `${I.check}Gekauft` : lock ? `${I.lock}<span class="mini"><i style="width:${Math.round(N.reduce((a, n) => a + n.cur / n.goal, 0) / N.length * 100)}%"></i></span>${N.filter((n) => n.ok).length}/${N.length}` : coin(i.price)}</span></button>`;
}

/** Regal einer Kategorie: Filter oben, darunter nach Seltenheit geordnet, das Seltenste zuerst */
export function shelf(ui, tab) {
  const f = (ui.fil ||= {}), all = ui.catalog(tab), own = (l) => l.filter((i) => ui.save.owns(tab, i.id)).length, skins = tab === 'skins', g = skins ? f.g : '', here = RKEYS.filter((r) => all.some((i) => i.rar === r)), fr = here.includes(f.r) ? f.r : '';
  const chip = (kind, v, n, sel, st = '') => `<button class="fc ${sel ? 'sel' : ''}" style="${st}" data-a="filt|${kind}|${v}" aria-pressed="${sel}">${n}</button>`;
  const L = all.filter((i) => (!g || i.grp === g) && (!fr || i.rar === fr));
  return `<div class="filt"><div>${chip('r', '', `Alle <small>${own(all)}/${all.length}</small>`, !fr)}${here.slice().reverse().map((r) => { return chip('r', r, `<i></i>${RARITY[r].n}`, fr === r, `--r:${RARITY[r].c};--r2:${RARITY[r].c2}`); }).join('')}</div>${skins ? `<div class="g">${chip('g', '', 'Alle Arten', !g)}${Object.entries(GROUPS).map(([k, n]) => chip('g', k, n, g === k)).join('')}</div>` : ''}</div>${DOWN.map((r) => { const q = L.filter((i) => i.rar === r).sort((a, b) => !!b.form - !!a.form); return q.length ? head(ui, tab, r, all) + `<div class="cards ${skins ? 'wide' : ''}">${q.map((i) => cardHtml(ui, tab, i)).join('')}</div>` : ''; }).join('') || '<p class="none">Hier wartet noch nichts. Wähle eine andere Seltenheit oder Art.</p>'}`;
}
const head = (ui, tab, r, all) => { const q = all.filter((i) => i.rar === r), n = q.filter((i) => ui.save.owns(tab, i.id)).length; return `<div class="tier t${RKEYS.indexOf(r)}" style="--r:${RARITY[r].c};--r2:${RARITY[r].c2}"><h2>${RARITY[r].n}</h2>${tab === 'skins' ? `<p>${RARITY[r].d}</p>` : ''}<span>${n}/${q.length}</span></div>`; };
/** Kreaturen auf der Sammlungsseite */
export const creatureShelf = (ui) => `<h2 class="sec">Kreaturen</h2>${DOWN.map((r) => { const q = CREATURES.filter((c) => c.rar === r); return head(ui, 'skins', r, CREATURES) + `<div class="cards wide">${q.map((i) => cardHtml(ui, 'skins', i)).join('')}</div>`; }).join('')}`;

const needs = (ui, i) => { const N = needsOf(ui.save.d, i); return N.length ? `<ul class="needs">${N.map((n) => `<li class="${n.ok ? 'ok' : ''}">${n.ok ? I.check : I.lock}<span>${n.text}</span><b>${n.goal > 1 ? `${val(n, n.cur)}/${val(n, n.goal)}` : ''}</b><u><i style="width:${pct(n)}%"></i></u></li>`).join('')}</ul>` : ''; };
const action = (ui, tab, i) => { const own = ui.save.owns(tab, i.id), id = i.id; return ui.save.d.eq[tab] === id ? `<button class="btn on" disabled>${I.check}Ausgerüstet</button>` : own ? `<button class="btn on" data-a="equip|${tab}|${id}">Ausrüsten</button>` : unlocked(ui.save.d, i) ? `<button class="btn buy" data-a="buy|${tab}|${id}">Kaufen ${coin(i.price)}</button>` : `<button class="btn buy shut" data-a="buy|${tab}|${id}">${I.lock}Gesperrt ${coin(i.price)}</button>`; };
export function stageHtml(ui, tab, i) {
  const S = tab === 'species' ? SPECIES[i.id] : null, own = ui.save.owns(tab, i.id);
  return `<i class="pod"></i><span class="rar">${plain(i) ? 'Standard' : RARITY[i.rar].n}${i.form ? `<small>${GROUPS[i.grp]}</small>` : ''}</span><h2 class="${i.n.length > 20 ? 'long' : ''}">${i.n}</h2><p>${esc(i.d || (plain(i) ? 'Schlicht und stromlinienförmig.' : 'Passt auf jeden Fisch und wächst mit.'))}</p>${i.fxt ? `<span class="perk fx">${I.star}${esc(i.fxt)}</span>` : ''}${S ? `<span class="perk">${I.star}${S.perk[1]}</span><div class="evo" title="Evolutionslinie">${evoLine(i.id).map((e) => thumb({ sp: e, skin: 0 })).join(I.arrow)}</div>` : ''}${own ? '' : needs(ui, i)}<div class="do">${action(ui, tab, i)}${plain(i) ? '' : `<button class="btn icon" data-a="look" aria-label="Groß ansehen">${I.eye}</button>`}</div>`;
}

// ───────────── Großansicht & Enthüllung
const place = () => { const a = innerWidth / innerHeight, low = innerHeight <= 520; return a < 1 ? { x: 0.5, y: 0.36, s: Math.min(0.4, a * 0.4) } : { x: low ? 0.36 : 0.5, y: low ? 0.5 : 0.41, s: Math.min(low ? 0.56 : 0.5, a * (low ? 0.24 : 0.29)) }; };
function open(ui, tab, i, cls, html, show) {
  closeUnveil(ui, true); const k = kOf(i), R = RARITY[i.rar], e = document.createElement('div'); e.className = `unl u${k} ${cls}`; e.style = `--r:${R.c};--r2:${R.c2}`; e.innerHTML = html; ui.r.querySelector('.page')?.classList.add('away'); ui.r.append(e); paint(ui, e);
  const q = { ...ui.save.d.eq, [tab]: i.id }; if (tab === 'species' && FORMS[q.skins]) q.skins = 'none'; const key = 'unv' + (ui.unvN = (ui.unvN || 0) + 1);
  ui.unv = { e, hero: () => ({ ...place(), sp: q.species, ...ui.skinOf(q.skins), hat: q.hats, fin: q.fins, trail: q.trails, aura: q.auras, rar: plain(i) ? null : { c: R.c, c2: R.c2, k }, show, key }), skip() { if (show && !e.classList.contains('open')) show.t = Math.max(show.t || 0, show.ch); } }; ui.syncHero(); return e;
}
/** Vor dem Kauf in Ruhe ansehen, mit den Pfeilen durch die Kategorie blättern */
export function look(ui, tab, id, d = 0) {
  const sorted = DOWN.flatMap((r) => ui.catalog(tab).filter((i) => i.rar === r).sort((a, b) => !!b.form - !!a.form)).filter((i) => !plain(i) || i.id === id), i = sorted[(sorted.findIndex((q) => q.id === id) + d + sorted.length) % sorted.length]; if (d) { ui.pick(tab, i.id); ui.r.querySelector(`.card[data-a="pick|${tab}|${i.id}"]`)?.scrollIntoView({ block: 'nearest' }); }
  open(ui, tab, i, 'look open', `<button class="btn icon shutl" data-a="closeUnveil" aria-label="Zurück">${I.back}</button><button class="btn icon prev" data-a="step|-1" aria-label="Vorige">${I.back}</button><button class="btn icon next" data-a="step|1" aria-label="Nächste">${I.back}</button><div class="info">${stageHtml(ui, tab, i).replace(/<button class="btn icon" data-a="look".*?<\/button>/, '')}</div>`, null);
}
/** Enthüllung nach dem Kauf: Umriss lädt sich auf, dann bricht das Licht hervor. Tippen überspringt. */
export function unveil(ui, tab, i) {
  const k = kOf(i), R = RARITY[i.rar], calm = still(), ch = calm ? 0.05 : CHARGE[k], show = { k, c: R.c, c2: R.c2, t: calm ? 99 : 0, ch };
  const e = open(ui, tab, i, '', `<button class="skip" data-a="skipUnveil" aria-label="Überspringen"></button><i class="veilx"></i><div class="info"><span class="rar">${R.n}</span><h1>${i.n}</h1><p>${esc(i.d || 'Gehört jetzt dir!')}</p>${i.fxt ? `<span class="perk fx">${I.star}${esc(i.fxt)}</span>` : ''}<button class="btn go big" data-a="closeUnveil">Großartig!</button></div>`, show); let snd = false;
  const tick = () => { if (ui.unv?.e !== e) return; const t = show.t || 0; if (!snd && t > 0) { snd = true; ui.g.audio.play('reveal', { k, t: Math.max(0.05, ch - t) }); } if (t >= ch) { e.classList.add('open'); ui.g.haptics.play('reward'); if (!calm) sparks(e, 14 + k * 9, k > 4 ? ['#fff', '#ffd84a', '#7dfff0', '#ff9af0', '#b89aff'] : [R.c, R.c2, '#fff'], { d: 180 + k * 60, s: 10 + k, x: ui.g.hero.x * innerWidth, y: ui.g.hero.y * innerHeight }); return; } setTimeout(tick, 30); }; tick();
}
export function closeUnveil(ui, quiet) { const u = ui.unv; if (!u) return; ui.unv = null; u.e.remove(); ui.r.querySelector('.page')?.classList.remove('away'); if (!quiet) ui.syncHero(); }

/** Hinweis, sobald eine gesperrte Kreatur frei wird (je Kreatur einmal) */
export function fresher(ui) { const d = ui.save.d, N = CREATURES.filter((c) => c.need.length && !d.told.includes(c.id) && !d.owned.skins.includes(c.id) && unlocked(d, c)); if (!N.length) return; d.told.push(...N.map((c) => c.id)); ui.save.write(); const c = N[N.length - 1]; ui.toast(I.star, N.length > 1 ? `${N.length} Kreaturen freigespielt` : 'Neue Kreatur freigespielt', N.length > 1 ? 'Sie warten im Shop auf dich.' : `${c.n.split(',')[0]} wartet im Shop.`); }
