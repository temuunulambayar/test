// Die Kompositionen. Jedes Stück ist eine Funktion, die einen Takt (16 Schritte) spielt; der Aufbau wechselt alle acht Takte.
// Ein gemeinsames Leitmotiv (Quarte hoch, Ton, Quarte, Terz zurück) taucht in Menü, Open Ocean, Legendary Ocean und beim Aufstieg auf.
const PC = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, Ab: 8, A: 9, Bb: 10, B: 11 };
const Q = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], add9: [0, 4, 7, 14], m9: [0, 3, 7, 14], sus: [0, 5, 7], maj9: [0, 4, 11, 14], dim: [0, 3, 6], phr: [0, 1, 7], 5: [0, 7, 12], lyd: [0, 4, 6, 11] };
export const chord = (s) => { const [, r, q, , o] = /^([A-G][#b]?)([^/]*)(\/([A-G][#b]?))?$/.exec(s); return { bass: PC[o || r], pcs: Q[q].map((i) => (PC[r] + i) % 12) }; };
/** Akkordtöne aufsteigend ab lo */
const above = (c, lo, n = 4) => { const o = []; for (let m = lo; o.length < n && m < lo + 40; m++) if (c.pcs.includes(((m % 12) + 12) % 12)) o.push(m); return o; };
const low = (c, lo = 33) => { let m = lo; while (m % 12 !== c.bass) m++; return m; };
const MOTIF = [[[0, 69, 2], [2, 74, 2], [4, 76, 2], [6, 81, 4], [10, 78, 6]], [[0, 76, 4], [4, 74, 2], [6, 71, 2], [8, 69, 8]], [[0, 69, 2], [2, 74, 2], [4, 76, 2], [6, 78, 4], [10, 83, 6]], [[0, 81, 6], [6, 78, 2], [8, 76, 8]]];
const MOTIFM = [[[0, 69, 2], [2, 74, 2], [4, 76, 2], [6, 81, 4], [10, 77, 6]], [[0, 77, 4], [4, 76, 2], [6, 74, 2], [8, 70, 8]], [[0, 72, 2], [2, 77, 2], [4, 79, 2], [6, 84, 4], [10, 81, 6]], [[0, 79, 6], [6, 76, 2], [8, 72, 8]]];
const play = (P, inst, bar, v, o = {}) => { for (const [s, n, l] of bar || []) P.note(inst, s, n + (o.tr || 0), v * (s % 8 ? 0.88 : 1), { len: l, ...o }); };
const pad = (P, inst, c, lo, v, n = 3, o = {}) => above(c, lo, n).forEach((m, i) => P.note(inst, 0, m, v, { len: 16.5, att: 0.7, rel: 1.2, pan: (i - 1) * 0.45, wet: 1, ...o }));

export const THEMES = {
  /* Hauptmenü: schwerelos, geheimnisvoll, mit dem Leitmotiv als Kalimba */
  menu: { bpm: 86, chords: ['Dadd9', 'Bm7', 'Gmaj7', 'Asus', 'D/F#', 'Gmaj9', 'Em7', 'Asus'], bars: 32, bar(b, c, P) {
    const sec = Math.floor(b / 8) % 4, ch = above(c, 50, 6), up = [0, 2, 3, 4, 5, 4, 3, 2]; pad(P, 'choir', c, 57, sec === 3 ? 0.2 : 0.14); pad(P, 'strings', c, 50, 0.13, 3);
    P.note('bassP', 0, low(c), 0.42, { len: 14 }); if (sec !== 3) P.note('bassP', 10, low(c) + 7, 0.2, { len: 5 });
    for (let i = 0; i < 8; i++) if (sec !== 3 || i % 2 === 0) P.note('harp', i * 2, ch[up[i]], 0.3 - (i % 2) * 0.09, { pan: Math.sin(i * 0.8) * 0.5, wet: 0.4 });
    if (sec === 1 || sec === 2) { play(P, 'kalimba', MOTIF[b % 4], 0.3, { echo: 1, pan: 0.12 }); for (const s of [2, 6, 10, 14]) P.hit('shaker', s, 0.055, { pan: 0.35 }); }
    if (sec === 2) { P.hit('taiko', 0, 0.22); P.hit('taiko', 10, 0.11); play(P, 'strings', MOTIF[(b + 2) % 4], 0.12, { tr: -12, att: 0.15, wet: 1 }); }
    if (b % 4 === 3) P.note('bell', 12, above(c, 81, 3)[2], 0.13, { echo: 1, pan: -0.4 }); if (b % 8 === 6) P.hit('whale', 4, 0.05, { rate: 0.8, wet: 1, pan: 0.5 });
  } },
  /* Tropical Reef: Marimba, Steeldrum und Congas */
  reef: { bpm: 112, chords: ['C', 'Am7', 'F', 'G', 'C', 'Em7', 'Dm7', 'Gsus'], bars: 48, bar(b, c, P) {
    const sec = [0, 1, 2, 1, 3, 2][Math.floor(b / 8) % 6], ch = above(c, 55, 5), pat = [0, 3, 6, 8, 11, 14];
    pat.forEach((s, i) => { P.note('marimba', s, ch[[0, 2, 1, 3, 2, 4][(i + b) % 6]], 0.3, { pan: -0.25 }); P.note('marimba', s, ch[[2, 3, 3, 4, 4, 1][i]], 0.16, { pan: 0.3 }); });
    if (sec !== 3) for (const [s, d, v] of [[0, 0, 0.5], [6, 7, 0.32], [8, 12, 0.36], [14, 7, 0.26]]) P.note('bassP', s, low(c) + d, v, { len: 3 });
    for (let s = 0; s < 16; s += 2) P.hit('shaker', s, s % 4 === 2 ? 0.11 : 0.055, { pan: 0.4 }); if (sec > 0) for (const [s, v, r] of [[3, 0.18, 1.2], [6, 0.26, 1], [7, 0.12, 1.2], [11, 0.2, 1.2], [14, 0.28, 1], [15, 0.15, 0.9]]) P.hit('conga', s, v * 0.75, { rate: r, pan: -0.45 });
    if (sec === 1 || sec === 2) { P.hit('kick', 0, 0.3); P.hit('kick', 8, 0.24); P.hit('wood', 4, 0.12, { pan: 0.5 }); P.hit('wood', 12, 0.12, { pan: 0.5 }); }
    const A = [[[2, 79, 2], [4, 81, 2], [6, 84, 4], [11, 81, 3]], [[0, 79, 3], [3, 76, 3], [8, 72, 6]], [[2, 77, 2], [4, 81, 2], [6, 84, 3], [10, 86, 4]], [[0, 83, 4], [6, 79, 6]], [[2, 79, 2], [4, 81, 2], [6, 84, 4], [11, 88, 4]], [[0, 86, 3], [3, 83, 3], [8, 79, 6]], [[2, 77, 2], [4, 81, 2], [6, 86, 4], [12, 84, 3]], [[0, 83, 4], [4, 84, 2], [6, 86, 8]]];
    if (sec === 1) play(P, 'steel', A[b % 8], 0.2, { echo: 0.5, pan: 0.1 }); if (sec === 2) { play(P, 'kalimba', A[(b + 4) % 8], 0.2, { echo: 0.6 }); pad(P, 'strings', c, 60, 0.09); [4, 12].forEach((s) => P.hit('clap', s, 0.07, { wet: 0.7 })); } if (sec === 3) { pad(P, 'choir', c, 60, 0.12); play(P, 'glass', A[b % 8].filter((_, i) => i % 2 === 0), 0.12, { echo: 1 }); }
  } },
  /* Open Ocean: vorwärts drängende Streicher, weite Hörner */
  open: { bpm: 104, chords: ['D', 'C', 'G/B', 'D', 'Bm', 'G', 'D/F#', 'A'], bars: 40, bar(b, c, P) {
    const sec = [0, 1, 2, 3, 1][Math.floor(b / 8) % 5], ch = above(c, 55, 4), o = [0, 2, 1, 2, 3, 2, 1, 2];
    if (sec !== 3) for (let i = 0; i < 16; i += sec === 2 ? 1 : 2) P.note('stac', i, ch[o[(i >> (sec === 2 ? 0 : 1)) % 8]], i % 4 ? 0.13 : 0.22, { pan: i % 2 ? 0.35 : -0.35, wet: 0.3 }); else for (let i = 0; i < 8; i++) P.note('harp', i * 2, above(c, 57, 6)[[0, 1, 2, 3, 4, 5, 3, 2][i]], 0.26, { pan: i / 8 - 0.5, wet: 0.5 });
    pad(P, 'strings', c, 50, 0.12); P.note('bassP', 0, low(c), 0.46, { len: 7 }); P.note('bassP', 8, low(c) + (b % 2 ? 7 : 12), 0.3, { len: 7 });
    if (sec > 0 && sec < 3) { P.hit('taiko', 0, 0.36); P.hit('taiko', 6, 0.15, { rate: 1.2 }); P.hit('taiko', 10, 0.24); for (const s of [4, 12]) P.hit('clap', s, 0.06, { wet: 1 }); for (let s = 2; s < 16; s += 4) P.hit('hat', s, 0.05, { pan: 0.3 }); }
    if (sec === 1 || sec === 2) play(P, 'brass', MOTIF[b % 4].map(([s, n, l]) => [s, b % 8 > 3 ? n : n - (c.bass === 0 && n % 12 === 1 ? 1 : 0), l]), 0.13, { tr: -12, att: 0.06, lp: 2200, wet: 0.7 }); if (sec === 2) play(P, 'bell', MOTIF[b % 4].slice(0, 3), 0.07, { echo: 0.6 }); if (sec === 3) pad(P, 'choir', c, 62, 0.12);
  } },
  /* Deep Ocean: Glas, Weite, langsamer Puls */
  deep: { bpm: 74, chords: ['Em9', 'Cmaj7', 'Am9', 'Bsus', 'Em9', 'Gmaj7', 'F#dim', 'B7'], bars: 32, bar(b, c, P) {
    const sec = Math.floor(b / 8) % 4, ch = above(c, 64, 6), M = [[0, 3], [2], [1, 4], [5], [0, 2], [4], [3, 1], [2]]; P.note('drone', 0, low(c, 28), 0.28, { len: 17, att: 1.2, rel: 1.5 }); pad(P, 'choir', c, 52, sec % 2 ? 0.15 : 0.1); pad(P, 'air', c, 64, 0.05, 2);
    M[b % 8].forEach((k, i) => P.note('glass', i * 6 + (b % 3) * 2, ch[k] + 12, 0.17, { echo: 1, pan: k / 3 - 0.8, wet: 0.6 })); if (sec) for (let i = 0; i < 4; i++) P.note('harp', i * 4 + 2, above(c, 45, 5)[(i * 2 + b) % 5], 0.2, { pan: 0.4 - i * 0.25, wet: 0.7, lp: 1400 });
    if (sec > 1) { P.hit('heart', 0, 0.4); P.hit('heart', 3, 0.24); } if (sec === 2) for (const s of [6, 14]) P.hit('tick', s, 0.04, { pan: -0.5, echo: 1 }); if (b % 8 === 5) P.hit('whale', 2, 0.09, { rate: 0.6, wet: 1, pan: -0.5 }); if (sec === 3 && b % 2 === 0) play(P, 'air', [[0, 71, 6], [6, 76, 4], [10, 78, 6]], 0.1, { att: 0.4, wet: 1 });
  } },
  /* Abyss: Druck, Reibung, Schritte im Dunkeln */
  abyss: { bpm: 68, chords: ['C5', 'Cphr', 'Ab', 'Cphr', 'C5', 'Fm', 'Db', 'Cphr'], bars: 32, bar(b, c, P) {
    const sec = Math.floor(b / 8) % 4; P.note('drone', 0, 24, 0.4, { len: 17, att: 1, rel: 1.5 }); P.note('drone', 0, 36 + (c.pcs.includes(1) ? 1 : 0), 0.13, { len: 17, att: 2, rel: 1.5, pan: 0.4 }); pad(P, 'strings', c, 48, 0.09, 3, { lp: 900 }); if (sec % 2) pad(P, 'choir', c, 48, 0.1, 3, { lp: 1200 });
    for (let s = 0; s < 16; s += 2) if (sec > 0) P.note('bassP', s, 24 + (s === 14 && b % 2 ? 1 : 0), s % 8 ? 0.12 + sec * 0.03 : 0.3, { len: 1.6, lp: 500 }); for (let s = 4; s < 16; s += 8) P.hit('tick', s, 0.05, { pan: s > 8 ? 0.6 : -0.6, wet: 0.6 });
    if (b % 4 === 0) P.hit('boom', 0, 0.34, { rate: 0.8, wet: 0.5 }); if (b % 4 === 2) P.note('bell', 6, 61, 0.09, { rate: 0.5, echo: 1, wet: 1, pan: 0.5 }); if (sec > 1) { P.hit('heart', 0, 0.42); P.hit('heart', 3, 0.28); P.hit('heart', 8, 0.36); P.hit('heart', 11, 0.24); } if (b % 8 === 7) P.hit('swell', 6, 0.12, { rate: 0.55, wet: 1 }); if (sec === 3 && b % 2) for (const [s, n] of [[2, 84], [5, 85], [10, 79]]) P.note('glass', s, n, 0.07, { echo: 1, pan: -0.3 });
  } },
  /* Legendary Ocean: Chor, Hörner, große Trommeln */
  legend: { bpm: 94, chords: ['Dm', 'Bb', 'F', 'C', 'Gm', 'Dm', 'Bb', 'A'], bars: 40, bar(b, c, P) {
    const sec = [0, 1, 2, 3, 2][Math.floor(b / 8) % 5], ch = above(c, 57, 4); pad(P, 'choir', c, 57, sec === 2 ? 0.2 : 0.15, 4); pad(P, 'strings', c, 45, 0.13); P.note('bassP', 0, low(c, 26), 0.45, { len: 12 }); P.note('drone', 0, low(c, 26), 0.14, { len: 16, att: 0.4 });
    if (sec !== 3) { for (let i = 0; i < 16; i++) P.note('stac', i, ch[[0, 1, 2, 1, 3, 1, 2, 1][i % 8]] + (sec === 2 && i % 4 === 0 ? 12 : 0), i % 4 ? 0.1 : 0.2, { pan: i % 2 ? 0.4 : -0.4, wet: 0.4 }); P.hit('taiko', 0, 0.44); P.hit('taiko', 6, 0.2, { rate: 1.15 }); P.hit('taiko', 8, 0.32); if (sec) { P.hit('taiko', 11, 0.18, { rate: 1.3 }); P.hit('taiko', 14, 0.26); P.hit('tomb', 15, 0.18, { pan: 0.4 }); } }
    if (sec === 1 || sec === 2) { play(P, 'brass', MOTIFM[b % 4], 0.16, { tr: -12, att: 0.05, lp: 2600, wet: 0.8 }); if (sec === 2) play(P, 'choir', MOTIFM[b % 4], 0.13, { att: 0.12, wet: 1 }); } if (sec === 3) for (let i = 0; i < 8; i++) P.note('bell', i * 2, above(c, 74, 5)[(i * 3) % 5], 0.08, { echo: 0.7, pan: Math.sin(i) * 0.6 }); if (b % 8 === 7) { P.hit('riser', 0, 0.1, { rate: 0.85 }); } if (b % 8 === 0) P.hit('boom', 0, 0.3, { wet: 0.6 });
  } },
  /* Bosskampf */
  boss: { bpm: 144, chords: ['Em', 'Em', 'C', 'F', 'Em', 'G', 'F', 'B'], bars: 32, bar(b, c, P) {
    const sec = Math.floor(b / 8) % 4, r = low(c, 28), ch = above(c, 52, 4), acc = [0, 3, 6, 10, 12]; for (let i = 0; i < 16; i++) P.note('stac', i, (acc.includes(i) ? ch[2] : ch[0]) + (sec === 2 ? 12 : 0), acc.includes(i) ? 0.27 : 0.12, { pan: i % 2 ? 0.3 : -0.3, wet: 0.2 }); for (let i = 0; i < 8; i++) P.note('bassP', i * 2, r + (i === 7 ? 1 : i % 4 === 3 ? 12 : 0), i % 2 ? 0.26 : 0.42, { len: 1.7 });
    if (sec !== 3 || b % 8 > 3) { for (const s of [0, 4, 8, 12]) P.hit('kick', s, 0.4); acc.forEach((s, i) => P.hit('taiko', s, i ? 0.27 : 0.44, { rate: 1 + (i % 3) * 0.14, pan: (i % 2) * 0.4 - 0.2 })); for (const s of [4, 12]) P.hit('clap', s, 0.17, { wet: 0.4 }); for (let s = 0; s < 16; s++) P.hit('hat', s, s % 4 === 2 ? 0.09 : 0.04, { pan: 0.4 }); } else { P.hit('taiko', 0, 0.5); P.hit('taiko', 8, 0.4); P.hit('heart', 4, 0.4); }
    for (const [s, l] of [[0, 3], [6, 3], [12, 4]]) for (const n of above(c, 47, 3)) P.note('brass', s, n, sec === 1 || sec === 2 ? 0.15 : 0.09, { len: l * 0.85, att: 0.02, lp: 3000, wet: 0.4 }); if (sec > 0) pad(P, 'choir', c, 60, sec === 2 ? 0.17 : 0.1, 3, { att: 0.08 });
    const L = [[[0, 76, 6], [6, 77, 4], [10, 76, 6]], [[0, 71, 8], [8, 74, 8]], [[0, 76, 6], [6, 79, 4], [10, 77, 6]], [[0, 72, 6], [6, 71, 10]]]; if (sec === 2) play(P, 'brass', L[b % 4], 0.17, { att: 0.04, lp: 3600, wet: 0.6 }); if (b % 8 === 0) P.hit('boom', 0, 0.42); if (b % 8 === 7) { for (let i = 8; i < 16; i++) P.hit('tomb', i, 0.16 + i * 0.012, { rate: 1.5 - i * 0.04, pan: 0.5 - i / 16 }); }
  } },
  /* Nach der Niederlage */
  rest: { bpm: 66, chords: ['Dm9', 'Bbmaj7', 'Gm7', 'Asus'], bars: 16, bar(b, c, P) { pad(P, 'choir', c, 53, 0.14); pad(P, 'strings', c, 45, 0.11); P.note('bassP', 0, low(c, 28), 0.32, { len: 14 }); const ch = above(c, 57, 6); for (let i = 0; i < 4; i++) P.note('harp', i * 4, ch[(b % 16 < 8 ? [0, 2, 4, 3] : [1, 3, 2, 5])[i]], 0.2, { pan: i / 4 - 0.4, wet: 0.7 }); if (b % 8 > 3) play(P, 'glass', MOTIFM[b % 4].slice(0, 3), 0.09, { echo: 1 }); } },
};
