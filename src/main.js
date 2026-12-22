// Einstieg: verbindet Simulation, Renderer, Audio, Eingabe, Fortschritt und Oberfläche.
import { World, TICK } from './sim/world.js';
import { Scene } from './render/scene.js';
import { GameAudio } from './audio/audio.js';
import { Input } from './ui/input.js';
import { UI } from './ui/ui.js';
import { I, STAT_ICON } from './ui/icons.js';
import { Save, levelOf } from './core/save.js';
import { Progress } from './core/progress.js';
import { STAGES, SPECIES } from './data/species.js';
import { ABILITIES } from './data/skins.js';
import { ZONES } from './data/zones.js';
import { Coach } from './ui/coach.js';
import { hypot } from './core/math.js';

const canvas = document.getElementById('sea'), loader = document.getElementById('loader'), QUAL = { low: { scale: 0.55, bloom: false, bg: 0.35 }, mid: { scale: 0.75, bloom: true, bg: 0.4 }, high: { scale: 1, bloom: true, bg: 0.5 } };

class Game {
  constructor() {
    this.save = new Save(); this.audio = new GameAudio(this.save.d.set); this.scene = new Scene(canvas); this.input = new Input(canvas, () => this.applySettings()); this.newProgress(); this.ui = new UI(document.getElementById('ui'), this);
    this.state = 'load'; this.world = null; this.me = null; this.hero = null; this.acc = 0; this.slow = 1; this.ft = 16; this.qi = 2; this.qt = 0; this.bank = 0;
  }
  newProgress() { this.progress = new Progress(this.save, (m) => { this.ui.toast(m.icon ? I[m.icon] : STAT_ICON[m.stat] || I.star, m.n || m.text, `${m.reward} Münzen im Menü abholen`); this.audio.play('coin'); }); }
  async boot() {
    if (!this.scene.ok) { document.getElementById('loadmsg').textContent = 'Dein Browser unterstützt kein WebGL2. Bitte aktualisiere ihn oder aktiviere die Hardwarebeschleunigung.'; document.querySelector('.bar').remove(); return; }
    await Promise.race([Promise.all([document.fonts.load('58px "Lilita One"'), document.fonts.load('700 16px Nunito')]), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
    const small = this.input.isTouch || Math.min(screen.width, screen.height) < 700; if (small) this.qi = 1;
    await this.scene.init((p, m) => { document.getElementById('loadbar').style.width = p * 100 + '%'; document.getElementById('loadmsg').textContent = m; }, small);
    this.applySettings(); this.ui.menu(); loader.style.opacity = 0; setTimeout(() => loader.remove(), 700); this.last = performance.now(); requestAnimationFrame((t) => this.loop(t));
    addEventListener('resize', () => { this.scene.resize(); this.ui.syncHero(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.state === 'play') this.ui.pause(); this.audio.pause(true); } else this.audio.pause(false); });
    addEventListener('pagehide', () => { if (this.state === 'play' || this.state === 'pause') this.settle(false, true); });
    addEventListener('pointerdown', () => this.audio.start()); addEventListener('keydown', () => this.audio.start());
  }
  applySettings() { const s = this.save.d.set; this.scene.q = { ...(QUAL[s.quality] || [QUAL.low, QUAL.mid, QUAL.high][this.qi]) }; this.scene.shakeOn = s.shake; this.scene.labels = s.labels; document.body.classList.toggle('touch', this.input.isTouch); document.body.classList.toggle('lefty', !!s.lefty); if (this.scene.f0) this.scene.resize(); this.audio.volume(); }
  /** Automatische Qualität: senkt Auflösung/Effekte, wenn die Bildrate dauerhaft einbricht. */
  autoQ(dt) { this.ft += (dt * 1000 - this.ft) * 0.04; if (this.save.d.set.quality !== 'auto') return; this.qt += dt; if (this.qt > 3.5 && this.ft > 24 && this.qi > 0) { this.qi--; this.qt = 0; this.ft = 16; this.applySettings(); } }

  // ───────────── Rundenablauf
  toMenu() { if (this.state === 'menu') return; this.state = 'menu'; this.world = this.me = null; this.input.enabled = false; this.input.clear(); this.scene.setWorld(null); this.audio.pause(document.hidden); this.audio.mood('menu', [0, 3, 7, 10, 14], 45); this.audio.swim(0); }
  start(mode, challenge = null) {
    this.args = [mode, challenge]; this.world = new World({ mode, challenge, assist: Math.min(3, this.save.d.early), seed: (Math.random() * 2 ** 32) >>> 0 }); this.me = this.world.addPlayer(this.save.loadout()); this.scene.setWorld(this.world); this.scene.snap = true; this.hero = null; this.state = 'play'; this.acc = 0; this.slow = 1; this.settled = false; this.revived = 0; this.banked = { coins: 0, xp: 0 }; this.input.clear(); this.input.enabled = true; this.audio.pause(false);
    this.ui.hud(this.world, this.me); this.setMood(); this.progress.roll(); this.progress.add('runs'); this.save.d.intro++; const c = this.world.cfg; if (challenge) this.ui.banner(challenge.n, challenge.d, '#ffc93c'); else if (mode !== 'classic') this.ui.banner(c.n, c.d, c.col); this.coach = null; this.hints = []; this.kick = 1; if (!challenge && mode === 'classic' && !this.save.d.tut) this.coach = new Coach(this.ui, this.world, this.me, this.input.isTouch); else if (this.save.d.intro <= 4 && mode === 'classic') this.hints = this.tips(); this.save.write();
  }
  tips() { return [[30, this.input.isTouch ? 'Großer Knopf: <em>tippen</em> für einen Dash, <em>halten</em> für mehr Tempo' : 'Klick oder Leertaste: <em>antippen</em> für einen Dash, <em>halten</em> für mehr Tempo'], [48, 'Am Meeresgrund liegen Truhen, manche gut versteckt']]; }
  tutorialDone() { this.coach = null; this.save.d.tut = 1; this.save.write(); this.hints = this.tips(); if (this.state === 'play') this.ui.hint('Geschafft! Der Ozean gehört dir', 2.6); }
  restart() { if (this.state !== 'over') this.settle(false, true); this.start(...this.args); }
  quit() { this.settle(false, true); this.ui.menu(); }
  pause(p) { this.state = p ? 'pause' : 'play'; this.input.enabled = !p; this.input.clear(); this.audio.pause(p); }
  setMood() { const w = this.world; if (!w) return; const z = ZONES[w.cfg.zone !== undefined ? w.theme : w.zoneIdx(this.me.x)]; w.boss ? this.audio.mood('boss', [0, 1, 7, 8, 12], 40) : this.audio.mood('zone', z.music, 45 - ZONES.indexOf(z) * 1.0); }
  revive() { const cost = this.reviveCost; if (this.save.d.coins < cost || !this.world) return; this.save.d.coins -= cost; this.save.write(); this.revived++; this.world.revive(this.me); this.state = 'play'; this.slow = 1; this.settled = false; this.input.enabled = true; this.audio.play('revive'); }

  /** Größen-Missionen zählen nur dort, wo man wirklich winzig startet. */
  get fair() { return ['classic', 'endless'].includes(this.world?.modeId); }
  /** Ergebnis verbuchen (Differenz seit letzter Verbuchung, damit Wiederbelebungen nicht doppelt zählen) */
  settle(win, silent) {
    const w = this.world, p = this.me, d = this.save.d; if (!w || this.settled) return null; this.settled = true; const P = this.progress, coins = p.coins + Math.floor(w.t / 12), xp = Math.round(p.score / 10), dc = coins - this.banked.coins, dx = xp - this.banked.xp; this.banked = { coins, xp };
    d.coins += dc; P.add('coins', dc); const l0 = levelOf(d.xp).level; d.xp += dx; const l1 = levelOf(d.xp).level; P.max('maxTime', Math.floor(w.t)); if (w.modeId === 'classic' && !silent) d.early = w.t < 100 ? Math.min(3, d.early + 1) : w.t > 200 ? 0 : d.early; if (this.fair) { P.max('maxSize', Math.floor(p.maxS)); P.max('maxStage', p.stage + 1); } P.max('maxCombo', p.maxCombo); if (w.modeId === 'coinrush') P.max('bestRush', p.coins); if (w.cfg.waves) P.max('maxWave', w.wave + 1);
    let bonus = ''; if (l1 > l0) { const b = l1 * 60; d.coins += b; bonus = `Level ${l1} erreicht: +${b} Münzen`; } if (win) { if (w.modeId === 'arena') { P.add('arenaWins'); d.coins += 400; bonus += (bonus ? ' · ' : '') + 'Arena-Sieg: +400 Münzen'; } if (w.modeId === 'bosshunt') { P.add('huntWins'); d.coins += 1500; bonus += (bonus ? ' · ' : '') + 'Alle Bosse besiegt: +1500 Münzen'; } if (w.challenge) { const c = w.challenge, r = d.chal[c.id] ? Math.round(c.reward / 5) : c.reward; d.chal[c.id] = 1; d.coins += r; P.dirty = true; bonus += (bonus ? ' · ' : '') + `Challenge geschafft: +${r} Münzen`; } }
    const key = w.challenge ? w.challenge.id : w.modeId, old = d.best[key] || 0, score = Math.floor(p.score); if (score > old) d.best[key] = score; this.save.write(); if (!silent) P.check(); return { win, time: w.t, eaten: p.eaten, size: p.maxS, coins, score, best: old, newBest: score > old, bonus };
  }
  gameOver(win, title, sub) {
    this.state = 'over'; this.input.enabled = false; this.audio.swim(0); this.audio.mood('menu', [0, 3, 7, 10, 14], 43); const w = this.world; setTimeout(() => { if (this.state !== 'over' || this.world !== w) return; const R = this.settle(win); this.audio.play(win ? 'win' : 'over'); this.reviveCost = 120 * (this.revived + 1) * (this.me.stage + 1); const can = this.me.dead && this.revived < 2 && ['classic', 'endless', 'bosshunt'].includes(w.modeId); this.ui.over({ ...R, title, sub, revive: can ? this.reviveCost : 0 }); }, win ? 1000 : 1500); this.slow = win ? 1 : 0.35;
  }

  // ───────────── Ereignisse der Simulation
  event(e) {
    const A = this.audio, me = this.me, U = this.ui, P = this.progress, mine = e.f === me, dist = e.f ? hypot(e.f.x - me.x, e.f.y - me.y) : 0, near = dist < this.scene.cam.h; this.scene.onEvent(e, me);
    switch (e.t) {
      case 'eat': if (e.by === me) { A.play('eat', e.f.S, e.combo); P.add('eaten'); if (e.f.S < 15) P.add('small'); if (e.f.sp.shark) P.add('sharks'); if (e.f.kind === 'rival') { P.add('rivals'); U.toast(I.crown, `${e.f.name} gefressen`, `Größe ${Math.round(e.f.S)}`); } if (e.f.rare) { const R = e.f.rare, d = this.save.d, neu = !d.rares[R.id]; d.rares[R.id] = (d.rares[R.id] || 0) + 1; P.add('rares'); A.play('chest'); U.banner(R.n, neu ? 'Seltener Fund! Neu in deiner Sammlung' : 'Seltener Fund!', '#ffd75a'); this.save.write(); } if (SPECIES[e.f.sp.id]) this.save.d.seen[e.f.sp.id] = (this.save.d.seen[e.f.sp.id] || 0) + 1; } break;
      case 'pickup': if (mine) { A.play(e.it.k === 'coin' ? 'coin' : 'orb'); if (e.it.k === 'coin') U.coinFly(e.it.x, e.it.y); } break; case 'rare': U.hint(`<em>Seltener Fund in der Nähe:</em> ${e.f.rare.n}. Folge dem goldenen Pfeil`, 4.5); A.play('coin'); break; case 'bossGone': U.hint(`${e.f.name} zieht sich zurück … vorerst`, 3); this.setMood(); break; case 'hit': if (mine) { A.play('hit'); navigator.vibrate?.(40); } else if (e.by === me) A.play('bite'); break;
      case 'chest': if (mine) { A.play('chest'); P.add('chests'); } break; case 'evolve': if (mine) { A.play('level'); P.add('evolutions'); if (this.fair) P.max('maxStage', e.stage + 1); const un = Object.values(ABILITIES).find((a) => a.stage === e.stage && a.cd), z = this.world.cfg.gates && ZONES.find((q) => q.stage === e.stage); U.banner(e.from !== e.to ? SPECIES[e.to].n + '!' : `Stufe ${e.stage + 1}!`, [STAGES[e.stage].name, un && `Neue Fähigkeit: ${un.n}`, z && `${z.n} geöffnet`].filter(Boolean).join(' · '), '#7dffe0'); } break;
      case 'ability': if (mine) { A.play(e.id); P.add('abilities'); } break; case 'boost': if (mine) A.play('boost'); break; case 'block': if (near) A.play('block'); break; case 'zap': if (mine) A.play('zap'); break; case 'frenzy': if (mine) A.play('frenzy'); break;
      case 'zone': if (this.world.cfg.gates || this.world.cfg.waves) { this.setMood(); if (e.first && e.zone.x0 === 0 && this.world.t < 1) break; A.play('zone'); U.banner(e.zone.n, e.zone.de, e.zone.rim); P.max('zones', ZONES.findIndex((z) => z.id === e.zone.id) + 1); } break;
      case 'gate': A.play('gate'); { const z = this.world.zones[e.zone]; U.hint(`Strömungsbarriere: <strong>${z.n}</strong> öffnet sich ab Evolutionsstufe ${z.stage + 1}`, 2.6); } break;
      case 'apex': U.hint(`<strong>Achtung!</strong> ${e.f.sp.n} mit Größe ${Math.round(e.f.S)} jagt in deiner Nähe`, 3.2); A.play('warn'); break;
      case 'boss': A.play('boss'); this.setMood(); U.banner(e.f.name, e.f.def.line, e.f.def.col); if (!this.save.d.bossTip) { this.save.d.bossTip = 1; setTimeout(() => this.state === 'play' && U.hint('Weiche aus und beiße zu, wenn der Boss <em>erschöpft</em> ist. Zu schwer? Schwimm einfach weit weg', 7), 3000); } break;
      case 'bossDead': A.play('bossDead'); P.add('bosses'); P.add('b_' + e.f.bossId); U.banner('Boss besiegt!', `${e.f.name} ist Geschichte`, '#ffc93c'); this.setMood(); this.slowT = 0.9; break;
      case 'warn': case 'sonar': case 'roar': case 'bolts': case 'burst': A.play(e.t); break; case 'rush': A.play('dash'); A.play('roar'); break; case 'rage': A.play('roar'); U.hint(`<strong>${e.f.name} rast vor Wut!</strong>`, 2.5); break; case 'vanish': A.play('invis'); U.hint('Er ist verschwunden … bleib in Bewegung', 2.6); break; case 'ink': A.play('poison'); break;
      case 'wave': U.banner(`Welle ${e.wave + 1}`, 'Die Jäger werden schneller', '#4affc0'); A.play('zone'); P.max('maxWave', e.wave + 1); break; case 'ringHurt': A.play('zap'); U.hint('<strong>Zurück in den Ring!</strong>', 1); break;
      case 'playerDead': this.gameOver(false, 'Gefressen!', e.by ? `${e.by.kind === 'rival' ? e.by.name + ' (' + e.by.sp.n + ')' : e.by.name || e.by.sp.n} war stärker – diesmal.` : 'Der Ozean hat dich verschluckt.'); break;
      case 'finish': { const c = this.world; this.gameOver(e.win, e.win ? { arena: 'Champion!', coinrush: 'Zeit um!', bosshunt: 'Bosse bezwungen!' }[c.modeId] || 'Geschafft!' : 'Zeit abgelaufen', e.win ? { arena: 'Du bist der letzte Fisch im Ring.', coinrush: `${this.me.coins} Münzen in zwei Minuten.`, bosshunt: 'Fünf Giganten, ein Sieger.' }[c.modeId] || c.challenge?.d || '' : 'Knapp daneben. Gleich noch mal?'); break; }
    }
  }

  loop(t) {
    requestAnimationFrame((q) => this.loop(q)); let dt = Math.min(0.1, Math.max(0.001, (t - this.last) / 1000)); this.last = t; if (document.hidden) return; this.autoQ(dt);
    const w = this.world, me = this.me; let al = 1;
    if (w && (this.state === 'play' || this.state === 'over')) {
      let k = this.slow; if (this.slowT > 0) { this.slowT -= dt; k *= 0.3; } if (me && !w.over) { const S = this.scene, V = S.view || S.cam, sx = ((me.x - V.x) / (V.w || 1) + 0.5) * innerWidth, sy = ((me.y - V.y) / (V.h || 1) + 0.5) * innerHeight; w.setInput(me.id, this.input.read(sx, sy, 16)); }
      this.acc += dt * k; let n = 0; while (this.acc >= TICK && n++ < 7) { w.step(TICK); this.acc -= TICK; if (w.events.length) { const E = w.events.splice(0); for (const e of E) this.event(e); } if (w.over) { this.acc = 0; break; } } if (n > 6) this.acc = 0; al = w.over ? 1 : this.acc / TICK; dt *= w.over ? 0.6 : k;
      if (this.state === 'play') { this.ui.tickHud(w, me, dt); this.coach?.tick(dt); w.wide = Math.max(1, this.scene.asp / 1.9); this.audio.swim(hypot(me.vx, me.vy), me.boosting); if (this.hints.length && w.t > this.hints[0][0]) this.ui.hint(this.hints.shift()[1], 5.2); if ((this.pc = (this.pc || 0) + dt) > 0.5) { this.pc = 0; this.progress.max('maxTime', Math.floor(w.t)); if (this.fair) this.progress.max('maxSize', Math.floor(me.maxS)); this.progress.max('maxCombo', me.maxCombo); this.progress.check(); } }
    } else if (w) { dt = 0; }
    this.scene.frame(dt, me, al, this.state === 'menu' ? this.hero : null);
  }
}
const game = new Game(); game.boot().catch((e) => { console.error(e); document.getElementById('loadmsg').textContent = 'Beim Start ist ein Fehler aufgetreten: ' + e.message; });
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.__game = game; // nur für lokale Tests
