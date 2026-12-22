// Wahrnehmungshilfen: Randpfeile zu Jägern, Bossen und seltenen Funden, roter Gefahrensaum, fliegende Münzen.
import { canEat } from '../sim/rules.js';
import { clamp, hypot } from '../core/math.js';
import { I } from './icons.js';
export class Alerts {
  constructor(ui, root) { this.ui = ui; this.root = root; this.saum = root.appendChild(Object.assign(document.createElement('div'), { className: 'saum' })); this.pool = Array.from({ length: 5 }, () => { const e = root.appendChild(Object.assign(document.createElement('div'), { className: 'edge', hidden: true })); e.innerHTML = '<i></i><b></b>'; return e; }); this.known = new Set(); this.cool = 0; this.red = 0; }
  tick(w, p, V, dt) {
    if (!V) return; const L = []; let red = 0; this.cool -= dt; const W = innerWidth, H = innerHeight;
    for (const f of w.fish) {
      if (f.dead || f === p) continue; const boss = f.kind === 'boss', hunt = !boss && f.ai?.target === p && canEat(f, p), d = hypot(f.x - p.x, f.y - p.y) - f.L * 0.4;
      if (hunt || (boss && f.stun <= 0 && f.alpha > 0.3)) red = Math.max(red, clamp(1 - (d - 80) / (boss ? 420 : 560), 0, 1)); if (hunt && d < V.h * 0.8 && !this.known.has(f.id)) { this.known.add(f.id); if (this.cool <= 0) { this.cool = 5; this.ui.g.audio.play('warn', { pan: clamp((f.x - p.x) / V.w * 1.6, -0.8, 0.8) }); this.ui.g.haptics.play('danger'); } }
      const k = boss ? 'boss' : f.rare ? 'rare' : (hunt || f.apex) && d < V.w * 0.95 ? 'hunt' : ''; if (!k || (boss && f.alpha < 0.3)) continue;
      const x = (f.x - V.x) / V.w, y = (f.y - V.y) / V.h, m = f.L * 0.3; if (Math.abs(x) < 0.5 + m / V.w && Math.abs(y) < 0.5 + m / V.h) continue; L.push({ k, x, y, d });
    }
    this.red += (red - this.red) * Math.min(1, dt * 5); this.ui.g.audio.danger(this.red); this.saum.style.opacity = this.red < 0.02 ? 0 : (this.red * (0.75 + 0.25 * Math.sin(w.t * 9))).toFixed(2);
    L.sort((a, b) => (a.k === 'boss' ? -1 : a.d - b.d)); const mx = 34 / W, mt = 0.22, mb = 34 / H;
    this.pool.forEach((e, i) => { const a = L[i]; e.hidden = !a; if (!a) return; const k = Math.min((0.5 - mx) / Math.abs(a.x || 1e-6), (a.y < 0 ? 0.5 - mt * (H < 520 ? 0.9 : 0.8) : 0.5 - mb) / Math.abs(a.y || 1e-6)); if (e.className !== 'edge ' + a.k) { e.className = 'edge ' + a.k; e.lastChild.innerHTML = a.k === 'rare' ? I.star : a.k === 'boss' ? I.skull : '!'; } e.style.transform = `translate(${((a.x * k + 0.5) * W).toFixed(1)}px,${((a.y * k + 0.5) * H).toFixed(1)}px) scale(${clamp(1.15 - a.d / 4000, 0.72, 1.1).toFixed(2)})`; e.firstChild.style.transform = `rotate(${Math.atan2(a.y * H, a.x * W).toFixed(2)}rad)`; });
  }
  /** Münze fliegt vom Fundort zum Zähler */
  coin(x, y, V, to) {
    if (!V || !to || (this.nc || 0) > 9 || matchMedia('(prefers-reduced-motion: reduce)').matches) return; const r = to.getBoundingClientRect(), sx = ((x - V.x) / V.w + 0.5) * innerWidth, sy = ((y - V.y) / V.h + 0.5) * innerHeight, e = this.root.appendChild(Object.assign(document.createElement('div'), { className: 'fly', innerHTML: I.coin })); this.nc = (this.nc || 0) + 1;
    e.animate([{ transform: `translate(${sx}px,${sy}px) scale(1)` }, { transform: `translate(${sx * 0.6 + r.left * 0.4}px,${sy * 0.45 + r.top * 0.55 - 30}px) scale(1.25)`, offset: 0.45 }, { transform: `translate(${r.left + 10}px,${r.top + 10}px) scale(.7)`, opacity: 0.9 }], { duration: 520, easing: 'cubic-bezier(.45,.05,.6,1)' }).onfinish = () => { e.remove(); this.nc--; };
  }
}
