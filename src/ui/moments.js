// Die großen Augenblicke: Entwicklung, Bossauftritt, Niederlage, Sieg, Belohnung.
import { I } from './icons.js';
import { SPECIES, STAGES, RARITY, formAt } from '../data/species.js';
import { ABILITIES, CATALOG } from '../data/skins.js';
import { FORMS } from '../data/creatures.js';
import { ZONES } from '../data/zones.js';
import { bubbles, corals, count, rays, sparks, still } from './ornament.js';
import { clamp } from '../core/math.js';

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const num = (n) => Math.floor(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
export const time = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
export const coin = (n) => `<span class="coin">${I.coin}<span>${num(n)}</span></span>`;
export const thumb = (o, cls = '') => `<canvas class="${cls}" data-t='${JSON.stringify(o)}'></canvas>`;
/** Vorschaubild für ein Shop-Stück */
export const itemThumb = (cat, i, sp) => (cat === 'skins' ? { sp, skin: i.shader, form: i.form } : cat === 'species' ? { sp: i.id, skin: 0 } : i.id === 'none' ? { sp, skin: 0 } : cat === 'hats' ? { deco: 'hat_' + i.id } : cat === 'fins' ? { deco: 'fin_' + i.id } : cat === 'trails' ? { sp, skin: 0, trail: i.id } : { sp, skin: 0, aura: i.id });
export const paint = (ui, root) => { for (const c of root.querySelectorAll('canvas[data-t]')) ui.g.scene.thumb(c, JSON.parse(c.dataset.t)); };
const put = (ui, cls, html, ms) => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; ui.r.append(e); paint(ui, e); if (ms) setTimeout(() => e.remove(), ms); return e; };

/** Neue Evolutionsstufe */
export function evolve(ui, e, me, gates) {
  ui.r.querySelector('.evolve')?.remove(); const un = Object.values(ABILITIES).find((a) => a.stage === e.stage && a.cd), z = gates && ZONES.find((q) => q.stage === e.stage && e.stage), neu = e.from !== e.to;
  const el = put(ui, 'evolve', `${rays()}${thumb({ sp: e.to, skin: me.skin, form: me.form, big: 1 })}<div class="tx"><b class="st">STUFE ${e.stage + 1}</b><h2>${me.form ? FORMS[me.form].n.split(',')[0] : neu ? SPECIES[e.to].n : STAGES[e.stage].name}</h2><p>${[(neu || me.form) && STAGES[e.stage].name, un && `<span class="tagx" style="--a:${un.col}">${I[Object.keys(ABILITIES).find((k) => ABILITIES[k] === un)]}${un.n}</span>`, z && `<span class="tagx" style="--a:${z.rim}">${I.map}${z.n}</span>`].filter(Boolean).join('')}</p></div>`, 3000);
  sparks(el.querySelector('canvas'), 22, ['#7dfff0', '#ffd84a', '#ff7de0', '#ffffff'], { d: 220, s: 11 }); const l = ui.h?.lvl; if (l) { l.classList.remove('pop'); void l.offsetWidth; l.classList.add('pop'); sparks(l, 12, ['#ffd84a', '#7dfff0'], { d: 70 }); }
}
/** Bossauftritt mit Kinobalken */
export function bossIntro(ui, f) { ui.r.querySelector('.bossin')?.remove(); ui.r.querySelector('.banner')?.remove(); put(ui, 'bossin', `<i class="bar t"></i><i class="bar b"></i><div class="nm" style="--b:${f.def.col}"><span>${I.skull}BOSS</span><h2>${esc(f.name)}</h2><p>${esc(f.def.line)}</p></div>`, 3400); }

/** Kiefer schließen sich, die Bühne wechselt, sie öffnen sich wieder */
export function jaws(fn, plain) {
  if (still()) return fn(); const e = document.createElement('div'); e.className = 'jaws' + (plain ? ' plain' : '');
  const teeth = (n, up) => { let d = up ? 'M0 0H1000V60' : 'M0 200H1000V140'; const w = 1000 / n; for (let i = n; i > 0; i--) { const k = 0.65 + 0.35 * Math.sin(((i - 0.5) / n) * Math.PI) + (i % 2 ? 0.12 : 0), x = i * w, y0 = up ? 60 : 140, y1 = up ? 60 + 100 * k : 140 - 100 * k; d += `Q${x - w * 0.42} ${y0} ${x - w / 2} ${y1}Q${x - w * 0.58} ${y0} ${x - w} ${y0}`; } return `<svg viewBox="0 0 1000 200" preserveAspectRatio="none"><path d="${d}z"/></svg>`; };
  e.innerHTML = plain ? '<i></i>' : `<div class="up"><u></u>${teeth(11, true)}</div><div class="dn">${teeth(10, false)}<u></u></div>`; document.body.append(e); setTimeout(() => { fn(); e.classList.add('open'); }, plain ? 420 : 300); setTimeout(() => e.remove(), 1200);
}

const HOW = { bite: 'DU WURDEST GEFRESSEN!', sting: 'DU WURDEST GESTOCHEN!', attack: 'DU WURDEST BESIEGT!' };
export const lossTitle = (k, ring) => (k ? HOW[k.how] : ring ? 'VOM RING VERSCHLUNGEN!' : 'VOM OZEAN VERSCHLUCKT!');

/** Ergebnisbildschirm. R kommt aus Game.settle(), R.killer ist die Momentaufnahme des echten Täters (oder null). */
export function over(ui, R) {
  ui.canGo = false; const K = R.killer, port = innerWidth < innerHeight, low = innerHeight <= 520, d = ui.save.d, nx = R.next, lose = !R.win;
  const show = R.win || !K ? { layer: R.sp, sp: R.sp, skin: R.skin, form: R.form, hat: R.hat, fin: R.fin, trail: d.eq.trails, aura: d.eq.auras } : K;
  ui.g.finHero = { ...show, x: port ? 0.5 : low ? 0.245 : 0.25, y: port ? 0.17 : low ? 0.47 : 0.47, s: port ? 0.155 : Math.min(0.74, (innerWidth / innerHeight) * 0.4) * (K?.spine && !R.win ? 0.62 : 1), flip: R.win || !K ? 1 : -1, jump: true, rim: R.win ? '#ffc93c' : K?.col || '#ff3d6a', key: 'fin' + Math.random() };
  const tile = (ic, v, n, c) => `<div style="--t:${c}">${ic}<b data-v="${v}">0</b><span>${n}</span></div>`, best = R.newBest ? '<span class="new">Neuer Rekord!</span>' : `Rekord ${num(R.best)}`;
  const el = put(ui, `veil fin ${R.win ? 'win' : 'lose'}`, `${bubbles(9, 3)}${corals('dark')}
    <div class="foe">${lose && K ? `<div class="plate"><small>${K.boss ? 'Boss' : K.kind === 'rival' ? 'Rivale' : 'Dein Jäger'}</small><h2>${esc(K.name)}</h2><p>${K.boss ? esc(K.line) : `${K.name !== K.species ? `<span>${esc(K.species)}</span>` : ''}`}<span class="gr">${I.size}Größe <b>${num(K.size)}</b></span><span class="vs">Du: <b>${num(R.end)}</b></span></p></div>` : ''}</div>
    <div class="dlg"><h1 class="${R.win ? 'good' : 'bad'}">${esc(R.title)}</h1>${R.sub ? `<p class="sub">${esc(R.sub)}</p>` : ''}
      <div class="score"><span id="sc">0</span><small>Score · ${best}</small></div>
      <div class="stats">${tile(I.size, R.end, 'Endgröße', '#7dfff0')}${tile(I.clock, R.time, 'Überlebt', '#8fb8ff')}${tile(I.fish, R.eaten, 'Gefressen', '#7dff6a')}${tile(I.coin, R.coins, 'Münzen', '#ffd24a')}${tile(I.evo, R.stage + 1, 'Höchste Stufe', '#d79bff')}</div>
      ${nx && lose ? `<div class="near"><div><span>${nx.k > 0.75 ? 'So knapp! ' : ''}Dir fehlten ${nx.k > 0.5 ? 'nur noch' : 'noch'} <b>${num(Math.max(1, Math.ceil(nx.need)))}</b> Größe bis Stufe ${R.stage + 2}</span></div><div class="vit xp"><u><i></i></u><em></em></div>${thumb({ sp: nx.sp, skin: R.skin, form: R.form, dark: !R.form && nx.sp !== R.sp })}</div>` : ''}
      ${R.bonus ? `<p class="bonus">${I.star}${R.bonus}</p>` : ''}
      <div class="acts"><button class="btn go big" data-a="restart">${I.redo}PLAY AGAIN</button><button class="btn big" data-a="menu">${I.home}MAIN MENU</button>${R.revive ? `<button class="btn buy" data-a="revive" ${d.coins < R.revive ? 'disabled' : ''}>${I.heart}Wiederbeleben ${coin(R.revive)}</button>` : ''}<button class="btn sm ${R.revive ? '' : 'wide'}" data-a="shop">${I.shop}Shop</button></div></div>`);
  ui.r.querySelectorAll('.hint, .banner, .evolve, .bossin').forEach((q) => q.remove()); const A = ui.g.audio, q = still() ? 0 : 1;
  setTimeout(() => { if (!el.isConnected) return; count(el.querySelector('#sc'), R.score, 1300, num, (k) => A.play('tickUp', { k })); el.querySelectorAll('.stats b').forEach((b, i) => setTimeout(() => { b.parentElement.classList.add('in'); const v = +b.dataset.v; count(b, v, 700, i === 1 ? time : num); if (q) A.play('stamp'); }, q * (250 + i * 160))); }, q * 500);
  if (nx && lose) setTimeout(() => { bar(el.querySelector('.near .vit'), nx.k); if (q) sparks(el.querySelector('.near .vit'), 8, '#7dfff0'); }, q * 1300 + 30);
  if (R.win) { sparks(el.querySelector('h1'), 34, ['#ffd84a', '#7dfff0', '#ff7de0', '#7dff6a'], { d: 320, s: 13, g: 60 }); } setTimeout(() => (ui.canGo = true), 500);
}
/** Balken füllen: verschiebt nur, löst also kein neues Layout aus */
export function bar(el, k) { k = clamp(k, 0, 1); const v = `translateX(${((k - 1) * 100).toFixed(1)}%)`; if (el._v === v) return; el._v = v; for (const i of (el._i ||= el.querySelectorAll('u > i, em'))) i.style.transform = v; }

/** Belohnung feierlich überreichen: { title, sub, coins, item: { cat, id }, chest } */
export function reward(ui, o, done) {
  const it = o.item && CATALOG[o.item.cat].find((q) => q.id === o.item.id), rar = it && RARITY[it.rar], big = !!it, A = ui.g.audio;
  const el = put(ui, `veil prize ${big ? 'big' : ''}`, `${rays(big ? 'two' : '')}${bubbles(10, 5)}<div class="box"><h1>${esc(o.title)}</h1><div class="show">${o.chest ? thumb({ deco: 'chest', big: 1 }, 'c0') + thumb({ deco: 'chestOpen', big: 1 }, 'c1') : `<div class="pile">${I.coin}${I.coin}${I.coin}</div>`}</div>${o.coins ? `<div class="sum">${I.coin}<b>+0</b></div>` : ''}${it ? `<div class="gain" style="--r:${rar.c}">${thumb(itemThumb(o.item.cat, it, ui.save.d.eq.species))}<div><span class="rar">${rar.n}</span><h3>${it.n}</h3><small>Liegt im Shop zum Anlegen bereit</small></div></div>` : ''}${o.sub ? `<p>${esc(o.sub)}</p>` : ''}<button class="btn go big" data-a="closePrize">Einsammeln</button></div>`);
  ui.prizeDone = done; A.play(big ? 'unlock' : 'reward'); ui.g.haptics.play('reward'); const s = el.querySelector('.sum b');
  setTimeout(() => { el.classList.add('open'); if (s) count(s, o.coins, 900, (v) => '+' + num(v), () => A.play('coin', { v: 1 })); sparks(el.querySelector('.show'), big ? 40 : 24, big ? [rar.c, '#fff', '#ffd84a'] : ['#ffd84a', '#fff0a8', '#ff9a4a'], { d: 300, s: 12, g: 40 }); }, still() ? 0 : big ? 800 : 450);
}
