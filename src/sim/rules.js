// Grundregeln, die Welt und KI gemeinsam nutzen.
import { clamp, hypot } from '../core/math.js';

export const TICK = 1 / 60;
export const EAT_RATIO = 1.12;

export const eff = (f) => f.S * (f.weakT > 0 ? 0.75 : 1);
/** Nötiger Größenvorteil: Der Spieler frisst schon knapp Kleinere, wird selbst aber nur von deutlich Größeren gefressen. */
export const ratioFor = (a, b) => (b.kind === 'player' ? 1.3 : a.kind === 'player' ? 1.04 : EAT_RATIO);
export const canEat = (a, b) => a !== b && !a.sp.neutral && !a.gentle && b.kind !== 'boss' && eff(a) >= eff(b) * ratioFor(a, b);
export const mouthPos = (f, k = 0.38) => [f.x + Math.cos(f.ang) * f.L * k, f.y + Math.sin(f.ang) * f.L * k];

/** Abstand Punkt → Körperkapsel eines Fisches */
export function bodyDist(f, x, y) {
  if (f.sp.upright) return hypot(x - f.x, y - f.y) - f.L * 0.2;
  const c = Math.cos(f.ang), s = Math.sin(f.ang), h = f.L * 0.33;
  const t = clamp((x - f.x) * c + (y - f.y) * s, -h, h);
  return hypot(x - f.x - c * t, y - f.y - s * t) - f.L * f.sp.h * 0.36;
}
