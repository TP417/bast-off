// Boot, state machine and glue. States: load → title ⇄ menus → run ⇄ pause → results.
import { THREE, U, smooth, rng } from './gfx/shared.js';
import { Engine } from './core/engine.js'; import { Input } from './core/input.js'; import { Audio } from './core/audio.js';
import { Save, cleanName, total } from './core/save.js'; import { Boards, today, makeChallenge, parseChallenge } from './core/boards.js';
import { makeSky } from './gfx/nature.js'; import { FX } from './gfx/fx.js'; import { Logo } from './gfx/logo.js';
import { Run } from './play/run.js'; import { makeBot } from './play/bot.js'; import { WORLDS, byId } from './worlds/index.js'; import { rankFor } from './content/facts.js';
import { UI, gradeOf, fmt } from './ui/ui.js'; import { drawPoster } from './ui/poster.js'; import { CONFIG } from '../config.js';

const $ = (i) => document.getElementById(i), wait = (ms) => new Promise(r => setTimeout(r, ms)), frame = () => new Promise(r => { let d = false; const f = () => { if (!d) { d = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 120); });
const MODS = [{ n: 'Tailwind: everything is faster.', speed: 1.16 }, { n: 'Two strands only. Points ×1.5.', hp: 2, pts: 1.5 }, { n: 'Swarm day: bigger waves.', more: 3 }];

class Game {
  constructor() {
    this.save = new Save(); if (matchMedia('(prefers-reduced-motion: reduce)').matches && !this.save.d.runs) this.save.d.set.calm = true;
    this.canvas = $('gl'); this.engine = new Engine(this.canvas); this.sky = makeSky(); this.engine.scene.add(this.sky.mesh, this.engine.camera); this.input = new Input(this.canvas); this.audio = new Audio(); this.fx = new FX(this.engine); this.engine.scene.add(this.fx.group); this.boards = new Boards(this.save); this.ui = new UI(this); this.logo = new Logo(); this.engine.camera.add(this.logo.group);
    this.touch = matchMedia('(pointer: coarse)').matches; document.body.classList.toggle('kb', !this.touch); $('bCentre').hidden = !CONFIG.tilt; this.state = 'load'; this.run = null; this.wipeT = 1; this.wipe = 1; this.shotCv = document.createElement('canvas'); this.rival = parseChallenge(location.hash); this.busy = false; this.applySet();
    this.engine.onTier = () => this.run?.world.setDensity(); this.engine.onResize = (w, h) => { this.logo.layout(w / h); this.run?.cock.resize(w / h); };
  }
  applySet() { const s = this.save.d.set; this.audio.setMuted(s.muted); this.audio.setVol('music', s.music); this.audio.setVol('sfx', s.sfx); this.input.sens = s.sens; this.input.invert = s.invert; const q = s.quality; if (q !== this._q) { this._q = q; this.engine.auto = q === 'auto'; if (q !== 'auto') this.engine.setTier(+q); } }
  async boot() {
    const U1 = this.ui; U1.progress(.1); await Promise.race([Promise.all([document.fonts.load('40px Dela'), document.fonts.load('600 20px Barlow'), document.fonts.load('italic 700 20px Barlow')]), wait(4000)]); U1.progress(.35); await frame(); this.logo.layout(this.engine.w / this.engine.h); await frame(); U1.progress(.6); await this.demo(); U1.progress(1); await frame();
    this.wire(); this.loop = this.loop.bind(this); this.t0 = performance.now(); requestAnimationFrame(this.loop); this.toTitle(true);
    if (this.rival) { $('vs').hidden = false; $('vs').textContent = `${this.rival.name} scored ${fmt(this.rival.score)} in ${byId(this.rival.world).meta.name}. Your turn.`; }
  }
  async demo() { this.clear(); this.input.bot = null; this.run = new Run(this, WORLDS[0], { seed: 7, demo: true, from: .02 }); this.input.bot = makeBot(this); this.run.cock.group.visible = false; await this.warm(); }
  /** Compile and draw once behind the curtain so the first visible frame is smooth. */
  async warm() { this.run.update(.016); if (this.run.demo) this.run.cock.group.visible = false; this.sky.update(this.engine.camera); try { await Promise.race([this.engine.r.compileAsync(this.engine.scene, this.engine.camera), wait(6000)]); } catch { /* compile lazily */ } this.engine.render(); await frame(); }
  clear() { this.run?.dispose(); this.run = null; this.fx.clear(); }
  async curtain(fn) { if (this.busy) return; this.busy = true; this.wipeT = 1; for (let i = 0; i < 80 && this.wipe < .98; i++) await wait(16); this.wipe = 1; this.engine.fx.uWipe.value = 1; await frame(); try { await fn(); } finally { this.wipeT = 0; this.busy = false; } }
  toTitle(first) {
    const go = async () => { if (!first) await this.demo(); this.state = 'title'; this.input.enabled = false; this.ui.hudOn(false); this.ui.show('title'); this.logo.un.uBlow.value = 0; this.logo.un.uIn.value = 0; this.logo.group.visible = true; this.audio.play('title'); const cp = this.save.d.cp; $('bPlay').textContent = this.rival ? 'Accept' : cp ? 'Carry on' : this.save.d.runs ? 'Play' : 'Take off'; };
    return first ? go().then(() => { this.wipeT = 0; }) : this.curtain(go);
  }
  /** Decide what "Play" means: a challenge, a saved checkpoint, or the next unplayed world. */
  play() {
    const d = this.save.d; if (this.rival) { const r = this.rival; return this.begin(r.world, { rival: r }); } if (d.cp) return this.begin(d.cp.w, { from: d.cp.f, score: d.cp.score });
    const w = WORLDS.slice(0, d.open).find(w => !d.best[w.meta.id]) || WORLDS[d.open - 1]; this.begin(w.meta.id);
  }
  async begin(id, o = {}) {
    this.audio.unlock(); this.pending = [id, o]; if (CONFIG.tilt && this.touch && this.save.d.set.control === 'auto' && !this.input.tiltLive && !this.askedTilt) { this.ui.show('ready'); return; }
    this.last = { id, o: { ...o, from: 0, score: 0 } }; const W = byId(id); this.token = null; this.boards.start(id).then(t => { this.token = t; });
    await this.curtain(async () => {
      this.ui.show(null); this.logo.group.visible = false; this.clear(); this.input.bot = this.autoplay ? makeBot(this) : null; const seed = o.daily ? +today() : (id.charCodeAt(0) * 131 + 7);
      this.shotCv.width = 0; this.run = new Run(this, W, { seed, daily: !!o.daily, from: o.from || 0, score: o.score || 0, rival: o.rival || null, assisted: !!this.autoplay }); if (o.daily) this.applyMod(this.run); await this.warm(); this.state = 'run'; this.input.enabled = true; this.input.recentre(); this.audio.play(W.meta.track); this.ui.hudOn(true); this.ui.intro(W.meta, o.daily ? this.mod().n : null); this.audio.fx('go'); this.t0 = performance.now();
    });
  }
  mod() { return MODS[+today() % MODS.length]; }
  applyMod(r) { const m = this.mod(); r.pts = m.pts || 1; if (m.hp) r.hp = m.hp; if (m.speed) r.meta = Object.create(r.meta, { speed: { value: r.meta.speed * m.speed } }); if (m.more) { const s = r.spawn.bind(r); r.spawn = (a, b, c, n, e) => s(a, b, c, n + m.more, e); } if (m.pts) { const a = r.add.bind(r); r.add = (p, x = 1) => a(p, x * m.pts); } }
  daily() { const i = Math.floor(Date.UTC(+today().slice(0, 4), +today().slice(4, 6) - 1, +today().slice(6)) / 864e5) % WORLDS.length; this.begin(WORLDS[i].meta.id, { daily: true }); }
  pause(on) { if (on && this.state === 'run' && !this.busy && ['play', 'intro'].includes(this.run?.phase)) { this.state = 'pause'; this.input.enabled = false; this.audio.suspend(true); this.ui.show('pause'); } else if (!on && this.state === 'pause') { this.state = 'run'; this.input.enabled = true; this.input.recentre(); this.audio.suspend(false); this.ui.show(null); this.t0 = performance.now(); } }
  onEnd(run, won) {
    if (run !== this.run || run.demo) return; const d = this.save.d, id = run.meta.id, i = WORLDS.findIndex(w => w.meta.id === id), prev = d.best[id] || 0, s = run.score = Math.floor(run.score); let best = false;
    if (!run.assisted) { d.runs++; if (run.daily) { const t = today(); if (d.daily.d !== t) d.daily = { d: t, s: 0, n: 0 }; d.daily.n++; best = s > d.daily.s; if (best) d.daily.s = s; } else { best = s > prev; if (best) d.best[id] = s; if (won) { d.open = Math.max(d.open, Math.min(6, i + 2)); d.cp = null; } } this.save.put(); }
    this.results(run, won, best, i); 
  }
  async results(run, won, best, i) {
    const d = this.save.d, m = run.meta, s = run.score, gr = gradeOf(s, m.par); this.state = 'results'; this.input.enabled = false; this.wipeT = 1; await wait(700); this.ui.hudOn(false); this.audio.play('title'); this.audio.intensity = .3; this.audio.bed(0, '', false); this.ui.show('res'); this.wipeT = 0;
    $('rW').textContent = (run.daily ? 'Today’s run: ' : '') + m.name + (won ? '' : ', cut short'); $('rG').textContent = (best ? 'New best. ' : '') + gr; const li = (a, b) => { const e = document.createElement('li'); e.append(Object.assign(document.createElement('span'), { textContent: a }), Object.assign(document.createElement('b'), { textContent: b })); return e; };
    $('rB').replaceChildren(li('Plastic popped', run.kills), li('Longest chain', run.maxChain), li('Strands left', Math.max(0, run.hp)), ...(run.asked ? [li('Right turns', `${run.right} of ${run.asked}`)] : []), li('Field notes', run.found.length));
    const nx = WORLDS[i + 1]; $('bNext').textContent = !won && run.cp > 0 && !run.daily ? 'Back to checkpoint' : won && nx && !run.daily ? 'Next: ' + nx.meta.name : 'Choose a world'; this.next = () => (!won && run.cp > 0 && !run.daily ? this.begin(m.id, { from: run.cp, score: run.cpScore || 0, rival: run.rival }) : won && nx && !run.daily ? this.begin(nx.meta.id) : this.go('map'));
    const tot = total(d), R = rankFor(tot); $('rF').textContent = R.next ? `You are a ${R.name}. ${fmt(R.next.need)} more points for ${R.next.name}.` : `You are a ${R.name}.`; $('rM').textContent = ''; $('rR').textContent = run.rival ? (s > run.rival.score ? `You beat ${run.rival.name} by ${fmt(s - run.rival.score)}.` : `${fmt(run.rival.score - s)} short of ${run.rival.name}.`) : '';
    if (run.rival && s > run.rival.score) { this.rival = null; $('vs').hidden = true; }
    drawPoster($('post'), { frame: this.shotCv, name: d.name || 'Pilot', score: s, world: m.name, grade: gr, line: R.name }); const t0 = performance.now(), c = () => { const k = Math.min(1, (performance.now() - t0) / 1100); $('rS').textContent = fmt(s * (1 - Math.pow(1 - k, 4))); if (k < 1) requestAnimationFrame(c); }; c(); this.lastScore = { id: m.id, s };
    if (!run.assisted && this.boards.kind === 'live') { const tk = this.token; const ok = await this.boards.submit({ world: m.id, score: s, daily: run.daily, token: tk }); try { const rows = await this.boards.top(run.daily ? 'daily' : m.id), n = rows.findIndex(r => r.me); if (n >= 0 && this.state === 'results') $('rR').textContent = ($('rR').textContent + ` You’re #${n + 1} of ${rows.length}${rows.length === 100 ? '+' : ''}` + (n > 0 ? `, ${fmt(rows[n - 1].score - rows[n].score + 1)} behind ${rows[n - 1].name}.` : '. Top of the stack.')).trim(); else if (!ok) $('rM').textContent = 'Score saved on this device. Shared ranks need a signed-in player with permission to post.'; } catch { if (!ok) $('rM').textContent = 'Score saved on this device. The shared ranks can’t be reached.'; } }
  }
  async share() {
    if (!this.lastScore) return; const { id, s } = this.lastScore, base = CONFIG.shareUrl || location.href.split('#')[0], url = `${base}#${makeChallenge(this.save.d.name || 'Pilot', id, s)}`, text = `I scored ${fmt(s)} in ${byId(id).meta.name} on BAST OFF. Beat that.`; const msg = (t) => { $('rM').textContent = t; };
    const blob = await new Promise(r => $('post').toBlob(r, 'image/png')); try { const f = new File([blob], 'bast-off.png', { type: 'image/png' }); if (this.touch && navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], text, url }); return; } if (this.touch && navigator.share) { await navigator.share({ text, url }); return; } } catch (e) { if (e?.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(`${text} ${url}`); msg('Challenge link copied. Paste it to someone competitive.'); } catch { msg(url); }
  }
  go(id) { if (id === 'title') { this.pending = null; if (this.state === 'title') this.ui.show('title'); else this.toTitle(); } else this.ui.show(id); }
  wire() {
    const o = this.ui.on, I = this.input; o.go = (i) => this.go(i); o.play = (id) => this.begin(id); o.set = () => this.applySet(); o.find = (f) => { const d = this.save.d; if (!d.finds.includes(f.id) && !this.run?.assisted) { d.finds.push(f.id); this.save.put(); } }; o.cp = (f) => { const r = this.run; r.cpScore = Math.floor(r.score); if (!r.assisted) { this.save.d.cp = { w: r.meta.id, f, score: r.cpScore, t: Math.floor(r.time) }; this.save.put(); } };
    $('name').addEventListener('input', () => { this.save.d.name = cleanName($('name').value); this.save.put(); }); $('name').addEventListener('blur', () => { $('name').value = this.save.d.name; }); $('go').addEventListener('submit', e => { e.preventDefault(); $('name').blur(); this.blow = true; this.play(); }); $('bDaily').onclick = () => { this.blow = true; this.daily(); };
    $('bTilt').onclick = async () => { const p = I.enableTilt(); this.audio.unlock(); $('rdMsg').textContent = 'Waking the gyroscope…'; const r = await p; this.askedTilt = true; if (r !== 'live') { $('rdMsg').textContent = r === 'denied' ? 'Motion was blocked, so drag on the left to steer.' : 'No motion sensor here, so drag on the left to steer.'; await wait(1700); } this.begin(...this.pending); }; $('bDrag').onclick = () => { this.askedTilt = true; this.input.disableTilt(); this.begin(...this.pending); };
    $('bPause').onclick = () => this.pause(true); $('bResume').onclick = () => this.pause(false); $('bRestart').onclick = () => { this.audio.suspend(false); this.begin(this.last.id, this.last.o); }; $('bCentre').onclick = () => { I.recentre(); this.pause(false); }; $('bQuit').onclick = () => { this.audio.suspend(false); this.toTitle(); }; $('bNext').onclick = () => this.next?.(); $('bAgain').onclick = () => this.begin(this.last.id, this.last.o); $('bShare').onclick = () => this.share();
    const ob = $('bOver'); ob.addEventListener('pointerdown', e => { e.stopPropagation(); if (I.enabled) I.boost = true; }); I.onPause = () => this.pause(this.state === 'run'); I.onMute = () => { this.save.d.set.muted = !this.save.d.set.muted; this.save.put(); this.applySet(); this.ui.opts(); };
    I.onAny = (e) => { this.audio.unlock(); if (e.key === 'Escape' && this.state === 'pause') this.pause(false); }; addEventListener('pointerdown', () => this.audio.unlock(), { capture: true }); document.addEventListener('visibilitychange', () => { if (document.hidden) { this.pause(true); this.audio.suspend(true); } else if (this.state !== 'pause') this.audio.suspend(false); });
    this.boards.onSync = () => { if (document.activeElement !== $('name')) $('name').value = this.save.d.name; this.ui.opts(); }; if (this.boards.synced) this.boards.onSync(); addEventListener('hashchange', () => { const r = parseChallenge(location.hash); if (r) { this.rival = r; if (this.state === 'title') { $('vs').hidden = false; $('vs').textContent = `${r.name} scored ${fmt(r.score)} in ${byId(r.world).meta.name}. Your turn.`; $('bPlay').textContent = 'Accept'; } } });
  }
  /** Advance the simulation without drawing (tests and screenshots use this directly). */
  step(dt) { if (this.run && (this.state === 'run' || this.state === 'title' || this.run.phase === 'outro')) { this.run.update(dt); if (this.run?.demo) this.run.cock.group.visible = false; } }
  draw(dt) {
    const w = this.wipe, k = Math.min(1, dt * 2.2); this.wipe = this.wipeT > w ? Math.min(1, w + k) : Math.max(0, w - k); this.engine.fx.uWipe.value = smooth(0, 1, this.wipe); const L = this.logo.un; if (this.logo.group.visible) { L.uIn.value = Math.min(1, L.uIn.value + dt * .55); if (this.blow) { L.uBlow.value += dt * 1.5; if (L.uBlow.value > 1.1) this.blow = false; } } this.logo.group.rotation.set(Math.sin(U.uTime.value * .4) * .05, Math.sin(U.uTime.value * .31) * .09, 0); const covered = this.state === 'title' && this.ui.cur !== 'title'; this.logo.group.visible = this.logo.group.visible && !!this.run?.demo; this.engine.fx.uFade.value = covered ? .4 : 0;
    this.engine.overlay.visible = this.state === 'run'; this.sky.update(this.engine.camera); this.engine.render(); if (this.wantShot || (this.state === 'run' && this.run?.phase === 'play' && !this.shotCv.width && this.run.f > .1)) { this.wantShot = false; const c = this.shotCv, h = Math.min(900, this.engine.H); c.height = h; c.width = Math.round(h * this.engine.W / this.engine.H); c.getContext('2d').drawImage(this.canvas, 0, 0, c.width, c.height); }
  }
  loop(t) {
    requestAnimationFrame(this.loop); const ms = Math.max(1, t - this.t0); this.t0 = t; if (this.manual || this.state === 'pause' || this.engine.lost || (this.busy && this.wipe >= 1)) return; if (this.state === 'results') { this.audio.pulse(); this.draw(Math.min(.05, ms / 1000)); return; } this.step(ms / 1000); this.draw(Math.min(.05, ms / 1000)); if (!this.busy) this.engine.adapt(ms);
  }
}
const fail = (m) => { document.body.innerHTML = ''; const p = document.createElement('p'); p.style.cssText = 'padding:12vh 8vw;font-size:24px;max-width:700px'; p.textContent = m; document.body.append(p); };
let game; try { game = new Game(); game.boot().catch(e => { console.error(e); fail('Something snapped while loading. Refresh to try again.'); }); } catch (e) { console.error(e); fail('BAST OFF needs WebGL 2. Try a current version of Chrome, Edge or Safari, with hardware acceleration on.'); }
// Dev hook, only with ?dev in the address. Autoplayed runs are flagged and never reach the ranks.
if (new URLSearchParams(location.search).has('dev')) window.__game = game;
void THREE; void rng;
