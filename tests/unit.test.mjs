import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { cleanName, sanitise, merge, total, blank } from '../game/src/core/save.js'; import { FINDS, FORKS, RANKS, rankFor } from '../game/src/content/facts.js';
globalThis.location ??= { search: '' }; const { parseChallenge, makeChallenge } = await import('../game/src/core/boards.js'); 
test('names are safe', () => { assert.equal(cleanName('  <b>Zoë</b>   O\'Hara  '), "bZoëb O'Hara"); assert.equal(cleanName(null), ''); assert.ok(cleanName('x'.repeat(99)).length <= 14); });
test('a corrupt or hostile save cannot break the game', () => { for (const j of [null, 5, 'x', [], { best: { field: 'NaN', evil: 9 }, open: 99, finds: [1, '<script>', 'tall', 'tall'], cp: { w: 'nope' }, set: { sens: 1e9, quality: 'x' } }]) { const d = sanitise(j); assert.ok(d.open >= 1 && d.open <= 6); assert.equal(d.best.evil, undefined); assert.equal(d.cp, null); assert.ok(d.set.sens <= 2); assert.ok(d.finds.every(f => /^[a-z0-9]+$/.test(f))); } assert.equal(JSON.stringify(sanitise(JSON.parse('{"__proto__":{"x":1}}'))).includes('"x"'), false); });
test('merging two devices never loses progress', () => { const a = blank(), b = blank(); a.best.field = 10; b.best.field = 30; b.best.mill = 5; a.open = 3; b.finds = ['bast']; const m = merge(a, b); assert.equal(m.best.field, 30); assert.equal(total(m), 35); assert.equal(m.open, 3); assert.deepEqual(m.finds, ['bast']); });
test('challenge links round-trip and reject junk', () => { assert.deepEqual(parseChallenge('#' + makeChallenge('Zoë <x>', 'loom', 1234.9)), { name: 'Zoex', world: 'loom', score: 1234 }); for (const h of ['', '#vs-a-moon-5', '#vs-<img>-field-5', '#vs-a-field-999999999999', '#vs-a-field--5']) assert.equal(parseChallenge(h), null); });
test('every fact is sourced over https and ids are unique', () => { assert.equal(new Set(FINDS.map(f => f.id)).size, FINDS.length); for (const f of FINDS) { assert.match(f.src[1], /^https:\/\//, f.id); assert.ok(f.big && f.t && f.src[0]); assert.ok(f.t.length < 190, f.id + ' too long to read at speed'); } for (const q of Object.values(FORKS).flat()) assert.ok(q.q && q.why && (q.ok === 0 || q.ok === 1)); });
test('ranks climb', () => { for (let i = 1; i < RANKS.length; i++) assert.ok(RANKS[i][0] > RANKS[i - 1][0]); assert.equal(rankFor(0).name, RANKS[0][1]); assert.equal(rankFor(9e9).next, null); });
test('tilt: same steer in every way of holding the phone', async () => {
  // input.js imports three through shared.js; the maths under test is pure, so lift it out by source.
  const src = readFileSync(new URL('../game/src/core/input.js', import.meta.url), 'utf8'), fn = src.slice(src.indexOf('export function screenGravity'), src.indexOf('const wrap')).replace('export ', ''); const g = new Function('RAD', 'clamp', fn + ';return screenGravity')(Math.PI / 180, (v, a, b) => Math.min(b, Math.max(a, v)));
  // portrait, held at 45°, rolled right → positive roll
  assert.ok(g(45, 15, 0).roll > 5); assert.ok(g(45, -15, 0).roll < -5); assert.ok(Math.abs(g(45, 0, 0).roll) < 1e-6);
  // landscape (either way up): level is level, and dipping the right edge is always positive
  for (const a of [90, 270]) { const s = a === 90 ? -1 : 1; assert.ok(Math.abs(g(0, s * 45, a).roll) < 1e-6); assert.ok(g(a === 90 ? 15 : -15, s * 45, a).roll > 5, 'angle ' + a); }
  // tipping the top edge away changes pitch the same way in portrait and landscape
  const dp = Math.sign(g(30, 0, 0).pitch - g(50, 0, 0).pitch); assert.equal(Math.sign(g(0, -30, 90).pitch - g(0, -50, 90).pitch), dp); assert.equal(Math.sign(g(0, 30, 270).pitch - g(0, 50, 270).pitch), dp);
});
