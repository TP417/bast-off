// Models + instanced pools for everything that moves: the Polys (plastic waste), seeds, capsules, gates.
import { THREE, U, mat, solid, Geo, Pool, canvasTex, trs, M } from '../gfx/shared.js';

const wasteTex = () => canvasTex(1024, 512, (g, W, H) => {
  g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(255,255,255,.0)'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#e2231a'; g.textAlign = 'center'; g.font = '700 italic 62px Barlow, sans-serif';
  for (let i = 0; i < 6; i++) { g.globalAlpha = 1; g.fillText('THANK YOU', W * .125, 74 + i * 78); g.fillText('THANK YOU', W * .375, 74 + i * 78); }
  g.fillStyle = '#1257c9'; g.fillRect(W / 2, 0, W / 2, H); g.fillStyle = '#fff'; g.font = '92px Dela, sans-serif'; g.fillText('SINGLE', W * .75, 170); g.fillText('USE', W * .75, 280); g.font = '700 italic 60px Barlow, sans-serif'; g.fillStyle = '#ffd21f'; g.fillText('FOREVER WASTE', W * .75, 400);
});

const FILM_V = /* glsl */`attribute float k;attribute vec3 color;
#ifdef USE_INSTANCING
attribute vec4 iA;
#endif
varying vec3 vN,vC;varying vec2 vU;varying float vK;varying vec4 vA;uniform float uWob;
void main(){vec3 p=position;vU=uv;vK=k;vC=color;mat4 m=modelMatrix;vA=vec4(0.);
#ifdef USE_INSTANCING
m=m*instanceMatrix;vA=iA;
#endif
 float ph=vA.y*6.28;float pul=sin(uTime*3.4+ph);
 if(k<=0.){float e=smoothstep(.9,-.35,p.y);p.xz*=1.+uWob*(.16*pul*e+.05*sin(atan(p.z,p.x)*5.+uTime*5.+ph)*e);p.y*=1.-uWob*.09*pul;}
 else{p.x+=sin(uTime*2.8+ph+k*4.+p.z*3.)*k*.42*uWob;p.z+=cos(uTime*2.3+ph+k*3.4+p.x*2.)*k*.42*uWob;p.y+=.1*pul*uWob;}
 vec4 w=m*vec4(p,1.);vN=normalize(mat3(m)*normal);gl_Position=toClip(w.xyz);}`;
const FILM_F = /* glsl */`varying vec3 vN,vC;varying vec2 vU;varying float vK;varying vec4 vA;uniform sampler2D t;uniform vec3 uFilm;uniform float uAlpha;
void main(){vec3 v=normalize(vW-uCam);vec3 n=normalize(vN);if(dot(n,v)>0.)n=-n;float fr=pow(1.-abs(dot(n,v)),2.);
 float cr=vn(vU*vec2(40.,14.)+vA.y*9.);n=normalize(n+(cr-.5)*.7);
 vec4 pr=texture2D(t,vU);float ink=vU.x<0.?0.:pr.a;vec3 a=mix(vC*uFilm,pr.rgb,ink);
 vec3 h=normalize(uSunDir-v);float sp=pow(max(dot(n,h),0.),40.);float back=pow(max(dot(v,uSunDir),0.),2.);
 vec3 c=a*(uSky*1.0+uGnd*.6+uSunCol*(.35+.5*max(dot(n,uSunDir),0.)+back*.8))+uSunCol*sp*1.4+a*fr*(uSky*1.4+uSunCol*.3)+uFilm*.16;
 c=mix(c,vec3(3.4,2.5,1.5),vA.x);float al=mix(uAlpha*(.45+.55*cr)+fr*.6,1.,max(ink,vA.x))*(1.-vK*.55);
 gl_FragColor=vec4(atmo(c,vW),clamp(al,0.,1.));}`;
export const filmMat = (film = '#eef6ff', alpha = .5, wob = 1, tex) => mat(FILM_V, FILM_F, { t: { value: tex }, uFilm: { value: new THREE.Color(film) }, uAlpha: { value: alpha }, uWob: { value: wob } }, { transparent: true, side: THREE.DoubleSide, depthWrite: false });

/** Carrier-bag jellyfish: dome, two handles, shredded tail. */
export function bagGeo() {
  const p = [], n = [], uv = [], k = [], c = [], ix = []; const push = (x, y, z, nx, ny, nz, u, v, kk) => { p.push(x, y, z); n.push(nx, ny, nz); uv.push(u, v); k.push(kk); c.push(1, 1, 1); return p.length / 3 - 1; };
  const NU = 26, NV = 10; for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const a = i / NU * Math.PI * 2, t = j / NV, ph = t * 1.95, r = Math.sin(ph) * (1 + .05 * Math.sin(a * 7)), y = Math.cos(ph) * 1.05; push(Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(a) * Math.sin(ph), Math.cos(ph), Math.sin(a) * Math.sin(ph), (i / NU) * .5, 1 - (t * 1.1 - .1), 0); }
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + NU + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  for (let s = 0; s < 11; s++) { const a = s / 11 * Math.PI * 2, L = 1.6 + (s * 37 % 10) * .16, w = .10 + (s % 3) * .05; let q = -1; for (let i = 0; i <= 7; i++) { const t = i / 7, x = Math.cos(a) * .9 * (1 - t * .25), z = Math.sin(a) * .9 * (1 - t * .25), y = -.38 - t * L; const ww = w * (1 - t * .6); const l = push(x - Math.sin(a) * ww, y, z + Math.cos(a) * ww, Math.cos(a), 0, Math.sin(a), -1, 0, .05 + t * .95); push(x + Math.sin(a) * ww, y, z - Math.cos(a) * ww, Math.cos(a), 0, Math.sin(a), -1, 0, .05 + t * .95); if (q >= 0) ix.push(q, q + 1, l, q + 1, l + 1, l); q = l; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('k', new THREE.Float32BufferAttribute(k, 1)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g;
}
function bottleGeo() {
  const pr = [[0, -1.5], [.42, -1.5], [.5, -1.4], [.5, -.75], [.45, -.7], [.5, -.65], [.5, .35], [.45, .4], [.48, .5], [.4, .85], [.2, 1.15], [.17, 1.35], [.22, 1.36], [.22, 1.62], [0, 1.62]];
  const g = new THREE.LatheGeometry(pr.map(a => new THREE.Vector2(...a)), 18), P = g.attributes.position, c = [], k = [], uv = g.attributes.uv; const cap = new THREE.Color('#1f7bff');
  for (let i = 0; i < P.count; i++) { const y = P.getY(i); y > 1.3 ? c.push(cap.r * 1.6, cap.g * 1.6, cap.b * 1.6) : c.push(.75, .95, 1); k.push(0); const u = uv.getX(i); if (y > -.72 && y < .37) uv.setXY(i, .5 + (u * 2 % 1) * .499, (y + .7) / 1.06); else uv.setXY(i, -1, 0); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(k, 1)); g.rotateX(Math.PI / 2); return g;
}
const tyreGeo = () => { const g = new Geo(); g.tor(1, .44, 12, 30, { color: '#17171a', scale: [1, 1, .95] }); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; g.box(.13, .1, .86, { at: [Math.cos(a) * 1.43, Math.sin(a) * 1.43, 0], rot: [0, (i % 2 ? .35 : -.35), a], color: '#26262b' }); } g.tor(.72, .05, 6, 24, { at: [0, 0, .36], color: '#d8d2c4' }); g.tor(.72, .05, 6, 24, { at: [0, 0, -.36], color: '#d8d2c4' }); g.tor(.62, .06, 6, 24, { color: '#ff4b26', glow: .7 }); return g.build(); };
const boltGeo = () => { const g = new Geo(); g.cyl(1, 1, .55, 6, { color: '#8d8a86', grad: '#c9c1b2', flat: true }); g.cyl(.42, .42, 2.3, 10, { at: [0, -1, 0], color: '#6f6a66' }); for (let i = 0; i < 8; i++) g.tor(.44, .06, 5, 12, { at: [0, -.5 - i * .2, 0], rot: [Math.PI / 2, .1, 0], color: '#a79f92' }); g.cyl(.5, .5, .1, 14, { at: [0, .3, 0], color: '#ff5a1f', glow: 1.2 }); return g.build(); };
const lintGeo = () => { const g = new Geo(); g.add(new THREE.IcosahedronGeometry(.62, 1), { color: '#2b2f55', flat: true }); g.sph(.42, 10, 8, { color: '#ff3d7f', glow: .8 }); for (let i = 0; i < 46; i++) { const y = 1 - (i + .5) / 46 * 2, a = i * 2.39996, r = Math.sqrt(1 - y * y), d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)); g.add(new THREE.ConeGeometry(.055, .95 + (i % 3) * .25, 4), { at: [d.x * .95, d.y * .95, d.z * .95], rot: [e.x, e.y, e.z], color: '#3a4bd8', grad: '#9fd0ff' }); } return g.build(); };
function mothGeo() {
  const g = new Geo(); g.sph(.2, 8, 6, { scale: [1, 1, 3.2], color: '#7a4a22', grad: '#e8c07a' }); g.sph(.17, 8, 6, { at: [0, .03, -.66], color: '#3a2412' }); for (const s of [-1, 1]) { g.sph(.07, 6, 5, { at: [s * .13, .07, -.76], color: '#ff5a2a', glow: 1.2 }); g.cyl(.012, .012, .5, 4, { at: [s * .12, .22, -.92], rot: [-.8, 0, -s * .5], color: '#3a2412' }); }
  const w = (s) => { const sh = new THREE.Shape(); sh.moveTo(0, .35); sh.bezierCurveTo(.5, .95, 1.6, .85, 1.75, .45); sh.bezierCurveTo(1.6, .1, .9, -.05, .55, -.08); sh.bezierCurveTo(1.1, -.3, 1.15, -.85, .7, -.95); sh.bezierCurveTo(.4, -.9, .1, -.5, 0, -.25); const q = new THREE.ShapeGeometry(sh, 8); q.rotateX(-Math.PI / 2); q.scale(s, 1, 1); if (s < 0) { const i = q.index.array; for (let j = 0; j < i.length; j += 3) { const t = i[j]; i[j] = i[j + 1]; i[j + 1] = t; } } return q; };
  g.add(w(1), { color: '#e8b45a' }); g.add(w(-1), { color: '#e8b45a' }); return g.build();
}
const mothMat = () => mat(/* glsl */`attribute vec3 color;attribute float glow;attribute vec4 iA;varying vec3 vN,vC,vL;varying float vG;varying vec4 vA;void main(){vec3 p=position;vL=p;vA=iA;float w=smoothstep(.22,.5,abs(p.x));float f=sin(uTime*22.+iA.y*9.)*.9+.25;float a=f*w;p=vec3(sign(p.x)*abs(p.x)*cos(a),p.y+abs(p.x)*sin(a),p.z);vC=color;vG=glow;vec4 q=instanceMatrix*vec4(p,1.);vN=normalize(mat3(instanceMatrix)*vec3(-sign(position.x)*sin(a)*w,1.,0.)+normal*.3);gl_Position=toClip(q.xyz);}`,
  /* glsl */`varying vec3 vN,vC,vL;varying float vG;varying vec4 vA;void main(){vec3 v=normalize(vW-uCam);vec3 c=vC;float x=abs(vL.x);if(x>.24){float z=vL.z;float b=smoothstep(.06,.0,abs(fract((x*1.1+z*.35)*2.6+.08*sin(z*14.))-.5)-.1);c=mix(c,vec3(.42,.19,.07),b*.85);float e=length(vec2(x-1.05,z+.42));c=mix(c,vec3(.08,.04,.03),step(e,.17));c=mix(c,vec3(1.,.55,.2),step(e,.1));c*=1.+.4*smoothstep(1.2,1.75,x);}
  vec3 l=lit(c,normalize(vN),v,.1)+c*uSunCol*pow(max(dot(v,uSunDir),0.),2.)*.9+vC*vG*3.;l=mix(l,vec3(3.2,2.4,1.5),vA.x);gl_FragColor=vec4(atmo(l,vW),1.);}`, {}, { side: THREE.DoubleSide });

export const TYPES = {
  jelly: { r: 2.0, hp: 3, val: 150, size: 1.7, spin: 0 }, bottle: { r: 1.4, hp: 1, val: 120, size: 1.15 }, tyre: { r: 1.9, hp: 4, val: 200, size: 1.25 },
  bolt: { r: 1.4, hp: 2, val: 150, size: 1.05 }, lint: { r: 1.5, hp: 2, val: 140, size: 1.15 }, moth: { r: 1.5, hp: 1, val: 110, size: 1.25 },
};

export class Entities {
  constructor() {
    const g = this.group = new THREE.Group(), tex = this.tex = wasteTex(); this.pools = {
      jelly: new Pool(bagGeo(), filmMat('#eef4ff', .55, 1, tex), 34), bottle: new Pool(bottleGeo(), filmMat('#bfe6ff', .55, 0, tex), 40), tyre: new Pool(tyreGeo(), solid({ gloss: .35 }), 30), bolt: new Pool(boltGeo(), solid({ gloss: .8 }), 30), lint: new Pool(lintGeo(), solid({ gloss: .3 }), 34), moth: new Pool(mothGeo(), mothMat(), 40),
    };
    this.pools.jelly.mesh.renderOrder = this.pools.bottle.mesh.renderOrder = 60;
    const sg = new Geo(); sg.sph(.34, 10, 8, { scale: [1, 1.45, 1], color: '#a8641e', grad: '#ffd873' }); sg.tor(.35, .025, 4, 14, { rot: [0, 0, 0], scale: [1, 1.42, 1], color: '#5a3413' });
    this.seeds = new Pool(sg.build(), mat(/* glsl */`attribute vec3 color;attribute float glow;attribute vec4 iA;varying vec3 vN,vC;varying vec4 vA;varying vec3 vL;void main(){vL=position;vA=iA;vC=color;mat4 m=instanceMatrix;vN=normalize(mat3(m)*normal);gl_Position=toClip((m*vec4(position,1.)).xyz);}`,
      /* glsl */`varying vec3 vN,vC,vL;varying vec4 vA;void main(){vec3 v=normalize(vW-uCam);vec3 n=normalize(vN);float m=smoothstep(.45,.6,vn(vL.xy*9.+vL.z*7.));vec3 a=mix(vC,vC*.45,m*.6);vec3 c=lit(a,n,v,.7)+a*(.9+.9*uBeat)+vec3(1.,.7,.25)*pow(1.-abs(dot(n,v)),2.5)*1.6;gl_FragColor=vec4(atmo(c,vW),1.);}`), 140);
    const cg = new Geo(); cg.add(new THREE.OctahedronGeometry(1.1, 0), { color: '#ffd46a', glow: .55, flat: true, scale: [1, 1.35, 1] }); cg.tor(1.75, .07, 6, 40, { color: '#fff0c0', glow: 1.1 }); cg.tor(2.05, .035, 6, 40, { rot: [1.2, 0, 0], color: '#bfe86a', glow: 1.3 });
    this.caps = new Pool(cg.build(), solid({ gloss: .9 }), 6);
    const rg = new Geo(); rg.tor(3.6, .16, 8, 48, { color: '#ffb648', glow: 1.0 }); rg.tor(3.95, .06, 6, 48, { color: '#fff1cd', glow: 1.4 }); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; rg.tor(.25, .05, 4, 10, { at: [Math.cos(a) * 3.6, Math.sin(a) * 3.6, 0], rot: [Math.PI / 2, 0, a], color: '#8a5a2a' }); }
    this.rings = new Pool(rg.build(), solid({ gloss: .6 }), 8);
    const nm = mat(`attribute vec4 iA;varying vec3 vN;varying vec4 vA;void main(){vA=iA;vN=normal;gl_Position=toClip((instanceMatrix*vec4(position,1.)).xyz);}`, `varying vec3 vN;varying vec4 vA;void main(){vec3 v=normalize(vW-uCam);float f=1.-abs(dot(normalize(vN),v));vec3 c=mix(vec3(3.2,2.6,3.),vec3(2.6,.12,.7),smoothstep(.15,.6,f));gl_FragColor=vec4(c,1.);}`);
    this.shots = new Pool(new THREE.SphereGeometry(.42, 10, 8), nm, 60);
    for (const p of [...Object.values(this.pools), this.seeds, this.caps, this.rings, this.shots]) g.add(p.mesh); this.m = M();
  }
}
