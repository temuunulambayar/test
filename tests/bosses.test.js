// Jeder Boss nutzt alle Angriffsmuster und ist besiegbar
import test from 'node:test';
import assert from 'node:assert/strict';
import { World, TICK } from '../src/sim/world.js';
import { BOSS_IDS } from '../src/data/bosses.js';
import { spawnBoss } from '../src/sim/boss.js';
import { player, pilot, finite } from './pilot.mjs';

for (const id of BOSS_IDS) test('Boss nutzt alle Angriffe und ist besiegbar: ' + id, () => { const w = new World({ seed: 5, mode: 'bosshunt' }), p = w.addPlayer(player); w.cfg.hunt = ['x', 'x']; w.bossState.cool = 1e9; const b = spawnBoss(w, id, p, 1), st = new Set(); p.maxHp = p.hp = 1e9; w.rules = () => {}; for (let i = 0; i < 60 / TICK; i++) { b.hp = b.maxHp * 0.4; pilot(w, p); w.step(); st.add(b.state); } finite(w); for (const s of b.def.pat) assert.ok(st.has(s), s); b.inv = 0; w.hurt(b, 1e9, p); assert.ok(b.dead); assert.equal(w.boss, null); assert.ok(w.items.some((i) => i.k === 'coin')); });
