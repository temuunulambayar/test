// Menüs, Shop, Sammlung, Missionen, HUD und Dialoge. Reines DOM – liest Spielstand & Weltzustand.
import { I, MODE_ICON, STAT_ICON } from './icons.js';
import { SPECIES, PLAYABLE, STAGES, RARITY, evoLine, formAt } from '../data/species.js';
import { CATALOG, UPGRADES, ABILITIES } from '../data/skins.js';
import { MODES, CHALLENGES } from '../data/modes.js';
import { ZONES } from '../data/zones.js';
import { levelOf } from '../core/save.js';
import { RARES } from '../data/rares.js';
import { ratioFor } from '../sim/rules.js';
import { Alerts } from './alerts.js';
import { clamp } from '../core/math.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const num = (n) => Math.floor(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
const time = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const coin = (n) => `<span class="coin">${I.coin}${num(n)}</span>`;
const TABS = [['skins', 'Fish Skins'], ['species', 'Fischarten'], ['hats', 'Kronen & Hüte'], ['fins', 'Flossen'], ['trails', 'Schwimmspuren'], ['auras', 'Auren'], ['up', 'Fähigkeiten']];
const AB_ORDER = ['dash', 'magnet', 'shield', 'invis', 'poison'];

export class UI {
  constructor(root, game) {
    this.r = root; this.g = game; this.save = game.save; this.pv = null;
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const [a, ...p] = b.dataset.a.split('|'); if (this[a]) { game.audio.start(); if (!['buy', 'claim'].includes(a)) game.audio.play('ui'); this[a](...p, b); } });
    root.addEventListener('input', (e) => { const k = e.target.dataset.set; if (!k) return; if (k === 'name') { this.save.d.name = e.target.value.trim().slice(0, 14) || 'Du'; } else { this.save.d.set[k] = +e.target.value; this.g.applySettings(); } this.save.write(); });
    addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT') return; if (e.code === 'Escape' || e.code === 'KeyP') { if (this.g.state === 'play') this.pause(); else if (this.g.state === 'pause') this.resume(); else if (e.code === 'Escape' && this.g.state === 'menu' && this.view !== 'menu') this.menu(); } if (e.code === 'Enter' && document.activeElement === document.body) { if (this.g.state === 'menu' && this.view === 'menu') this.play(); else if (this.g.state === 'over' && this.canGo) this.restart(); } });
    this.toasts = document.createElement('div'); this.toasts.className = 'toasts';
  }
  show(html, view) { this.r.innerHTML = html; this.r.append(this.toasts); this.view = view; this.pv = null; for (const c of this.r.querySelectorAll('canvas[data-t]')) this.g.scene.thumb(c, JSON.parse(c.dataset.t)); this.syncHero(); }
  th(o) { return `<canvas data-t='${JSON.stringify(o)}'></canvas>`; }
  toast(icon, a, b) { const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = `${icon}<div><b>${esc(a)}</b><small>${esc(b)}</small></div>`; this.toasts.append(t); while (this.toasts.children.length > 3) this.toasts.firstChild.remove(); setTimeout(() => t.remove(), 4000); }

  /** Welcher Fisch wo im Menü gezeigt wird */
  syncHero() {
    const e = { ...this.save.d.eq, ...(this.pv || {}) }, port = innerWidth < innerHeight || (innerWidth <= 900 && innerHeight > 520), low = innerHeight <= 520; const pos = this.view === 'menu' ? (port ? { x: 0.5, y: 0.42, s: 0.27 * Math.min(1, (innerWidth / innerHeight) * 1.7) } : { x: 0.5, y: low ? 0.44 : 0.47, s: low ? 0.42 : 0.47 }) : this.view === 'side' ? (port ? { x: 0.5, y: 0.165, s: 0.17 * Math.min(1, (innerWidth / innerHeight) * 1.8) } : { x: 0.2, y: low ? 0.5 : 0.42, s: Math.min(0.42, (innerWidth / innerHeight) * 0.21) }) : null;
    this.g.hero = pos && { ...pos, sp: e.species, skin: CATALOG.skins.find((s) => s.id === e.skins)?.shader || 0, hat: e.hats, fin: e.fins, trail: e.trails, aura: e.auras, key: Object.values(e).join() };
  }

  // ───────────── Hauptmenü
  menu() {
    this.g.toMenu(); const d = this.save.d, L = levelOf(d.xp), sp = SPECIES[d.eq.species], ready = this.g.progress.ready(), n = (k) => { const c = ready.filter((m) => k.includes(m.key[0])).length; return c ? `<span class="dot">${c}</span>` : ''; }; const sel = MODES[d.mode] ? d.mode : 'classic';
    this.show(`<div class="menu"><div class="logo"><b>FISH</b><i>.IO</i><span>Evolution of the Ocean</span></div>
      <div class="top"><div class="chip" title="Konto-Level"><span>Level ${L.level}</span><div class="lv"><div class="meter"><i style="width:${(L.cur / L.need) * 100}%"></i></div></div></div><div class="chip">${coin(d.coins)}</div></div>
      <nav><button class="btn" data-a="shop">${I.shop}SHOP</button><button class="btn" data-a="collection">${I.fish}FISH COLLECTION</button><button class="btn" data-a="missions">${I.scroll}MISSIONS${n('dm')}</button><button class="btn" data-a="achievements">${I.trophy}ACHIEVEMENTS${n('a')}</button><button class="btn" data-a="settings">${I.gear}SETTINGS</button></nav>
      <div class="who"><h2>${sp.n}</h2><p>${esc(sp.txt)}</p></div>
      <div class="start"><div class="modes">${Object.entries(MODES).map(([k, m]) => `<button class="mode ${k === sel ? 'sel' : ''}" style="--m:${m.col}" data-a="mode|${k}"><h3>${MODE_ICON[k]}${m.n}</h3><p>${m.d}</p></button>`).join('')}</div><button class="btn go play" data-a="play">PLAY</button></div></div>`, 'menu');
    this.r.querySelector('.mode.sel')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    if (!this.save.persistent && !this.warned) { this.warned = 1; this.toast(I.lock, 'Speichern nicht möglich', 'Dein Browser blockiert lokalen Speicher – Fortschritt gilt nur für diese Sitzung.'); }
  }
  mode(k) { this.save.d.mode = k; this.save.write(); this.r.querySelectorAll('.mode').forEach((b) => b.classList.toggle('sel', b.dataset.a === 'mode|' + k)); }
  play() { if (this.save.d.mode === 'challenge') return this.challenges(); this.launch(this.save.d.mode); }
  /** Handy: ins Vollbild und Querformat wechseln; klappt das nicht, freundlich ums Drehen bitten. */
  async launch(...a) {
    if (!this.g.input.isTouch) return this.g.start(...a);
    try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation.lock('landscape'); await new Promise((r) => setTimeout(r, 250)); } catch { /* iPhone und eingebettete Seiten erlauben das nicht */ }
    if (this.view === 'hud') return; if (innerWidth > innerHeight || this.upright) return this.g.start(...a);
    const v = document.createElement('div'); v.className = 'veil turn'; v.innerHTML = `<div class="dlg"><div class="phone"><i></i></div><h1>Dreh dein Handy</h1><p>Quer siehst du mehr vom Ozean und steuerst mit beiden Daumen.</p><div class="acts"><button class="btn wide" data-a="stayUp">Hochkant spielen</button></div></div>`; this.r.append(v); this.pending = a;
    const on = () => { if (!v.isConnected) return removeEventListener('resize', on); if (innerWidth > innerHeight) { removeEventListener('resize', on); setTimeout(() => this.pending && this.go(), 250); } }; addEventListener('resize', on);
  }
  stayUp() { this.upright = true; this.go(); }
  go() { const a = this.pending; this.pending = null; if (a) this.g.start(...a); }
  head(t) { return `<header><button class="btn icon" data-a="menu" aria-label="Zurück">${I.back}</button><h1>${t}</h1><div class="chip" id="wal">${coin(this.save.d.coins)}</div></header>`; }

  challenges() { const c = this.save.d.chal; this.show(`<div class="page solo">${this.head('Challenge Mode')}<div class="sheet"><div class="scroll"><div class="rows">${CHALLENGES.map((q) => `<div class="row ${c[q.id] ? 'done' : ''}">${c[q.id] ? I.check : I.star}<div><h3>${q.n}</h3><p>${q.d}</p><div class="num">${c[q.id] ? `Geschafft – Wiederholung: ${coin(Math.round(q.reward / 5))}` : `Belohnung: ${coin(q.reward)}`}</div></div><button class="btn go" data-a="goChal|${q.id}">START</button></div>`).join('')}</div></div></div></div>`, 'solo'); }
  goChal(id) { this.launch('challenge', CHALLENGES.find((c) => c.id === id)); }

  // ───────────── Shop & Sammlung
  shop(tab = 'skins') {
    if (tab instanceof Element) tab = 'skins'; this.tab = tab; const top = this.scrolled === tab ? this.r.querySelector('.scroll')?.scrollTop || 0 : 0; this.scrolled = tab;
    const body = tab === 'up' ? this.upgrades() : `<div class="cards">${this.catalog(tab).map((i) => this.card(tab, i)).join('')}</div>`;
    this.show(`<div class="page">${this.head('Shop')}<div class="stage" id="stage"></div><div class="sheet"><div class="tabs">${TABS.map(([k, n]) => `<button class="${k === tab ? 'sel' : ''}" data-a="shop|${k}">${n}</button>`).join('')}</div><div class="scroll">${body}</div></div></div>`, 'side');
    this.r.querySelector('.scroll').scrollTop = top; this.r.querySelector('.tabs .sel')?.scrollIntoView({ inline: 'center', block: 'nearest' }); this.pick(tab, tab === 'up' ? '' : this.save.d.eq[tab]);
  }
  catalog(tab) { return tab === 'species' ? PLAYABLE.map((id) => ({ id, n: SPECIES[id].n, rar: SPECIES[id].rar, price: SPECIES[id].price, d: SPECIES[id].txt })) : CATALOG[tab]; }
  card(tab, i) {
    const d = this.save.d, own = this.save.owns(tab, i.id), eq = d.eq[tab] === i.id, base = { sp: d.eq.species, skin: 0 };
    const t = tab === 'skins' ? { sp: d.eq.species, skin: i.shader } : tab === 'species' ? { sp: i.id, skin: 0 } : i.id === 'none' ? base : tab === 'hats' ? { deco: 'hat_' + i.id } : tab === 'fins' ? { deco: 'fin_' + i.id } : tab === 'trails' ? { ...base, trail: i.id } : { ...base, aura: i.id };
    return `<button class="card" data-i="${i.id}" style="--r:${RARITY[i.rar].c}" data-a="pick|${tab}|${i.id}">${this.th(t)}<h3>${i.n}</h3><span class="st ${eq ? 'eq' : own ? 'own' : d.coins < i.price ? 'poor' : ''}">${eq ? 'Ausgerüstet' : own ? 'Gekauft' : coin(i.price)}</span></button>`;
  }
  pick(tab, id) {
    const st = this.r.querySelector('#stage'); if (!st) return; if (tab === 'up') { st.innerHTML = `<h2>Fähigkeiten verbessern</h2><p>Upgrades gelten dauerhaft für jeden Fisch und jeden Modus.</p>`; return; }
    const i = this.catalog(tab).find((q) => q.id === id), own = this.save.owns(tab, id), eq = this.save.d.eq[tab] === id, S = tab === 'species' ? SPECIES[id] : null; this.pv = { [tab]: id }; this.syncHero(); this.sel = [tab, id];
    this.r.querySelectorAll('.card').forEach((c) => c.classList.toggle('sel', c.dataset.i === id));
    st.innerHTML = `<span class="rar" style="--r:${RARITY[i.rar].c}">${RARITY[i.rar].n}</span><h2>${i.n}</h2><p>${esc(i.d || (id === 'none' ? 'Schlicht und stromlinienförmig.' : 'Passt auf jeden Fisch und wächst mit.'))}</p>${S ? `<span class="perk">${S.perk[1]}</span><div class="evo" title="Evolutionslinie">${evoLine(id).map((e) => this.th({ sp: e, skin: 0 })).join(I.arrow)}</div>` : ''}${eq ? `<button class="btn on" disabled>${I.check}Ausgerüstet</button>` : own ? `<button class="btn on" data-a="equip|${tab}|${id}">Ausrüsten</button>` : `<button class="btn buy" data-a="buy|${tab}|${id}">Kaufen ${coin(i.price)}</button>`}`;
    for (const c of st.querySelectorAll('canvas[data-t]')) this.g.scene.thumb(c, JSON.parse(c.dataset.t));
  }
  buy(tab, id, b) { const i = this.catalog(tab).find((q) => q.id === id); if (!this.save.buy(tab, id, i.price)) { this.g.audio.play('no'); b.innerHTML = `Dir fehlen ${coin(i.price - this.save.d.coins)}`; return; } this.g.audio.play('buy'); this.g.progress.dirty = true; this.g.progress.check(); this.equip(tab, id); this.toast(I.check, i.n + ' gehört dir', 'Direkt ausgerüstet.'); }
  equip(tab, id) { this.save.equip(tab, id); this.view === 'side' && this.isColl ? this.collection() : this.shop(tab); this.pick(tab, id); }
  upgrades() { const d = this.save.d; return `<div class="rows">${UPGRADES.map((u) => { const l = d.up[u.id] || 0, a = ABILITIES[u.id], p = u.price(l); return `<div class="row"><span style="color:${a.col};display:contents">${I[u.id]}</span><div><h3>${u.n}</h3><p>${a.d} ${u.d}.</p><div class="pips">${[0, 1, 2, 3, 4].map((i) => `<i class="${i < l ? 'f' : ''}"></i>`).join('')}</div></div>${l >= u.max ? `<button class="btn on" disabled>MAX</button>` : `<button class="btn buy" data-a="upg|${u.id}" ${d.coins < p ? 'disabled' : ''}>${coin(p)}</button>`}</div>`; }).join('')}</div>`; }
  upg(id) { const u = UPGRADES.find((q) => q.id === id), l = this.save.d.up[id] || 0; if (l < u.max && this.save.upgrade(id, u.price(l))) { this.g.audio.play('buy'); this.shop('up'); } }
  collection() {
    const d = this.save.d, seen = d.seen; this.isColl = true;
    this.show(`<div class="page">${this.head('Fish Collection')}<div class="stage" id="stage"></div><div class="sheet"><div class="scroll"><div class="rows"><h2>Deine Fische <small>${d.owned.species.length} von ${PLAYABLE.length} freigeschaltet</small></h2></div><div class="cards" style="margin:.7rem 0 1.2rem">${PLAYABLE.map((id) => { const S = SPECIES[id], own = d.owned.species.includes(id); return `<button class="card" data-i="${id}" style="--r:${RARITY[S.rar].c}" data-a="pick|species|${id}">${this.th({ sp: id, skin: 0, dark: !own && !seen[id] })}<h3>${own || seen[id] ? S.n : '???'}</h3><span class="st ${d.eq.species === id ? 'eq' : own ? 'own' : ''}">${d.eq.species === id ? 'Ausgerüstet' : own ? 'Freigeschaltet' : seen[id] ? `${num(seen[id])}× gefressen` : 'Noch nie gefressen'}</span></button>`; }).join('')}</div><div class="rows"><h2>Seltene Funde <small>${RARES.filter((q) => d.rares[q.id]).length} von ${RARES.length} entdeckt</small></h2></div><div class="cards" style="margin-top:.7rem">${RARES.map((q) => `<div class="card" style="--r:#ffd75a">${this.th({ sp: q.sp, skin: d.rares[q.id] ? q.skin : 0, dark: !d.rares[q.id] })}<h3>${d.rares[q.id] ? q.n : '???'}</h3><p>${d.rares[q.id] ? q.txt : 'Lebt im Gebiet ' + ZONES[q.zone].n}</p><span class="st own">${d.rares[q.id] ? d.rares[q.id] + '× gefangen' : ''}</span></div>`).join('')}</div></div></div></div>`, 'side'); this.pick('species', d.eq.species); this.isColl = true;
  }

  // ───────────── Missionen & Erfolge
  row(m, icon, title, sub) { const done = m.cur >= m.goal && !m.claimed; return `<div class="row ${done ? 'done' : ''} ${m.claimed ? 'claimed' : ''}">${icon}<div><h3>${esc(title)}</h3>${sub ? `<p>${esc(sub)}</p>` : ''}<div class="meter"><i style="width:${(m.cur / m.goal) * 100}%"></i></div><div class="num">${m.stat === 'maxTime' ? time(m.cur) + ' / ' + time(m.goal) : num(m.cur) + ' / ' + num(m.goal)}</div></div>${m.claimed ? `<span class="btn on icon" style="pointer-events:none">${I.check}</span>` : `<button class="btn ${done ? 'buy' : ''}" ${done ? '' : 'disabled'} data-a="claim|${m.key}">${coin(m.reward)}</button>`}</div>`; }
  missions() { const p = this.g.progress; p.roll(); const D = p.daily(); this.show(`<div class="page solo">${this.head('Missions')}<div class="sheet"><div class="scroll"><div class="rows"><h2>Tagesmissionen <small>Neue um Mitternacht. Alle drei: +250 Münzen</small></h2>${D.map((m) => this.row(m, STAT_ICON[m.stat] || I.star, m.text)).join('')}<h2>Laufbahn <small>Mehrstufig, bleibt für immer</small></h2>${p.lines().map((m) => this.row(m, STAT_ICON[m.stat] || I.star, m.text, `Stufe ${Math.min(m.tier + 1, m.tiers)} von ${m.tiers}`)).join('')}</div></div></div></div>`, 'solo'); }
  achievements() { const A = this.g.progress.achievements(), n = A.filter((a) => a.cur >= a.goal).length; this.show(`<div class="page solo">${this.head('Achievements')}<div class="sheet"><div class="scroll"><div class="rows"><h2>${n} von ${A.length} erreicht</h2>${A.map((m) => this.row(m, I[m.icon] || I.star, m.n, m.text)).join('')}</div></div></div></div>`, 'solo'); }
  claim(key) { const v = this.g.progress.claim(key); if (!v) return; this.g.audio.play('chest'); const top = this.r.querySelector('.scroll').scrollTop; key[0] === 'a' ? this.achievements() : this.missions(); this.r.querySelector('.scroll').scrollTop = top; this.toast(I.coin, `+${v} Münzen`, 'Belohnung abgeholt'); }

  // ───────────── Einstellungen
  settingsRows() { const s = this.save.d.set, seg = (k, o) => `<div class="seg">${o.map(([v, n]) => `<button class="${String(s[k]) === String(v) ? 'sel' : ''}" data-a="setSeg|${k}|${v}">${n}</button>`).join('')}</div>`, yn = [[true, 'An'], [false, 'Aus']];
    return `<div class="set"><div><b>Name</b><small>So heißt du in der Rangliste</small></div><input type="text" id="name" aria-label="Name" data-set="name" maxlength="14" value="${esc(this.save.d.name)}"></div><div class="set"><b>Musik</b><input type="range" id="music" aria-label="Musiklautstärke" data-set="music" min="0" max="1" step="0.05" value="${s.music}"></div><div class="set"><b>Effekte</b><input type="range" id="sfx" aria-label="Effektlautstärke" data-set="sfx" min="0" max="1" step="0.05" value="${s.sfx}"></div>
    <div class="set"><div><b>Grafik</b><small>Auto passt sich deinem Gerät an</small></div>${seg('quality', [['auto', 'Auto'], ['low', 'Niedrig'], ['mid', 'Mittel'], ['high', 'Hoch']])}</div><div class="set"><div><b>Bildschirmwackeln</b></div>${seg('shake', yn)}</div><div class="set"><div><b>Größenzahlen</b><small>Zeigt die genaue Größe über jedem Fisch</small></div>${seg('labels', yn)}</div>${this.g.input.isTouch ? `<div class="set"><b>Fähigkeitstasten</b>${seg('lefty', [[false, 'Rechts'], [true, 'Links']])}</div>` : `<div class="set"><div><b>Steuerung</b><small>Maus oder WASD/Pfeile: schwimmen. Linksklick oder Leertaste: antippen für Dash, halten für Speed Boost. 1–4 oder Q E R F: Magnet, Schild, Unsichtbarkeit, Gift. P: Pause.</small></div></div>`}`; }
  settings() { this.show(`<div class="page solo">${this.head('Settings')}<div class="sheet"><div class="scroll"><div class="rows">${this.settingsRows()}<div class="set"><div><b>Tutorial</b><small>Beim nächsten Classic Survival noch einmal zeigen</small></div><button class="btn" data-a="replayTut">Neu starten</button></div><div class="set"><div><b>Fortschritt löschen</b><small>Entfernt Münzen, Käufe, Missionen und Rekorde</small></div><button class="btn" data-a="wipe">Zurücksetzen</button></div></div></div></div></div>`, 'solo'); }
  replayTut(b) { this.save.d.tut = 0; this.save.write(); b.textContent = 'Ist vorgemerkt'; b.disabled = true; }
  setSeg(k, v) { const s = this.save.d.set; s[k] = v === 'true' ? true : v === 'false' ? false : v; this.save.write(); this.g.applySettings(); if (this.g.state === 'pause') this.pauseView(); else { const t = this.r.querySelector('.scroll').scrollTop; this.settings(); this.r.querySelector('.scroll').scrollTop = t; } }
  wipe(b) { if (b.dataset.sure) { this.save.reset(); this.g.newProgress(); this.menu(); } else { b.dataset.sure = 1; b.textContent = 'Wirklich alles löschen?'; b.style.setProperty('--c', '#d8344a'); b.style.setProperty('--s', '#7a1020'); } }

  // ───────────── HUD
  hud(w, p) {
    this.h = {}; const c = w.cfg;
    this.show(`<div class="hud"><div class="l"><button class="btn icon" data-a="pause" aria-label="Pause">${I.pause}</button><div class="size"><span id="hs">5</span><small id="hst"></small></div><div class="bars"><div class="vit" id="hhp"><i></i>${I.heart}</div><div class="vit en" id="hen"><i></i>${I.bolt}</div></div><div class="coins coin" id="hc">${I.coin}<span>0</span></div></div>
      <div class="c"><div class="evobar"><canvas id="ev0"></canvas><div class="vit"><i id="evi"></i><b id="evt"></b></div><canvas id="ev1"></canvas></div><div class="goal" id="goal" hidden></div><div class="bossbar" id="bb" hidden><span></span><div class="vit"><i></i></div></div></div>
      <div class="r"><ol id="lb"></ol></div><div class="map"><div id="zn"></div><canvas id="mm" width="268" height="172"></canvas></div>
      <div class="abil">${AB_ORDER.map((a) => `<button class="ab ${a === 'dash' ? 'main' : 'lock'}" id="ab-${a}" data-ab="${a}" style="--a:${ABILITIES[a].col}" aria-label="${ABILITIES[a].n}" title="${ABILITIES[a].n}">${I[a]}${a === 'dash' ? '<i class="en"></i>' : ''}<i class="cd"></i><span class="n"></span><kbd>${ABILITIES[a].key}</kbd></button>`).join('')}</div><div class="joy" id="joy" hidden><i></i></div></div>`, 'hud'); this.alerts = new Alerts(this, this.r.querySelector('.hud'));
    const $ = (id) => this.r.querySelector('#' + id); for (const k of ['hs', 'hst', 'hc', 'goal', 'bb', 'lb', 'zn', 'mm', 'evi', 'evt', 'ev0', 'ev1', 'hhp', 'hen']) this.h[k] = $(k); this.g.input.joyEl = $('joy'); this.ab = {}; this.evoKey = '';
    for (const b of this.r.querySelectorAll('.ab')) { const id = b.dataset.ab; this.ab[id] = { b, cd: b.querySelector('.cd'), n: b.querySelector('.n'), lock: id !== 'dash' }; b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.g.audio.start(); if (id === 'dash') { this.g.input.main(true); b.setPointerCapture(e.pointerId); } else this.g.input.use.push(id); }); const off = () => { if (id === 'dash') this.g.input.main(false); }; b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); }
    this.lt = 0; this.c0 = -1; this.challenge = c; this.g.input.drawJoy(); this.ab.dash.en = this.r.querySelector('.ab .en');
  }
  tickHud(w, p, dt) {
    const h = this.h; if (this.view !== 'hud') return; const set = (el, v) => { if (el.textContent !== v) el.textContent = v; };
    set(h.hs, String(Math.round(p.S))); set(h.hst, STAGES[p.stage].name); const hp = clamp(p.hp / p.maxHp, 0, 1); h.hhp.firstChild.style.width = hp * 100 + '%'; h.hhp.classList.toggle('low', hp < 0.35); h.hen.firstChild.style.width = p.energy * 100 + '%';
    if (p.coins !== this.c0) { this.c0 = p.coins; set(h.hc.lastElementChild, num(p.coins)); h.hc.classList.remove('bump'); void h.hc.offsetWidth; h.hc.classList.add('bump'); }
    const s0 = STAGES[p.stage], s1 = STAGES[p.stage + 1]; h.evi.style.width = (s1 ? clamp((p.S - s0.s) / (s1.s - s0.s), 0, 1) : 1) * 100 + '%'; set(h.evt, s1 ? `Evolution ${Math.floor(clamp((p.S - s0.s) / (s1.s - s0.s), 0, 1) * 100)} %` : 'Apex Predator');
    const ek = p.sp.id + p.stage; if (ek !== this.evoKey) { this.evoKey = ek; this.g.scene.thumb(h.ev0, { sp: p.sp.id, skin: p.skin }); if (s1) this.g.scene.thumb(h.ev1, { sp: formAt(p.startSp, p.stage + 1), skin: p.skin }); else h.ev1.width = 1; }
    for (const id of AB_ORDER) { const A = this.ab[id], a = ABILITIES[id], lock = p.stage < a.stage; if (A.lock !== lock) { A.lock = lock; A.b.classList.toggle('lock', lock); if (!lock) { A.b.classList.add('new'); setTimeout(() => A.b.classList.remove('new'), 6000); } } if (lock) continue; if (A.en) A.en.style.setProperty('--p', p.energy * 100 + '%'); const cd = Math.max(0, p.cd[id] || 0), act = id === 'dash' ? p.dash > 0 || p.boosting : !!p.act[id]; A.cd.style.setProperty('--p', (1 - cd / w.cooldownOf(p, id)) * 100 + '%'); set(A.n, cd > 0 && !act && id !== 'dash' ? String(Math.ceil(cd)) : ''); if (A.was > 0 && cd <= 0) { A.b.classList.remove('ready'); void A.b.offsetWidth; A.b.classList.add('ready'); } A.was = cd; A.b.classList.toggle('act', act); }
    this.alerts.tick(w, p, this.g.scene.view, dt);
    const B = w.boss; h.bb.hidden = !B; if (B) { set(h.bb.firstChild, B.stun > 0 ? B.name + ' – erschöpft, jetzt zubeißen!' : B.name); h.bb.querySelector('i').style.width = clamp(B.hp / B.maxHp, 0, 1) * 100 + '%'; }
    if ((this.lt -= dt) > 0) return; this.lt = 0.2; const c = w.cfg, G = []; if (c.goal && c.goal[0] !== 'surviveTime') G.push(`${{ eaten: 'Gefressen', chests: 'Truhen', size: 'Größe', sharks: 'Haie', coins: 'Münzen', bosses: 'Bosse' }[c.goal[0]]} ${Math.floor(w.stat(p, c.goal[0]))}/${c.goal[1]}`); if (c.time) G.push(time(Math.max(0, c.time - w.t))); if (c.waves) G.push(`Welle ${w.wave + 1}`, time(w.t)); if (w.ring) G.push(`Noch ${w.fish.filter((f) => f.kind === 'rival').length} Rivalen`); if (c.hunt && !c.goal) G.push(`Boss ${Math.min(w.huntIdx + 1, 5)} von 5`); h.goal.hidden = !G.length; set(h.goal, G.join('   ·   ')); h.goal.classList.toggle('hot', !!c.time && c.time - w.t < 15);
    const lb = w.leaderboard(5), rank = lb.rank(p), li = (f, r) => `<li class="${f === p ? 'me' : ''}"><b>${r}</b><span>${esc(f === p ? this.save.d.name : f.name)}</span><b>${num(f.S)}</b></li>`; h.lb.dataset.r = lb.total > 1 ? `Platz ${rank} von ${lb.total}` : ''; h.lb.innerHTML = lb.total > 1 ? lb.top.map((f, i) => li(f, i + 1)).join('') + (rank > 5 ? li(p, rank) : '') : ''; this.map(w, p);
  }
  map(w, p) {
    const c = this.h.mm, x = c.getContext('2d'), W = c.width, H = c.height, zi = w.zoneIdx(p.x), z = w.zones[zi], th = ZONES[w.cfg.zone !== undefined ? w.theme : zi]; this.h.zn.textContent = th.n;
    const sw = 6400, sx = (v) => ((v - p.x) / sw + 0.5) * W, H1 = H - 16, sy = (v) => (v / w.H) * H1; const g = x.createLinearGradient(0, 0, 0, H1); g.addColorStop(0, th.top); g.addColorStop(0.3, th.mid); g.addColorStop(1, th.bot); x.globalAlpha = 1; x.fillStyle = g; x.fillRect(0, 0, W, H); x.fillStyle = 'rgba(2,20,40,.35)'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#04182c'; x.beginPath(); x.moveTo(0, H1); for (let i = 0; i <= W; i += 6) x.lineTo(i, sy(w.floorAt(clamp(p.x + (i / W - 0.5) * sw, 0, w.W)))); x.lineTo(W, H1); x.fill(); x.fillRect(0, 0, Math.max(0, sx(0)), H1); x.fillRect(sx(w.W), 0, W, H1);
    if (w.cfg.gates) for (const q of w.zones) if (q.x0) { x.fillStyle = p.stage < q.stage ? '#ff5a48' : '#4affd0'; x.fillRect(sx(q.x0) - 1.5, 0, 3, H1); }
    if (w.ring) { x.strokeStyle = '#e08aff'; x.lineWidth = 3; x.beginPath(); x.ellipse(sx(w.ring.x), sy(w.ring.y), (w.ring.r / sw) * W, (w.ring.r / w.H) * H1, 0, 0, 7); x.stroke(); }
    const dot = (f, r, col) => { x.fillStyle = col; x.beginPath(); x.arc(sx(f.x), sy(f.y), r, 0, 7); x.fill(); }; for (const it of w.items) if (it.k === 'chest' && !it.open) { x.fillStyle = '#ffc93c'; x.fillRect(sx(it.x) - 4, sy(it.y) - 8, 8, 7); } for (const f of w.fish) if (f.kind === 'rival') dot(f, clamp(f.L / 70, 2.5, 7), f.S >= p.S * ratioFor(f, p) ? '#ff6a5c' : p.S >= f.S * ratioFor(p, f) ? '#9dff7a' : '#ffd95a'); else if (f.kind === 'boss' && f.alpha > 0.3) dot(f, 9, '#ff2a50'); else if (f.apex) dot(f, 4, '#ff6a5c'); else if (f.rare) dot(f, 4.5, '#ffd75a'); dot(p, 6, '#012'); dot(p, 4.5, '#fff');
    x.fillStyle = '#021222'; x.fillRect(0, H1, W, 16); const n = w.zones.length; if (n > 1) w.zones.forEach((q, i) => { const a = (q.x0 / w.W) * W, b = (q.w / w.W) * W; x.fillStyle = ZONES[i].mid; x.globalAlpha = p.stage >= q.stage || i <= zi ? 1 : 0.3; x.fillRect(a + 1, H1 + 5, b - 2, 7); }); x.globalAlpha = 1; x.fillStyle = '#fff'; x.fillRect((p.x / w.W) * W - 2.5, H1 + 2, 5, 13);
  }
  banner(t, s = '', col = '#fff') { this.r.querySelector('.banner')?.remove(); const b = document.createElement('div'); b.className = 'banner'; b.style.setProperty('--b', col); b.innerHTML = `<h2>${esc(t)}</h2><p>${esc(s)}</p>`; this.r.append(b); setTimeout(() => b.remove(), 2900); }
  hint(html, s = 5) { this.r.querySelector('.hint')?.remove(); const b = document.createElement('div'); b.className = 'hint'; b.innerHTML = html; this.r.append(b); setTimeout(() => b.remove(), s * 1000); }

  coinFly(x, y) { this.alerts?.coin(x, y, this.g.scene.view, this.h?.hc); }
  skipTut() { this.g.coach?.end(false); }

  // ───────────── Dialoge
  pause() { if (this.g.state !== 'play') return; this.g.pause(true); this.pauseView(); }
  pauseView() { this.r.querySelector('.veil')?.remove(); const v = document.createElement('div'); v.className = 'veil'; v.innerHTML = `<div class="dlg"><h1>Pause</h1><div class="acts"><button class="btn go wide" data-a="resume">Weiterschwimmen</button><button class="btn" data-a="restart">Neustart</button><button class="btn" data-a="quit">Main Menu</button></div><div class="rows" style="text-align:left">${this.settingsRows().replace(/<div class="set"><div><b>Name[\s\S]*?<\/div><input[^>]*><\/div>/, '')}</div></div>`; this.r.append(v); }
  resume() { this.r.querySelector('.veil')?.remove(); this.g.pause(false); }
  restart() { this.r.querySelector('.veil')?.remove(); this.g.restart(); }
  quit() { this.g.quit(); }
  over(R) {
    this.canGo = false; const v = document.createElement('div'); v.className = 'veil'; const best = R.newBest ? '<span class="new">Neuer Rekord!</span>' : `Rekord: ${num(R.best)}`;
    v.innerHTML = `<div class="dlg"><h1 class="${R.win ? 'good' : 'bad'}">${esc(R.title)}</h1><p>${esc(R.sub)}</p><div class="score"><span id="sc">0</span><small>Score · ${best}</small></div><div class="stats"><div><b>${time(R.time)}</b><span>Überlebt</span></div><div><b>${num(R.eaten)}</b><span>Fische gefressen</span></div><div><b>${num(R.size)}</b><span>Maximale Größe</span></div><div><b>${I.coin}<span id="oc" style="font:inherit;color:inherit;margin:0">0</span></b><span>Münzen verdient</span></div></div>${R.bonus ? `<p>${R.bonus}</p>` : ''}<div class="acts">${R.revive ? `<button class="btn buy wide" data-a="revive" ${this.save.d.coins < R.revive ? 'disabled' : ''}>Wiederbeleben ${coin(R.revive)}</button>` : ''}<button class="btn go wide" data-a="restart">Restart</button><button class="btn" data-a="shop">${I.shop}Shop</button><button class="btn" data-a="menu">Main Menu</button></div></div>`;
    this.r.querySelector('.hint')?.remove(); this.r.append(v); const t0 = performance.now(), sc = v.querySelector('#sc'), oc = v.querySelector('#oc'), run = () => { if (!v.isConnected) return; const k = 1 - (1 - Math.min(1, (performance.now() - t0) / 1100)) ** 3; sc.textContent = num(R.score * k); oc.textContent = num(R.coins * k); if (k < 1) requestAnimationFrame(run); }; run(); setTimeout(() => (this.canGo = true), 500);
  }
  revive() { this.r.querySelector('.veil')?.remove(); this.g.revive(); }
}
const _shop = UI.prototype.shop; UI.prototype.shop = function (t) { this.isColl = false; if (this.g.state !== 'menu') this.g.toMenu(); _shop.call(this, t); };
export { time };
