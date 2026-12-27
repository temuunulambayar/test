// Menüs, Shop, Sammlung, Missionen, HUD und Dialoge. Reines DOM – liest Spielstand & Weltzustand.
import { I, MODE_ICON, STAT_ICON } from './icons.js';
import { SPECIES, PLAYABLE, STAGES, RARITY, evoLine, formAt } from '../data/species.js';
import { CATALOG, UPGRADES, ABILITIES } from '../data/skins.js';
import { CREATURES, FORMS } from '../data/creatures.js';
import { MODES, CHALLENGES } from '../data/modes.js';
import { ZONES } from '../data/zones.js';
import { levelOf } from '../core/save.js';
import { unlocked } from '../core/unlock.js';
import { claimGift, gift } from '../core/progress.js';
import { RARES } from '../data/rares.js';
import { ratioFor } from '../sim/rules.js';
import { Alerts } from './alerts.js';
import { bubbles, corals, count, sparks, still } from './ornament.js';
import { bar, coin, esc, evolve, bossIntro, itemThumb, num, over, paint, reward, thumb, time } from './moments.js';
import { clamp } from '../core/math.js';
import { RKEYS, bestOf, cardHtml, closeUnveil, creatureShelf, fresher, look, shelf, stageHtml, unveil } from './shop.js';

const TABS = [['skins', 'Kreaturen & Skins', 'skin'], ['species', 'Fischarten', 'fish'], ['hats', 'Kronen & Hüte', 'crown'], ['fins', 'Flossen', 'finn'], ['trails', 'Schwimmspuren', 'wave'], ['auras', 'Auren', 'ring'], ['up', 'Fähigkeiten', 'bolt']];
const AB_ORDER = ['dash', 'magnet', 'shield', 'invis', 'poison'], RAR = RKEYS;
const NAV = [['shop', 'SHOP', 'shop', '#ffb52e', '#ff5a3c'], ['collection', 'FISH COLLECTION', 'fish', '#2ff0d0', '#0f9ad8'], ['missions', 'MISSIONS', 'scroll', '#9dff5a', '#12b06a', 'dm'], ['achievements', 'ACHIEVEMENTS', 'trophy', '#e08aff', '#7a35ff', 'a'], ['settings', 'SETTINGS', 'gear', '#9cc6ff', '#3f6bff']];
/** Klang je Knopf; alles andere bekommt den normalen Tipp-Ton, null = die Aktion klingt selbst */
const SOUND = { menu: 'back', resume: 'back', pick: 'tab', mode: 'tab', swap: 'tab', shop: 'page', collection: 'page', missions: 'page', achievements: 'page', settings: 'page', daily: 'page', setSeg: 'toggle', play: 'dive', goChal: 'dive', restart: 'dive', buy: null, look: 'page', step: 'tab', filt: 'tab', skipUnveil: null, closeUnveil: 'back', claim: null, upg: null, equip: null, openGift: null, revive: null, closePrize: 'equip' };
const vit = (cls, icon, txt = '', id = '') => `<div class="vit ${cls}" ${id ? `id="${id}"` : ''}><u><i class="g"></i><i></i></u><em></em>${icon}${txt}</div>`;

export class UI {
  constructor(root, game) {
    this.r = root; this.g = game; this.save = game.save; this.pv = null;
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const [a, ...p] = b.dataset.a.split('|'); if (!this[a]) return; game.audio.start(); const s = a === 'shop' && p[0] ? 'tab' : a in SOUND ? SOUND[a] : 'ui'; if (s) game.audio.play(s); game.haptics.play('tap'); this.ripple(b, e); this[a](...p, b);
    });
    root.addEventListener('input', (e) => { const k = e.target.dataset.set; if (!k) return; if (k === 'name') { this.save.d.name = e.target.value.trim().slice(0, 14) || 'Du'; } else { this.save.d.set[k] = +e.target.value; e.target.style.setProperty('--v', e.target.value * 100 + '%'); this.g.applySettings(); } this.save.write(); });
    root.addEventListener('change', (e) => { if (e.target.dataset.set === 'sfx') game.audio.play('coin', { v: 5 }); });
    addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') return; const S = this.g.state;
      if (e.code === 'Escape' || e.code === 'KeyP') { if (this.r.querySelector('.prize')) this.closePrize(); else if (this.unv) this.closeUnveil(); else if (S === 'play') this.pause(); else if (S === 'pause') this.resume(); else if (e.code === 'Escape' && S === 'menu' && this.view !== 'menu') this.menu(); }
      if (e.code === 'Enter' && document.activeElement === document.body) { if (this.r.querySelector('.prize')) this.closePrize(); else if (S === 'menu' && this.view === 'menu') this.play(); else if (S === 'over' && this.canGo) this.restart(); }
    });
    this.toasts = document.createElement('div'); this.toasts.className = 'toasts';
  }
  show(html, view) { this.unv = null; this.r.innerHTML = html; this.r.append(this.toasts); this.view = view; this.pv = null; this.rar = null; paint(this, this.r); this.syncHero(); }
  /** Lichtkreis unter dem Finger */
  ripple(b, e) { if (still() || !b.classList.contains('btn')) return; const q = b.getBoundingClientRect(), i = document.createElement('i'); i.className = 'rip'; i.style.left = (e.clientX || q.left + q.width / 2) - q.left + 'px'; i.style.top = (e.clientY || q.top + q.height / 2) - q.top + 'px'; b.append(i); setTimeout(() => i.remove(), 500); }
  /** Wellenvorhang zwischen Menü und Spiel */
  dive(fn) { if (still() || this.diving) return fn(); this.diving = true; const e = document.createElement('div'); e.className = 'dive'; e.innerHTML = `<svg viewBox="0 0 1200 90" preserveAspectRatio="none"><path d="M0 90V46Q75 4 150 46T300 46 450 46 600 46 750 46 900 46 1050 46 1200 46V90z"/></svg><u>${bubbles(16, 9)}</u><svg class="b" viewBox="0 0 1200 90" preserveAspectRatio="none"><path d="M0 0V46Q75 88 150 46T300 46 450 46 600 46 750 46 900 46 1050 46 1200 46V0z"/></svg>`; document.body.append(e); setTimeout(() => { this.diving = false; fn(); }, 430); setTimeout(() => e.remove(), 1150); }
  toast(icon, a, b) { const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = `${icon}<div><b>${esc(a)}</b><small>${esc(b)}</small></div>`; this.toasts.append(t); while (this.toasts.children.length > 3) this.toasts.firstChild.remove(); setTimeout(() => t.remove(), 4000); }

  /** Welcher Fisch wo im Menü gezeigt wird */
  syncHero() {
    if (this.unv) { this.g.hero = this.unv.hero(); return; }
    const e = { ...this.save.d.eq, ...(this.pv || {}) }, asp = innerWidth / innerHeight, port = asp < 1, low = innerHeight <= 520;
    const pos = this.view === 'menu' ? (port ? { x: 0.5, y: 0.4, s: 0.26 * Math.min(1, asp * 1.75) } : { x: low ? 0.52 : 0.5, y: low ? 0.41 : 0.43, s: Math.min(low ? 0.44 : 0.46, asp * 0.25) }) : this.view === 'side' ? (port ? { x: 0.5, y: 0.185, s: 0.17 * Math.min(1, asp * 1.8) } : { x: 0.205, y: low ? 0.43 : 0.4, s: Math.min(0.42, asp * 0.205) }) : null;
    this.g.hero = pos && { ...pos, sp: e.species, ...this.skinOf(e.skins), hat: e.hats, fin: e.fins, trail: e.trails, aura: e.auras, rar: this.rar && { c: RARITY[this.rar].c, c2: RARITY[this.rar].c2, k: RAR.indexOf(this.rar) }, key: Object.values(e).join() + (this.view === 'side') };
  }

  skinOf(id) { const k = CATALOG.skins.find((s) => s.id === id); return { skin: k?.shader || 0, form: k?.form || null }; }

  // ───────────── Hauptmenü
  menu() {
    if (this.g.state === 'over') return this.dive(() => { this.g.toMenu(); this.menu(); });
    this.g.toMenu(); setTimeout(() => this.g.state === 'menu' && fresher(this), 1400); const d = this.save.d, L = levelOf(d.xp), ready = this.g.progress.ready(), G = gift(this.save), n = (k) => { const c = k ? ready.filter((m) => k.includes(m.key[0])).length : 0; return c ? `<span class="dot">${c}</span>` : ''; }, sel = MODES[d.mode] ? d.mode : 'classic', T = this.g.progress.daily().filter((m) => !m.claimed).sort((a, b) => b.cur / b.goal - a.cur / a.goal)[0], many = d.owned.species.length + CREATURES.filter((c) => d.owned.skins.includes(c.id)).length > 1, N = this.whoIs();
    this.show(`<div class="menu">${bubbles(12)}${corals()}
      <div class="logo" role="img" aria-label="FISH.IO"><svg viewBox="0 0 361 126"><use href="#logo"/></svg><span>Evolution of the Ocean</span></div>
      <div class="top"><div class="lvchip" title="Konto-Level"><b class="hex"><span>${L.level}</span></b><div><small>LEVEL</small>${vit('xp', '')}</div></div><div class="chip">${coin(d.coins)}</div></div>
      <nav>${NAV.map(([a, t, i, c1, c2, k]) => `<button class="btn nav" style="--c1:${c1};--c2:${c2}" data-a="${a}"><span class="orb">${I[i]}</span><span class="tx">${t}</span>${n(k)}</button>`).join('')}</nav>
      <div class="who">${many ? `<button class="btn icon" data-a="swap|-1" aria-label="Voriger Fisch">${I.back}</button>` : ''}<div><h2>${N.n}</h2><p>${esc(N.d)}</p></div>${many ? `<button class="btn icon next" data-a="swap|1" aria-label="Nächster Fisch">${I.back}</button>` : ''}</div>
      <aside><button class="tile gift ${G.can ? 'now' : ''}" data-a="daily">${thumb({ deco: G.can ? 'chest' : 'chestOpen' })}<div><h3>DAILY REWARDS</h3><p>${G.can ? `Tag ${G.day}: jetzt abholen` : `Tag ${(G.day % 7) + 1} wartet morgen`}</p></div>${G.can ? '<span class="dot">!</span>' : ''}</button>${T ? `<button class="tile goal2" data-a="missions"><span class="orb">${STAT_ICON[T.stat] || I.star}</span><div><h3>${esc(T.text)}</h3>${vit('xp', '')}<p>${T.stat === 'maxTime' ? `${time(T.cur)} / ${time(T.goal)}` : `${num(T.cur)} / ${num(T.goal)}`} · ${coin(T.reward)}</p></div></button>` : ''}</aside>
      <div class="modes">${Object.entries(MODES).map(([k, m]) => `<button class="mode ${k === sel ? 'sel' : ''}" style="--m:${m.col}" data-a="mode|${k}"><span class="orb">${MODE_ICON[k]}</span><h3>${m.n}</h3><p>${m.d}</p></button>`).join('')}</div>
      <div class="go1"><i class="halo"></i><button class="btn go play" data-a="play">${I.play}<span>PLAY</span></button></div></div>`, 'menu');
    bar(this.r.querySelector('.lvchip .vit'), L.cur / L.need); if (T) bar(this.r.querySelector('.goal2 .vit'), T.cur / T.goal); this.r.querySelector('.mode.sel')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    if (!this.save.persistent && !this.warned) { this.warned = 1; this.toast(I.lock, 'Speichern nicht möglich', 'Dein Browser blockiert lokalen Speicher – Fortschritt gilt nur für diese Sitzung.'); }
    if (G.can && d.intro > 0 && !this.greeted && this.g.booted) { this.greeted = 1; let calm = true; addEventListener('pointerdown', () => { calm = false; }, { once: true, capture: true }); setTimeout(() => calm && this.view === 'menu' && this.g.state === 'menu' && !this.diving && !this.r.querySelector('.veil') && this.daily(), 900); }
  }
  /** Pfeile im Menü: eigene Fischarten und danach eigene Kreaturen */
  swap(d) { const own = [...PLAYABLE.filter((id) => this.save.owns('species', id)).map((id) => ['species', id]), ...CREATURES.filter((c) => this.save.owns('skins', c.id)).map((c) => ['skins', c.id])], e = this.save.d.eq, i = own.findIndex(([k, id]) => (FORMS[e.skins] ? id === e.skins : k === 'species' && id === e.species)); this.save.equip(...own[(i + +d + own.length) % own.length]); const N = this.whoIs(), w = this.r.querySelector('.who'); w.querySelector('h2').textContent = N.n; w.querySelector('p').textContent = N.d; this.syncHero(); }
  whoIs() { const c = FORMS[this.save.d.eq.skins], s = SPECIES[this.save.d.eq.species]; return c ? { n: c.n, d: c.d } : { n: s.n, d: s.txt }; }
  mode(k, b) { this.save.d.mode = k; this.save.write(); this.r.querySelectorAll('.mode').forEach((q) => q.classList.toggle('sel', q.dataset.a === 'mode|' + k)); sparks(b.querySelector('.orb'), 8, MODES[k].col, { d: 60 }); }
  play() { if (this.save.d.mode === 'challenge') return this.challenges(); this.launch(this.save.d.mode); }
  /** Handy: ins Vollbild und Querformat wechseln; klappt das nicht, freundlich ums Drehen bitten. */
  async launch(...a) {
    const go = () => this.dive(() => this.g.start(...a)); if (!this.g.input.isTouch) return go();
    try { if (!document.fullscreenElement && !matchMedia('(display-mode: fullscreen)').matches) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation.lock('landscape'); await new Promise((r) => setTimeout(r, 250)); } catch { /* iPhone und eingebettete Seiten erlauben das nicht */ }
    if (this.view === 'hud') return; if (innerWidth > innerHeight || this.upright) return go();
    const v = document.createElement('div'); v.className = 'veil turn'; v.innerHTML = `${bubbles(8, 4)}<div class="dlg"><div class="phone"><i></i></div><h1>Dreh dein Handy</h1><p>Quer siehst du mehr vom Ozean und steuerst mit beiden Daumen.</p><div class="acts"><button class="btn wide" data-a="stayUp">Hochkant spielen</button></div></div>`; this.r.append(v); this.pending = a;
    const on = () => { if (!v.isConnected) return removeEventListener('resize', on); if (innerWidth > innerHeight) { removeEventListener('resize', on); setTimeout(() => this.pending && this.go(), 250); } }; addEventListener('resize', on);
  }
  stayUp() { this.upright = true; this.go(); }
  go() { const a = this.pending; this.pending = null; if (a) this.dive(() => this.g.start(...a)); }
  page(cls, title, sub, body, view) { this.show(`<div class="page ${cls}">${bubbles(8, cls.length)}${corals()}<header><button class="btn icon" data-a="menu" aria-label="Zurück">${I.back}</button><div class="ttl"><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div><div class="chip" id="wal">${coin(this.save.d.coins)}</div></header>${body}</div>`, view); }

  challenges() { const c = this.save.d.chal; this.page('solo chal', 'Challenge Mode', `${Object.keys(c).length} von ${CHALLENGES.length} geschafft`, `<div class="sheet"><div class="scroll"><div class="rows two">${CHALLENGES.map((q) => `<div class="row ${c[q.id] ? 'won' : ''}" style="--m:${ZONES[q.zone].rim}"><span class="orb">${c[q.id] ? I.check : I.star}</span><div><h3>${q.n}</h3><p>${q.d}</p><div class="num">${coin(c[q.id] ? Math.round(q.reward / 5) : q.reward)}${c[q.id] ? ' je Wiederholung' : ''}</div></div><button class="btn go" data-a="goChal|${q.id}">START</button></div>`).join('')}</div></div></div>`, 'solo'); }
  goChal(id) { this.launch('challenge', CHALLENGES.find((c) => c.id === id)); }

  // ───────────── Tagesbelohnung
  daily() {
    const G = gift(this.save), n = new Date(), m = 1440 - n.getHours() * 60 - n.getMinutes();
    this.page('solo day', 'Daily Rewards', G.can ? 'Deine Belohnung liegt bereit' : `Nächste Belohnung in ${Math.floor(m / 60)} Std. ${m % 60} Min.`, `<div class="days">${G.days.map((q) => `<button class="gift7 ${q.state} ${q.special ? 'sp' : ''}" ${q.state === 'now' ? 'data-a="openGift"' : 'disabled'} aria-label="Tag ${q.n}, ${q.coins} Münzen"><span class="d">TAG ${q.n}</span>${thumb({ deco: q.state === 'got' ? 'chestOpen' : 'chest' })}${coin(q.coins)}${q.special ? `<small>${I.star}+ Überraschung</small>` : ''}${q.state === 'got' ? `<span class="tick">${I.check}</span>` : ''}</button>`).join('')}</div><div class="dayact">${G.can ? `<button class="btn go big" data-a="openGift">${I.gift}Tag ${G.day} öffnen</button>` : `<button class="btn big" data-a="menu">${I.check}Für heute abgeholt</button>`}<p>Sieben Tage in Folge bringen eine seltene Überraschung. Lässt du einen Tag aus, geht es bei Tag 1 weiter.</p></div>`, 'solo');
  }
  openGift() { const c0 = this.save.d.coins, R = claimGift(this.save); if (!R) return this.daily(); this.g.progress.dirty = true; this.g.progress.check(); reward(this, { title: `Tag ${R.day}`, coins: R.coins, item: R.item, chest: true, sub: R.day < 7 ? 'Morgen wartet schon die nächste Truhe.' : 'Eine ganze Woche geschafft!' }, () => { this.daily(); this.shower(null, c0); }); }
  closePrize() { const v = this.r.querySelector('.prize'), f = this.prizeDone; v?.remove(); this.prizeDone = null; f?.(); }
  /** Münzen fliegen in die Börse, der Betrag zählt mit */
  shower(from, c0) {
    const w = this.r.querySelector('#wal'); if (!w) return; const t = w.querySelector('.coin span'), c1 = this.save.d.coins, q = w.getBoundingClientRect(), x0 = from ? from.left + from.width / 2 : innerWidth / 2, y0 = from ? from.top + from.height / 2 : innerHeight / 2; if (still()) return; t.textContent = num(c0);
    for (let i = 0; i < 9; i++) { const e = document.createElement('div'); e.className = 'fly'; e.innerHTML = I.coin; document.body.append(e); const a = Math.random() * 6.28, r = 40 + Math.random() * 60; e.animate([{ transform: `translate(${x0}px,${y0}px) scale(.4)` }, { transform: `translate(${x0 + Math.cos(a) * r}px,${y0 + Math.sin(a) * r}px) scale(1.3)`, offset: 0.35 }, { transform: `translate(${q.left + 22}px,${q.top + q.height / 2}px) scale(.8)` }], { duration: 620 + i * 55, easing: 'cubic-bezier(.4,0,.5,1)' }).onfinish = () => { e.remove(); this.g.audio.play('coin'); this.g.haptics.play('coin'); }; }
    setTimeout(() => count(t, c1 - c0, 600, (v) => num(c0 + v)), 560); setTimeout(() => sparks(w, 10, ['#ffd84a', '#fff'], { d: 60 }), 800);
  }

  // ───────────── Shop & Sammlung
  shop(tab = 'skins') {
    if (tab instanceof Element) tab = 'skins'; this.isColl = false; if (this.g.state === 'over') return this.dive(() => { this.g.toMenu(); this.shop(tab); }); if (this.g.state !== 'menu') this.g.toMenu(); const same = this.view === 'side' && this.tab !== undefined && this.r.querySelector('.page.shop'); this.tab = tab; const top = this.scrolled === tab ? this.r.querySelector('.scroll')?.scrollTop || 0 : 0; this.scrolled = tab;
    this.page('shop' + (same ? ' keep' : ''), 'Shop', TABS.find((t) => t[0] === tab)[1], `<div class="stage" id="stage"></div><div class="sheet"><div class="tabs">${TABS.map(([k, n, i]) => `<button class="${k === tab ? 'sel' : ''}" data-a="shop|${k}" aria-label="${n}">${I[i]}<span>${n}</span></button>`).join('')}</div><div class="scroll">${tab === 'up' ? this.upgrades() : shelf(this, tab)}</div></div>`, 'side');
    this.r.querySelector('.scroll').scrollTop = top; this.r.querySelector('.tabs .sel')?.scrollIntoView({ inline: 'center', block: 'nearest' }); this.pick(tab, tab === 'up' ? '' : this.save.d.eq[tab]);
  }
  catalog(tab) { return tab === 'species' ? PLAYABLE.map((id) => ({ id, n: SPECIES[id].n, rar: SPECIES[id].rar, price: SPECIES[id].price, d: SPECIES[id].txt })) : CATALOG[tab]; }
  card(tab, i) { return cardHtml(this, tab, i); }
  filt(kind, v) { (this.fil ||= {})[kind] = v; this.scrolled = null; const s = this.sel, x = this.r.querySelector('.filt')?.scrollLeft; this.shop(this.tab); const F = this.r.querySelector('.filt'); if (F) { F.scrollLeft = x; F.querySelectorAll('.sel').forEach((c) => c.parentNode.scrollTo?.({ left: c.offsetLeft - 90 })); } if (s && s[0] === this.tab) this.pick(...s); }
  pick(tab, id) {
    const st = this.r.querySelector('#stage'); if (!st) return; if (tab === 'up') { this.rar = null; st.innerHTML = `<h2>Fähigkeiten verbessern</h2><p>Upgrades gelten dauerhaft für jeden Fisch und jeden Modus.</p>`; return; }
    const i = this.catalog(tab).find((q) => q.id === id); this.pv = tab === 'species' && FORMS[this.save.d.eq.skins] ? { species: id, skins: 'none' } : { [tab]: id }; this.rar = i.id === 'none' ? null : i.rar; this.syncHero(); this.sel = [tab, id]; st.style.setProperty('--r', RARITY[i.rar].c); st.style.setProperty('--r2', RARITY[i.rar].c2); st.className = 'stage r' + RAR.indexOf(i.rar);
    this.r.querySelectorAll('.card').forEach((c) => c.classList.toggle('sel', c.dataset.a === `pick|${tab}|${id}`)); st.innerHTML = stageHtml(this, tab, i); paint(this, st);
  }
  look() { look(this, ...this.sel); }
  step(d) { look(this, ...this.sel, +d); }
  skipUnveil() { this.unv?.skip(); }
  closeUnveil() { closeUnveil(this); }
  buy(tab, id, b) {
    const i = this.catalog(tab).find((q) => q.id === id), c0 = this.save.d.coins, k = RAR.indexOf(i.rar), free = unlocked(this.save.d, i); if (!this.save.buy(tab, id, i.price)) { this.g.audio.play('no'); this.g.haptics.play('no'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); if (free) b.innerHTML = `Dir fehlen ${coin(i.price - this.save.d.coins)}`; else { const n = b.closest('.stage, .unl')?.querySelector('.needs'); if (n) { n.classList.remove('nudge'); void n.offsetWidth; n.classList.add('nudge'); } } return; }
    this.g.progress.dirty = true; this.g.progress.check(); this.dress(tab, id); const q = this.r.querySelector('#wal span span'); if (q) count(q, c0 - this.save.d.coins, 600, (v) => num(c0 - v));
    if (i.form || k > 2 || (tab === 'species' && k > 0)) return unveil(this, tab, i); this.g.audio.play('buy'); this.g.haptics.play('buy'); this.party(i.n, 'Gehört jetzt dir!', RARITY[i.rar].c, k);
  }
  /** Feier auf der Bühne; blockiert nichts */
  party(a, b, col, k) { this.r.querySelector('.party')?.remove(); const e = document.createElement('div'), H = this.g.hero; e.className = 'party p' + k; e.style.setProperty('--r', col); e.innerHTML = `<i class="rays"></i><i class="rng"></i><div><b>${esc(b)}</b></div>`; e.style.left = H.x * 100 + '%'; e.style.top = H.y * 100 + '%'; this.r.append(e); setTimeout(() => e.remove(), 2100); this.g.scene.hk = '-'; sparks(null || e, 16 + k * 8, [col, '#fff', '#ffd84a'], { d: 160 + k * 40, s: 11, x: H.x * innerWidth, y: H.y * innerHeight }); }
  equip(tab, id) { if (this.unv) closeUnveil(this); this.g.audio.play('equip'); this.g.haptics.play('buy'); this.dress(tab, id); this.g.scene.hk = '-'; sparks(null || this.r, 14, [RARITY[this.rar].c, '#fff'], { d: 140, x: this.g.hero.x * innerWidth, y: this.g.hero.y * innerHeight }); }
  dress(tab, id) { this.save.equip(tab, id); this.isColl ? this.collection(true) : this.shop(tab); this.pick(tab, id); }
  upgrades() { const d = this.save.d; return `<div class="rows">${UPGRADES.map((u) => { const l = d.up[u.id] || 0, a = ABILITIES[u.id], p = u.price(l); return `<div class="row up" style="--m:${a.col}"><span class="orb">${I[u.id]}</span><div><h3>${u.n}</h3><p>${a.d} ${u.d}.</p><div class="pips">${[0, 1, 2, 3, 4].map((i) => `<i class="${i < l ? 'f' : ''}"></i>`).join('')}</div></div>${l >= u.max ? `<button class="btn on" disabled>MAX</button>` : `<button class="btn buy" data-a="upg|${u.id}" ${d.coins < p ? 'disabled' : ''}>${coin(p)}</button>`}</div>`; }).join('')}</div>`; }
  upg(id) { const u = UPGRADES.find((q) => q.id === id), l = this.save.d.up[id] || 0; if (l < u.max && this.save.upgrade(id, u.price(l))) { this.g.audio.play('buy'); this.g.haptics.play('buy'); this.shop('up'); const r = [...this.r.querySelectorAll('.row.up')][UPGRADES.indexOf(u)]; sparks(r.querySelectorAll('.pips i')[l], 14, ABILITIES[id].col, { d: 80 }); } }
  collection(keep) {
    const d = this.save.d, seen = d.seen, top = keep === true ? this.r.querySelector('.scroll')?.scrollTop || 0 : 0;
    this.page('coll' + (keep === true ? ' keep' : ''), 'Fish Collection', `${d.owned.species.length} von ${PLAYABLE.length} Fischen · ${CREATURES.filter((q) => d.owned.skins.includes(q.id)).length} von ${CREATURES.length} Kreaturen · ${RARES.filter((q) => d.rares[q.id]).length} von ${RARES.length} seltenen Funden`, `<div class="stage" id="stage"></div><div class="sheet"><div class="scroll">${creatureShelf(this)}<h2 class="sec">Deine Fische</h2><div class="cards">${PLAYABLE.map((id) => { const S = SPECIES[id], own = d.owned.species.includes(id), k = RAR.indexOf(S.rar); return `<button class="card r${k}" data-i="${id}" style="--r:${RARITY[S.rar].c}" data-a="pick|species|${id}"><span class="gem">${RARITY[S.rar].n}</span>${thumb({ sp: id, skin: 0, dark: !own && !seen[id] })}<h3>${own || seen[id] ? S.n : '???'}</h3><span class="st ${d.eq.species === id ? 'eq' : own ? 'own' : ''}">${d.eq.species === id ? `${I.check}Ausgerüstet` : own ? `${I.check}Freigeschaltet` : seen[id] ? `${num(seen[id])}× gefressen` : 'Noch nie gefressen'}</span></button>`; }).join('')}</div><h2 class="sec">Seltene Funde</h2><div class="cards">${RARES.map((q) => { const got = d.rares[q.id]; return `<div class="card r2 ${got ? '' : 'miss'}" style="--r:#ffd75a">${thumb({ sp: q.sp, skin: got ? q.skin : 0, dark: !got })}<h3>${got ? q.n : '???'}</h3><p>${got ? q.txt : 'Lebt im Gebiet ' + ZONES[q.zone].n}</p><span class="st own">${got ? got + '× gefangen' : ''}</span></div>`; }).join('')}</div></div></div>`, 'side'); this.isColl = true; keep === true && this.sel ? this.pick(...this.sel) : d.eq.skins !== 'none' && bestOf(d.eq.skins) ? this.pick('skins', d.eq.skins) : this.pick('species', d.eq.species); this.r.querySelector('.scroll').scrollTop = top;
  }

  // ───────────── Missionen & Erfolge
  row(m, icon, title, sub, cls = '') { const done = m.cur >= m.goal && !m.claimed, k = m.cur / m.goal; return `<div class="row ${cls} ${done ? 'done' : ''} ${m.claimed ? 'claimed' : ''}"><span class="orb pr" style="--p:${k * 100}%">${m.claimed ? I.check : icon}</span><div><h3>${esc(title)}</h3>${sub ? `<p>${esc(sub)}</p>` : ''}<div class="meter"><i style="width:${k * 100}%"></i></div><div class="num">${m.stat === 'maxTime' ? time(m.cur) + ' / ' + time(m.goal) : num(m.cur) + ' / ' + num(m.goal)}</div></div>${m.claimed ? '' : `<button class="btn ${done ? 'buy' : 'dim'}" ${done ? '' : 'disabled'} data-a="claim|${m.key}">${done ? 'Abholen ' : ''}${coin(m.reward)}</button>`}</div>`; }
  missions() { const p = this.g.progress; p.roll(); const D = p.daily(), n = D.filter((m) => m.claimed).length; this.page('solo miss', 'Missions', 'Neue Tagesmissionen um Mitternacht', `<div class="sheet"><div class="scroll"><h2 class="sec">Heute <span class="trio">${[0, 1, 2].map((i) => `<i class="${i < n ? 'f' : ''}"></i>`).join('')}${coin(250)}</span></h2><div class="rows three">${D.map((m) => this.row(m, STAT_ICON[m.stat] || I.star, m.text, '', 'day')).join('')}</div><h2 class="sec">Laufbahn</h2><div class="rows two">${p.lines().map((m) => this.row(m, STAT_ICON[m.stat] || I.star, m.text, `Stufe ${Math.min(m.tier + 1, m.tiers)} von ${m.tiers}`)).join('')}</div></div></div>`, 'solo'); }
  achievements() { const A = this.g.progress.achievements(), n = A.filter((a) => a.cur >= a.goal).length; this.page('solo ach', 'Achievements', `${n} von ${A.length} erreicht`, `<div class="sheet"><div class="scroll"><div class="rows medals">${A.map((m) => this.row(m, I[m.icon] || I.star, m.n, m.text, m.cur >= m.goal ? 'medal won' : 'medal')).join('')}</div></div></div>`, 'solo'); }
  claim(key, b) { const from = b?.getBoundingClientRect?.(), c0 = this.save.d.coins, v = this.g.progress.claim(key); if (!v) return; this.g.audio.play(v >= 1000 ? 'unlock' : 'reward'); this.g.haptics.play('reward'); const top = this.r.querySelector('.scroll').scrollTop; key[0] === 'a' ? this.achievements() : this.missions(); this.r.querySelector('.page').classList.add('keep'); this.r.querySelector('.scroll').scrollTop = top; this.shower(from, c0); this.toast(I.coin, `+${num(v)} Münzen`, 'Belohnung abgeholt'); }

  // ───────────── Einstellungen
  settingsRows(full) {
    const s = this.save.d.set, H = this.g.haptics.ok, seg = (k, o) => `<div class="seg">${o.map(([v, n]) => `<button class="${String(s[k]) === String(v) ? 'sel' : ''}" data-a="setSeg|${k}|${v}">${n}</button>`).join('')}</div>`, sw = (k, n) => `<button class="sw" role="switch" aria-checked="${!!s[k]}" aria-label="${n}" data-a="setSeg|${k}|${!s[k]}"><i></i></button>`;
    const vol = (k, on, n, ic) => `<div class="set vol"><span class="orb">${ic}</span><b>${n}</b>${sw(on, n)}<input type="range" id="${k}" aria-label="${n} Lautstärke" data-set="${k}" min="0" max="1" step="0.05" value="${s[k]}" style="--v:${s[k] * 100}%"></div>`, one = (k, n, sub, ic, dis) => `<div class="set ${dis ? 'na' : ''}"><span class="orb">${ic}</span><div><b>${n}</b>${sub ? `<small>${sub}</small>` : ''}</div>${dis ? '' : sw(k, n)}</div>`;
    return `<section><h2 class="sec">Ton</h2>${vol('music', 'musOn', 'Musik', I.note)}${vol('sfx', 'sfxOn', 'Effekte', I.horn)}${one('haptics', 'Vibration', H ? 'Spürbares Feedback bei Treffern, Münzen und Aufstieg' : 'Dieser Browser bietet keine Vibration an', I.buzz, !H)}</section>
    <section><h2 class="sec">Bild</h2><div class="set wide"><span class="orb">${I.eye}</span><div><b>Grafik</b><small>Auto passt sich deinem Gerät an</small></div>${seg('quality', [['auto', 'Auto'], ['low', 'Niedrig'], ['mid', 'Mittel'], ['high', 'Hoch']])}</div>${one('calm', 'Weniger Effekte', 'Ruhigere Menüs, weniger Partikel, kein Wackeln', I.wave)}${one('shake', 'Bildschirmwackeln', '', I.bolt)}${one('labels', 'Größenzahlen', 'Zeigt die genaue Größe über jedem Fisch', I.size)}</section>
    <section><h2 class="sec">${full ? 'Spiel' : 'Steuerung'}</h2>${full ? `<div class="set wide"><span class="orb">${I.fish}</span><div><b>Name</b><small>So heißt du in der Rangliste</small></div><input type="text" id="name" aria-label="Name" data-set="name" maxlength="14" value="${esc(this.save.d.name)}"></div>` : ''}${this.g.input.isTouch ? `<div class="set wide"><span class="orb">${I.hand}</span><b>Fähigkeitstasten</b>${seg('lefty', [[false, 'Rechts'], [true, 'Links']])}</div>` : `<div class="set"><span class="orb">${I.hand}</span><div><b>Steuerung</b><small>Maus oder WASD/Pfeile: schwimmen. Linksklick oder Leertaste: antippen für Dash, halten für Speed Boost. 1–4 oder Q E R F: Magnet, Schild, Unsichtbarkeit, Gift. P: Pause.</small></div></div>`}${full ? `<div class="set"><span class="orb">${I.redo}</span><div><b>Tutorial</b><small>Beim nächsten Classic Survival noch einmal zeigen</small></div><button class="btn sm" data-a="replayTut">Neu starten</button></div><div class="set"><span class="orb">${I.lock}</span><div><b>Fortschritt löschen</b><small>Entfernt Münzen, Käufe, Missionen und Rekorde</small></div><button class="btn sm" data-a="wipe">Zurücksetzen</button></div>` : ''}</section>`;
  }
  settings() { this.page('solo opt', 'Settings', '', `<div class="sheet"><div class="scroll"><div class="opts">${this.settingsRows(true)}</div></div></div>`, 'solo'); }
  replayTut(b) { this.save.d.tut = 0; this.save.write(); b.textContent = 'Ist vorgemerkt'; b.disabled = true; }
  setSeg(k, v, b) { const s = this.save.d.set, x = v === 'true' ? true : v === 'false' ? false : v; s[k] = x; this.save.write(); this.g.applySettings(); if (b.classList.contains('sw')) { b.setAttribute('aria-checked', x); b.dataset.a = `setSeg|${k}|${!x}`; } else b.parentElement.querySelectorAll('button').forEach((q) => q.classList.toggle('sel', q === b)); if (k === 'haptics' && x) this.g.haptics.play('reward'); if (k === 'sfxOn' && x) this.g.audio.play('coin', { v: 5 }); }
  wipe(b) { if (b.dataset.sure) { this.save.reset(); this.g.newProgress(); this.menu(); } else { b.dataset.sure = 1; b.textContent = 'Wirklich alles löschen?'; b.classList.add('bad'); } }

  // ───────────── HUD
  hud(w) {
    this.h = {}; const D = 'M24 2L44 13.500V36.500L24 48 4 36.500V13.500z';
    this.show(`<div class="hud"><div class="l"><button class="btn icon" data-a="pause" aria-label="Pause">${I.pause}</button><div class="lvl" id="lvl"><svg viewBox="0 0 48 50"><path d="${D}"/></svg><b>1</b></div><div class="size"><span id="hs">5</span><small id="hst"></small></div><div class="bars">${vit('hp', I.heart, '<b id="hpn"></b>', 'hhp')}${vit('en', I.bolt, '', 'hen')}</div><div class="coins coin" id="hc">${I.coin}<span>0</span></div></div>
      <div class="c"><div class="evobar"><canvas id="ev0"></canvas>${vit('xp', '', '<b id="evt"></b>', 'evb')}<canvas id="ev1"></canvas></div><div class="goal" id="goal" hidden></div><div class="bossbar" id="bb" hidden><span></span>${vit('boss', I.skull)}</div></div>
      <div class="r"><ol id="lb"></ol></div><div class="map"><div id="zn"></div><canvas id="mm" width="268" height="172"></canvas></div>
      <div class="abil">${AB_ORDER.map((a) => `<button class="ab ${a === 'dash' ? 'main' : 'lock'}" id="ab-${a}" data-ab="${a}" style="--a:${ABILITIES[a].col}" aria-label="${ABILITIES[a].n}" title="${ABILITIES[a].n}">${a === 'dash' ? '<i class="en"></i>' : ''}<i class="face"></i>${I[a]}<i class="cd"></i><i class="pulse"></i><span class="n"></span><kbd>${ABILITIES[a].key}</kbd></button>`).join('')}</div><div class="joy" id="joy" hidden><i></i></div></div>`, 'hud'); this.alerts = new Alerts(this, this.r.querySelector('.hud'));
    const $ = (id) => this.r.querySelector('#' + id); for (const k of ['hs', 'hst', 'hc', 'goal', 'bb', 'lb', 'zn', 'mm', 'evb', 'evt', 'ev0', 'ev1', 'hhp', 'hpn', 'hen', 'lvl']) this.h[k] = $(k); this.g.input.joyEl = $('joy'); this.ab = {}; this.evoKey = ''; this.gr = { k: -1, q: 0, t: 0 }; this.plus = null;
    for (const b of this.r.querySelectorAll('.ab')) { const id = b.dataset.ab; this.ab[id] = { b, cd: b.querySelector('.cd'), n: b.querySelector('.n'), lock: id !== 'dash' }; b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.g.audio.start(); if (id === 'dash') { this.g.input.main(true); b.setPointerCapture(e.pointerId); } else this.g.input.use.push(id); }); const off = () => { if (id === 'dash') this.g.input.main(false); }; b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); }
    this.lt = 0; this.c0 = -1; this.g.input.drawJoy(); this.ab.dash.en = this.r.querySelector('.ab .en');
  }
  tickHud(w, p, dt) {
    const h = this.h; if (this.view !== 'hud') return; const set = (el, v) => { if (el.textContent !== v) el.textContent = v; };
    set(h.hs, String(Math.round(p.S))); set(h.hst, STAGES[p.stage].name); set(h.lvl.lastElementChild, String(p.stage + 1)); const hp = clamp(p.hp / p.maxHp, 0, 1); bar(h.hhp, hp); set(h.hpn, `${Math.ceil(Math.max(0, p.hp))} / ${Math.round(p.maxHp)}`); h.hhp.classList.toggle('low', hp < 0.35); bar(h.hen, p.energy);
    if (p.coins !== this.c0) { const d = p.coins - this.c0; if (this.c0 >= 0 && d > 0) this.plusCoins(d); this.c0 = p.coins; set(h.hc.children[1], num(p.coins)); h.hc.classList.remove('bump'); void h.hc.offsetWidth; h.hc.classList.add('bump'); }
    const s0 = STAGES[p.stage], s1 = STAGES[p.stage + 1], ek = p.sp.id + p.stage, k = s1 ? clamp((p.S - s0.s) / (s1.s - s0.s), 0, 1) : 1, G = this.gr; bar(h.evb, k); set(h.evt, s1 ? `${num(p.S)} / ${s1.s}` : 'Apex Predator');
    if (ek !== this.evoKey) { this.evoKey = ek; G.k = k; G.q = Math.floor(k * 4); this.g.scene.thumb(h.ev0, { sp: p.sp.id, skin: p.skin, form: p.form }); if (s1) this.g.scene.thumb(h.ev1, { sp: formAt(p.startSp, p.stage + 1), skin: p.skin, form: p.form }); else h.ev1.width = 1; }
    G.t -= dt; if (s1 && k > G.k + 0.003 && G.t <= 0) { G.k = k; G.t = 0.16; const q = h.evb.getBoundingClientRect(); sparks(h.evb, 3, ['#7dfff0', '#fff'], { d: 26, s: 5, x: q.left + q.width * k }); } if (Math.floor(k * 4) > G.q) { G.q = Math.floor(k * 4); if (G.q < 4) { this.g.audio.play('grow', { step: G.q }); h.evb.classList.remove('surge'); void h.evb.offsetWidth; h.evb.classList.add('surge'); } }
    for (const id of AB_ORDER) { const A = this.ab[id], a = ABILITIES[id], lock = p.stage < a.stage; if (A.lock !== lock) { A.lock = lock; A.b.classList.toggle('lock', lock); if (!lock) { A.b.classList.add('new'); setTimeout(() => A.b.classList.remove('new'), 6000); } } if (lock) continue; if (A.en) this.prop(A.en, p.energy * 100); const cd = Math.max(0, p.cd[id] || 0), act = id === 'dash' ? p.dash > 0 || p.boosting : !!p.act[id]; this.prop(A.cd, (1 - cd / w.cooldownOf(p, id)) * 100); set(A.n, cd > 0 && !act && id !== 'dash' ? String(Math.ceil(cd)) : ''); if (A.was > 0 && cd <= 0) { this.flash(A.b, 'ready'); if (id !== 'dash') this.g.haptics.play('ready'); } A.was = cd; if (A.act !== act) { A.act = act; A.b.classList.toggle('act', act); } A.b.classList.toggle('wait', cd > 0 && !act); }
    this.alerts.tick(w, p, this.g.scene.view, dt);
    const B = w.boss; h.bb.hidden = !B; if (B) { set(h.bb.firstChild, B.stun > 0 ? B.name + ' – erschöpft, jetzt zubeißen!' : B.name); h.bb.classList.toggle('stun', B.stun > 0); bar(h.bb.querySelector('.vit'), B.hp / B.maxHp); }
    if ((this.lt -= dt) > 0) return; this.lt = 0.2; const c = w.cfg, O = []; if (c.goal && c.goal[0] !== 'surviveTime') O.push(`${{ eaten: 'Gefressen', chests: 'Truhen', size: 'Größe', sharks: 'Haie', coins: 'Münzen', bosses: 'Bosse' }[c.goal[0]]} ${Math.floor(w.stat(p, c.goal[0]))}/${c.goal[1]}`); if (c.time) O.push(time(Math.max(0, c.time - w.t))); if (c.waves) O.push(`Welle ${w.wave + 1}`, time(w.t)); if (w.ring) O.push(`Noch ${w.fish.filter((f) => f.kind === 'rival').length} Rivalen`); if (c.hunt && !c.goal) O.push(`Boss ${Math.min(w.huntIdx + 1, 5)} von 5`); h.goal.hidden = !O.length; set(h.goal, O.join('   ·   ')); h.goal.classList.toggle('hot', !!c.time && c.time - w.t < 15);
    const lb = w.leaderboard(5), rank = lb.rank(p), li = (f, r) => `<li class="${f === p ? 'me' : ''}"><b>${r}</b><span>${esc(f === p ? this.save.d.name : f.name)}</span><b>${num(f.S)}</b></li>`; h.lb.dataset.r = lb.total > 1 ? `Platz ${rank} von ${lb.total}` : ''; h.lb.innerHTML = lb.total > 1 ? lb.top.map((f, i) => li(f, i + 1)).join('') + (rank > 5 ? li(p, rank) : '') : ''; this.map(w, p);
  }
  prop(el, v) { const s = v.toFixed(0) + '%'; if (el._p !== s) { el._p = s; el.style.setProperty('--p', s); } }
  flash(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  /** Fähigkeit ausgelöst: Druckwelle am Knopf */
  fire(id) { const A = this.ab?.[id]; if (!A) return; this.flash(A.b, 'fire'); if (id !== 'dash') sparks(A.b, 14, [ABILITIES[id].col, '#fff'], { d: 90, s: 8 }); }
  /** „+n“ über dem Münzzähler; schnelle Münzen werden zusammengezählt */
  plusCoins(n) { const t = performance.now(); let q = this.plus; if (q && q.el.isConnected && t - q.t < 420) { q.n += n; q.t = t; q.el.textContent = '+' + q.n; return; } const el = document.createElement('span'); el.className = 'plus'; el.textContent = '+' + n; this.h.hc.append(el); this.plus = { el, n, t }; setTimeout(() => el.remove(), 1300); }
  map(w, p) {
    const c = this.h.mm, x = c.getContext('2d'), W = c.width, H = c.height, zi = w.zoneIdx(p.x), z = w.zones[zi], th = ZONES[w.cfg.zone !== undefined ? w.theme : zi]; if (this.h.zn.textContent !== th.n) { this.h.zn.textContent = th.n; this.r.querySelector('.hud').style.setProperty('--z', th.rim); }
    const sw = 6400, sx = (v) => ((v - p.x) / sw + 0.5) * W, H1 = H - 16, sy = (v) => (v / w.H) * H1; const g = x.createLinearGradient(0, 0, 0, H1); g.addColorStop(0, th.top); g.addColorStop(0.3, th.mid); g.addColorStop(1, th.bot); x.globalAlpha = 1; x.fillStyle = g; x.fillRect(0, 0, W, H); x.fillStyle = 'rgba(8,10,50,.35)'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#0a1040'; x.beginPath(); x.moveTo(0, H1); for (let i = 0; i <= W; i += 6) x.lineTo(i, sy(w.floorAt(clamp(p.x + (i / W - 0.5) * sw, 0, w.W)))); x.lineTo(W, H1); x.fill(); x.fillRect(0, 0, Math.max(0, sx(0)), H1); x.fillRect(sx(w.W), 0, W, H1);
    if (w.cfg.gates) for (const q of w.zones) if (q.x0) { x.fillStyle = p.stage < q.stage ? '#ff5a48' : '#4affd0'; x.fillRect(sx(q.x0) - 1.5, 0, 3, H1); }
    if (w.ring) { x.strokeStyle = '#e08aff'; x.lineWidth = 3; x.beginPath(); x.ellipse(sx(w.ring.x), sy(w.ring.y), (w.ring.r / sw) * W, (w.ring.r / w.H) * H1, 0, 0, 7); x.stroke(); }
    const dot = (f, r, col) => { x.fillStyle = col; x.beginPath(); x.arc(sx(f.x), sy(f.y), r, 0, 7); x.fill(); }; for (const it of w.items) if (it.k === 'chest' && !it.open) { x.fillStyle = '#ffc93c'; x.fillRect(sx(it.x) - 4, sy(it.y) - 8, 8, 7); } for (const f of w.fish) if (f.kind === 'rival') dot(f, clamp(f.L / 70, 2.5, 7), f.S >= p.S * ratioFor(f, p) ? '#ff6a5c' : p.S >= f.S * ratioFor(p, f) ? '#9dff7a' : '#ffd95a'); else if (f.kind === 'boss' && f.alpha > 0.3) dot(f, 9, '#ff2a50'); else if (f.apex) dot(f, 4, '#ff6a5c'); else if (f.rare) dot(f, 4.5, '#ffd75a'); dot(p, 6, '#012'); dot(p, 4.5, '#fff');
    x.fillStyle = '#080c34'; x.fillRect(0, H1, W, 16); const n = w.zones.length; if (n > 1) w.zones.forEach((q, i) => { const a = (q.x0 / w.W) * W, b = (q.w / w.W) * W; x.fillStyle = ZONES[i].rim; x.globalAlpha = p.stage >= q.stage || i <= zi ? 1 : 0.25; x.fillRect(a + 1, H1 + 5, b - 2, 7); }); x.globalAlpha = 1; x.fillStyle = '#fff'; x.fillRect((p.x / w.W) * W - 2.5, H1 + 2, 5, 13);
  }
  banner(t, s = '', col = '#fff', cls = '') { if (this.r.querySelector('.evolve, .bossin')) { const w = this.g.world; clearTimeout(this.bt); this.bt = setTimeout(() => this.view === 'hud' && this.g.world === w && this.g.state === 'play' && this.banner(t, s, col, cls), 1200); return; } this.r.querySelector('.banner')?.remove(); const b = document.createElement('div'); b.className = 'banner ' + cls; b.style.setProperty('--b', col); b.innerHTML = `<h2>${esc(t)}</h2>${s ? `<p>${esc(s)}</p>` : ''}`; this.r.append(b); setTimeout(() => b.remove(), 2900); }
  hint(html, s = 5) { this.r.querySelector('.hint')?.remove(); const b = document.createElement('div'); b.className = 'hint'; b.innerHTML = html; this.r.append(b); setTimeout(() => b.remove(), s * 1000); }
  evolve(e, me, gates) { this.r.querySelector('.banner')?.remove(); evolve(this, e, me, gates); }
  bossIntro(f) { bossIntro(this, f); }
  coinFly(x, y) { this.alerts?.coin(x, y, this.g.scene.view, this.h?.hc); }
  skipTut() { this.g.coach?.end(false); }

  // ───────────── Dialoge
  pause() { if (this.g.state !== 'play') return; this.g.pause(true); this.pauseView(); }
  pauseView() { this.r.querySelector('.veil')?.remove(); const v = document.createElement('div'), m = this.g.me, w = this.g.world; v.className = 'veil pau'; v.innerHTML = `${bubbles(8, 6)}<div class="dlg"><div class="pl"><h1>Pause</h1>${thumb({ sp: m.sp.id, skin: m.skin, form: m.form, big: 1 })}<p>${STAGES[m.stage].name} · Größe ${num(m.S)} · ${time(w.t)}</p><div class="acts"><button class="btn go big wide" data-a="resume">${I.play}Weiterschwimmen</button><button class="btn" data-a="restart">${I.redo}Neustart</button><button class="btn" data-a="quit">${I.home}Main Menu</button></div></div><div class="opts">${this.settingsRows(false)}</div></div>`; this.r.append(v); paint(this, v); }
  resume() { this.r.querySelector('.veil')?.remove(); this.g.pause(false); }
  restart() { this.dive(() => { this.r.querySelector('.veil')?.remove(); this.g.restart(); }); }
  quit() { this.dive(() => this.g.quit()); }
  over(R) { over(this, R); }
  revive() { this.r.querySelector('.veil')?.remove(); this.g.revive(); }
}
export { time };
