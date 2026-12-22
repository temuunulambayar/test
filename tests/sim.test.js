// Kernregeln der Simulation (npm test)
import test from 'node:test';
import assert from 'node:assert/strict';
import { World, canEat, eff } from '../src/sim/world.js';
import { SPECIES, stageOf, formAt, evoLine, PLAYABLE, STAGES } from '../src/data/species.js';
import { player, run, finite } from './pilot.mjs';

test('Evolutionslinien enden immer bei Stufe-7-Arten', () => { for (const id of PLAYABLE) { const l = evoLine(id); assert.equal(SPECIES[l.at(-1)].tier, 7, id); assert.equal(formAt(id, 6), l.at(-1)); assert.equal(formAt(id, 0), id); } });
test('Stufen steigen monoton', () => { assert.equal(stageOf(5), 0); assert.equal(stageOf(9999), STAGES.length - 1); });
test('Classic: Spieler frisst, wächst und die Welt bleibt gültig', () => { const { w, p, seen } = run({ mode: 'classic' }, 90); finite(w); assert.ok(seen.eat > 10); assert.ok(p.maxS > 6); assert.ok(w.fish.length < 160); });
test('Determinismus: gleicher Seed, gleiche Runde', () => { const a = run({ mode: 'classic' }, 12), b = run({ mode: 'classic' }, 12); assert.equal(a.p.x, b.p.x); assert.equal(a.p.S, b.p.S); });
test('Größere Gegner verletzen den Spieler, kleinere nicht', () => { const w = new World({ seed: 1 }), p = w.addPlayer(player); w.fish = [p]; p.inv = 0; const b = w.make({ sp: 'barracuda', S: 40, x: p.x - 70, y: p.y, persona: 'aggressive' }); b.ai.target = p; w.bites(); assert.ok(p.hp < 100); assert.ok(!canEat(p, b)); assert.ok(eff(b) > eff(p)); });
test('Schild blockt, Unsichtbarkeit bricht Verfolgung ab', () => { const w = new World({ seed: 1 }), p = w.addPlayer(player); w.fish = [p]; p.inv = 0; p.stage = 6; p.S = 40; w.t = 60; const b = w.make({ sp: 'barracuda', S: 40, x: p.x - 70, y: p.y, persona: 'aggressive' }); b.ai.target = p; assert.ok(w.use(p, 'shield')); w.bites(); assert.equal(p.hp, 100); p.act = {}; b.x = p.x - 420; b.biteCd = 0; b.kx = 0; b.ai.target = null; w.cfg.npc = w.cfg.rivals = 0; b.ai.t = 0; w.step(); assert.equal(b.ai.target, p); w.use(p, 'invis'); b.ai.t = 0; w.step(); assert.notEqual(b.ai.target, p); });
test('Zonentor hält zu kleine Spieler auf', () => { const w = new World({ seed: 3 }), p = w.addPlayer(player); w.cfg.npc = w.cfg.rivals = 0; w.fish = [p]; p.x = w.zones[0].x1 - 200; for (let i = 0; i < 300; i++) { w.setInput(p.id, { x: 1, y: 0 }); w.step(); } assert.ok(p.x < w.zones[0].x1); assert.ok(w.events.some((e) => e.t === 'gate')); });
test('Münzwert bleibt beim Aufteilen erhalten', () => { const w = new World({ seed: 1 }); for (const v of [1, 7, 13, 61, 350, 1100]) { w.items = []; w.dropCoins(0, 0, v, null); assert.equal(w.items.reduce((s, i) => s + i.v, 0), v); } });
