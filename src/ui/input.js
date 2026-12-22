// Eingaben: Maus, WASD/Pfeile, Touch-Joystick. Ein Hauptknopf: tippen = Dash, halten = Speed Boost. Liefert pro Frame { x, y, boost, use[] }.
import { hypot } from '../core/math.js';
const KEYS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const USE = { Digit1: 'magnet', Digit2: 'shield', Digit3: 'invis', Digit4: 'poison', Numpad1: 'magnet', Numpad2: 'shield', Numpad3: 'invis', Numpad4: 'poison', KeyQ: 'magnet', KeyE: 'shield', KeyR: 'invis', KeyF: 'poison' };

export class Input {
  constructor(canvas, onTouch) {
    this.down = new Set(); this.use = []; this.mouse = null; this.boost = false; this.touchBoost = false; this.joy = null; this.enabled = false; this.src = 'mouse'; this.canvas = canvas; this.isTouch = matchMedia('(pointer: coarse)').matches;
    addEventListener('keydown', (e) => { if (!this.enabled || e.target.tagName === 'INPUT') return; if (KEYS[e.code]) { this.down.add(e.code); this.src = 'keys'; e.preventDefault(); } if (e.code === 'Space') { if (!e.repeat) this.main(true); e.preventDefault(); } if (USE[e.code]) { if (!e.repeat) this.use.push(USE[e.code]); e.preventDefault(); } if (e.code.startsWith('Shift')) this.boost = true; });
    addEventListener('keyup', (e) => { this.down.delete(e.code); if (e.code === 'Space') this.main(false); if (e.code.startsWith('Shift')) this.boost = false; });
    addEventListener('blur', () => this.clear());
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') { if (this.joy && e.pointerId === this.joy.id) this.moveJoy(e); return; } if (this.mouse && hypot(e.clientX - this.mouse[0], e.clientY - this.mouse[1]) > 1) this.src = 'mouse'; this.mouse = [e.clientX, e.clientY]; });
    canvas.addEventListener('pointerdown', (e) => { if (!this.enabled) return; if (e.pointerType === 'touch') { if (!this.isTouch) { this.isTouch = true; onTouch(); } if (!this.joy) { this.joy = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 }; this.src = 'joy'; this.drawJoy(); } return; } this.mouse = [e.clientX, e.clientY]; this.src = 'mouse'; if (e.button === 0) this.main(true); if (e.button === 2) this.boost = true; });
    const up = (e) => { if (this.joy && e.pointerId === this.joy.id) { this.joy = null; this.drawJoy(); } if (e.button === 0 && e.pointerType !== 'touch') this.main(false); if (e.button === 2) this.boost = false; };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  /** Hauptknopf (Touch-Knopf, Linksklick, Leertaste) */
  main(on) { clearTimeout(this.mt); if (on && this.enabled) { this.use.push('dash'); this.mt = setTimeout(() => (this.touchBoost = true), 200); } else this.touchBoost = false; }
  clear() { clearTimeout(this.mt); this.down.clear(); this.boost = this.touchBoost = false; this.use.length = 0; this.joy = null; this.last = null; this.drawJoy(); }
  moveJoy(e) { const j = this.joy, R = 58; let x = e.clientX - j.x0, y = e.clientY - j.y0; const d = hypot(x, y); if (d > R) { j.x0 += (x / d) * (d - R); j.y0 += (y / d) * (d - R); x *= R / d; y *= R / d; } j.x = x / R; j.y = y / R; this.drawJoy(); }
  drawJoy() { const el = this.joyEl; if (!el) return; el.hidden = !this.joy && !this.isTouch; el.classList.toggle('idle', !this.joy); if (!this.joy) { el.style.left = el.style.top = ''; el.firstChild.style.transform = ''; } else { el.style.left = this.joy.x0 + 'px'; el.style.top = this.joy.y0 + 'px'; el.firstChild.style.transform = `translate(${this.joy.x * 58}px,${this.joy.y * 58}px)`; } }
  /** sx, sy = Bildschirmposition des Spielerfisches */
  read(sx, sy, deadPx) {
    let x = 0, y = 0;
    if (this.src === 'keys') for (const k of this.down) { x += KEYS[k][0]; y += KEYS[k][1]; }
    else if (this.src === 'joy') { if (this.joy) { x = this.joy.x; y = this.joy.y; if (hypot(x, y) < 0.18) x = y = 0; this.last = [x, y]; } else if (this.last) { x = this.last[0] * 0.6; y = this.last[1] * 0.6; } }
    else if (this.mouse) { const dx = this.mouse[0] - sx, dy = this.mouse[1] - sy, d = hypot(dx, dy); if (d > deadPx) { const k = Math.min(1, (d - deadPx) / 70 + 0.25); x = (dx / d) * k; y = (dy / d) * k; } }
    return { x, y, boost: this.boost || this.touchBoost, use: this.use };
  }
}
