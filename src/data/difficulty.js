// Schwierigkeitskurve. Eine Zeile je Evolutionsstufe; dazwischen wird weich überblendet.
//  threat  Anteil deutlich größerer Fische unter den Neuankömmlingen     big    deren Größe relativ zum Spieler
//  hunters so viele dürfen den Spieler gleichzeitig jagen                rest   Ruhepause nach jeder Verfolgung (s)
//  see     Sichtweite der Jäger                                          stam   Ausdauer der Jäger
//  speed   Tempo der Jäger                                               dmg    Schaden normaler Bisse
//  avoid   Große halten von sich aus Abstand                             flee   Tempo fliehender Beute
//  rival   Größe der Rivalen relativ zum Spieler                         apex   Abstand zwischen Großräubern (s), 0 = keine
export const CURVE = [
  { threat: 0.03, big: [1.4, 1.8], hunters: 0, rest: 16, see: 0.4, stam: 0.35, speed: 0.72, dmg: 0.35, avoid: 1.6, flee: 0.56, rival: [0.5, 1.0], apex: 0 },
  { threat: 0.07, big: [1.4, 1.9], hunters: 1, rest: 12, see: 0.5, stam: 0.45, speed: 0.78, dmg: 0.42, avoid: 1.0, flee: 0.6, rival: [0.5, 1.15], apex: 0 },
  { threat: 0.13, big: [1.4, 2.1], hunters: 1, rest: 8, see: 0.65, stam: 0.65, speed: 0.86, dmg: 0.55, avoid: 0.4, flee: 0.64, rival: [0.5, 1.45], apex: 75 },
  { threat: 0.19, big: [1.35, 2.2], hunters: 2, rest: 5.5, see: 0.8, stam: 0.85, speed: 0.93, dmg: 0.7, avoid: 0, flee: 0.68, rival: [0.5, 1.7], apex: 58 },
  { threat: 0.23, big: [1.35, 2.3], hunters: 2, rest: 4, see: 0.95, stam: 1, speed: 0.98, dmg: 0.85, avoid: 0, flee: 0.7, rival: [0.5, 1.8], apex: 48 },
  { threat: 0.24, big: [1.35, 2.2], hunters: 3, rest: 3, see: 1.05, stam: 1.1, speed: 1.02, dmg: 0.95, avoid: 0, flee: 0.72, rival: [0.45, 1.6], apex: 42 },
  { threat: 0.2, big: [1.3, 1.9], hunters: 3, rest: 2.5, see: 1.1, stam: 1.2, speed: 1.05, dmg: 1, avoid: 0, flee: 0.72, rival: [0.35, 1.4], apex: 38 },
];
const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t);
/** level: 0…6 mit Nachkommastellen · assist 0…3: Hilfe nach mehreren schnellen Niederlagen */
export function difficultyAt(level, assist = 0) {
  const l = Math.min(CURVE.length - 1, Math.max(0, level)), i = Math.min(CURVE.length - 2, Math.floor(l)), t = l - i, o = {};
  for (const k in CURVE[0]) o[k] = mix(CURVE[i][k], CURVE[i + 1][k], t);
  o.hunters = CURVE[Math.floor(l)].hunters; o.apex = CURVE[Math.floor(l)].apex;
  if (assist) { o.threat *= 1 - 0.2 * assist; o.dmg *= 1 - 0.17 * assist; o.rest *= 1 + 0.5 * assist; o.speed *= 1 - 0.05 * assist; o.see *= 1 - 0.1 * assist; if (assist > 1) o.hunters = Math.min(o.hunters, 1); }
  return o;
}
