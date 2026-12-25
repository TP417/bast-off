// Shared uniforms, GLSL chunks and small geometry helpers.
// Every material in the game spreads `U`, so one write per frame lights the whole world.
import * as THREE from '../../vendor/three.module.min.js';
export { THREE };

const c = (hex) => ({ value: new THREE.Color(hex) });
const f = (v) => ({ value: v });

export const U = {
  uTime: f(0), uCam: f(new THREE.Vector3()), uSpeed: f(40), uDt: f(0.016),
  uSunDir: f(new THREE.Vector3(0, 0.2, -1).normalize()),
  uSunCol: c('#ffb070'), uSky: c('#8899aa'), uGnd: c('#332211'), uRim: c('#ff9955'),
  uFogCol: c('#cc8866'), uFogSun: c('#ffcc88'), uFogDen: f(0.006), uFogFall: f(0.02), uFogBase: f(0),
  uBend: f(0.00012),
  uPx: f(new THREE.Vector4(0, 0, 0, 0)), uPy: f(new THREE.Vector4(0, 0, 0, 0)),
  uGAmp: f(0), uBeat: f(0), uOver: f(0),
  uHead: f(new THREE.Vector4(0, 0, -1, 0)), // camera-mounted headlights: direction + strength
};

export const NOISE = /* glsl */`
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
`;

export const COMMON = /* glsl */`
uniform float uTime,uSpeed,uFogDen,uFogFall,uFogBase,uBend,uGAmp,uBeat,uOver;
uniform vec3 uCam,uSunDir,uSunCol,uSky,uGnd,uRim,uFogCol,uFogSun;
uniform vec4 uPx,uPy,uHead;
float pathX(float s){return uPx.x*sin(s*uPx.y)+uPx.z*sin(s*uPx.w+1.7);}
float pathY(float s){return uPy.x*sin(s*uPy.y+.6)+uPy.z*sin(s*uPy.w);}
float ground(vec2 p){return uGAmp*(sin(p.x*.013+p.y*.0071)*1.7+sin(p.x*.0213-p.y*.0171+1.3)*1.1+sin(p.y*.031+p.x*.004)*.7);}
${NOISE}`;

export const VERT = /* glsl */`${COMMON}
varying vec3 vW;
vec4 toClip(vec3 wp){vW=wp;vec3 d=wp-uCam;wp.y-=dot(d.xz,d.xz)*uBend;return projectionMatrix*viewMatrix*vec4(wp,1.);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
`;

export const FRAG = /* glsl */`precision highp float;${COMMON}
varying vec3 vW;
vec3 fogColor(vec3 v){float s=max(dot(v,uSunDir),0.);return mix(uFogCol,uFogSun,s*s*s*.55+pow(s,24.)*.45);}
vec3 atmo(vec3 col,vec3 wp){vec3 d=wp-uCam;float l=length(d);vec3 v=d/max(l,.001);
 float h=exp(-max(wp.y-uFogBase,0.)*uFogFall);float f=1.-exp(-l*uFogDen*(.3+.7*h));
 return mix(col,fogColor(v),clamp(f,0.,1.));}
vec3 head(vec3 n){if(uHead.w<=0.)return vec3(0.);vec3 d=vW-uCam;float l=length(d);d/=l;float c=smoothstep(.86,.985,dot(d,uHead.xyz));return vec3(1.,.82,.55)*uHead.w*c*(.35+.65*max(dot(n,-d),0.))/(1.+l*l*.0011);}
vec3 lit(vec3 alb,vec3 n,vec3 v,float gloss){
 float nl=dot(n,uSunDir);vec3 amb=mix(uGnd,uSky,n.y*.5+.5);
 float wrap=max(nl*.75+.25,0.);
 vec3 c=alb*(amb+uSunCol*wrap*wrap+head(n));
 vec3 h=normalize(uSunDir-v);float sp=pow(max(dot(n,h),0.),8.+gloss*120.);
 float fr=pow(clamp(1.+dot(n,v),0.,1.),4.);
 c+=uSunCol*sp*gloss*1.6+mix(uGnd,uSky,clamp(reflect(v,n).y*.5+.5,0.,1.))*fr*gloss+uRim*fr*.35*(.4+.6*max(dot(v,uSunDir),0.));
 return c;}
`;

/** ShaderMaterial wired to the shared uniforms. */
export function mat(vert, frag, uniforms = {}, opts = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: VERT + vert, fragmentShader: FRAG + frag,
    uniforms: { ...U, ...uniforms }, ...opts,
  });
}

// ---------------------------------------------------------------- lit solids
const SOLID_V = /* glsl */`
attribute vec3 color; attribute float glow;
#ifdef USE_INSTANCING
attribute vec4 iA;
#endif
varying vec3 vN,vC;varying float vG;varying vec3 vL;varying vec4 vA;
uniform float uSway;
void main(){
 vec3 p=position;vec3 n=normal;vL=position;vA=vec4(0.);
 mat4 m=modelMatrix;
 #ifdef USE_INSTANCING
 m=m*instanceMatrix;vA=iA;
 #endif
 vec4 w=m*vec4(p,1.);
 w.x+=sin(uTime*1.3+w.y*.4+w.z*.05)*uSway*p.y;
 vN=normalize(mat3(m)*n);vC=color;vG=glow;
 gl_Position=toClip(w.xyz);
}`;
const SOLID_F = /* glsl */`
varying vec3 vN,vC;varying float vG;varying vec3 vL;varying vec4 vA;
uniform float uGloss,uWeave,uGlow;uniform vec3 uTint;
void main(){
 vec3 v=normalize(vW-uCam);vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;
 vec3 a=vC*uTint;float g=uGloss;
 if(uWeave>0.){vec2 q=(abs(vN.y)>.6?vW.xz:(abs(vN.x)>.6?vW.zy:vW.xy))*uWeave;
  float ch=step(.5,fract((floor(q.x)+floor(q.y))*.5));vec2 fq=fract(q)-.5;
  float th=ch>.5?1.-fq.x*fq.x*3.2:1.-fq.y*fq.y*3.2;a*=.55+.6*th;g*=th;}
 vec3 col=lit(a,n,v,g);
 col+=vC*vG*uGlow;
 col=mix(col,vec3(3.2,2.4,1.5),vA.x);
 gl_FragColor=vec4(atmo(col,vW),1.);
}`;
export function solid({ gloss = 0.15, weave = 0, sway = 0, glow = 3, tint = '#ffffff', ...opts } = {}) {
  return mat(SOLID_V, SOLID_F, {
    uGloss: f(gloss), uWeave: f(weave), uSway: f(sway), uGlow: f(glow), uTint: c(tint),
  }, opts);
}

// ---------------------------------------------------------------- geometry builder
/** Collects primitives into one merged geometry with vertex colour + glow. */
export class Geo {
  constructor() { this.parts = []; }
  /** @param {THREE.BufferGeometry} g */
  add(g, { color = '#ffffff', glow = 0, at = [0, 0, 0], rot = [0, 0, 0], scale = 1, grad = null, flat = false } = {}) {
    g = g.index ? g.toNonIndexed() : g;
    const s = Array.isArray(scale) ? scale : [scale, scale, scale];
    g.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...s)));
    if (flat) g.computeVertexNormals();
    const n = g.attributes.position.count, col = new Float32Array(n * 3), gl = new Float32Array(n);
    const a = new THREE.Color(color), b = grad ? new THREE.Color(grad) : a, t = new THREE.Color();
    g.computeBoundingBox(); const y0 = g.boundingBox.min.y, dy = Math.max(1e-4, g.boundingBox.max.y - y0);
    for (let i = 0; i < n; i++) {
      t.copy(a).lerp(b, (g.attributes.position.getY(i) - y0) / dy);
      col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b; gl[i] = glow;
    }
    this.parts.push({ p: g.attributes.position.array, n: g.attributes.normal.array, c: col, g: gl });
    return this;
  }
  box(w, h, d, o) { return this.add(new THREE.BoxGeometry(w, h, d), o); }
  cyl(r1, r2, h, seg, o) { return this.add(new THREE.CylinderGeometry(r1, r2, h, seg, 1, o?.open || false), o); }
  sph(r, a, b, o) { return this.add(new THREE.SphereGeometry(r, a, b), o); }
  tor(r, t, a, b, o) { return this.add(new THREE.TorusGeometry(r, t, a, b, o?.arc || Math.PI * 2), o); }
  lathe(pts, seg, o) { return this.add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg), o); }
  tube(pts, r, seg, rs, o) {
    return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), o?.closed || false), seg, r, rs, o?.closed || false), o);
  }
  build() {
    const tot = this.parts.reduce((s, p) => s + p.p.length / 3, 0);
    const P = new Float32Array(tot * 3), N = new Float32Array(tot * 3), C = new Float32Array(tot * 3), G = new Float32Array(tot);
    let o = 0;
    for (const p of this.parts) { P.set(p.p, o * 3); N.set(p.n, o * 3); C.set(p.c, o * 3); G.set(p.g, o); o += p.p.length / 3; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('glow', new THREE.BufferAttribute(G, 1));
    this.parts = []; return g;
  }
}

/** InstancedMesh with a per-instance vec4 `iA` (x = hit flash, yzw = free use). */
export class Pool {
  constructor(geo, material, cap) {
    geo = geo.clone();
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iA', this.a);
    this.mesh = new THREE.InstancedMesh(geo, material, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.cap = cap; this.n = 0;
  }
  begin() { this.n = 0; }
  push(matrix, x = 0, y = 0, z = 0, w = 0) {
    if (this.n >= this.cap) return;
    this.mesh.setMatrixAt(this.n, matrix);
    const i = this.n * 4, a = this.a.array; a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = w; this.n++;
  }
  end() {
    this.mesh.count = this.n; this.mesh.visible = this.n > 0;
    if (this.n) { this.mesh.instanceMatrix.needsUpdate = true; this.a.needsUpdate = true; }
  }
  static(list) { this.begin(); for (const e of list) this.push(e.m, 0, e.a || 0, e.b || 0, e.c || 0); this.end(); return this; }
}

export function canvasTex(w, h, draw, { repeat = false, mips = true } = {}) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (!mips) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
  return t;
}

const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler();
export function trs(m, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
}
export const M = () => new THREE.Matrix4();
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function disposeTree(o) {
  o.traverse(n => { if (n.geometry) n.geometry.dispose(); if (n.material) for (const m of [].concat(n.material)) { if (!m.userData.keep) m.dispose(); } });
}
