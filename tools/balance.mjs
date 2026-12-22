// Balance-Messung: node tools/balance.mjs [runden=24] [minuten=8] – Gelegenheitsspieler-Bot spielt Classic Survival (4 Prozesse parallel).
import { fork } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { World, TICK } from '../src/sim/world.js'; import { casual, player } from '../tests/pilot.mjs';
const [, , N = 24, MIN = 8, part] = process.argv, D = [], hits = [], st = [[], [], [], [], [], [], []], alive = []; let boss = 0, bk = 0;

if (part !== undefined) { for (let s = +part; s < N; s += 4) { const w = new World({ seed: 100 + s }), p = w.addPlayer(player); let h = 0; while (!w.over && w.t < MIN * 60) { casual(w, p); w.step(TICK); for (const e of w.events) { if (e.t === 'hit' && e.f === p && w.t < 120) h++; if (e.t === 'evolve' && e.f === p) st[e.stage].push(w.t); if (e.t === 'boss') boss++; if (e.t === 'bossDead') bk++; } w.events.length = 0; } D.push(w.over ? w.t : Infinity); hits.push(h); alive.push(p.S); }
  process.send({ D: D.map(String), hits, st, alive, boss, bk }); process.disconnect(); }
else {
  await Promise.all([0, 1, 2, 3].map((k) => new Promise((ok, no) => { const c = fork(fileURLToPath(import.meta.url), [N, MIN, k]); let got = 0; c.on('message', (m) => { got = 1; D.push(...m.D.map(Number)); hits.push(...m.hits); alive.push(...m.alive); m.st.forEach((x, i) => st[i].push(...x)); boss += m.boss; bk += m.bk; }); c.on('exit', () => (got ? ok() : no(new Error('Teilprozess abgebrochen')))); })));
  const med = (a) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : NaN; }, pct = (t) => Math.round((D.filter((d) => d <= t).length / N) * 100) + ' %';
console.log(`${N} Runden · tot nach 30 s: ${pct(30)}, 60 s: ${pct(60)}, 120 s: ${pct(120)}, 180 s: ${pct(180)}, 300 s: ${pct(300)}, 480 s: ${pct(480)}`); console.log('Median Überlebenszeit', med(D).toFixed(0), 's · Treffer in den ersten 2 min', (hits.reduce((a, b) => a + b) / N).toFixed(1), '· Endgröße', med(alive).toFixed(0)); console.log('Stufe erreicht (Median s):', st.slice(1).map((a, i) => `${i + 2}: ${med(a).toFixed(0)} (${a.length}×)`).join('  '), '· Bosse', boss, 'besiegt', bk);
}
