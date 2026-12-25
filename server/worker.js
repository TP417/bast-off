// Public leaderboard API for BAST OFF (Cloudflare Worker + D1). See docs/DEPLOY.md.
// The game runs on the player's machine, so scores can never be *proved*. This makes casual cheating annoying:
// signed single-use run tokens, minimum run time, per-world ceilings, rate limits, and server-side names.
const CAPS = { field: 1200000, ret: 1200000, mill: 900000, loom: 1300000, city: 800000, ocean: 2000000 };
const MIN_RUN_MS = 9000, MAX_RUN_MS = 45 * 60000, LIMIT = { start: 20, score: 12, top: 90 };
const enc = new TextEncoder(), hex = (b) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
export const cleanName = (s) => String(s ?? '').normalize('NFKC').replace(/[^\p{L}\p{N} _.\-']/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Pilot';
export const publicId = async (pid) => hex(await crypto.subtle.digest('SHA-256', enc.encode(pid))).slice(0, 20);
const key = (secret) => crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
const day = (t) => new Date(t).toISOString().slice(0, 10).replace(/-/g, '');
export async function makeToken(secret, world, now) { const body = `${world}.${now}.${crypto.randomUUID()}`; return `${body}.${hex(await crypto.subtle.sign('HMAC', await key(secret), enc.encode(body)))}`; }
export async function readToken(secret, token) {
  const m = /^([a-z]{3,6})\.(\d{13})\.([0-9a-f-]{36})\.([0-9a-f]{64})$/.exec(token || ''); if (!m) return null;
  const sig = Uint8Array.from(m[4].match(/../g), x => parseInt(x, 16)); return (await crypto.subtle.verify('HMAC', await key(secret), sig, enc.encode(`${m[1]}.${m[2]}.${m[3]}`))) ? { world: m[1], at: +m[2], nonce: m[3] } : null;
}
async function limited(env, req, what, now) {
  const who = (await publicId((req.headers.get('cf-connecting-ip') || 'local') + env.SECRET)), k = `${what}:${who}:${Math.floor(now / 60000)}`; // addresses are stored only as a salted hash
  const r = await env.DB.prepare('INSERT INTO hits(k,n,at) VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET n=n+1 RETURNING n').bind(k, now).first(); return r.n > LIMIT[what];
}
async function body(req) { const t = await req.text(); if (t.length > 2000) throw new Error('big'); const o = JSON.parse(t); if (!o || typeof o !== 'object') throw new Error('shape'); return o; }

export async function handle(req, env, now = Date.now()) {
  const origin = req.headers.get('origin'), allowed = (env.ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean), okOrigin = !origin || allowed.includes(origin);
  const send = (status, o) => new Response(o === null ? null : JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', vary: 'Origin', ...(origin && okOrigin ? { 'access-control-allow-origin': origin, 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,POST,OPTIONS', 'access-control-max-age': '86400' } : {}) } });
  if (!env.SECRET || env.SECRET.length < 16) return send(500, { error: 'server not configured' }); if (!okOrigin) return send(403, { error: 'origin' }); if (req.method === 'OPTIONS') return send(204, null);
  const url = new URL(req.url), p = url.pathname.replace(/\/$/, '');
  try {
    if (req.method === 'GET' && p === '/top') {
      if (await limited(env, req, 'top', now)) return send(429, { error: 'slow down' }); const b = url.searchParams.get('board'), me = url.searchParams.get('me') || ''; let q;
      if (b === 'total') q = env.DB.prepare('SELECT id,name n,total s FROM players WHERE total>0 ORDER BY total DESC,at LIMIT 100');
      else if (b === 'daily') q = env.DB.prepare('SELECT d.id,p.name n,d.score s FROM daily d JOIN players p ON p.id=d.id WHERE d.day=? ORDER BY d.score DESC LIMIT 100').bind(day(now));
      else if (Object.hasOwn(CAPS, b)) q = env.DB.prepare('SELECT c.id,p.name n,c.score s FROM scores c JOIN players p ON p.id=c.id WHERE c.world=? ORDER BY c.score DESC LIMIT 100').bind(b); else return send(400, { error: 'board' });
      return send(200, { rows: (await q.all()).results.map(r => ({ n: r.n, s: r.s, me: r.id === me })) });
    }
    if (req.method === 'POST' && p === '/start') { if (await limited(env, req, 'start', now)) return send(429, { error: 'slow down' }); const { world } = await body(req); if (typeof world !== 'string' || !Object.hasOwn(CAPS, world)) return send(400, { error: 'world' }); return send(200, { token: await makeToken(env.SECRET, world, now) }); }
    if (req.method === 'POST' && p === '/score') {
      if (await limited(env, req, 'score', now)) return send(429, { error: 'slow down' }); const o = await body(req), t = await readToken(env.SECRET, o.token); if (!t || t.world !== o.world) return send(403, { error: 'token' });
      const age = now - t.at; if (age < MIN_RUN_MS || age > MAX_RUN_MS) return send(422, { error: 'time' }); if (typeof o.pid !== 'string' || !/^[a-z0-9]{16,40}$/.test(o.pid)) return send(400, { error: 'player' }); if (!Number.isInteger(o.score) || o.score < 1 || o.score > CAPS[t.world]) return send(422, { error: 'score' });
      const used = await env.DB.prepare('INSERT OR IGNORE INTO used(nonce,at) VALUES(?,?) RETURNING nonce').bind(t.nonce, now).first(); if (!used) return send(409, { error: 'already counted' });
      const id = await publicId(o.pid), name = cleanName(o.name), D = env.DB, st = [D.prepare('INSERT INTO players(id,name,total,at) VALUES(?,?,0,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,at=excluded.at').bind(id, name, now)];
      if (o.daily === true) st.push(D.prepare('INSERT INTO daily(day,id,score) VALUES(?,?,?) ON CONFLICT(day,id) DO UPDATE SET score=max(score,excluded.score)').bind(day(t.at), id, o.score));
      else st.push(D.prepare('INSERT INTO scores(id,world,score) VALUES(?,?,?) ON CONFLICT(id,world) DO UPDATE SET score=max(score,excluded.score)').bind(id, t.world, o.score), D.prepare('UPDATE players SET total=(SELECT coalesce(sum(score),0) FROM scores WHERE id=?) WHERE id=?').bind(id, id));
      if (now % 50 === 0) st.push(D.prepare('DELETE FROM used WHERE at<?').bind(now - MAX_RUN_MS * 2), D.prepare('DELETE FROM hits WHERE at<?').bind(now - 3600000)); await D.batch(st); return send(200, { ok: true });
    }
    return send(404, { error: 'not found' });
  } catch (e) { return send(e instanceof SyntaxError || ['big', 'shape'].includes(e.message) ? 400 : 500, { error: 'bad request' }); }
}
export default { fetch: (req, env) => handle(req, env) };
