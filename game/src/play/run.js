// One playthrough of one world: movement, weapons, waves, scoring, checkpoints and camera.
// Everything lives in "rail space" (s = metres along the path, x/y = offsets); the world maps that to 3D.
import { THREE, U, clamp, lerp, smooth, damp, rng, trs, M } from '../gfx/shared.js';
import { Cockpit, textPanel } from '../gfx/fx.js';
import { Entities, TYPES } from './entities.js';
import { FINDS, FORKS } from '../content/facts.js';

const V = () => new THREE.Vector3(), _a = V(), _b = V(), _c = V(), _m = M(), _up = V(), _q0 = new THREE.Quaternion(), _mm = M();
export const multOf = (chain) => Math.min(8, 1 + Math.floor(chain / 6));
export const CP = [0, .34, .67];

export class Run {
  /** @param game {engine,audio,input,ui,fx,save} */
  constructor(game, WorldClass, { seed = 1, daily = false, from = 0, score = 0, rival = null, assisted = false, demo = false } = {}) {
    Object.assign(this, { game, daily, rival, assisted, demo, seed }); this.meta = WorldClass.meta; this.R = rng(seed); this.fxR = Math.random;
    this.L = this.meta.length; this.s = from * this.L; this.from = from; this.x = 0; this.y = this.meta.y0 ?? 6; this.vx = this.vy = 0; this.speed = this.meta.speed; this.ix = this.iy = 0; this.ax = 0; this.time = 0;
    this.hp = 5; this.meter = 0; this.over = 0; this.chain = 0; this.chainT = 0; this.score = score; this.inv = 2; this.shake = 0; this.kick = 0; this.ts = 1; this.slow = 0; this.kills = 0; this.maxChain = 0; this.found = []; this.right = 0; this.asked = 0; this.dist0 = 0;
    this.enemies = []; this.shots = []; this.bolts = []; this.seeds = []; this.caps = []; this.rings = []; this.forks = []; this.obs = []; this.panels = []; this.lashes = []; this.locks = []; this.events = [];
    this.fireT = 0; this.shotN = 0; this.lockT = 0; this.held = false; this.phase = 'intro'; this.pt = 0; this.cp = from; this.clock = 0; this.detour = 0; this.boss = null; this.bossDone = false; this.roll = 0; this.air = false; this.scoreShown = score;
    this.group = new THREE.Group(); this.ent = new Entities(); this.group.add(this.ent.group);
    this.world = new WorldClass(this); this.world.build(); this.group.add(this.world.group);
    this.cock = new Cockpit(this.meta.vehicle === 'drive' ? 'drive' : 'glider', this.meta.hull); game.engine.camera.add(this.cock.group); this.cock.resize(game.engine.camera.aspect);
    game.engine.scene.add(this.group, game.engine.camera); if (this.meta.mode !== 'fly') this.y = this.meta.y0 ?? 1.6;
    this.world.script(); this.events.sort((a, b) => a.s - b.s); const s0 = this.s; this.events = this.events.filter(e => e.s >= s0 - (e.lead || 0) + 10 || e.keep); this.camInit = false;
  }
  // ---------------------------------------------------------------- authoring helpers (used by worlds)
  at(s, x, y, out = _a) { return this.world.at(s, x, y, out); }
  on(s, fn, lead = 210) { this.events.push({ s: s - lead, fn, lead }); }
  /** f = 0..1 of the world length. */
  wave(f, type, pat = 'v', n = 5, o = {}) { const s = f * this.L; this.on(s, () => this.spawn(s, type, pat, n, o), o.lead ?? 210); }
  spawn(s, type, pat, n, o = {}) {
    const R = this.R, B = this.meta.bounds, cx = o.x ?? lerp(B[0], B[1], .25 + R() * .5), cy = o.y ?? lerp(B[2], B[3], .35 + R() * .4), T = TYPES[type], sp = o.gap ?? 4.2;
    for (let i = 0; i < n; i++) {
      const k = n > 1 ? i / (n - 1) - .5 : 0; let x = cx, y = cy, ds = 0;
      switch (pat) {
        case 'v': x = cx + k * n * sp * .8; y = cy + Math.abs(k) * 2; ds = Math.abs(k) * n * 3; break; case 'line': x = cx + k * n * sp; break; case 'col': y = cy + k * n * sp * .7; break;
        case 'ring': { const a = i / n * 6.283; x = cx + Math.cos(a) * sp * 1.5; y = cy + Math.sin(a) * sp * 1.1; break; } case 'snake': x = cx + Math.sin(i * .8) * sp * 1.4; y = cy + Math.cos(i * .6) * 1.6; ds = i * 9; break;
        case 'scatter': x = lerp(B[0], B[1], R()); y = lerp(B[2], B[3], .15 + R() * .7); ds = R() * n * 9; break; case 'wall': x = lerp(B[0], B[1], (i + .5) / n); ds = (i % 2) * 6; break;
      }
      const g = o.ground ? T.r * .9 : null;
      this.enemies.push({ k: type, s: s + ds, s0: s + ds, x, y: g ?? clamp(y, B[2] - 1, B[3] + 3), x0: x, y0: g ?? y, r: T.r * (o.size || 1), size: T.size * (o.size || 1), hp: Math.ceil(T.hp * (o.hp || 1)), val: T.val, t: -i * (o.stagger ?? .16), ph: R(), b: o.b || 'float', fire: o.fire || 0, ft: 1 + R() * 1.6, flash: 0, amp: o.amp ?? 2.5, hold: o.hold ?? 5, lead: o.lead2 ?? 62 + ds, ground: !!o.ground, w: V(), locked: 0 });
    }
  }
  seedsAt(f, pat = 'sine', n = 12, o = {}) {
    const s0 = f * this.L, B = this.meta.bounds, R = this.R, cx = o.x ?? lerp(B[0], B[1], .3 + R() * .4), cy = o.y ?? (this.meta.mode === 'fly' ? lerp(B[2], B[3], .25 + R() * .45) : 1.6), ph = R() * 6;
    this.on(s0, () => { for (let i = 0; i < n; i++) { let x = cx, y = cy; const t = i / n; if (pat === 'sine') { x += Math.sin(ph + t * 5) * (o.amp ?? 5); if (this.meta.mode === 'fly') y += Math.cos(ph + t * 4) * (o.amp ?? 5) * .4; } else if (pat === 'arc') { y += Math.sin(t * Math.PI) * (o.h ?? 6); } else if (pat === 'helix') { x += Math.cos(ph + i * .7) * 3.4; y += Math.sin(ph + i * .7) * 3.4; } this.seeds.push({ s: s0 + i * (o.step ?? 5), x, y: Math.max(.9, y), ph: i * .3, w: V() }); } });
  }
  ring(f, x = 0, y = null) { const s = f * this.L; this.on(s, () => this.rings.push({ s, x, y: y ?? (this.meta.y0 ?? 6), t: 0 })); }
  find(f, id, x = 0, y = null, o = {}) {
    if (this.demo) return;
    const F = FINDS.find(q => q.id === id), s = f * this.L; if (!F) return; const yy = y ?? (this.meta.y0 ?? 6);
    this.on(s, () => { this.caps.push({ s, x, y: yy, f: F, t: 0 }); const p = textPanel(F.big, { w: o.w ?? 34, color: this.meta.type || '#ffe9c4', glow: this.meta.typeGlow ?? 1 }); this.at(s + 26, x + (o.dx ?? (x > 0 ? -9 : 9)), yy + (o.dy ?? 8.5), p.position); p.rotation.y = (o.dx ?? (x > 0 ? -9 : 9)) > 0 ? -.28 : .28; p.rotation.z = this.world.tilt(s + 26, x); this.group.add(p); this.panels.push({ m: p, s: s + 26 }); }, 260);
  }
  fork(f, i) {
    const Q = FORKS[this.meta.id][i], s = f * this.L, X = this.meta.forkX ?? 7; if (!Q) return;
    this.on(s, () => {
      const y = this.meta.forkY ?? (this.meta.y0 ?? 6), k = { s, q: Q, X, y, done: false, ms: [] };
      for (const side of [0, 1]) { const p = textPanel(Q.a[side], { w: 11, color: '#fff4d8', glow: 1.7 }), x = side ? X : -X; this.at(s, x, y + (this.meta.mode === 'fly' ? 5.6 : 5.2), p.position); p.rotation.z = this.world.tilt(s, x); this.group.add(p); this.panels.push({ m: p, s }); k.ms.push(p); }
      this.forks.push(k); this.game.ui.fork(Q);
    }, 235);
  }
  hazard(f, kind, o = {}) { const s = f * this.L; this.on(s, () => { this.obs.push({ s, kind, t: 0, ...o }); }, 300); }
  // ---------------------------------------------------------------- damage + score
  add(pts, x = 1) { const v = Math.round(pts * multOf(this.chain) * (this.over > 0 ? 2 : 1) * x); this.score += v; return v; }
  link(n = 1) { this.chain += n; this.chainT = 3.6; if (this.chain > this.maxChain) { this.maxChain = this.chain; if (this.chain % 24 === 0) this.game.ui.shot?.(); } }
  hit(e, dmg, n = 0) {
    if (e.dead) return; e.hp -= dmg; e.flash = 1; if (e.hp > 0) { this.game.audio.fx('hit'); return; }
    e.dead = true; this.kills++; this.link(); const v = this.add(e.val, n > 1 ? n : 1); this.meter = clamp(this.meter + .035, 0, 1);
    this.game.audio.fx('pop', this.kills); this.game.fx.pop(e.w, { power: 11 + e.r * 3, n: 20 + e.r * 8, leaves: 5 + e.r * 2 | 0, vz: -this.speed * .55 }); this.game.fx.ring(e.w, 5 + e.r * 3); if (v >= 600 || n > 2) this.game.ui.pts(e.w, v, n); e.onDead?.();
  }
  hurt(why) {
    if (this.inv > 0 || this.over > 0 || this.phase !== 'play') return; this.hp--; this.inv = 1.7; this.chain = 0; this.shake = 1; this.ts = .3; this.slow = .35; this.game.audio.fx('hurt'); this.game.ui.hurt(why); navigator.vibrate?.(60);
    this.at(this.s + 4, this.x, this.y, _b); this.game.fx.pop(_b, { color: '#ff5a3a', color2: '#ffc24a', leaves: 0, n: 22, vz: -this.speed });
    if (this.hp <= 0) { if (this.demo) { this.hp = 5; return; } this.phase = 'dead'; this.pt = 0; this.game.audio.fx('boom'); }
  }
  // ---------------------------------------------------------------- frame
  update(real) {
    const dt0 = Math.min(real, .05); if (this.slow > 0) { this.slow -= dt0; if (this.slow <= 0) this.ts = 1; } const dt = dt0 * this.ts; this.pt += dt0; const G = this.game, A = G.audio, meta = this.meta;
    U.uTime.value += dt; U.uDt.value = dt; U.uBeat.value = A.pulse(); const play = this.phase === 'play'; if (play) { this.time += dt; }
    G.input.update(dt0); const I = G.input; const ix = play ? I.x : I.x * .2, iy = play ? I.y : I.y * .2; this.ax = (ix - this.ix) / Math.max(dt0, .001) * .1; this.ix = ix; this.iy = iy;
    const f = this.s / this.L; this.f = f;
    // speed
    if (play && I.takeBoost() && this.meter >= 1 && this.over <= 0) this.overdrive(); if (!play) I.boost = false;
    if (this.over > 0) { this.over -= dt; this.meter = Math.max(0, this.over / 5.5); if (this.over <= 0) { this.over = 0; this.inv = Math.max(this.inv, 1); } }
    const ramp = 1 + Math.min(f, 1) * .22; let v = meta.speed * ramp * (this.over > 0 ? 1.65 : 1); if (meta.mode !== 'fly') v *= 1 + iy * .24; if (this.phase === 'intro') v *= .8; if (this.phase === 'dead') v *= Math.max(0, 1 - this.pt * .8); if (this.detour > 0) v *= 1.15;
    this.speed = damp(this.speed, v, this.over > 0 ? 5 : 2.4, dt); this.s += this.speed * dt; U.uSpeed.value = this.speed; U.uOver.value = damp(U.uOver.value, this.over > 0 ? 1 : 0, 6, dt); A.over = this.over > 0 ? 1 : 0;
    this.move(dt, ix, iy);
    if (this.phase === 'intro' && this.pt > (this.demo ? 0 : 3.6)) { this.phase = 'play'; this.pt = 0; G.ui.go(); A.fx('go'); }
    // events
    while (this.events.length && this.s >= this.events[0].s) this.events.shift().fn();
    if (play) for (const c of CP) if (c > this.cp && f >= c && !this.daily && !this.demo) { this.cp = c; G.ui.checkpoint(c); }
    if (this.inv > 0) this.inv -= dt; if (this.chainT > 0) { this.chainT -= dt; if (this.chainT <= 0) this.chain = 0; }
    this.world.update(dt); this.camera(dt); this.weapons(dt); this.things(dt); this.boss?.update(dt);
    if (play && f >= 1 && !this.boss && !this.demo) { if (this.world.finale && !this.bossDone) { this.bossDone = true; this.world.finale(); } else if (this.enemies.length === 0 || f > 1.06) this.finish(); }
    if (this.demo && f > .9) this.s = .02 * this.L;
    if (this.phase === 'outro' && this.pt > 3.4 && !this.ended) { this.ended = true; G.onEnd(this, true); } if (this.phase === 'dead' && this.pt > 1.7 && !this.ended) { this.ended = true; G.onEnd(this, false); }
    // presentation
    const X = G.engine.fx, calm = G.save.d.set.calm; this.shake = damp(this.shake, 0, 4, dt0); this.kick = damp(this.kick, 0, 14, dt0);
    X.uBlur.value = calm ? 0 : damp(X.uBlur.value, this.over > 0 ? .26 : clamp((this.speed - meta.speed) / meta.speed, 0, .4) * .16, 6, dt0); X.uCA.value = calm ? .01 : .03 + .03 * U.uOver.value + this.shake * .07; X.uHurt.value = this.shake * .5 + (this.hp === 1 ? .14 + .1 * Math.sin(U.uTime.value * 6) : 0); X.uFlash.value = calm ? 0 : damp(X.uFlash.value, 0, 7, dt0);
    X.uBars.value = damp(X.uBars.value, this.phase === 'intro' || this.phase === 'outro' ? 1 : 0, 5, dt0); X.uKal.value = calm ? 0 : damp(X.uKal.value, this.detour > 0 ? .62 : 0, 2.2, dt0);
    A.intensity = this.phase === 'intro' ? .25 : this.boss ? .95 : clamp(.36 + f * .42 + Math.min(.22, this.chain * .012), 0, 1); A.bed(this.speed, meta.vehicle, this.phase !== 'dead');
    this.cock.update(dt0, { ix, iy, ax: clamp(this.ax, -2, 2), roll: 0, shake: this.shake + (this.over > 0 ? .25 : 0) + (this.skim ? .2 : 0) + (meta.vehicle === 'drive' && !this.air ? .1 : 0), kick: this.kick, meter: this.over > 0 ? 1 : this.meter, hp: this.hp / 5 });
    this.cock.group.visible = this.phase !== 'intro' || this.pt > 2.5; G.fx.update(dt, G.engine.camera); this.scoreShown += (this.score - this.scoreShown) * Math.min(1, dt0 * 9); G.ui.hud(this);
  }
  overdrive() { this.over = 5.5; this.inv = 0; this.game.audio.fx('over'); this.game.engine.fx.uFlash.value = .55; this.game.ui.over(); }
  move(dt, ix, iy) {
    const m = this.meta, B = m.bounds, mode = m.mode, sp = m.strafe ?? 19; const px = this.x;
    this.vx = damp(this.vx, ix * sp, 7.5, dt); this.x += this.vx * dt;
    if (mode === 'fly') {
      this.vy = damp(this.vy, iy * sp * .72, 7, dt); this.y += this.vy * dt; const lo = this.world.floor?.(this.s, this.x) ?? B[2]; if (this.y < lo) { this.y = damp(this.y, lo, 12, dt); this.vy = Math.max(0, this.vy); } if (this.y > B[3]) { this.y = damp(this.y, B[3], 10, dt); this.vy = Math.min(0, this.vy); }
    } else { const h = m.y0 ?? 1.6; if (this.air) { this.vy -= 26 * dt; this.y += this.vy * dt; if (this.y <= h && this.vy < 0) { this.y = h; this.air = false; this.shake = Math.max(this.shake, .5); this.game.audio.fx('thud'); this.vy = 0; } } else this.y = h + Math.sin(this.s * .9) * .025 + Math.sin(this.s * .37) * .03; }
    if (m.wrap) { const W = m.wrap; this.x = ((this.x + W / 2) % W + W) % W - W / 2; } else { if (this.x < B[0]) { this.x = damp(this.x, B[0], 12, dt); this.vx = Math.max(0, this.vx); } if (this.x > B[1]) { this.x = damp(this.x, B[1], 12, dt); this.vx = Math.min(0, this.vx); } }
    this.world.clampPos?.(dt);
  }
  jump(v = 13) { if (this.meta.mode === 'fly') return; this.vy = v; this.air = true; this.game.audio.fx('lash', 2); }
  dx(a, b) { let d = a - b; const W = this.meta.wrap; if (W) d = ((d + W / 2) % W + W) % W - W / 2; return d; }
  camera(dt) {
    const c = this.game.engine.camera, W = this.world, asp = c.aspect; const L = 26;
    this.at(this.s, this.x, this.y, _a); this.at(this.s + L, this.x + this.vx * .30, this.y + (this.meta.mode === 'fly' ? this.vy * .22 : (this.air ? this.vy * .12 : -.25)) + (this.meta.lookY || 0), _b);
    c.up.set(0, 1, 0); c.position.copy(_a); c.lookAt(_b);
    const curve = (this.at(this.s + 30, 0, 0, _c).x - this.at(this.s, 0, 0, _b).x) * .012; this.roll = damp(this.roll, -this.ix * (this.meta.mode === 'fly' ? .42 : .13) - curve, 5, dt);
    c.rotateZ(W.tilt(this.s, this.x) + this.roll); if (this.shake > .01 && !this.game.save.d.set.calm) { c.rotateX(Math.sin(this.pt * 71) * this.shake * .012); c.rotateY(Math.cos(this.pt * 57) * this.shake * .012); }
    if (this.phase === 'intro' && !this.demo) { // swoop from a wide establishing shot into the cockpit
      const k = smooth(.2, 3.2, this.pt), e = this.meta.intro || { x: 26, y: 20, ds: 70, look: 60 }; if (k < 1) { this.at(this.s + e.ds * (1 - k * .2), e.x, e.y + (this.meta.mode === 'fly' ? 0 : 2), _c); this.at(this.s + (e.look ?? 0), 0, this.y, _b); _up.set(0, 1, 0); _mm.lookAt(_c, _b, _up); _q0.setFromRotationMatrix(_mm); c.position.lerpVectors(_c, _a, k); _q0.slerp(c.quaternion, k * k); c.quaternion.copy(_q0); }
    }
    if (this.phase === 'outro') { const k = smooth(0, 3.4, this.pt); c.position.y += k * k * (this.meta.outroUp ?? 16); c.rotateX(k * .22); }
    const base = 68, vf = Math.max(base, 2 * Math.atan(Math.tan(27 * Math.PI / 180) / asp) * 180 / Math.PI); c.fov = Math.min(100, vf + 20 * U.uOver.value + clamp(this.speed / this.meta.speed - 1, 0, .4) * 14); c.updateProjectionMatrix(); c.updateMatrixWorld(true); U.uCam.value.copy(c.position);
  }
  ndc(v, out = _c) { out.copy(v).project(this.game.engine.camera); return out; }
  weapons(dt) {
    const G = this.game, F = G.fx, play = this.phase === 'play' && this.detour <= 0, asp = G.engine.camera.aspect, I = G.input; F.oBegin();
    this.at(this.s + 60, this.x + this.vx * .30 * 2.3 + this.ix * 7, this.y + (this.meta.mode === 'fly' ? this.vy * .22 * 2.3 + this.iy * 4 : 1.2), _b); this.ndc(_b); const rx = this.rx = damp(this.rx ?? 0, _c.x, 14, dt), ry0 = _c.y;
    const targets = this.boss ? [...this.enemies, ...this.boss.parts] : this.enemies; 
    // cars can't pitch, so the reticle finds its own height: it eases to whatever is most nearly dead ahead
    let ty = ry0; if (this.meta.mode !== 'fly') { let m = .5; for (const e of targets) { if (e.dead || e.shut || e.s - this.s < 8 || e.s - this.s > 185) continue; this.ndc(e.w); const h = Math.abs(_c.x - rx) * asp; if (h < m && Math.abs(_c.y) < .95) { m = h; ty = _c.y; } } } const ry = this.ry = damp(this.ry ?? 0, ty, 14, dt);
    let best = null, bd = .42; const lockR = I.mode === 'keys' ? .34 : .4;
    if (play) for (const e of targets) { if (e.dead || e.shut) continue; const ds = e.s - this.s; if (ds < 5 || ds > 185) { e.sd = 9; continue; } this.ndc(e.w); const d = Math.hypot((_c.x - rx) * asp, _c.y - ry) / Math.min(1.4, Math.max(1, asp * .75)); e.nx = _c.x; e.ny = _c.y; e.sd = d; if (d < bd) { bd = d; best = e; } }
    // lock-on: hold to paint, release to lash
    this.lockT -= dt; const held = play && I.lock;
    if (held) { if (this.locks.length < 8 && this.lockT <= 0) { let b = null, m = lockR; for (const e of targets) if (!e.dead && !e.shut && e.sd < m && (e.locked || 0) * 3 < e.hp) { m = e.sd; b = e; } if (b) { b.locked = (b.locked || 0) + 1; this.locks.push(b); this.lockT = .075; G.audio.fx('lock', this.locks.length - 1); G.ui.locks(this.locks.length); } } }
    if (this.held && !held && this.locks.length) this.release(); this.held = held; this.locks = this.locks.filter(e => { if (!e.dead && e.s > this.s + 2) return true; e.locked = 0; return false; });
    // steady seed fire whenever something is in the cone
    this.fireT -= dt; if (play && best && this.fireT <= 0 && !held) { this.fireT = this.over > 0 ? .06 : .115; const side = this.shotN++ % 2 ? 1 : -1; this.at(this.s + 3.2, this.x + side * 1.05, this.y - .62, _b); this.bolts.push({ s: this.s + 3.2, x: this.x + side * 1.05, y: this.y - .62, t: best, w: _b.clone(), pw: _b.clone(), life: 1.4, big: this.over > 0 }); this.kick = .5; G.audio.fx('shot', this.shotN); }
    for (const b of this.bolts) { b.life -= dt; b.pw.copy(b.w); const vs = this.speed + 230; b.s += vs * dt; const t = b.t; if (t && !t.dead) { const rem = Math.max(.01, (t.s - b.s) / vs); const k = Math.min(1, dt / rem); b.x += this.dx(t.x, b.x) * k; b.y += (t.y - b.y) * k; if (b.s >= t.s - .5) { this.hit(t, b.big ? 2 : 1); b.life = 0; F.pop(t.w, { n: 4, leaves: 0, power: 6, vz: -this.speed * .5, size: .16 }); } } this.at(b.s, b.x, b.y, b.w); if (b.w.distanceToSquared(b.pw) < 1e-6) b.pw.z += 1; }
    this.bolts = this.bolts.filter(b => b.life > 0); F.tracers(this.bolts);
    for (const l of this.lashes) { l.u += dt / l.d; const e = l.e, k = clamp(l.u, 0, 1), q = 1 - k; this.at(this.s + 2.5, this.x, this.y - .5, _a); this.at(lerp(this.s, e.s, .35), this.x + l.sx, this.y + l.sy, _b); const w = l.p; w.set(0, 0, 0).addScaledVector(_a, q * q).addScaledVector(_b, 2 * q * k).addScaledVector(e.w, k * k); l.tr.pts.push(w.clone()); if (k >= 1) { l.tr.live = false; l.done = true; if (!e.dead) { this.hit(e, 3, l.n); F.ring(e.w, 4, '#ffdf9a', .35); } } } this.lashes = this.lashes.filter(l => !l.done);
    // overlay
    if (this.phase === 'play' && this.detour <= 0) { F.o(rx, ry, held ? .17 : .13, 0, held ? 1 : bd < .3 ? .6 : 0, held ? U.uTime.value * .4 : 0, .95); for (const e of this.locks) if (e.nx !== undefined) F.o(e.nx, e.ny, clamp(26 / Math.max(8, e.s - this.s) * .36, .07, .3), 1, 1); if (held && this.locks.length) F.o(rx, ry, .22, 2, this.locks.length / 8); } F.oEnd();
  }
  release() { const n = this.locks.length; this.locks.forEach((e, i) => { const a = i / n * 6.283 + .5; this.lashes.push({ e, u: 0, d: .30 + i * .035, sx: Math.cos(a) * 13, sy: Math.abs(Math.sin(a)) * 9 + 2, n, p: V(), tr: this.game.fx.trail() }); e.locked = 0; }); this.game.audio.fx('lash', n); this.kick = 1; if (n >= 4 && !this.game.save.d.set.calm) { this.ts = .45; this.slow = .2; } if (n === 8) this.game.ui.call('FULL LASH ×8'); this.locks = []; }
  shoot(e, spd = 46, spread = 1.5) { if (this.shots.length > 40) return; const lead = Math.max(.2, (e.s - this.s) / spd), tx = this.x + this.vx * .35 * lead * .5 + (this.fxR() - .5) * spread * 2, ty = this.y + (this.fxR() - .5) * spread; this.shots.push({ s: e.s, x: e.x, y: e.y, vx: this.dx(tx, e.x) / lead, vy: (ty - e.y) / lead, vs: -spd, t: 0, w: V() }); }
  things(dt) {
    const E = this.ent, G = this.game, play = this.phase === 'play', B = this.meta.bounds; for (const k in E.pools) E.pools[k].begin(); const T = U.uTime.value;
    for (const e of this.enemies) {
      e.t += dt; e.flash = Math.max(0, e.flash - dt * 9); const t = Math.max(0, e.t);
      switch (e.b) {
        case 'float': e.x = e.x0 + Math.sin(T * 1.1 + e.ph * 9) * e.amp * .5; if (!e.ground) e.y = e.y0 + Math.sin(T * 1.6 + e.ph * 7) * .7; break;
        case 'pace': { const inn = smooth(0, 1.3, t), out = smooth(e.hold, e.hold + 1.4, t); e.s = this.s + lerp(210, e.lead, inn) + out * 90; e.x = e.x0 + Math.sin(t * 1.5 + e.ph * 6) * e.amp * 2; e.y = e.y0 + Math.cos(t * 1.9 + e.ph * 5) * e.amp * .5 + out * 26; if (out >= 1) e.gone = true; break; }
        case 'flank': { const inn = smooth(0, 1.6, t), out = smooth(e.hold, e.hold + 1.2, t), sd = e.x0 > 0 ? 1 : -1; e.s = this.s + lerp(-6, e.lead * .75, inn) + out * 80; e.x = lerp(sd * 34, e.x0 + Math.sin(t * 1.3 + e.ph * 6) * e.amp * 2, inn) + sd * out * 40; e.y = e.y0 + 6 * (1 - inn) + Math.sin(t * 2 + e.ph * 4) * 1.2; if (out >= 1 || (inn < .3 && t > 1.2)) e.gone = out >= 1; break; }
        case 'charge': { const inn = smooth(0, 1, t); if (t < e.hold) { e.s = this.s + lerp(210, e.lead + 14, inn); e.x = e.x0 + Math.sin(t * 6 + e.ph * 6) * .6; e.y = e.y0; e.tx = this.x; e.ty = this.y; e.cs = e.s; } else { e.s -= (52 - this.speed) * dt; e.x += this.dx(e.tx, e.x) * Math.min(1, dt * 2.2); e.y += (e.ty - e.y) * Math.min(1, dt * 2.2); } break; }
        case 'roll': e.s -= 14 * dt; e.x = e.x0 + Math.sin(t * 1.2 + e.ph * 6) * e.amp; e.y = e.r * .82 + Math.abs(Math.sin(t * 3.2 + e.ph * 3)) * 1.1; break;
      }
      if (e.fire && play && e.t > .6 && this.detour <= 0) { e.ft -= dt; if (e.ft <= 0 && e.s - this.s > 22 && e.s - this.s < 130) { e.ft = e.fire * (.8 + this.fxR() * .5); this.shoot(e); e.flash = .5; } }
      this.at(e.s, e.x, e.y, e.w); const tl = this.world.tilt(e.s, e.x), sz = e.size; let rx = 0, ry = 0, rz = tl;
      if (e.k === 'jelly') { rx = Math.sin(T + e.ph * 6) * .25 - .2; rz += Math.sin(T * .8 + e.ph * 5) * .25; } else if (e.k === 'bottle') { rz += T * 5 + e.ph * 6; rx = e.b === 'charge' && e.t > e.hold ? 0 : Math.sin(T * 2 + e.ph * 5) * .5; } else if (e.k === 'tyre') { ry = Math.PI / 2 + Math.sin(T + e.ph) * .3; rz = tl; trs(_m, e.w.x, e.w.y, e.w.z, 0, ry, 0, sz); _mm.makeRotationZ(-(e.s * .8 + T * 7)); _m.multiply(_mm); E.pools.tyre.push(_m, e.flash, e.ph); continue; } else if (e.k === 'moth') { rx = .5; ry = Math.PI + Math.sin(T * 1.5 + e.ph * 9) * .4; } else { rx = T * 1.4 + e.ph * 6; ry = T * 1.1; }
      trs(_m, e.w.x, e.w.y, e.w.z, rx, ry, rz, sz); E.pools[e.k].push(_m, e.flash, e.ph);
      const ds = e.s - this.s; if (play && !e.dead && ds < 2.4 && ds > -3 && Math.hypot(this.dx(e.x, this.x), e.y - this.y) < e.r + .7) { if (this.over > 0) this.hit(e, 99); else { this.hurt('collision'); e.dead = true; } } if (ds < -14) e.gone = true;
    }
    this.enemies = this.enemies.filter(e => !e.dead && !e.gone); for (const k in E.pools) E.pools[k].end();
    E.shots.begin(); for (const b of this.shots) { b.t += dt; b.s += (this.speed + b.vs) * dt; b.x += b.vx * dt; b.y += b.vy * dt; this.at(b.s, b.x, b.y, b.w); trs(_m, b.w.x, b.w.y, b.w.z, 0, 0, 0, 1 + .15 * Math.sin(b.t * 20)); E.shots.push(_m); if (b.s < this.s + 1.2) { const d = Math.hypot(this.dx(b.x, this.x), b.y - this.y); if (play && d < 1.05) this.hurt('nurdle'); else if (play && d < 2.6 && !b.n) { b.n = 1; this.add(40); G.audio.fx('skim'); } b.dead = b.s < this.s - 2 || d < 1.05; } } E.shots.end(); this.shots = this.shots.filter(b => !b.dead && b.t < 6);
    // seeds
    E.seeds.begin(); const mg = this.over > 0 ? 9 : 3.4; for (const q of this.seeds) { const ds = q.s - this.s; if (ds < -4) { q.dead = true; continue; } if (ds < 16 && play) { const dx = this.dx(this.x, q.x), dy = this.y - q.y, d = Math.hypot(dx, dy); if (d < mg) { const k = Math.min(1, dt * 9); q.x += dx * k; q.y += dy * k; } if (ds < 2.6 && d < 2.6) { q.dead = true; this.add(50); this.chainT = Math.max(this.chainT, 2.4); this.meter = this.over > 0 ? this.meter : clamp(this.meter + .017, 0, 1); G.audio.fx('seed'); if (this.meter >= 1 && !this.full) { this.full = true; G.ui.full(); } continue; } } this.at(q.s, q.x, q.y + Math.sin(T * 2.4 + q.ph) * .12, _a); trs(_m, _a.x, _a.y, _a.z, .25, T * 2.6 + q.ph, .2, 1); E.seeds.push(_m); } E.seeds.end(); this.seeds = this.seeds.filter(q => !q.dead); if (this.meter < 1) this.full = false;
    E.caps.begin(); for (const c of this.caps) { const ds = c.s - this.s; c.t += dt; this.at(c.s, c.x, c.y, _a); trs(_m, _a.x, _a.y, _a.z, 0, T * 1.6, 0, (1 + .06 * Math.sin(T * 4)) * clamp((ds - 1) / 16, .12, 1)); E.caps.push(_m, 0); if (ds < 3 && ds > -4 && !c.got && play && Math.hypot(this.dx(c.x, this.x), c.y - this.y) < 4.4) { c.got = true; this.found.push(c.f.id); this.link(3); this.add(1000); G.audio.fx('find'); G.fx.pop(_a, { n: 40, leaves: 16, power: 16, vz: -this.speed * .7 }); G.fx.ring(_a, 14, '#d6ff8a', .8); G.ui.find(c.f); } if (c.got || ds < -6) c.dead = true; } E.caps.end(); this.caps = this.caps.filter(c => !c.dead);
    E.rings.begin(); for (const r of this.rings) { const ds = r.s - this.s; this.at(r.s, r.x, r.y, _a); const p = r.got ? 1 + r.t * 3 : 1 + .05 * U.uBeat.value; if (r.got) r.t += dt * 2; trs(_m, _a.x, _a.y, _a.z, 0, 0, T * .7, p); E.rings.push(_m, r.got ? 1 - r.t : 0); if (!r.got && ds < 1 && ds > -4 && play && Math.hypot(this.dx(r.x, this.x), r.y - this.y) < 3.9) { r.got = true; this.link(2); this.add(400); this.meter = this.over > 0 ? this.meter : clamp(this.meter + .12, 0, 1); this.speed *= 1.35; G.audio.fx('right'); G.fx.ring(_a, 12); } if (ds < -8 || r.t > 1) r.dead = true; }
    for (const k of this.forks) { for (const sd of [0, 1]) { this.at(k.s, sd ? k.X : -k.X, k.y, _a); trs(_m, _a.x, _a.y, _a.z, 0, 0, this.world.tilt(k.s, sd ? k.X : -k.X), k.done ? (k.side === sd ? 1.25 : .85) : 1.05); E.rings.push(_m, k.done && k.side === sd ? .6 : 0); } if (!k.done && this.s >= k.s - 1 && play) { k.done = true; k.side = this.dx(this.x, 0) >= 0 ? 1 : 0; const ok = k.side === k.q.ok; this.asked++; if (ok) { this.right++; this.link(4); this.add(1500); this.meter = this.over > 0 ? this.meter : clamp(this.meter + .5, 0, 1); G.engine.fx.uFlash.value = .22; this.speed *= 1.3; } else { this.chain = Math.floor(this.chain / 2); this.shake = .5; } G.audio.fx(ok ? 'right' : 'wrong'); G.ui.answer(k.q, ok); } } E.rings.end(); this.rings = this.rings.filter(r => !r.dead); this.forks = this.forks.filter(k => k.s > this.s - 12);
    // obstacles cross the player's plane exactly once
    for (const o of this.obs) { o.t += dt; if (!o.done && this.s >= o.s) { o.done = true; if (play && this.detour <= 0) { const h = this.world.collide?.(o, this.x, this.y); if (h === 'hit') { if (this.over > 0) this.world.smash?.(o); else this.hurt(o.kind); } else if (h === 'near') { this.add(250); this.link(); G.audio.fx('skim'); G.ui.call('THREADED'); } } } } this.obs = this.obs.filter(o => o.s > this.s - 25);
    for (const p of this.panels) { const ds = p.s - this.s; p.m.material.uniforms.uShow.value = smooth(250, 190, ds); if (ds < -10) { p.dead = true; this.kill(p.m); } } this.panels = this.panels.filter(p => !p.dead);
  }
  kill(m) { m.parent?.remove(m); m.geometry.dispose(); m.userData.tex?.dispose(); m.material.dispose(); }
  finish() { if (this.phase !== 'play') return; this.phase = 'outro'; this.pt = 0; this.over = 0; this.shots = []; this.bonus = { hp: this.hp * 1000, chain: this.maxChain * 100, forks: this.right * 500 }; this.score += this.bonus.hp + this.bonus.chain + this.bonus.forks; this.game.audio.fx('find'); this.game.ui.outro(this); }
  dispose() {
    const E = this.game.engine; E.scene.remove(this.group); E.camera.remove(this.cock.group); const seen = new Set(); for (const root of [this.group, this.cock.group]) root.traverse(o => { if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } if (o.material) { for (const m of [].concat(o.material)) m.dispose(); } o.userData.tex?.dispose(); o.dispose?.(); }); this.ent.tex.dispose(); this.world.dispose?.(); this.game.fx.clear(); const X = E.fx; X.uKal.value = X.uBlur.value = X.uHurt.value = X.uBars.value = X.uFlash.value = 0; U.uOver.value = 0; this.dead = true;
  }
}
