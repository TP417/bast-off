// All DOM. The game pushes state in; user intent comes out through `on`.
import { CONFIG } from '../../config.js';
import { U, clamp } from '../gfx/shared.js';
import { FINDS, rankFor } from '../content/facts.js';
import { WORLDS, byId } from '../worlds/index.js';
import { total } from '../core/save.js';
import { today } from '../core/boards.js';
import { multOf } from '../play/run.js';
const $ = (i) => document.getElementById(i), fmt = (n) => Math.floor(n).toLocaleString('en');
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
export const GRADES = [[1.15, 'Living legend'], [.85, 'Gold thread'], [.6, 'Fine cloth'], [.35, 'Good rope'], [0, 'Rough sack']];
export const gradeOf = (s, par) => GRADES.find(g => s / par >= g[0])[1];

export class UI {
  constructor(game) {
    this.g = game; this.on = {}; this.cur = 'load'; this.last = {}; this.muteFacts = false; $('name').value = game.save.d.name;
    document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { this.g.audio.unlock(); this.g.audio.fx('ui'); this.from = b.dataset.from || null; this.on.go?.(b.dataset.go); }));
    $('setBack').onclick = () => this.on.go(this.from || 'title');
    const rope = $('rope'); for (let i = 0; i < 5; i++) { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); let d = ''; for (let x = 0; x <= 150; x += 5) d += (x ? 'L' : 'M') + x + ' ' + (17 + Math.sin(x * .085 + i * 1.257) * 10).toFixed(1); p.setAttribute('d', d); rope.append(p); }
    this.opts(); this.tab = 'total';
  }
  show(id) { for (const s of document.querySelectorAll('.scr')) s.hidden = s.id !== id; this.cur = id; const m = { map: 'cards', board: 'rows' }; if (id === 'map') this.map(); if (id === 'board') this.board(); if (id === 'notes') this.notes(); void m; if (id) $(id)?.scrollTo?.(0, 0); }
  hudOn(v) { $('hud').hidden = !v; $('hud').classList.toggle('out', v); $('hud').classList.toggle('ink', v && this.g.run?.meta.id === 'loom'); if (v) { this.last = {}; for (const i of ['q', 'boss', 'find', 'cap', 'rival']) $(i).hidden = true; $('pops').replaceChildren(); $('call').className = 'call'; } if (!v) $('card').hidden = true; }
  progress(k) { $('bar').style.width = k * 100 + '%'; }
  set(id, prop, v) { const k = id + prop; if (this.last[k] === v) return false; this.last[k] = v; const e = $(id); if (prop === 'text') e.textContent = v; else if (prop.startsWith('--')) e.style.setProperty(prop, v); else e.style[prop] = v; return true; }
  hud(r) {
    if (r.demo || $('hud').hidden) return; this.set('score', 'text', fmt(r.scoreShown)); const m = multOf(r.chain); if (this.set('mult', 'text', '×' + m) && m > 1) { const e = $('mult'); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } this.set('chain', 'width', Math.round(clamp(r.chainT / 3.6, 0, 1) * 25) * 4 + '%'); this.set('prog', 'width', (clamp(r.f, 0, 1) * 100).toFixed(1) + '%');
    if (this.last.hp !== r.hp) { this.last.hp = r.hp; [...$('rope').children].forEach((p, i) => p.classList.toggle('cut', i >= r.hp)); }
    const full = r.meter >= 1 && r.over <= 0; if (this.last.full !== full) { this.last.full = full; $('bOver').classList.toggle('full', full); } this.set('ovR', 'strokeDasharray', Math.round(r.meter * 100) + ' 100');
    if (r.rival) { $('rival').hidden = false; const d = r.rival.score - r.score; this.set('rival', 'text', d > 0 ? `${fmt(Math.ceil(d / 100) * 100)} behind ${r.rival.name}` : `Ahead of ${r.rival.name}`); }
    const s = this.g.input.stick, st = $('stick'); if (s) { st.style.display = 'block'; st.style.left = s.x + 'px'; st.style.top = s.y + 'px'; st.firstChild.style.transform = `translate(${s.dx * 40}px,${s.dy * 40}px)`; } else if (st.style.display !== 'none') st.style.display = 'none';
  }
  intro(m, extra) { const c = $('card'); c.hidden = false; const [h, k, b] = c.children;  h.textContent = m.name; k.textContent = extra || m.kick; b.textContent = m.brief; const kh = this.g.save.d.runs < 3; $('keys').hidden = !kh; if (kh) $('keys').textContent = !this.g.touch ? 'Arrows steer. Hold Space to lock on, let go to lash. Shift boosts.' : (this.g.input.tiltLive ? 'Tilt to steer.' : 'Drag on the left to steer.') + ' Hold to lock on, let go to lash.'; for (const e of c.children) { e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; } }
  go() { $('card').hidden = true; $('hud').classList.remove('out'); }
  call(t) { const e = $('call'); e.textContent = t; e.style.fontSize = t.length > 14 ? `min(${(120 / t.length).toFixed(1)}vw,70px)` : ''; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  full() { this.call(this.g.touch ? 'TAP BOOST' : 'SHIFT TO BOOST'); } over() { this.call('BAST OFF'); }
  checkpoint(c) { this.call('CHECKPOINT'); this.on.cp?.(c); }
  hurt() { $('rope').animate?.([{ transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'none' }], { duration: 220 }); }
  locks() { } shot() { this.g.wantShot = true; }
  pts(w, v, n) { const p = this.g.run?.ndc(w); if (!p || $('hud').hidden || $('pops').childElementCount > 3) return; const s = el('span', '', '+' + fmt(v) + (n > 1 ? ' ×' + n : '')); s.style.left = clamp((p.x * .5 + .5) * 100, 5, 85) + '%'; s.style.top = clamp((-p.y * .5 + .5) * 100 + ((this.pi = (this.pi || 0) + 1) % 4 - 1.5) * 5, 12, 80) + '%'; $('pops').append(s); setTimeout(() => s.remove(), 800); }
  hold(id, ms) { clearTimeout(this['t' + id]); this['t' + id] = setTimeout(() => { $(id).hidden = true; }, ms); }
  fork(q) { if (this.g.run?.demo) return; const e = $('q'); e.className = 'q'; e.textContent = q.q; e.hidden = false; this.hold('q', 9000); }
  answer(q, ok) { if (this.g.run?.demo) return; const e = $('q'); e.className = 'q ' + (ok ? 'ok' : 'no'); e.textContent = ok ? 'Yes!' : 'Nope.'; e.append(el('small', '', q.why)); e.hidden = false; this.hold('q', 2800); }
  find(f) { if (this.g.run?.demo) return; const e = $('find'); e.hidden = true; void e.offsetWidth; e.firstElementChild.textContent = f.big; e.lastElementChild.textContent = f.t; e.hidden = false; this.hold('find', 5200); this.on.find?.(f); }
  caption(c) { const e = $('cap'); e.hidden = true; void e.offsetWidth; e.firstElementChild.textContent = c.big; e.lastElementChild.textContent = c.t; e.hidden = false; this.hold('cap', 5000); }
  boss(n, hp) { if (this.g.run?.demo) return; const e = $('boss'); e.hidden = !n; if (n) { e.firstElementChild.textContent = n; e.lastElementChild.firstElementChild.style.width = hp * 100 + '%'; } }
  outro() { $('q').hidden = true; $('hud').classList.add('out'); this.call('CLEAR'); }
  // ---- screens
  map() {
    const d = this.g.save.d, R = rankFor(total(d)), b = $('cards'); $('rank').textContent = `${R.name}, ${fmt(total(d))} points` + (R.next ? `. ${fmt(R.next.need)} to ${R.next.name}.` : ''); b.replaceChildren();
    WORLDS.forEach((w, i) => { const m = w.meta, open = i < d.open, c = el('button', 'pk'); c.disabled = !open; c.type = 'button'; const im = el('img'); im.src = `img/${m.id}.jpg`; im.alt = ''; im.loading = 'lazy'; const t = el('div'); t.append(el('b', '', m.name)); if (open && d.best[m.id]) t.append(el('span', 'sc', fmt(d.best[m.id])), el('span', '', gradeOf(d.best[m.id], m.par))); else t.append(el('span', '', open ? 'Not flown yet' : `Finish ${WORLDS[i - 1].meta.name} to open`)); c.append(im, t); c.onclick = () => this.on.play?.(m.id); b.append(c); });
  }
  async board(tab = this.tab) {
    this.tab = tab; const T = $('tabs'), names = [['total', 'All worlds'], ['daily', 'Today'], ...WORLDS.map(w => [w.meta.id, w.meta.name])]; T.replaceChildren(...names.map(([k, n]) => { const b = el('button', '', n); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', k === tab); b.onclick = () => this.board(k); return b; }));
    const O = $('rows'), M = $('bM'); O.replaceChildren(); M.textContent = 'Fetching ranks…'; let rows; try { rows = await this.g.boards.top(tab); } catch { if (this.tab === tab) M.textContent = 'Can’t reach the ranks right now. Your scores are safe on this device.'; return; } if (this.tab !== tab) return;
    const live = this.g.boards.kind === 'live'; M.textContent = rows.length ? (live ? (tab === 'daily' ? 'Resets at midnight UTC.' : '') : 'Shared ranks aren’t connected here, so this is just you. Challenge links still work.') : 'Nobody yet. First place is free.';
    rows.forEach((r, i) => { const li = el('li', r.me ? 'me' : ''); li.append(el('b', '', i + 1), el('span', '', r.name + (r.me && r.name !== 'You' ? ' (you)' : '')), el('b', '', fmt(r.score))); O.append(li); });
  }
  notes() {
    const d = this.g.save.d, n = FINDS.filter(f => d.finds.includes(f.id)).length; $('nC').textContent = `${n} of ${FINDS.length} found. Fly through the gold capsules.`; const cs = { field: '#f3b04a', ret: '#7fd4cf', mill: '#e98a4c', loom: '#f7ead0', city: '#f2a596', ocean: '#8fcfb6' };
    $('ngrid').replaceChildren(...FINDS.map(f => { const has = d.finds.includes(f.id), c = el('article', 'nt' + (has ? '' : ' no')); if (has) { c.style.setProperty('--c', cs[f.w]); c.append(el('b', '', f.big), el('p', '', f.t)); const a = el('a', '', f.src[0]); a.href = f.src[1]; a.target = '_blank'; a.rel = 'noopener noreferrer'; c.append(a); } else c.append(el('b', '', '?'), el('p', '', 'Hidden in ' + byId(f.w).meta.name)); return c; }));
  }
  opts() {
    const s = this.g.save.d.set, box = $('opts'), ch = () => { this.g.save.put(); this.on.set?.(); }; const row = (n, i) => { const l = el('label'); l.append(el('span', '', n), i); box.append(l); }; box.replaceChildren();
    const rg = (k, n, a, b) => { const i = el('input'); i.type = 'range'; i.min = a; i.max = b; i.step = .05; i.value = s[k]; i.id = 'o-' + k; i.oninput = () => { s[k] = +i.value; ch(); }; row(n, i); }; const cb = (k, n) => { const i = el('input'); i.type = 'checkbox'; i.checked = s[k]; i.id = 'o-' + k; i.onchange = () => { s[k] = i.checked; ch(); }; row(n, i); }; const sel = (k, n, o) => { const i = el('select'); i.id = 'o-' + k; for (const [v, t] of o) { const q = el('option', '', t); q.value = v; i.append(q); } i.value = s[k]; i.onchange = () => { s[k] = i.value; ch(); }; row(n, i); };
    rg('music', 'Music', 0, 1); rg('sfx', 'Sound effects', 0, 1); cb('muted', 'Mute everything'); if (CONFIG.tilt) rg('sens', 'Tilt sensitivity', .5, 2); cb('invert', 'Invert up and down'); if (CONFIG.tilt) sel('control', 'Phone steering', [['auto', 'Tilt'], ['drag', 'Drag']]); sel('quality', 'Picture quality', [['auto', 'Automatic'], ['0', 'Fast'], ['1', 'Balanced'], ['2', 'Best']]); cb('calm', 'Calm mode (less motion and flashing)');
  }
}
export { fmt, today, U };
