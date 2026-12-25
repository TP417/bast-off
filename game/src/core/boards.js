// Leaderboards behind one interface. Backends: Claude artifact db, your own HTTP API (server/worker.js), or none.
import { cleanName, merge, total } from './save.js';
import { CONFIG } from '../../config.js';
export const today = (d = new Date()) => d.toISOString().slice(0, 10).replace(/-/g, ''); // UTC so everyone shares one daily
const withTimeout = (p, ms = 9000) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('timeout')), ms))]);
const row = (n, s, me) => ({ name: cleanName(n) || 'Unknown', score: Math.max(0, Math.floor(+s || 0)), me: !!me });

class ArtifactBoards {
  constructor(db, uid) { this.db = db; this.uid = uid; this.kind = 'live'; }
  field(b) { return b === 'total' ? 't' : b === 'daily' ? 'ds' : 'w_' + b; }
  async top(board) {
    const f = this.field(board); let q = this.db.collection('scores'); if (board === 'daily') q = q.where('dd', '==', today());
    let s; try { s = await withTimeout(q.orderBy(f, 'desc').limit(100).get()); } catch (e) { if (board !== 'daily') throw e; s = await withTimeout(q.limit(100).get()); } // some stores won't filter and sort at once
    return s.docs.map(d => { const v = d.data() || {}; return row(v.n, v[f], d.id === this.uid); }).filter(r => r.score > 0).sort((a, b) => b.score - a.score);
  }
  async submit(d) {
    const doc = { n: cleanName(d.name) || 'Pilot', t: total(d), dd: d.daily.d, ds: d.daily.s, at: Date.now() }; for (const k in d.best) if (d.best[k]) doc['w_' + k] = d.best[k];
    await withTimeout(this.db.doc('scores/' + this.uid).set(doc)); return true;
  }
}
class HttpBoards {
  constructor(url) { this.url = url.replace(/\/$/, ''); this.kind = 'live'; }
  async top(board, d) { const r = await withTimeout(fetch(`${this.url}/top?board=${encodeURIComponent(board)}&day=${today()}&me=${encodeURIComponent(await pub(d.pid))}`)); if (!r.ok) throw new Error('http ' + r.status); const j = await r.json(); return (Array.isArray(j.rows) ? j.rows : []).slice(0, 100).map(x => row(x.n, x.s, x.me)); }
  async start(world) { try { const r = await withTimeout(fetch(this.url + '/start', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ world }) }), 5000); return r.ok ? (await r.json()).token : null; } catch { return null; } }
  async submit(d, last) { if (!last?.token) return false; const r = await withTimeout(fetch(this.url + '/score', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pid: d.pid, name: cleanName(d.name) || 'Pilot', world: last.world, score: last.score, daily: !!last.daily, token: last.token }) })); return r.ok; }
}
const pub = async (pid) => { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pid)); return [...new Uint8Array(h)].slice(0, 10).map(x => x.toString(16).padStart(2, '0')).join(''); };
class LocalBoards { constructor() { this.kind = 'local'; } async top(b, d) { const s = b === 'total' ? total(d) : b === 'daily' ? (d.daily.d === today() ? d.daily.s : 0) : d.best[b] || 0; return s ? [row(d.name || 'You', s, true)] : []; } async submit() { return false; } }

export class Boards {
  constructor(save) { this.save = save; this.impl = new LocalBoards(); this.ready = this.init(); }
  async init() {
    if (CONFIG.api) { this.impl = new HttpBoards(CONFIG.api); return; }
    if (!window.claude?.use) return;
    try {
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); const uid = await user?.id?.(); if (!db || !uid) return;
      this.impl = new ArtifactBoards(db, uid); this.canWrite = (await user.can?.('data.write')) ?? true;
      const ref = db.collection('data/users/' + uid).doc('save'); const s = await withTimeout(ref.get()); if (!s.exists && s.metadata?.fromCache) return; // not a real answer, so never overwrite the cloud copy
      if (s.exists) { const m = merge(this.save.d, s.data()); Object.assign(this.save.d, m); this.save.put(); this.synced = true; this.onSync?.(); }
      let busy = false; this.save.cloud = async (d) => { if (busy) return; busy = true; try { await ref.set(JSON.parse(JSON.stringify(d))); } catch { /* viewer without write access */ } busy = false; };
    } catch { /* stay local */ }
  }
  get kind() { return this.impl.kind; }
  async top(b) { await Promise.race([this.ready, new Promise(r => setTimeout(r, 6000))]); return this.impl.top(b, this.save.d); }
  start(world) { return this.impl.start ? this.impl.start(world) : Promise.resolve(null); }
  async submit(last) { try { return await this.impl.submit(this.save.d, last); } catch { return false; } }
}

/** Challenge links need no server: #vs-NAME-world-score */
export const makeChallenge = (name, world, score) => `vs-${(cleanName(name).normalize('NFKD').replace(/[^A-Za-z0-9]/g, '') || 'Pilot').slice(0, 14)}-${world}-${Math.floor(score)}`;
export function parseChallenge(hash) { const m = /^#?vs-([A-Za-z0-9]{1,14})-(field|ret|mill|loom|city|ocean)-(\d{1,8})$/.exec(hash || ''); return m ? { name: m[1], world: m[2], score: +m[3] } : null; }
