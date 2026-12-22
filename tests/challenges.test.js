// Jede Challenge läuft und endet
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHALLENGES } from '../src/data/modes.js';
import { run, finite } from './pilot.mjs';

for (const c of CHALLENGES) test('Challenge läuft und endet: ' + c.n, () => { const { w } = run({ mode: 'challenge', challenge: c }, (c.time || 40) + 5, (w, p) => { p.maxHp = p.hp = 1e6; }); finite(w); if (c.time) assert.ok(w.over); });
