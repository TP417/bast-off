// 1. THE FIELD: dawn flight over and through standing fibre hemp.
import { World, THREE, U, mat, solid, Geo, H, trs, clamp, smooth } from './base.js';
import { makeHemp, makeTerrain, makeMotes } from '../gfx/nature.js';

export const DAWN = {
  top: '#0f3f56', mid: '#5f8a86', ridge: '#27474f', ridgeH: .16, sunR: .13, sunI: 2.6, disc: '#ff7a3c', cloud: [.46, .8, 1.0, .01], cloudCol: '#ffb48a',
  sun: [.12, .17, -1], sunCol: ['#ff8a48', 2.1], amb: ['#5f9aa8', .75], gnd: ['#4a3018', .6], rim: ['#ffb070', 1], fogC: ['#c97f63', 1], fogS: ['#ff9a5a', 1.05], fog: .0036, fogFall: .03, gAmp: 3, px: [18, .011, 9, .023], lift: '#123040', wipe: '#c98a3c', rays: .5,
};
const tree = () => { const g = new Geo(); g.cyl(.3, .5, 5, 6, { at: [0, 2.5, 0], color: '#2a1c12' }); for (let i = 0; i < 7; i++) g.sph(1.5 + Math.sin(i * 1.3) * .5, 7, 6, { at: [Math.sin(i * 2.4) * .7, 4 + i * 1.9, Math.cos(i * 2.4) * .7], scale: [1, 1.5, 1], color: '#16301f', grad: '#4b6b2c' }); return g.build(); };
const barn = () => { const g = new Geo(); g.box(14, 8, 20, { at: [0, 4, 0], color: '#6a2a1c', grad: '#9a4327' }); for (const s of [-1, 1]) g.box(9.2, .5, 21.5, { at: [s * 3.7, 10.1, 0], rot: [0, 0, -s * .62], color: '#3a2d2a' }); g.box(4.4, 5.4, .3, { at: [0, 2.7, 10.1], color: '#ffce84', glow: .5 }); g.box(1.6, 1.6, .3, { at: [0, 8.6, 10.1], color: '#ffce84', glow: .7 }); g.cyl(2.6, 2.6, 15, 16, { at: [11, 7.5, -4], color: '#a79a86', grad: '#d9c7a6' }); g.sph(2.6, 14, 8, { at: [11, 15, -4], color: '#b9ab95' }); return g.build(); };
const balloon = () => { const g = new Geo(); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; g.add(new THREE.SphereGeometry(6, 3, 16, a, 6.283 / 12), { scale: [1, 1.18, 1], color: i % 3 === 0 ? '#f0e2c4' : i % 3 === 1 ? '#c4452b' : '#e59a35' }); } g.cyl(2.2, 1.0, 2.6, 12, { at: [0, -7.2, 0], open: true, color: '#c4452b' }); for (const x of [-1, 1]) for (const z of [-1, 1]) g.cyl(.04, .04, 4, 4, { at: [x * .8, -10, z * .8], color: '#3a2d22' }); g.box(2.1, 1.5, 2.1, { at: [0, -12.4, 0], color: '#8a5a2c' }); g.sph(.5, 8, 6, { at: [0, -9.4, 0], color: '#ffb040', glow: 2.4 }); return g.build(); };
/** The colossus at the end of the field. */
export function harvester() {
  const grp = new THREE.Group(), b = new Geo();
  b.box(30, 19, 30, { at: [0, 15, -22], color: '#8c2b18', grad: '#c8472a' }); b.box(34, 3, 34, { at: [0, 25.5, -22], color: '#2a201c' }); b.box(15, 9, 9, { at: [0, 31, -11], color: '#241d1c' }); b.box(13.6, 5.6, .5, { at: [0, 31.6, -6.4], color: '#ffd58a', glow: .9 });
  for (const s of [-1, 1]) { b.box(3, 13, 17, { at: [s * 23, 8.4, -8], color: '#6e2314' }); b.tor(8, 2.8, 10, 26, { at: [s * 19, 9, -24], rot: [0, Math.PI / 2, 0], color: '#17120f' }); b.cyl(1.5, 1.8, 14, 12, { at: [s * 11, 33, -26], color: '#3a302c' }); for (let i = 0; i < 4; i++) b.sph(1.1, 10, 8, { at: [s * (5 + i * 2.8), 24.4, -4.6], color: '#fff0c0', glow: 3.2 }); }
  for (let i = 0; i < 15; i++) b.add(new THREE.ConeGeometry(.9, 9, 5), { at: [-21 + i * 3, 1.6, 4], rot: [Math.PI / 2, 0, 0], color: '#d8a64c', grad: '#5a3a1a' }); b.box(28, 12, 1, { at: [0, 11, -7.4], color: '#ff6a20', glow: 1.7 });
  const reel = new Geo(); reel.cyl(.8, .8, 44, 10, { rot: [0, 0, Math.PI / 2], color: '#2a201c' }); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; reel.cyl(.35, .35, 44, 6, { at: [0, Math.cos(a) * 7, Math.sin(a) * 7], rot: [0, 0, Math.PI / 2], color: '#e0a040' }); for (let i = 0; i < 5; i++) reel.box(.4, 7, .4, { at: [-20 + i * 10, Math.cos(a) * 3.5, Math.sin(a) * 3.5], rot: [a, 0, 0], color: '#a8361e' }); for (let i = 0; i < 22; i++) reel.cyl(.07, .1, 2.4, 4, { at: [-21 + i * 2, Math.cos(a) * 8, Math.sin(a) * 8], rot: [a, 0, 0], color: '#f0d9a0' }); }
  const m = solid({ gloss: .4, glow: 2 }); grp.add(new THREE.Mesh(b.build(), m)); const r = new THREE.Mesh(reel.build(), m); r.position.set(0, 9.5, 2); grp.add(r); grp.userData.reel = r; return grp;
}

export class Field extends World {
  static meta = { id: 'field', name: 'The Field', kick: 'Dawn. Four metres of green.', brief: 'Fly low. Skim the canopy for points.', mode: 'fly', vehicle: 'fly', track: 'field', length: 3500, speed: 44, y0: 8, bounds: [-24, 24, 4.4, 17], forkX: 8, forkY: 8.5, hull: { hull: '#7d5a34', trim: '#e0a845', dark: '#1f1710' }, type: '#fff0cf', typeGlow: .9, intro: { x: 34, y: 15, ds: 95, look: 40 }, par: 300000 };
  build() {
    this.palette(DAWN); const h = this.hemp = makeHemp(this.eng); h.un.uLane.value.set(-.6, 6.2, .0125, .4); this.add(h.group); this.add(makeTerrain(h));
    this.mote(makeMotes({ n: 1000, color: '#ffd890', bright: 1.5 }));
    const g = (x, z) => this.ground(x, z), M1 = solid({ gloss: .05, sway: .02 });
    this.strip(tree(), M1, { step: 34, per: 4, ahead: 900, place: (i, j, m, s) => { const sd = j % 2 ? 1 : -1, x = this.px(s) + sd * (75 + H(i, j) * 190), z = -s - H(i, j, 2) * 30, k = .8 + H(i, j, 3) * .8; if (H(i >> 2, j) < .35) return false; trs(m, x, g(x, z) - .5, z, 0, H(i, j, 4) * 6, 0, k); return true; } });
    this.strip(barn(), solid({ gloss: .1, glow: 3 }), { step: 620, ahead: 900, place: (i, j, m, s) => { const sd = i % 2 ? 1 : -1, x = this.px(s) + sd * 62, z = -s - 200; trs(m, x, g(x, z), z, 0, sd * -.6, 0, 1.25); return true; } });
    this.strip(balloon(), solid({ gloss: .15, glow: 2 }), { step: 240, per: 2, ahead: 1000, dynamic: true, place: (i, j, m, s) => { const x = this.px(s) + (H(i, j) - .5) * 330 + (j ? 70 : -70), z = -s - H(i, j, 1) * 160; trs(m, x, 42 + H(i, j, 2) * 46 + Math.sin(U.uTime.value * .3 + i * 2 + j) * 2.4, z, 0, U.uTime.value * .06 + i, Math.sin(U.uTime.value * .4 + i) * .04, 1 + H(i, j, 3) * .7); return true; } });
    // tower of the turbine and rotor are separate so the blades can turn
    const tw = new Geo(); tw.cyl(.9, 1.9, 62, 12, { at: [0, 31, 0], color: '#cfc7bb', grad: '#f3e4cc' }); tw.sph(1.8, 10, 8, { at: [0, 62, 1], scale: [1, 1, 2], color: '#e8dcc8' }); const bl = new Geo(); for (let k = 0; k < 3; k++) bl.add(new THREE.ConeGeometry(1.3, 28, 5).translate(0, 14, 0), { rot: [0, 0, k * 2.0944], scale: [1, 1, .25], color: '#efe4d2' });
    const tp = (i, m, s, y, r) => { const sd = i % 2 ? 1 : -1, x = this.px(s) + sd * (190 + H(i) * 80), z = -s - 60; trs(m, x, g(x, z) + y, z + (y ? 3 : 0), 0, 0, r, 1); return true; };
    this.strip(tw.build(), M1, { step: 210, ahead: 1000, place: (i, j, m, s) => tp(i, m, s, 0, 0) }); this.strip(bl.build(), M1, { step: 210, ahead: 1000, dynamic: true, place: (i, j, m, s) => tp(i, m, s, 62, U.uTime.value * 1.3 + i) });
  }
  at(s, x, y, out) { const X = this.px(s) + x; return out.set(X, this.ground(X, -s) + y, -s); }
  lane(s) { const L = this.hemp.un.uLane.value; return L.x + L.y * smooth(0, .55, Math.sin(s * L.z + L.w)); }
  floor(s, x) { return Math.abs(x) < this.lane(s) - .8 ? 1.7 : 4.0; }
  update(dt) {
    super.update(dt); const r = this.run, inCrop = Math.abs(r.x) > this.lane(r.s), low = r.y < 5.4 && inCrop; r.skim = low; this.skT = (this.skT || 0) - dt;
    if (low && r.phase === 'play') { r.score += dt * 420 * Math.min(8, 1 + Math.floor(r.chain / 6)); r.chainT = Math.max(r.chainT, .8); r.meter = r.over > 0 ? r.meter : clamp(r.meter + dt * .035, 0, 1); if (this.skT <= 0) { this.skT = .13; const v = r.at(r.s + 5, r.x + (Math.random() - .5) * 5, 3.6, new THREE.Vector3()); r.game.fx.pop(v, { n: 3, leaves: 2, power: 7, vz: -r.speed * .3, size: .12 }); r.game.audio.fx('skim'); } }
    if (this.hv) { this.hv.userData.reel.rotation.x -= dt * 2.4; }
  }
  finale() { this.run.finish(); }
  script() {
    const r = this.run, L = r.L; r.seedsAt(.035, 'sine', 16, { x: 0, y: 7 }); r.find(.075, 'tall', -7, 7); r.wave(.1, 'moth', 'v', 5, { y: 8 }); r.seedsAt(.13, 'arc', 14, { x: 6, y: 6, h: 7 }); r.wave(.155, 'jelly', 'line', 3, { y: 9, gap: 8 }); r.wave(.19, 'moth', 'snake', 7, { y: 8, b: 'pace', hold: 5 });
    r.fork(.235, 0); r.seedsAt(.262, 'helix', 18, { x: 0, y: 8 }); r.wave(.285, 'jelly', 'v', 5, { y: 10, fire: 3 }); r.find(.32, 'bees', 9, 6); r.wave(.345, 'moth', 'ring', 8, { x: 0, y: 9, b: 'flank', hold: 4 }); r.seedsAt(.37, 'sine', 18, { x: -5, y: 3.2, amp: 2 }); r.wave(.395, 'bottle', 'line', 4, { b: 'charge', hold: 1.6, y: 8, stagger: .5, gap: 6 }); r.ring(.42, 0, 9);
    r.wave(.445, 'jelly', 'ring', 6, { x: 0, y: 10, fire: 2.6 }); r.seedsAt(.47, 'arc', 16, { x: 0, y: 5, h: 9 }); r.find(.5, 'crowd', -9, 6); r.wave(.52, 'moth', 'v', 7, { b: 'pace', hold: 5, fire: 2.4, y: 9 }); r.wave(.56, 'jelly', 'scatter', 7, {}); r.fork(.61, 1); r.wave(.645, 'bottle', 'snake', 7, { y: 8 }); r.seedsAt(.665, 'helix', 20, { x: 4, y: 8 }); r.wave(.69, 'moth', 'ring', 9, { x: 0, b: 'flank', hold: 5, fire: 2.6, y: 9 });
    r.find(.735, 'days', 8, 7); r.wave(.755, 'jelly', 'line', 3, { size: 1.7, hp: 3, y: 10, gap: 11, fire: 1.8 }); r.ring(.79, -6, 8); r.wave(.8, 'bottle', 'v', 7, { b: 'charge', hold: 1.4, stagger: .35, y: 9 }); r.seedsAt(.83, 'sine', 24, { x: 0, y: 7 }); r.wave(.86, 'moth', 'snake', 10, { b: 'pace', hold: 6, fire: 3, y: 9 }); r.wave(.9, 'jelly', 'ring', 7, { x: 0, y: 10, fire: 2.2 }); r.seedsAt(.945, 'helix', 24, { x: 0, y: 8 });
    r.on(L * 1.03, () => { const h = this.hv = harvester(); r.at(L * 1.03 + 70, 0, 0, h.position); h.scale.setScalar(1.5); h.traverse(o => { o.frustumCulled = false; }); this.add(h); r.game.audio.fx('boom'); }, 700);
  }
}
