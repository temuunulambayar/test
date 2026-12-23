import test from 'node:test';
import assert from 'node:assert/strict';
import { CREATURES, FORMS, GROUPS, RIVAL_FORMS } from '../src/data/creatures.js';
import { CATALOG, CLASSIC, SKINS } from '../src/data/skins.js';
import { RARITY, SPECIES } from '../src/data/species.js';
import { Save } from '../src/core/save.js';
import { Progress, claimGift } from '../src/core/progress.js';
import { needsOf, unlocked } from '../src/core/unlock.js';
import { World } from '../src/sim/world.js';
import { ART } from '../src/render/fishspecs.js';
import { CART3 } from '../src/render/creatureart3.js';

const store = (v = {}) => ({ getItem: (k) => v[k] ?? null, setItem: (k, s) => { v[k] = s; } });
const order = Object.keys(RARITY);

test('sechs Seltenheitsstufen in der richtigen Reihenfolge, alles im Katalog gehört zu einer', () => {
  assert.deepEqual(order, ['rare', 'superrare', 'epic', 'mythic', 'legendary', 'superlegendary']);
  for (const l of [...Object.values(CATALOG), Object.values(SPECIES).filter((s) => s.rar)]) for (const i of l) assert.ok(RARITY[i.rar], i.id || i.n);
  assert.equal(SKINS.filter((s) => s.rar === 'superlegendary').length, 4);
});
test('jede Kreatur ist eigenständig: Körper, Name, Text, Wirkung', () => {
  assert.ok(CART3); assert.equal(CREATURES.length, 36); for (const k of ['id', 'n', 'd', 'fxt']) assert.equal(new Set(CREATURES.map((c) => c[k])).size, 36, k);
  for (const c of CREATURES) { assert.ok(ART[c.id], c.id); assert.ok(GROUPS[c.grp], c.id); assert.ok(c.d.length > 20 && c.fxt); }
  const fx = CREATURES.filter((c) => order.indexOf(c.rar) >= 2).map((c) => c.fx); assert.equal(new Set(fx).size, fx.length, 'Effekte ab Episch sind einmalig'); assert.ok(!fx.includes('none'));
  assert.equal(new Set(SKINS.map((s) => s.id)).size, SKINS.length);
});
test('Preise steigen mit der Stufe, ab Episch gibt es Bedingungen', () => {
  let top = 0; for (const r of order) { const p = CREATURES.filter((c) => c.rar === r).map((c) => c.price); assert.ok(Math.min(...p) > top, r); top = Math.max(...p); }
  for (const c of CREATURES) { const k = order.indexOf(c.rar); if (k > 4) assert.equal(c.need.length, 3, c.id); else if (k > 1) assert.ok(c.need.length > 0, c.id); else assert.equal(c.need.length, 0, c.id); }
});
test('gesperrte Kreaturen lassen sich nicht kaufen, erfüllte schon; Ausrüstung bleibt gespeichert', () => {
  const v = {}, s = new Save(store(v)), c = FORMS.leviathan; s.d.coins = 1e5; assert.equal(s.buy('skins', c.id, c.price), false); assert.equal(s.d.coins, 1e5); assert.ok(needsOf(s.d, c).every((n) => !n.ok));
  Object.assign(s.d.stats, { b_serpent: 1, bosses: 15 }); s.d.owned.skins.push(...CREATURES.slice(0, 10).map((q) => q.id)); assert.ok(unlocked(s.d, c)); assert.ok(s.buy('skins', c.id, c.price)); s.equip('skins', c.id);
  const t = new Save(store(v)); { const u = new Save(store({ ...v })); u.equip('species', 'clown'); assert.equal(u.loadout().form, null, 'Fischart wählen legt die Gestalt ab'); } assert.equal(t.loadout().form, 'leviathan'); assert.equal(t.loadout().skin, 0); assert.equal(t.d.coins, 1e5 - c.price);
});
test('jede Bedingung ist erreichbar: Zähler gibt es wirklich', () => {
  const known = new Set(['zones', 'sharks', 'maxSize', 'chests', 'rivals', 'maxTime', 'small', 'abilities', 'rares', 'maxCombo', 'maxWave', 'bosses', 'chal', 'arenaWins', 'huntWins', 'creatures', 'level', 'b_orca', 'b_squid', 'b_abyssal', 'b_megalodon', 'b_serpent']);
  for (const c of CREATURES) for (const [k, goal, text] of c.need) { assert.ok(known.has(k), c.id + ' ' + k); assert.ok(goal > 0 && text); }
});
test('alter Spielstand: Besitz, Ausrüstung und Fortschritt bleiben', () => {
  const v = { 'fishio.save': JSON.stringify({ v: 1, coins: 777, xp: 900, owned: { species: ['clown', 'tang'], skins: ['none', 'galaxy', 'lava'], hats: ['none'], fins: ['none'], trails: ['none'], auras: ['none'] }, eq: { species: 'tang', skins: 'galaxy', hats: 'none', fins: 'none', trails: 'none', auras: 'none' }, stats: { bosses: 3 } }) }, s = new Save(store(v));
  assert.equal(s.d.coins, 777); assert.ok(s.owns('skins', 'lava')); assert.equal(s.loadout().skin, CLASSIC.find((q) => q.id === 'galaxy').shader); assert.equal(s.loadout().form, null); assert.equal(s.d.stats.bosses, 3); assert.deepEqual(s.d.told, []);
});
test('Wochengeschenk verteilt nur Stücke ohne Bedingung', () => {
  for (let i = 0; i < 40; i++) { const s = new Save(store()); s.d.gift = { last: '2026-01-06', day: 6, total: 6 }; const r = claimGift(s, '2026-01-07'); assert.ok(r); if (r.item) { const it = CATALOG[r.item.cat].find((q) => q.id === r.item.id); assert.ok(!it.need?.length, it.id); assert.ok(order.indexOf(it.rar) < 3); } }
});
test('Kreaturen ändern nur das Aussehen: gleicher Startwert, gleicher Verlauf', () => {
  const run = (form) => { const w = new World({ mode: 'classic', seed: 42 }), p = w.addPlayer({ name: 'A', species: 'clown', skin: 0, form, upgrades: {} }); for (let i = 0; i < 900; i++) { w.setInput(p.id, { x: Math.cos(i / 60), y: 0.2, use: [] }); w.step(1 / 60); w.events.length = 0; } return [p.x, p.y, p.S, p.L, w.fish.length].join(); };
  assert.equal(run(null), run('leviathan'));
  const w = new World({ mode: 'classic', seed: 7 }), D = w.disguises(); assert.equal(new Set(D).size, 3); for (let i = 0; i < 200; i++) { w.nextId = i; const f = w.fashion().form; assert.ok(f === null || D.includes(f)); } for (const f of RIVAL_FORMS) assert.ok(FORMS[f]);
});
