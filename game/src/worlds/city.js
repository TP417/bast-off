// 5. BUILD IT: a woven tube road through a hempcrete city, with one strange detour.
import { World, THREE, U, solid, Geo, H, trs, makeShell, mat, smooth, damp } from './base.js';
import { makeMotes } from '../gfx/nature.js';
import { DETOUR } from '../content/facts.js';

const R = 9.5, WR = Math.PI * 2 * R;
const CORAL = {
  top: '#2a4d8f', mid: '#e07f86', ridge: '#8a4a6a', ridgeH: .1, sunR: .2, sunI: 1.5, disc: '#ffd08a', cloud: [.44, .85, .9, .008], cloudCol: '#ffd3bd',
  sun: [-.12, .16, -1], sunCol: ['#ffb27c', 1.25], amb: ['#7f93dc', .7], gnd: ['#a8465e', .4], rim: ['#ffc0a0', .5], fogC: ['#d8706c', .62], fogS: ['#ffb070', .42], fog: .0021, fogFall: .012, fogBase: -40, bend: .00004, px: [34, .0075, 14, .019], py: [16, .0082, 6, .021], lift: '#28184a', bloom: .3, wipe: '#e8a070', rays: .2, sat: 1.18,
};
const tower = (k) => { const g = new Geo(), W = [13, 10, 17][k], fl = [15, 21, 9][k], c = [['#d9b48c', '#f3dcc0'], ['#c98a6c', '#eec2a0'], ['#e7d2b4', '#fff0dc']][k]; for (let f = 0; f < fl; f++) { const t = f / fl, w = W * (1 - t * [.35, .15, .45][k]), y = f * 6.2, tw = k === 1 ? f * .09 : 0; g.box(w, 5.6, w, { at: [0, y, 0], rot: [0, tw, 0], color: c[0], grad: c[1] }); g.box(w + 2.6, .7, w + 2.6, { at: [0, y + 3, 0], rot: [0, tw, 0], color: '#fbe9d2' }); if ((f + k) % 2 === 0) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { for (let i = 0; i < 2; i++) { const q = (i - .5) * w * .55, x = a * (w / 2 + .7) + (a ? 0 : q), z = b * (w / 2 + .7) + (b ? 0 : q), X = x * Math.cos(tw) + z * Math.sin(tw), Z = -x * Math.sin(tw) + z * Math.cos(tw); g.sph(1.5 + H(f, i, a + b * 2), 5, 3, { at: [X, y + 3.9, Z], scale: [1.2, .8, 1.2], color: '#1f5a30', grad: '#6fae3c' }); } } for (const s of [-1, 1]) for (let i = 0; i < 3; i++) if (H(f, i, s + k * 9) > .4) { g.box(1.6, 2.6, .25, { at: [(i - 1) * w * .28, y, s * (w / 2 + .05)], color: '#ffe2a8', glow: .5 + H(f, i) * .4 }); g.box(.25, 2.6, 1.6, { at: [s * (w / 2 + .05), y, (i - 1) * w * .28], color: '#ffe2a8', glow: .5 }); } } if (k === 0) { g.sph(W * .42, 14, 9, { at: [0, fl * 6.2, 0], color: '#2b6b38', grad: '#8cc04c' }); } return g.build(); };
const archGeo = () => { const g = new Geo(); g.tor(30, 4.2, 10, 40, { arc: Math.PI, color: '#dba57c', grad: '#ffe6cc' }); for (let i = 0; i < 15; i++) { const a = (i + .5) / 15 * Math.PI; g.sph(3.0 + H(i) * 1.8, 7, 6, { at: [Math.cos(a) * 34, Math.sin(a) * 34, 0], color: '#1f5a30', grad: '#7fb83f' }); } for (const s of [-1, 1]) g.box(9, 90, 9, { at: [s * 30, -45, 0], color: '#c48a68', grad: '#dba57c' }); return g.build(); };
const kiteGeo = () => { const g = new Geo(); g.sph(7, 20, 12, { scale: [1, .62, 2.6], color: '#f6ead2', grad: '#fffaf0' }); for (let i = 0; i < 5; i++) g.tor(7 * Math.sqrt(1 - Math.pow((i - 2) / 2.7, 2)), .16, 5, 24, { at: [0, 0, (i - 2) * 6.6], scale: [1, .62, 1], color: '#c4452b' }); g.box(3.4, 1.8, 10, { at: [0, -5.6, 0], color: '#8a5a34' }); g.box(3.5, .7, 8, { at: [0, -5.4, 0], color: '#ffe0a0', glow: .9 }); for (const s of [-1, 1]) g.box(.3, 5.4, 5, { at: [0, s * 3.6, 15.4], color: '#c4452b' }); return g.build(); };

export class City extends World {
  static meta = { id: 'city', name: 'Build It', kick: 'Walls that grew. Roads that weave.', brief: 'Ride the whole tube. Even the ceiling.', mode: 'tube', vehicle: 'drive', track: 'city', length: 4500, speed: 57, y0: 1.75, bounds: [-22, 22, 1.4, 7], wrap: WR, strafe: 27, forkX: 7.5, forkY: 3.4, hull: { hull: '#b5522f', trim: '#ffe0a0', dark: '#1c1220' }, type: '#fff0dc', typeGlow: 1, intro: { x: 58, y: 28, ds: 120, look: 40 }, par: 120000, outroUp: 26 };
  build() {
    this.palette(CORAL);
    const shell = this.shell = this.add(makeShell(a => [Math.cos(a * 6.283) * R, Math.sin(a * 6.283) * R], /* glsl */`
      void main(){vec3 v=normalize(vW-uCam);float r=distance(vW,uCam);float a=vA*48.,s=vS*.8;vec2 q=vec2(a+s*.5,a-s*.5)/3.;vec2 f=abs(fract(q)-.5);vec2 id=floor(q);
       float an=atan(vP.x,-vP.y);float road=smoothstep(1.02,1.,abs(an)/.98);float hw=mix(.15,.5,road);
       float A=step(f.x,hw),B=step(f.y,hw);if(max(A,B)<.5)discard;float ov=mod(id.x+id.y,2.);bool top=A>.5&&(B<.5||ov<.5);float t=top?f.x/hw:f.y/hw;
       vec3 base=mix(vec3(.62,.27,.09),vec3(.26,.075,.035),h21(vec2(top?id.x:id.y,top?1.:7.)));base=mix(base,top?vec3(.80,.62,.40):vec3(.52,.30,.15),road*.75);base*=1.-.5*t*t;
       float fib=.8+.35*vn(vec2((top?q.x:q.y)*60.,vS*.6));vec3 n=normalize(vN+vec3(0.,(top?1.:-1.)*t*.4,0.));vec3 c=lit(base*fib,n,v,.75);
       float ln=smoothstep(.055,.03,abs(abs(an)-1.0))+smoothstep(.02,.008,abs(an))*step(.5,fract(vS/9.));c+=vec3(1.5,.62,.2)*ln*(.6+.6*uBeat);
       float ring=smoothstep(.5,.2,abs(fract(vS/60.)-.5)*60.);c=mix(c,vec3(1.35,.85,.35),ring*.6);
       gl_FragColor=vec4(atmo(c,vW),1.);}`, {}, { na: 96, ns: 150, len: 420, side: THREE.DoubleSide }));
    const M1 = solid({ gloss: .12, glow: 1.9 }); for (let k = 0; k < 3; k++) this.strip(tower(k), M1, { step: 58, per: 4, ahead: 900, behind: 50, place: (i, j, m, s) => { if (H(i, j, k) < .22) return false; const sd = j % 2 ? 1 : -1, x = sd * (30 + (j >> 1) * 60 + H(i, j, k + 3) * 46 + k * 6), ss = s + k * 19 + H(i, j, k + 5) * 16; trs(m, this.px(ss) + x, this.py(ss) - 76 + H(i, j, k + 7) * 34, -ss, 0, H(i, j, k + 9) * 1.5, 0, 1 + H(i, j, k + 11) * .5); return true; } });
    this.strip(archGeo(), solid({ gloss: .1 }), { step: 260, ahead: 900, place: (i, j, m, s) => { const ss = s + 150; trs(m, this.px(ss), this.py(ss) - 6, -ss, 0, 0, 0, 1); return true; } });
    this.strip(kiteGeo(), solid({ gloss: .2, glow: 2 }), { step: 190, per: 2, ahead: 900, dynamic: true, place: (i, j, m, s) => { const ss = s + H(i, j) * 80 + (U.uTime.value * 6 % 190); trs(m, this.px(s) + (j ? 1 : -1) * (46 + H(i, j, 1) * 80), this.py(s) + 26 + H(i, j, 2) * 40 + Math.sin(U.uTime.value * .5 + i) * 2, -ss, 0, .2 * (j ? 1 : -1), Math.sin(U.uTime.value * .4 + i) * .06, .8 + H(i, j, 3)); return true; } });
    // the city floor: a forest-garden far below
    const fl = this.fl = this.add(new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000, 1, 1).rotateX(-Math.PI / 2), mat('void main(){vec4 w=modelMatrix*vec4(position,1.);gl_Position=toClip(w.xyz);}', 'void main(){vec3 v=normalize(vW-uCam);float n=fbm(vW.xz*.05)*.7+vn(vW.xz*.3)*.4;vec3 a=mix(vec3(.05,.16,.09),vec3(.34,.40,.12),n);float rv=smoothstep(.03,.0,abs(fbm(vW.xz*.006)-.5));vec3 c=a*(uSky*.8+uSunCol*.6);c=mix(c,uFogSun*1.3,rv);gl_FragColor=vec4(atmo(c,vW),1.);}'))); fl.frustumCulled = false;
    this.mote(makeMotes({ n: 380, color: '#ffe0b0', bright: 1.2, size: .05 }));
    // detour tunnel, hidden until needed
    this.dt = this.add(makeShell(a => [Math.cos(a * 6.283) * 8.8, Math.sin(a * 6.283) * 8.8], /* glsl */`uniform float uIn;void main(){float r=distance(vW,uCam);float a=vA*6.283;float s=vS*.11;float th=0.;vec2 q=vec2(sin(a)*2.2+s,cos(a)*2.2-s*.4);for(int i=0;i<3;i++){float n=vn(q*float(i+1)*1.4+uTime*.25);th+=pow(1.-abs(n*2.-1.),9.)/float(i+1);}
       float sp=.5+.5*sin(a*6.+s*9.-uTime*2.4+3.*vn(q*2.));vec3 c1=mix(vec3(.10,.0,.22),vec3(.0,.20,.26),sp);vec3 c=c1+th*mix(vec3(.85,.05,.42),vec3(.02,.62,.50),.5+.5*sin(s*3.+uTime))*(.45+.5*uBeat);c+=vec3(1.1,.55,.06)*pow(sp,14.)*.45;c=mix(c,vec3(.75,.16,.62),smoothstep(60.,330.,r));
       if(h21(floor(vec2(a*14.,vS*.9)))>uIn*1.2)discard;gl_FragColor=vec4(c,1.);}`, { uIn: { value: 0 } }, { na: 48, ns: 120, len: 330 })); this.dt.visible = false;
    const bar = new Geo(); { const sh = new THREE.CylinderGeometry(R - .15, R - .15, 3, 14, 1, true, -.36, .72), c = '#efe0c8'; bar.add(sh, { rot: [Math.PI / 2, 0, 0], color: c }); for (let i = 0; i < 5; i++) { const a = (i - 2) * .15; for (let y = 0; y < 2; y++) bar.box(1.32, 1.5, 3, { at: [Math.sin(a) * (R - .9 - y * 1.6), -Math.cos(a) * (R - .9 - y * 1.6), 0], rot: [0, 0, a], color: ['#d8b48e', '#ecd3b2', '#c99c74'][(i + y) % 3] }); bar.box(.9, .16, 3.1, { at: [Math.sin(a) * (R - 3.35), -Math.cos(a) * (R - 3.35), 0], rot: [0, 0, a], color: '#ff6a30', glow: 1.3 }); } }
    const s = this.strip(bar.build(), solid({ gloss: .1, glow: 2 }), { step: 1e6, per: 16, place: () => false }); this.strips.splice(this.strips.indexOf(s), 1); this.bars = s.pool;
  }
  at(s, x, y, out) { const a = x / R, r = R - y; return out.set(this.px(s) + Math.sin(a) * r, this.py(s) - Math.cos(a) * r, -s); }
  tilt(s, x) { return x / R; }
  bx(o) { return o.x + (o.spin ? U.uTime.value * o.spin : 0); }
  update(dt) {
    super.update(dt); const r = this.run, m = new THREE.Matrix4(); this.fl.position.set(U.uCam.value.x, -92, U.uCam.value.z); this.bars.begin(); if (r.detour <= 0) for (const o of r.obs) if (!o.gone) { trs(m, this.px(o.s), this.py(o.s), -o.s, 0, 0, this.bx(o) / R); this.bars.push(m); } this.bars.end();
    if (r.detour > 0) { r.detour -= dt; const k = 16 - r.detour, i = Math.min(DETOUR.length - 1, Math.floor(k / 5.4)); if (i !== this.di) { this.di = i; r.game.ui.caption(DETOUR[i]); } if (r.detour <= 0) { r.game.audio.play('city'); r.game.engine.fx.uFlash.value = .6; r.game.audio.fx('over'); } }
    const u = this.dt.material.uniforms.uIn; u.value = damp(u.value, r.detour > .4 ? 1 : 0, r.detour > .4 ? 1.6 : 4, dt); this.dt.visible = u.value > .02;
  }
  collide(o, x, y) { if (o.gone) return null; const d = Math.abs(this.run.dx(this.bx(o), x)); return d < 4.1 && y < 4.4 ? 'hit' : d < 6 ? 'near' : null; }
  smash(o) { o.gone = true; const v = this.run.at(o.s + 3, this.run.x, 2, new THREE.Vector3()); this.run.game.fx.pop(v, { n: 50, color: '#ffd8a8', color2: '#ffffff', leaves: 8, power: 20, vz: -this.run.speed * .8, size: .3 }); this.run.game.audio.fx('pop'); this.run.add(400); }
  script() {
    const r = this.run, B = (f, x, spin = 0) => r.hazard(f, 'block', { x, spin });
    r.seedsAt(.025, 'sine', 20, { x: 0, amp: 10 }); r.wave(.055, 'jelly', 'line', 4, { x: 0, y: 4, gap: 7 }); B(.085, 0); r.find(.11, 'crete', 9, 2.4, { dx: 0, dy: 7, w: 15 }); B(.135, 10); B(.135, -10); r.wave(.155, 'tyre', 'snake', 6, { x: 0, y: 1.8, b: 'float', ground: true }); r.seedsAt(.18, 'sine', 24, { x: 0, amp: 26 }); r.fork(.215, 0); r.wave(.24, 'bottle', 'line', 5, { x: 0, y: 3.4, b: 'charge', hold: 1.3, stagger: .3 }); B(.265, 0, 5); B(.272, 20, 5); r.ring(.29, 0, 2.6); r.wave(.305, 'jelly', 'ring', 6, { x: 0, y: 5, fire: 2.6, gap: 3 });
    r.find(.335, 'racer', -9, 2.4, { dx: 0, dy: 7, w: 13 }); B(.355, 0); B(.355, 20); B(.365, 10); B(.365, -10); r.wave(.385, 'lint', 'snake', 9, { x: 0, y: 3, gap: 6 });
    r.on(.42 * r.L, () => { r.detour = 16; r.enemies = []; r.shots = []; r.obs = []; this.di = -1; r.game.audio.play('detour'); r.game.engine.fx.uFlash.value = .7; r.game.audio.fx('over'); }, 0); for (let i = 0; i < 6; i++) r.seedsAt(.45 + i * .028, i % 2 ? 'helix' : 'sine', 22, { x: (i - 2.5) * 6, y: 3, amp: 12 });
    r.fork(.695, 1); r.wave(.72, 'jelly', 'wall', 7, { y: 4, fire: 2.6 }); B(.745, 0); B(.75, 14); B(.755, 28); r.find(.775, 'ford', 0, 2.4, { dx: 0, dy: 7, w: 13 }); r.wave(.795, 'tyre', 'wall', 6, { ground: true }); r.seedsAt(.81, 'sine', 26, { x: 0, amp: 28 }); r.wave(.835, 'lint', 'ring', 8, { x: 0, y: 5, b: 'pace', hold: 5, fire: 2.2, gap: 3 }); B(.86, 0, -7); B(.866, 20, -7); r.find(.89, 'cap', 8, 2.4, { dx: 0, dy: 7, w: 15 }); r.ring(.91, 0, 2.6); r.wave(.925, 'bottle', 'ring', 8, { x: 0, y: 4, b: 'charge', hold: 1.2, stagger: .2, gap: 3 }); r.seedsAt(.955, 'helix', 30, { x: 0, y: 4 });
  }
}
