// 3. THE DECORTICATOR: inside the machine that splits bast from hurd.
import { World, Boss, THREE, U, solid, Geo, H, trs, makeShell, mat } from './base.js';
import { makeMotes } from '../gfx/nature.js';

const IRON = {
  top: '#140806', mid: '#2a0f08', ridge: '#140806', ridgeH: 0, sunR: .3, sunI: 3.2, disc: '#ffb45a', cloud: [.5, 0, 1, 0],
  sun: [0, .02, -1], sunCol: ['#ffb070', 1.35], amb: ['#4f8f9c', .95], gnd: ['#a33a12', .5], rim: ['#8fe6ee', .9], fogC: ['#0b1a20', 1], fogS: ['#ff6a24', .34], fog: .0072, fogFall: 0, bend: 0, px: [9, .009, 5, .021], py: [5, .011, 3, .024], lift: '#0a2028', bloom: .4, wipe: '#8a3a1c', rays: .16, sat: 1.1, vig: .85,
};
const W = 15, HH = 11; // half extents of the hall
const rollerGeo = () => { const g = new Geo(); g.cyl(2.7, 2.7, W * 2, 20, { rot: [0, 0, Math.PI / 2], color: '#3b3634' }); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; g.box(W * 2, .7, .75, { at: [0, Math.cos(a) * 2.95, Math.sin(a) * 2.95], rot: [a, 0, 0], color: i % 3 ? '#8d827a' : '#d1a25a' }); } for (const s of [-1, 1]) g.tor(3.4, .35, 6, 24, { at: [s * (W - 1.2), 0, 0], rot: [0, Math.PI / 2, 0], color: '#ff5a1e', glow: 1.5 }); return g.build(); };
const flailGeo = () => { const g = new Geo(); g.cyl(1.7, 1.7, 2.6, 18, { rot: [Math.PI / 2, 0, 0], color: '#4a4340' }); g.tor(1.75, .2, 6, 22, { at: [0, 0, 1.3], color: '#ff5a1e', glow: 1.7 }); for (let k = 0; k < 3; k++) { const a = k * 2.0944; g.box(13.5, 1.5, .9, { at: [Math.cos(a) * 6.8, Math.sin(a) * 6.8, 0], rot: [0, 0, a], color: '#847a72', grad: '#c2b6a6' }); g.box(1.4, 4.4, 1.6, { at: [Math.cos(a) * 13, Math.sin(a) * 13, 0], rot: [0, 0, a], color: '#c24a1e' }); g.box(11, .24, 1.0, { at: [Math.cos(a) * 6.4, Math.sin(a) * 6.4, 0], rot: [0, 0, a], color: '#ffb24a', glow: 1.3 }); } return g.build(); };
const pressGeo = () => { const g = new Geo(); g.box(W, HH * 2, 3.4, { at: [W / 2, 0, 0], color: '#4c4440', grad: '#6e625a' }); g.box(.8, HH * 2, 3.8, { at: [.2, 0, 0], color: '#cfc3b2' }); for (let i = 0; i < 7; i++) g.box(.9, 1.2, 4, { at: [.1, -9 + i * 3, 0], color: i % 2 ? '#ffb02e' : '#1a1412', glow: i % 2 ? .9 : 0 }); for (const y of [-6, 0, 6]) g.cyl(1.1, 1.1, 8, 12, { at: [W, y, 0], rot: [0, 0, Math.PI / 2], color: '#a39a90' }); return g.build(); };
const ribGeo = () => { const g = new Geo(); for (const s of [-1, 1]) { g.box(1.1, HH * 2, 1.6, { at: [s * (W - .4), 0, 0], color: '#2b2422', grad: '#4b3c34' }); g.box(.3, HH * 1.7, .4, { at: [s * (W - 1.1), 0, .6], color: '#ff7a2a', glow: 1.1 }); g.cyl(.55, .55, 11.5, 8, { at: [s * (W - 1.7), HH - 2.2, -5.5], rot: [Math.PI / 2, 0, 0], color: '#7c4a2a' }); g.cyl(.32, .32, 11.5, 8, { at: [s * (W - 1.5), HH - 3.6, -5.5], rot: [Math.PI / 2, 0, 0], color: '#8f8780' }); } g.box(W * 2, 1.2, 1.6, { at: [0, HH - .4, 0], color: '#2b2422' }); return g.build(); };

export class Mill extends World {
  static meta = { id: 'mill', name: 'The Decorticator', kick: 'Crush. Beat. Shake. Split.', brief: 'Thread the rollers. Close calls pay.', mode: 'fly', vehicle: 'fly', track: 'mill', length: 3600, speed: 45, y0: 0, bounds: [-11.5, 11.5, -7.5, 7.5], strafe: 21, forkX: 6, forkY: 0, hull: { hull: '#5b2a1a', trim: '#ffb040', dark: '#120d0c' }, type: '#ffd9a0', typeGlow: 1.6, intro: { x: 8, y: 6, ds: 80, look: 10 }, par: 190000, outroUp: 2 };
  build() {
    this.palette(IRON); const pw = (v, k) => Math.sign(v) * Math.pow(Math.abs(v), k);
    this.add(makeShell(a => { const t = a * 6.283; return [pw(Math.cos(t), .28) * W, pw(Math.sin(t), .28) * HH]; }, /* glsl */`
      void main(){vec3 v=normalize(vW-uCam);bool wall=abs(vP.x)>${(W - .6).toFixed(1)};float u=wall?vP.y:vP.x;vec2 q=vec2(u/3.6,vS/6.);vec2 f=fract(q),id=floor(q);
       vec3 n=wall?vec3(-sign(vP.x),0.,0.):vec3(0.,-sign(vP.y),0.);float ed=min(min(f.x,1.-f.x)*3.6,min(f.y,1.-f.y)*6.);
       float r=h21(id);vec3 a=mix(vec3(.075,.085,.09),vec3(.17,.17,.165),r);a*=.6+.7*fbm(vec2(u*.8,vS*.5));a=mix(a,vec3(.28,.10,.04),smoothstep(.5,.85,fbm(vec2(u*.4+9.,vS*.16)))*.75);
       a*=smoothstep(0.,.12,ed);vec2 rv=abs(fract(vec2(u*1.6,vS*1.6))-.5);float ri=step(ed,.5)*smoothstep(.17,.1,length(rv));a+=ri*.16;
       vec3 c=lit(a,normalize(n+(vn(vec2(u*3.,vS*3.))-.5)*.35),v,.55);
       float win=step(.72,r)*step(.18,f.x)*step(f.x,.82)*step(.2,f.y)*step(f.y,.8);float fl=fbm(vec2(u*1.1,vS*.5+uTime*1.6));if(wall)c=mix(c,vec3(3.6,1.05,.22)*(.35+1.3*fl)*(.8+.5*uBeat),win*(1.-step(.8,abs(fract(f.x*4.)-.5)*2.)));
       if(vP.y<-${(HH - .6).toFixed(1)}){float b=step(abs(vP.x),7.);float s=vS*1.+uTime*22.;float st=vn(vec2(vP.x*9.,s*.35))*.6+vn(vec2(vP.x*23.,s*.9))*.5;vec3 straw=mix(vec3(.30,.17,.05),vec3(1.05,.70,.26),st);c=mix(c,lit(straw*.8,vec3(0,1,0),v,.3)+straw*.35,b);c+=vec3(1.8,.6,.12)*smoothstep(.35,.0,abs(abs(vP.x)-7.2));}
       if(vP.y>${(HH - .6).toFixed(1)})c+=vec3(2.4,1.5,.7)*step(abs(vP.x),.5)*step(.3,f.y)*step(f.y,.7);
       gl_FragColor=vec4(atmo(c,vW),1.);}`, {}, { na: 64 }));
    const M1 = solid({ gloss: .7, glow: 2 }); const base = (m, s, x = 0, y = 0, rx = 0, rz = 0, sx = 1) => { trs(m, this.px(s) + x, this.py(s) + y, -s, rx, 0, rz, sx, 1, 1); return true; };
    this.strip(ribGeo(), M1, { step: 12, ahead: 330, place: (i, j, m, s) => base(m, s) });
    // hanging bast: golden curtains down the sides
    const f = new THREE.PlaneGeometry(1.6, 9, 2, 10).translate(0, -4.5, 0); const fm = mat(/* glsl */`attribute vec4 iA;varying vec2 vU;varying float vS;void main(){vU=uv;vS=iA.y;vec3 p=position;float t=1.-uv.y;p.x+=sin(uTime*2.+iA.y*30.+t*3.)*t*.7;p.z+=sin(uTime*3.1+iA.y*50.+t*4.)*t*1.1+t*t*1.5;gl_Position=toClip((instanceMatrix*vec4(p,1.)).xyz);}`,
      /* glsl */`varying vec2 vU;varying float vS;void main(){float x=vU.x*26.+sin(vU.y*7.+vS*20.)*.8;float id=floor(x);float h=h11(id+vS*91.);float e=h*.55;if(vU.y<e||abs(fract(x)-.5)>.36)discard;vec3 v=normalize(vW-uCam);vec3 a=mix(vec3(.62,.38,.12),vec3(1.1,.84,.42),h);vec3 c=a*(uSky*.5+uGnd*.6+uSunCol*(.35+.9*pow(max(dot(v,uSunDir),0.),2.)));gl_FragColor=vec4(atmo(c,vW),1.);}`, {}, { side: THREE.DoubleSide });
    this.strip(f, fm, { step: 7, per: 4, ahead: 200, place: (i, j, m, s) => H(i, j) > .35 && base(m, s + H(i, j, 1) * 6, (j % 2 ? 1 : -1) * (8.6 + H(i, j, 2) * 3.6), HH - .6, 0, 0, 1 + H(i, j, 3)) });
    this.mote(makeMotes({ n: 900, box: [28, 21, 90], size: .11, color: '#ffe0a0', color2: '#c78a3a', bright: 1.5, additive: false, shape: 1, spin: 3, stretch: 0, drift: [0, -1.2, -9] })); this.mote(makeMotes({ n: 420, box: [28, 21, 80], size: .05, color: '#ffae40', bright: 3, drift: [0, 1, 0] }));
    const dyn = (geo, cap) => { const s = this.strip(geo, M1, { step: 1e6, per: cap, place: () => false }); this.strips.splice(this.strips.indexOf(s), 1); return s.pool; }; this.pr = dyn(rollerGeo(), 10); this.pf = dyn(flailGeo(), 6); this.pp = dyn(pressGeo(), 12); this.base = base;
  }
  floor() { return -7.5; }
  gapY(o) { return (o.y || 0) + (o.move ? Math.sin(U.uTime.value * 1.5 + o.s) * o.move : 0); }
  open(o) { return 3.4 + 2.6 * (.5 + .5 * Math.sin(U.uTime.value * 1.7 + o.s)) + (o.x ? 0 : .6); }
  update(dt) {
    super.update(dt); const m = new THREE.Matrix4(), T = U.uTime.value, { pr, pf, pp } = this; pr.begin(); pf.begin(); pp.begin();
    for (const o of this.run.obs) { if (o.gone) continue; if (o.kind === 'rollers') { const g = this.gapY(o), h = o.h || 3.3; this.base(m, o.s, 0, g + h + 3.3, T * 3); pr.push(m); this.base(m, o.s, 0, g - h - 3.3, -T * 3); pr.push(m); } else if (o.kind === 'flail') { this.base(m, o.s, o.x || 0, o.y || 0, 0, this.ang(o)); pf.push(m); } else { const w = this.open(o); this.base(m, o.s, (o.x || 0) + w); pp.push(m); this.base(m, o.s, (o.x || 0) - w, 0, 0, Math.PI); pp.push(m); } } pr.end(); pf.end(); pp.end();
  }
  ang(o) { return (o.v || .8) * U.uTime.value + o.s; }
  collide(o, x, y) {
    if (o.gone) return null; if (o.kind === 'rollers') { const d = Math.abs(y - this.gapY(o)), h = o.h || 3.3; return d > h - .3 ? 'hit' : d > h - 1.8 ? 'near' : null; }
    if (o.kind === 'press') { const d = Math.abs(x - (o.x || 0)), w = this.open(o); return d > w - .3 ? 'hit' : d > w - 1.9 ? 'near' : null; }
    const dx = x - (o.x || 0), dy = y - (o.y || 0), r = Math.hypot(dx, dy), a = Math.atan2(dy, dx); if (r < 2.2) return 'hit'; let b = 9; for (let k = 0; k < 3; k++) { let q = a - this.ang(o) - k * 2.0944; q = Math.atan2(Math.sin(q), Math.cos(q)); b = Math.min(b, Math.abs(q)); } const d = Math.sin(Math.min(b, 1.57)) * r; return d < 1.25 ? 'hit' : d < 2.8 ? 'near' : null;
  }
  smash(o) { o.gone = true; const v = this.run.at(o.s + 4, this.run.x, this.run.y, new THREE.Vector3()); this.run.game.fx.pop(v, { n: 60, color: '#ffb050', color2: '#fff0c0', leaves: 0, power: 26, vz: -this.run.speed * .8, size: .3 }); this.run.game.audio.fx('boom'); this.run.add(400); }
  finale() {
    const r = this.run, grp = new THREE.Group(); const kg = new THREE.TorusKnotGeometry(6.2, 1.7, 190, 12, 2, 5); const km = mat('varying vec2 vU;varying vec3 vN;void main(){vU=uv;vN=normalize(mat3(modelMatrix)*normal);vec3 p=position+normal*sin(uv.x*90.+uTime*3.)*.12;gl_Position=toClip((modelMatrix*vec4(p,1.)).xyz);}',
      'varying vec2 vU;varying vec3 vN;void main(){vec3 v=normalize(vW-uCam);float tw=vU.x*520.+vU.y*10.;float s=.5+.5*sin(tw*6.283);float h=h11(floor(tw));vec3 a=mix(vec3(.30,.13,.05),vec3(.95,.62,.25),s*.7+h*.3);vec3 c=lit(a,normalize(vN),v,.35);c+=vec3(1.6,.35,.05)*smoothstep(.55,1.,vn(vU*vec2(60.,3.)+vec2(uTime,0.)))*.8;gl_FragColor=vec4(atmo(c,vW),1.);}'); const k = new THREE.Mesh(kg, km); grp.add(k); const sh = new Geo(); sh.cyl(1.2, 1.2, 30, 12, { rot: [0, 0, Math.PI / 2], color: '#8d827a' }); grp.add(new THREE.Mesh(sh.build(), solid({ gloss: .8 })));
    const parts = []; for (let i = 0; i < 6; i++) parts.push({ at: (t) => { const a = i / 6 * 6.283 + t * .7; return [Math.cos(a) * 6.4, Math.sin(a) * 4.6, 2.6 + Math.sin(a * 2)]; }, r: 1.2, hp: 14 }); parts.push({ at: [0, 0, 2.8], r: 2.1, hp: 30, late: true });
    r.boss = new Boss(r, { name: 'THE JAM', mesh: grp, parts, lead: 48, y: 0, amp: 3.5, pose: (b) => { k.rotation.x = b.t * .5; k.rotation.z = b.t * .7; b.y = Math.sin(b.t * .8) * 1.5; }, attack: (b) => { b.k = (b.k || 0) + 1; if (b.k % 4 === 0) { r.obs.push({ s: r.s + 170, kind: b.k % 8 ? 'press' : 'rollers', x: 0, y: (Math.random() - .5) * 6, t: 0, h: 3.6 }); } const n = b.hp < .5 ? 7 : 5; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + b.t; r.shoot({ s: b.s - 4, x: b.x + Math.cos(a) * 6, y: b.y + Math.sin(a) * 5 }, 42, 5); } if (Math.random() < .5) r.spawn(r.s + 200, 'bolt', 'ring', 5, { x: 0, y: 0, b: 'pace', hold: 4, gap: 5 }); return b.hp < .5 ? 1.5 : 2.2; } });
  }
  script() {
    const r = this.run, Rl = (f, y, o) => r.hazard(f, 'rollers', { y, ...o }), Fl = (f, o) => r.hazard(f, 'flail', o), Pr = (f, x) => r.hazard(f, 'press', { x });
    r.seedsAt(.03, 'helix', 18, { x: 0, y: 0 }); r.find(.07, 'bast', -5, 1, { dy: 6, w: 26 }); Rl(.105, 0, { h: 4 }); r.wave(.13, 'bolt', 'v', 5, { x: 0, y: 1 }); Rl(.165, 3); r.seedsAt(.18, 'sine', 14, { x: 0, y: -2 }); Rl(.205, -3); r.wave(.225, 'bolt', 'ring', 6, { x: 0, y: 0, b: 'pace', hold: 5, fire: 2.8 }); r.fork(.275, 0); Fl(.31, { x: 0, y: 0, v: .7 }); r.seedsAt(.32, 'helix', 16, { x: 5, y: 2 });
    r.wave(.345, 'bottle', 'line', 4, { b: 'charge', hold: 1.4, y: 0, x: 0, gap: 6 }); r.find(.385, 'hurd', 6, -1, { dy: 7, w: 26 }); Pr(.42, 0); Pr(.45, -4); Pr(.48, 4); r.wave(.495, 'bolt', 'snake', 7, { x: 0, y: 1, fire: 3 }); Rl(.53, 0, { move: 3 }); r.ring(.545, 0, 0); r.wave(.56, 'jelly', 'ring', 5, { x: 0, y: 0, fire: 2.6 }); r.find(.6, 'paper', -5, 2, { dy: 5 }); r.fork(.635, 1); Fl(.665, { x: -3, y: 0, v: -1 }); Fl(.69, { x: 3, y: 0, v: 1 });
    r.seedsAt(.705, 'helix', 22, { x: 0, y: 0 }); r.wave(.725, 'bolt', 'v', 7, { x: 0, y: 2, b: 'pace', hold: 5, fire: 2.2 }); Rl(.765, 3, { move: 2 }); Pr(.785, 3); Rl(.805, -3, { move: 2 }); r.find(.84, 'jam', 5, 0, { dy: 6, w: 26 }); r.wave(.865, 'bottle', 'ring', 7, { x: 0, y: 0, b: 'charge', hold: 1.3, stagger: .3 }); Fl(.9, { x: 0, y: 0, v: 1.5 }); Pr(.92, 0); r.seedsAt(.935, 'sine', 20, { x: 0, y: 0 }); r.wave(.96, 'bolt', 'wall', 7, { y: 0, fire: 2.4 });
  }
}
