// Local save, with an optional cloud mirror when the host provides one.
const KEY = 'bastoff.v1';
export const cleanName = (s) => String(s ?? '').normalize('NFKC').replace(/[^\p{L}\p{N} _.\-']/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);
const num = (v, max = 5e7) => (Number.isFinite(+v) && +v > 0 ? Math.min(Math.floor(+v), max) : 0);
const IDS = ['field', 'ret', 'mill', 'loom', 'city', 'ocean'];
export const blank = () => ({ v: 1, name: '', pid: '', best: {}, open: 1, finds: [], daily: { d: '', s: 0, n: 0 }, runs: 0, cp: null, set: { music: .8, sfx: .9, muted: false, sens: 1, invert: false, control: 'auto', quality: 'auto', calm: false } });
/** Never trust stored JSON: rebuild it field by field. */
export function sanitise(o) {
  const b = blank(); if (!o || typeof o !== 'object') return b;
  b.name = cleanName(o.name); b.pid = /^[a-z0-9]{16,40}$/.test(o.pid) ? o.pid : '';
  for (const k of IDS) if (o.best?.[k]) b.best[k] = num(o.best[k]);
  b.open = Math.min(6, Math.max(1, num(o.open))); b.finds = Array.isArray(o.finds) ? [...new Set(o.finds.filter(x => typeof x === 'string' && /^[a-z0-9]{2,16}$/.test(x)))].slice(0, 64) : [];
  if (/^\d{8}$/.test(o.daily?.d)) b.daily = { d: o.daily.d, s: num(o.daily.s), n: num(o.daily.n) }; b.runs = num(o.runs);
  if (o.cp && IDS.includes(o.cp.w)) b.cp = { w: o.cp.w, f: Math.min(.9, Math.max(0, +o.cp.f || 0)), score: num(o.cp.score), t: num(o.cp.t, 9999) };
  const s = o.set || {}; for (const k of ['music', 'sfx']) if (Number.isFinite(s[k])) b.set[k] = Math.min(1, Math.max(0, s[k])); if (Number.isFinite(s.sens)) b.set.sens = Math.min(2, Math.max(.5, s.sens));
  for (const k of ['muted', 'invert', 'calm']) b.set[k] = !!s[k]; if (['auto', 'drag'].includes(s.control)) b.set.control = s.control; if (['auto', '0', '1', '2'].includes(s.quality)) b.set.quality = s.quality;
  return b;
}
export const total = (d) => IDS.reduce((a, k) => a + (d.best[k] || 0), 0);
/** Merge two saves, always keeping progress. */
export function merge(a, b) {
  const o = sanitise(a), p = sanitise(b); for (const k of IDS) o.best[k] = Math.max(o.best[k] || 0, p.best[k] || 0) || undefined;
  o.open = Math.max(o.open, p.open); o.finds = [...new Set([...o.finds, ...p.finds])]; o.name ||= p.name; o.runs = Math.max(o.runs, p.runs);
  if (p.daily.d > o.daily.d || (p.daily.d === o.daily.d && p.daily.s > o.daily.s)) o.daily = p.daily; return o;
}
export class Save {
  constructor() { let raw = null; try { raw = JSON.parse(localStorage.getItem(KEY)); } catch { /* private mode */ } this.d = sanitise(raw); if (!this.d.pid) { const a = new Uint8Array(12); crypto.getRandomValues(a); this.d.pid = [...a].map(x => x.toString(16).padStart(2, '0')).join(''); this.put(); } this.cloud = null; }
  put() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); this.ok = true; } catch { this.ok = false; } if (this.cloud) { clearTimeout(this._t); this._t = setTimeout(() => this.cloud(this.d), 1500); } }
}
