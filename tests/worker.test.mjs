import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { DatabaseSync } from 'node:sqlite';
import { handle, makeToken, publicId, cleanName } from '../server/worker.js';
const T0 = 1790000000001, PID = 'a1b2c3d4e5f6a7b8c9d0', SITE = 'https://game.example';
function env() { // a thin D1 stand-in over real SQLite, so the actual SQL runs
  const db = new DatabaseSync(':memory:'); db.exec(readFileSync(new URL('../server/schema.sql', import.meta.url), 'utf8'));
  const prep = (sql, a = []) => ({ bind: (...b) => prep(sql, b), first: async () => db.prepare(sql).get(...a) ?? null, all: async () => ({ results: db.prepare(sql).all(...a) }), run: async () => db.prepare(sql).run(...a) });
  return { db, SECRET: 'x'.repeat(40), ORIGINS: SITE, DB: { prepare: (s) => prep(s), batch: async (l) => { for (const s of l) await s.run(); } } };
}
const call = async (e, m, p, b, now = T0, h = {}) => { const r = await handle(new Request('https://api.example' + p, { method: m, headers: { origin: SITE, ...h }, body: b === undefined ? undefined : typeof b === 'string' ? b : JSON.stringify(b) }), e, now); return { status: r.status, j: r.status === 204 ? null : await r.json(), h: r.headers }; };
const play = async (e, o = {}, wait = 60000, at = T0) => { const { token } = (await call(e, 'POST', '/start', { world: o.world || 'field' }, at)).j; return call(e, 'POST', '/score', { pid: PID, name: 'Ada', world: 'field', score: 5000, token, ...o }, at + wait); };
test('a normal run lands on world and total boards, and keeps the best', async () => {
  const e = env(); assert.equal((await play(e)).status, 200); await play(e, { score: 900 }, 60000, T0 + 70000); await play(e, { world: 'ret', score: 700 }, 60000, T0 + 140000);
  const w = await call(e, 'GET', '/top?board=field&me=' + await publicId(PID)); assert.deepEqual(w.j.rows, [{ n: 'Ada', s: 5000, me: true }]); assert.equal((await call(e, 'GET', '/top?board=total')).j.rows[0].s, 5700);
});
test('daily scores stay off the other boards', async () => { const e = env(); await play(e, { daily: true }); assert.equal((await call(e, 'GET', '/top?board=daily')).j.rows.length, 1); assert.equal((await call(e, 'GET', '/top?board=total')).j.rows.length, 0); });
test('tokens: forged, reused, wrong world, too fast, too old', async () => {
  const e = env(), t = await makeToken(e.SECRET, 'field', T0), b = { pid: PID, name: 'A', world: 'field', score: 10, token: t };
  assert.equal((await call(e, 'POST', '/score', { ...b, token: t.replace(/.$/, c => c === '0' ? '1' : '0') }, T0 + 60000)).status, 403); assert.equal((await call(e, 'POST', '/score', { ...b, world: 'ocean' }, T0 + 60000)).status, 403);
  assert.equal((await call(e, 'POST', '/score', b, T0 + 1000)).status, 422); assert.equal((await call(e, 'POST', '/score', b, T0 + 9e6)).status, 422); assert.equal((await call(e, 'POST', '/score', b, T0 + 60000)).status, 200); assert.equal((await call(e, 'POST', '/score', b, T0 + 61000)).status, 409);
});
test('rejects silly scores and hostile input', async () => {
  const e = env(); for (const score of [-1, 0, 1.5, 1e9, '500', null]) assert.equal((await play(e, { score })).status, 422, String(score)); assert.equal((await play(env(), { pid: "x' OR 1=1--" })).status, 400);
  assert.equal((await call(e, 'POST', '/start', '{nope')).status, 400); assert.equal((await call(e, 'POST', '/start', 'null')).status, 400); assert.equal((await call(e, 'POST', '/start', { world: '__proto__' })).status, 400); assert.equal((await call(e, 'POST', '/start', { world: 'x'.repeat(5000) })).status, 400); assert.equal((await call(e, 'GET', '/top?board=constructor')).status, 400);
  assert.equal(cleanName('<img src=x onerror=1>'), 'img srcx onerr'); assert.equal(cleanName('\u202Eevil'), 'evil');
});
test('CORS allowlist, rate limit and missing secret', async () => {
  const e = env(); assert.equal((await call(e, 'GET', '/top?board=total', undefined, T0, { origin: 'https://evil.example' })).status, 403); assert.equal((await call(e, 'OPTIONS', '/score')).h.get('access-control-allow-origin'), SITE);
  let last; for (let i = 0; i < 25; i++) last = await call(e, 'POST', '/start', { world: 'field' }); assert.equal(last.status, 429); e.SECRET = ''; assert.equal((await call(e, 'GET', '/top?board=total')).status, 500);
});
