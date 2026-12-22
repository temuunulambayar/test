// Kurzes Einsteiger-Tutorial: vier Schritte, die man spielend erledigt. Solange es läuft, jagt niemand.
import { I } from './icons.js';
const fish = (o, cls) => `<span class="pic ${cls}"><canvas data-t='${JSON.stringify(o)}'></canvas></span>`;
export class Coach {
  constructor(ui, w, p, touch) {
    this.ui = ui; this.w = w; this.p = p; this.i = -1; this.t = 0; this.x = p.x; this.y = p.y; this.way = 0; w.calm = true;
    this.steps = [
      { h: 'Bewege deinen Fisch', s: touch ? 'Leg den Daumen links auf und zieh ihn in eine Richtung' : 'Er folgt deiner Maus. WASD oder Pfeile gehen auch', pic: `<span class="pic ${touch ? 'thumb' : 'mouse'}"><i></i></span>`, k: () => this.way / 420 },
      { h: 'Friss kleinere Fische', s: '<em>Grün umrandet</em> heißt: passt ins Maul', pic: fish({ sp: 'guppy', skin: 0 }, 'ok'), k: () => (p.eaten - this.e0) / 3 },
      { h: 'Meide größere Fische', s: '<strong>Rot umrandet</strong> heißt: Abstand halten', pic: fish({ sp: 'barracuda', skin: 0 }, 'no'), k: () => this.t / 6.5, go: () => this.visitor() },
      { h: 'Wachse und werde stärker', s: 'Volle Leiste oben: Dein Fisch entwickelt sich weiter', pic: `<span class="pic up">${I.evo}</span>`, k: () => (p.stage > 0 ? 1 : (p.S - this.s0) / Math.max(0.1, 12 - this.s0)) },
    ];
    this.el = document.createElement('div'); this.el.className = 'coach'; ui.r.append(this.el); this.next();
  }
  /** Ein größerer Fisch zieht vorbei, damit man die rote Markierung einmal gefahrlos sieht. */
  visitor() { const { w, p } = this, V = this.ui.g.scene.view, s = p.x > w.zoneAt(p.x).x0 + 1500 ? -1 : 1, x = p.x + s * ((V?.w || 1400) * 0.5 + 60); this.v = w.make({ sp: 'barracuda', S: Math.max(17, p.S * 2), x, y: p.y - 110, ang: s < 0 ? 0 : Math.PI, persona: 'timid' }); this.v.dir = -s; }
  next() {
    if (++this.i >= this.steps.length) return this.end(true); this.t = 0; this.ok = 0; this.e0 = this.p.eaten; this.s0 = this.p.S; const s = this.steps[this.i]; s.go?.();
    this.el.innerHTML = `${s.pic}<div><h3>${s.h}</h3><p>${s.s}</p><div class="meter"><i></i></div></div><div class="dots">${this.steps.map((_, i) => `<i class="${i < this.i ? 'f' : i === this.i ? 'c' : ''}"></i>`).join('')}</div><button class="skip" data-a="skipTut">Überspringen</button>`; this.el.classList.remove('done'); this.el.style.animation = 'none'; void this.el.offsetWidth; this.el.style.animation = '';
    for (const c of this.el.querySelectorAll('canvas')) this.ui.g.scene.thumb(c, JSON.parse(c.dataset.t)); this.bar = this.el.querySelector('.meter i');
  }
  tick(dt) {
    const p = this.p; this.t += dt; this.way += Math.hypot(p.x - this.x, p.y - this.y); this.x = p.x; this.y = p.y;
    if (this.v && this.i === 2) Object.assign(this.v, { ang: this.v.dir < 0 ? Math.PI : 0, vx: this.v.dir * 210, vy: 0 });
    if (this.ok) { if ((this.ok -= dt) <= 0) this.next(); return; }
    const k = Math.min(1, Math.max(0, this.steps[this.i].k())); this.bar.style.width = k * 100 + '%'; if (k >= 1 && this.t > 1.2) { this.ok = 0.75; this.el.classList.add('done'); this.ui.g.audio.play('coin'); }
  }
  end(full) { this.w.calm = false; this.w.t = Math.min(this.w.t, 24); this.el.remove(); this.ui.g.tutorialDone(full); }
}
