// World base class: palette, rail mapping, infinite prop strips, camera-attached tunnels, bosses.
import { THREE, U, mat, Pool, M, clamp, damp, smooth, lerp, trs } from '../gfx/shared.js';
export * from '../gfx/shared.js';

const V = () => new THREE.Vector3(); const _v = V(), _m = M();
const mul = (u, hex, k = 1) => u.value.set(hex).multiplyScalar(k);
export function applyPalette(sky, fx, p) {
  sky.set(p); U.uSunDir.value.set(...p.sun).normalize(); mul(U.uSunCol, ...p.sunCol); mul(U.uSky, ...p.amb); mul(U.uGnd, ...p.gnd); mul(U.uRim, ...(p.rim || p.sunCol)); mul(U.uFogCol, ...p.fogC); mul(U.uFogSun, ...p.fogS);
  U.uFogDen.value = p.fog; U.uFogFall.value = p.fogFall ?? .02; U.uFogBase.value = p.fogBase ?? 0; U.uBend.value = p.bend ?? .00012; U.uGAmp.value = p.gAmp || 0; U.uHead.value.w = p.head || 0;
  fx.uLift.value.set(p.lift || '#102030'); fx.uGain.value.setRGB(...(p.gain || [1, 1, 1])); fx.uBloom.value = p.bloom ?? .5; fx.uSat.value = p.sat ?? 1.08; fx.uVig.value = p.vig ?? .75; fx.uWipeC.value.set(p.wipe || '#d9b36a');
}
/** Cheap stable hash for placement: same slot, same prop, forever. */
export const H = (i, j = 0, k = 0) => { let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(k | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** Infinite instanced props at fixed slots along the rail. */
export class Strip {
  constructor(geo, material, { step, per = 1, ahead = 320, behind = 24, dynamic = false, place }) { this.o = { step, per, ahead, behind, dynamic, place }; this.pool = new Pool(geo, material, (Math.ceil((ahead + behind) / step) + 2) * per); this.mesh = this.pool.mesh; this.last = null; }
  update(s, reach = 1) {
    const { step, per, behind, dynamic, place } = this.o, ahead = this.o.ahead > 400 ? this.o.ahead * reach : this.o.ahead, a = Math.floor((s - behind) / step), b = Math.floor((s + ahead) / step); if (!dynamic && a === this.last) return; this.last = a;
    this.pool.begin(); for (let i = a; i <= b; i++) for (let j = 0; j < per; j++) { const r = place(i, j, _m, i * step); if (r) this.pool.push(_m, 0, ...(r === true ? [H(i, j, 9)] : r)); } this.pool.end();
  }
}
/** Camera-attached extruded shell following the rail. `shape(a)` → [x,y]; frag gets vA (angle 0-1), vS (metres), vP (local xy). */
export function makeShell(shape, frag, uniforms = {}, { na = 48, ns = 110, len = 360, back = 14, side = THREE.FrontSide, ...opts } = {}) {
  const g = new THREE.PlaneGeometry(1, 1, na, ns), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = p.getX(i) + .5, t = p.getY(i) + .5, [x, y] = shape(a); p.setXYZ(i, x, y, Math.pow(t, 1.7) * (len + back) - back); }
  const m = mat(/* glsl */`varying float vA,vS;varying vec2 vP;varying vec3 vN;void main(){vA=uv.x;float s0=floor(-uCam.z/3.)*3.;float s=s0+position.z;vS=s;vP=position.xy;
    vec3 w=vec3(position.x+pathX(s),position.y+pathY(s),-s);vN=normalize(vec3(-position.x,-position.y,0.));gl_Position=toClip(w);}`, `varying float vA,vS;varying vec2 vP;varying vec3 vN;${frag}`, uniforms, { side, ...opts });
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; return me;
}

export class World {
  constructor(run) { this.run = run; this.group = new THREE.Group(); this.strips = []; this.tick = []; this.R = run.R; this.eng = run.game.engine; this.sky = run.game.sky; this.hemp = null; this.motes = []; }
  get meta() { return this.constructor.meta; }
  px(s) { const p = U.uPx.value; return p.x * Math.sin(s * p.y) + p.z * Math.sin(s * p.w + 1.7); }
  py(s) { const p = U.uPy.value; return p.x * Math.sin(s * p.y + .6) + p.z * Math.sin(s * p.w); }
  ground(x, z) { return U.uGAmp.value * (Math.sin(x * .013 + z * .0071) * 1.7 + Math.sin(x * .0213 - z * .0171 + 1.3) * 1.1 + Math.sin(z * .031 + x * .004) * .7); }
  at(s, x, y, out) { return out.set(this.px(s) + x, this.py(s) + y, -s); }
  tilt() { return 0; }
  palette(p) { applyPalette(this.sky, this.eng.fx, p); this.pal = p; U.uPx.value.set(...(p.px || [0, 0, 0, 0])); U.uPy.value.set(...(p.py || [0, 0, 0, 0])); this.eng.rayAmt = p.rays ?? .5; }
  strip(geo, m, o) { const s = new Strip(geo, m, o); this.strips.push(s); this.group.add(s.mesh); return s; }
  add(o) { this.group.add(o); return o; }
  mote(m) { this.motes.push(m); this.group.add(m.mesh); m.setDensity(this.eng.density); return m; }
  setDensity() { this.hemp?.setDensity(); this.motes.forEach(m => m.setDensity(this.eng.density)); }
  update(dt) { const s = this.run.s; const reach = .5 + .5 * this.eng.density; for (const k of this.strips) k.update(s, reach); for (const m of this.motes) m.update(this.eng.camera); this.hemp?.update(this.eng.camera); for (const f of this.tick) f(dt, s); if (U.uHead.value.w > 0) { this.eng.camera.getWorldDirection(_v); U.uHead.value.x = _v.x; U.uHead.value.y = _v.y - .05; U.uHead.value.z = _v.z; } }
  build() { } script() { }
}

/** Boss = a body mesh plus shootable cores that behave like enemies. */
export class Boss {
  constructor(run, { name, mesh, parts, lead = 58, y = 9, amp = 9, attack, pose, hpScale = 1, time = 70 }) {
    Object.assign(this, { run, name, mesh, lead, y0: y, amp, attack, pose, t: 0, dying: 0, time }); this.x = 0; this.y = y; this.s = run.s + 260;
    this.parts = parts.map((p, i) => ({ off: p.at, k: 'core', r: p.r || 1.6, hp: Math.round((p.hp || 12) * hpScale), max: Math.round((p.hp || 12) * hpScale), val: 900, w: V(), flash: 0, locked: 0, late: !!p.late, i, vs: 0, s: 1e9, x: 0, y: 0 }));
    this.total = this.parts.reduce((a, p) => a + p.max, 0); this.mesh.traverse(o => { o.frustumCulled = false; }); run.group.add(mesh);
    const g = new THREE.SphereGeometry(1, 16, 12); this.cores = new Pool(g, mat(`attribute vec4 iA;varying vec3 vN;varying vec4 vA;void main(){vA=iA;vN=normalize(mat3(instanceMatrix)*normal);gl_Position=toClip((instanceMatrix*vec4(position,1.)).xyz);}`, `varying vec3 vN;varying vec4 vA;void main(){vec3 v=normalize(vW-uCam);float f=abs(dot(normalize(vN),v));vec3 c=mix(vec3(1.,.16,.05),vec3(1.,.8,.25),pow(f,2.))*(1.6+1.6*vA.y*(.5+.5*sin(uTime*9.)));c=mix(vec3(.05),c,vA.z);c=mix(c,vec3(4.),vA.x);gl_FragColor=vec4(c,1.);}`), parts.length); run.group.add(this.cores.mesh);
    this.at1 = 3; run.game.ui.boss(this.name, 1); run.game.audio.fx('boom');
  }
  get alive() { return this.parts.filter(p => !p.dead); }
  update(dt) {
    const r = this.run, inn = smooth(0, 2.4, this.t); this.t += dt; const L = lerp(240, this.lead, inn) + (this.lunge || 0); this.s = r.s + L;
    this.x = Math.sin(this.t * .55) * this.amp; this.y = this.y0 + Math.sin(this.t * .8) * 1.6; this.pose?.(this, dt);
    r.at(this.s, this.x, this.y, this.mesh.position); const early = this.parts.some(p => !p.dead && !p.late); this.cores.begin();
    for (const p of this.parts) { const [ox, oy, oz] = typeof p.off === 'function' ? p.off(this.t, this) : p.off; p.s = this.s - oz; p.x = this.x + ox; p.y = this.y + oy; p.flash = Math.max(0, p.flash - dt * 8); p.shut = p.late && early; r.at(p.s, p.x, p.y, p.w); trs(_m, p.w.x, p.w.y, p.w.z, 0, 0, 0, p.dead ? .001 : p.r * (1 + .06 * Math.sin(this.t * 9 + p.i))); this.cores.push(_m, p.flash, 1, p.shut ? 0 : 1); }
    this.cores.end();
    const hp = this.parts.reduce((a, p) => a + Math.max(0, p.dead ? 0 : p.hp), 0) / this.total; if (hp !== this.hp) { this.hp = hp; r.game.ui.boss(this.name, hp); }
    if (!this.dying) { if (inn >= 1 && r.phase === 'play') { this.at1 -= dt; if (this.at1 <= 0) this.at1 = this.attack(this, r) || 2; } if (hp <= 0 || this.t > this.time) { this.dying = .001; this.won = hp <= 0; r.shots = []; if (this.won) { r.ts = .3; r.slow = 1.1; r.add(10000); r.game.engine.fx.uFlash.value = .7; r.game.audio.fx('boom'); r.game.ui.boss(null); r.game.ui.call(this.name + ' UNRAVELLED'); } else r.game.ui.boss(null); } }
    else { this.dying += dt; if (this.won) { if (Math.random() < dt * 14) { _v.copy(this.mesh.position); _v.x += (Math.random() - .5) * 18; _v.y += (Math.random() - .5) * 14; r.game.fx.pop(_v, { n: 30, leaves: 12, power: 20, vz: -r.speed, size: .4 }); r.game.fx.ring(_v, 18); r.game.audio.fx('pop', 2); } this.mesh.scale.multiplyScalar(Math.exp(-dt * 1.4)); } else this.lead += dt * 90; if (this.dying > 2.3) { r.group.remove(this.mesh, this.cores.mesh); this.mesh.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); r.boss = null; r.game.ui.boss(null); r.world.bossGone ? r.world.bossGone(this.won) : r.finish(); } }
  }
}
export { damp, clamp };
