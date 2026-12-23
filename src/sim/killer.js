// Wer hat den Spieler erwischt? Momentaufnahme des tatsächlichen Täters aus der Simulation, unabhängig davon, was danach mit ihm passiert.
import { FORMS } from '../data/creatures.js';
export function killerInfo(f, by) {
  if (!by || by === f) return null; const boss = by.kind === 'boss';
  return {
    kind: by.kind, id: by.id, name: boss ? by.def.n : by.kind === 'rival' ? by.name : by.rare ? by.rare.n : by.sp.n, species: boss ? 'Boss' : FORMS[by.form]?.n || by.sp.n, sp: boss ? null : by.sp.id, boss: boss ? by.bossId : null,
    layer: boss ? by.def.layer : by.sp.id, anim: boss ? by.def.anim : by.sp.id, line: boss ? by.def.line : '', col: boss ? by.def.col : null, size: Math.round(by.S), skin: by.skin || 0, form: boss ? null : by.form || null, hat: by.hat, fin: by.fin, spine: !!by.spine,
    how: by.sp.id === 'jelly' && !boss ? 'sting' : f.haz === true ? 'attack' : 'bite',
  };
}
