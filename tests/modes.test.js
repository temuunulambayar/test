// Jeder Spielmodus läuft headless durch
import test from 'node:test';
import assert from 'node:assert/strict';
import { MODES } from '../src/data/modes.js';
import { run, finite } from './pilot.mjs';

for (const mode of Object.keys(MODES).filter((m) => m !== 'challenge')) test('Modus läuft stabil: ' + mode, () => { const { w, seen } = run({ mode }, 130, (w, p) => { p.maxHp = p.hp = 1e6; }); finite(w); assert.ok(seen.eat > 3); if (mode === 'coinrush') assert.ok(seen.finish); if (mode === 'bosshunt') assert.ok(seen.boss); if (mode === 'endless') assert.ok(seen.wave >= 3); });
