// Bursts, leaves, shock rings, homing "lash" ribbons, tracer seeds and the aiming overlay.
import { THREE, U, mat, Pool, Geo, solid, canvasTex, clamp } from './shared.js';
import { leafTex } from './nature.js';

class Burst {
  constructor(cap, leaf) {
    const g = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1); g.index = pl.index; g.attributes.position = pl.attributes.position; g.attributes.uv = pl.attributes.uv;
    const at = (n) => new THREE.InstancedBufferAttribute(new Float32Array(cap * n), n).setUsage(THREE.DynamicDrawUsage);
    this.p = at(4); this.v = at(4); this.c = at(4); this.p.array.fill(-999); g.setAttribute('aP', this.p); g.setAttribute('aV', this.v); g.setAttribute('aC', this.c); g.instanceCount = cap; this.cap = cap; this.i = 0; this.dirty = false;
    const V = /* glsl */`attribute vec4 aP,aV,aC;varying vec2 vU;varying vec4 vC;varying float vK;uniform float uGrav,uDrag;
      void main(){float t=uTime-aP.w,k=t/aV.w;vK=k;vU=uv;vC=aC;if(k<0.||k>1.){gl_Position=vec4(2.,2.,2.,1.);return;}
      float e=(1.-exp(-uDrag*t))/uDrag;vec3 p=aP.xyz+aV.xyz*e;p.y-=uGrav*t*t;vec3 vel=aV.xyz*exp(-uDrag*t);vel.y-=2.*uGrav*t;
      vec3 f=normalize(p-uCam);`;
    this.mesh = new THREE.Mesh(g, leaf
      ? mat(V + /* glsl */`float a=t*(3.+aC.a*5.)+aC.a*40.;vec3 r=normalize(cross(f,vec3(sin(a*.7),cos(a),.3)));vec3 u2=cross(r,f);vec2 q=rot(a*.6)*position.xy;q.x*=.3+.7*abs(cos(a*1.1));float s=length(aC.rgb)*(1.-k*k*.7);p+=vec3(sin(t*3.+aC.a*20.),0.,cos(t*2.6))*t*.5;gl_Position=toClip(p+(r*q.x+u2*q.y)*s);}`,
        /* glsl */`uniform sampler2D tL;varying vec2 vU;varying vec4 vC;varying float vK;void main(){vec4 t=texture2D(tL,vU);if(t.a<.45)discard;vec3 v=normalize(vW-uCam);vec3 c=t.rgb*(uSky*.7+uGnd*.4+uSunCol*(.35+.9*pow(max(dot(v,uSunDir),0.),2.)));gl_FragColor=vec4(atmo(c,vW),1.);}`,
        { tL: { value: leafTex() }, uGrav: { value: 1.1 }, uDrag: { value: 1.7 } }, { side: THREE.DoubleSide })
      : mat(V + /* glsl */`vec3 ax=vel-f*dot(vel,f);float al=length(ax);ax=al>.001?ax/al:vec3(0,1,0);vec3 si=normalize(cross(ax,f));float s=aC.a*(1.-k);gl_Position=toClip(p+si*position.x*s+ax*position.y*(s+al*.05));}`,
        /* glsl */`varying vec2 vU;varying vec4 vC;varying float vK;void main(){vec2 q=vU*2.-1.;float a=pow(max(1.-dot(q,q),0.),1.5);gl_FragColor=vec4(vC.rgb*a*(1.-vK),1.);}`,
        { uGrav: { value: 2.2 }, uDrag: { value: 2.4 } }, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = leaf ? 6 : 90;
  }
  add(p, vx, vy, vz, life, r, g, b, a) { const i = this.i * 4; this.p.array.set([p.x, p.y, p.z, U.uTime.value], i); this.v.array.set([vx, vy, vz, life], i); this.c.array.set([r, g, b, a], i); this.i = (this.i + 1) % this.cap; this.dirty = true; }
  flush() { if (this.dirty) { this.p.needsUpdate = this.v.needsUpdate = this.c.needsUpdate = true; this.dirty = false; } }
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _d = new THREE.Vector3(), _c = new THREE.Color(), _z = new THREE.Vector3(0, 0, 1);
const LSEG = 22;
export class FX {
  constructor(engine) {
    this.engine = engine; this.group = new THREE.Group();
    this.sparks = new Burst(1600, false); this.leaves = new Burst(420, true);
    // shock rings
    const rg = new THREE.PlaneGeometry(2, 2);
    this.rings = new Pool(rg, mat(`attribute vec4 iA;varying vec2 vU;varying vec4 vA;void main(){vU=uv*2.-1.;vA=iA;gl_Position=toClip((instanceMatrix*vec4(position,1.)).xyz);}`,
      `varying vec2 vU;varying vec4 vA;void main(){float r=length(vU),k=vA.x;float w=.28*(1.-k)+.02;float a=smoothstep(w,0.,abs(r-(.25+k*.7)))*(1.-k)*(1.-k);gl_FragColor=vec4(vec3(vA.y,vA.z,vA.w)*a*2.2,1.);}`, {}, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), 24);
    this.ringList = [];
    // tracer seeds
    const seed = new THREE.SphereGeometry(1, 6, 5); seed.scale(.09, .09, 1.5);
    this.tr = new Pool(seed, mat(`attribute vec4 iA;varying vec4 vA;varying float vZ;void main(){vA=iA;vZ=position.z/1.5;gl_Position=toClip((instanceMatrix*vec4(position,1.)).xyz);}`,
      `varying vec4 vA;varying float vZ;void main(){gl_FragColor=vec4(vA.xyz*(1.4+1.6*smoothstep(1.,-1.,vZ)),1.);}`, {}, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), 60);
    // lash ribbons
    this.lashMax = 16; const n = this.lashMax * LSEG * 2; const lg = new THREE.BufferGeometry();
    this.lp = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage); this.lu = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
    lg.setAttribute('position', this.lp); lg.setAttribute('aU', this.lu); const ix = []; for (let l = 0; l < this.lashMax; l++) for (let i = 0; i < LSEG - 1; i++) { const a = (l * LSEG + i) * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } lg.setIndex(ix);
    this.lash = new THREE.Mesh(lg, mat(`attribute vec3 aU;varying vec3 vU;void main(){vU=aU;gl_Position=toClip(position);}`,
      `varying vec3 vU;void main(){float x=vU.x;float st=.6+.4*sin(x*18.+vU.y*60.);float a=(1.-x*x)*vU.z*smoothstep(0.,.25,vU.y);vec3 c=mix(vec3(1.,.62,.18),vec3(1.,.95,.7),smoothstep(.6,1.,vU.y));gl_FragColor=vec4(c*st*a*2.6,1.);}`, {}, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    this.lash.frustumCulled = false; this.lash.renderOrder = 92; this.trails = [];
    this.group.add(this.sparks.mesh, this.leaves.mesh, this.rings.mesh, this.tr.mesh, this.lash);
    this.rings.mesh.renderOrder = 91;
    // aim overlay (drawn after post, crisp)
    const og = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1); og.index = pl.index; og.attributes.position = pl.attributes.position; og.attributes.uv = pl.attributes.uv;
    this.oa = new THREE.InstancedBufferAttribute(new Float32Array(40 * 4), 4).setUsage(THREE.DynamicDrawUsage); this.ob = new THREE.InstancedBufferAttribute(new Float32Array(40 * 4), 4).setUsage(THREE.DynamicDrawUsage); og.setAttribute('a', this.oa); og.setAttribute('b', this.ob); og.instanceCount = 0; this.og = og;
    this.asp = { value: 1 };
    this.ov = new THREE.Mesh(og, new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: { asp: this.asp, uTime: U.uTime },
      vertexShader: 'attribute vec4 a,b;uniform float asp;varying vec2 u;varying vec4 vb;void main(){u=uv*2.-1.;vb=b;gl_Position=vec4(a.xy+position.xy*vec2(a.z/asp,a.z),0.,1.);}',
      fragmentShader: /* glsl */`precision highp float;varying vec2 u;varying vec4 vb;uniform float uTime;
        float ring(float r,float R,float w){return smoothstep(w,w*.35,abs(r-R));}
        void main(){float r=length(u),an=atan(u.y,u.x),a=0.,sh=0.;vec3 c=vec3(1.,.93,.78);
         if(vb.x<.5){float gap=step(.32,abs(fract(an/1.5708+.5+vb.z)-.5)*2.);a=ring(r,.62-.2*vb.y,.05)*gap+smoothstep(.09,.05,r);c=mix(c,vec3(1.,.55,.15),vb.y);sh=ring(r,.62-.2*vb.y,.13)*gap+smoothstep(.17,.05,r);}
         else if(vb.x<1.5){float k=vb.y;vec2 q=abs(u);float t=uTime*2.;float s2=max(abs(u.x*cos(t)-u.y*sin(t)),abs(u.x*sin(t)+u.y*cos(t)));float R=mix(.95,.5,k);a=smoothstep(.07,.03,abs(s2-R))*step(R*.35,min(abs(u.x*cos(t)-u.y*sin(t)),abs(u.x*sin(t)+u.y*cos(t))));a+=smoothstep(.12,.08,r);c=vec3(1.,.42,.12);sh=a*.6;}
         else {a=ring(r,.7,.06)*step(fract(an/6.28318+.75),vb.y);c=vec3(.75,1.,.45);sh=ring(r,.7,.12)*.5;}
         vec3 col=mix(vec3(.05,.03,.02),c,clamp(a,0.,1.));gl_FragColor=vec4(col,clamp(max(a,sh*.55),0.,1.)*vb.w);}`,
    })); this.ov.frustumCulled = false; engine.overlay.add(this.ov); this.on = 0;
  }
  col(hex, k = 1) { _c.set(hex); return [_c.r * k, _c.g * k, _c.b * k]; }
  /** Plastic goes in, plant comes out. */
  pop(p, { n = 26, color = '#ffd27a', color2 = '#bfe86a', power = 13, leaves = 5, vz = 0, size = .22 } = {}) {
    const a = this.col(color, 3), b = this.col(color2, 2.4);
    for (let i = 0; i < n; i++) { const t = Math.random() * 6.283, z = Math.random() * 2 - 1, r = Math.sqrt(1 - z * z), s = power * (.35 + Math.random()); const c = i % 2 ? a : b; this.sparks.add(p, Math.cos(t) * r * s, Math.sin(t) * r * s + 2, z * s + vz, .45 + Math.random() * .75, c[0], c[1], c[2], size * (.6 + Math.random())); }
    for (let i = 0; i < leaves; i++) { const t = Math.random() * 6.283, s = power * .5 * (.4 + Math.random()); const sz = .3 + Math.random() * .45; this.leaves.add(p, Math.cos(t) * s, Math.sin(t) * s + 3, (Math.random() - .5) * s + vz, 1 + Math.random() * 1.1, sz, sz * .6, sz * .4, Math.random()); }
  }
  ring(p, size = 6, color = '#ffce7a', life = .5) { if (this.ringList.length > 22) this.ringList.shift(); this.ringList.push({ p: p.clone(), t: 0, life, size, c: this.col(color) }); }
  trail(n = 1) { const t = { pts: [], w: .16, a: 1, live: true }; if (this.trails.length >= this.lashMax) this.trails.shift(); this.trails.push(t); return t; }
  tracers(list) { this.tr.begin(); for (const b of list) { _d.copy(b.w).sub(b.pw); if (_d.lengthSq() < 1e-6) _d.set(0, 0, -1); _q.setFromUnitVectors(_z, _d.normalize()); _m.compose(b.w, _q, _s.setScalar(b.big ? 1.7 : 1)); this.tr.push(_m, 1.6, 1.05, .35, 1); } this.tr.end(); }
  oBegin() { this.on = 0; } o(x, y, size, kind, k = 0, z = 0, alpha = 1) { if (this.on >= 40) return; this.oa.array.set([x, y, size, 0], this.on * 4); this.ob.array.set([kind, k, z, alpha], this.on * 4); this.on++; }
  oEnd() { this.og.instanceCount = this.on; this.oa.needsUpdate = this.ob.needsUpdate = true; this.asp.value = this.engine.w / this.engine.h; }
  update(dt, cam) {
    this.sparks.flush(); this.leaves.flush();
    this.rings.begin(); for (const r of this.ringList) { r.t += dt / r.life; const s = r.size; _m.compose(r.p, cam.quaternion, _s.setScalar(s)); this.rings.push(_m, clamp(r.t, 0, 1), ...r.c); } this.rings.end(); this.ringList = this.ringList.filter(r => r.t < 1);
    const P = this.lp.array, A = this.lu.array; let k = 0; const cp = cam.position;
    for (const t of this.trails) { if (!t.live) t.a -= dt * 3.2; if (t.pts.length > LSEG) t.pts.splice(0, t.pts.length - LSEG); if (!t.live && t.pts.length > 2) t.pts.shift(); }
    this.trails = this.trails.filter(t => t.a > 0);
    for (let l = 0; l < this.lashMax; l++) {
      const t = this.trails[l];
      for (let i = 0; i < LSEG; i++, k++) {
        const o = k * 6; if (!t || t.pts.length < 2) { P.fill(0, o, o + 6); A.fill(0, o, o + 6); continue; }
        const j = Math.min(i, t.pts.length - 1), p = t.pts[j], q = t.pts[Math.min(j + 1, t.pts.length - 1)], r = t.pts[Math.max(j - 1, 0)];
        const dx = q.x - r.x, dy = q.y - r.y, dz = q.z - r.z, vx = p.x - cp.x, vy = p.y - cp.y, vz = p.z - cp.z; let sx = dy * vz - dz * vy, sy = dz * vx - dx * vz, sz = dx * vy - dy * vx; const sl = Math.hypot(sx, sy, sz) || 1, w = t.w * (.25 + .75 * j / t.pts.length) * (1 + Math.min(3, Math.hypot(vx, vy, vz) * .02)); sx *= w / sl; sy *= w / sl; sz *= w / sl;
        P[o] = p.x - sx; P[o + 1] = p.y - sy; P[o + 2] = p.z - sz; P[o + 3] = p.x + sx; P[o + 4] = p.y + sy; P[o + 5] = p.z + sz; const u = j / Math.max(1, t.pts.length - 1); A[o] = -1; A[o + 1] = u; A[o + 2] = t.a; A[o + 3] = 1; A[o + 4] = u; A[o + 5] = t.a;
      }
    }
    this.lp.needsUpdate = this.lu.needsUpdate = true; this.lash.visible = this.trails.length > 0;
  }
  clear() { this.ringList = []; this.trails = []; this.sparks.p.array.fill(-999); this.leaves.p.array.fill(-999); this.sparks.dirty = this.leaves.dirty = true; this.on = 0; this.oEnd(); }
}

/** Big standing type, lit by the world, that you fly past. */
export function textPanel(text, { w = 34, color = '#ffe9c4', glow = 1.1, font = 'Dela' } = {}) {
  const tex = canvasTex(1024, 256, (g, W, H) => {
    g.clearRect(0, 0, W, H); let s = 190; g.font = `${s}px ${font}`; const m = g.measureText(text).width; s = Math.min(190, s * (W * .95) / m); g.font = `${s}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(text, W / 2, H / 2 + s * .04);
  });
  const geo = new THREE.PlaneGeometry(w, w / 4, 24, 1);
  const m = mat(/* glsl */`varying vec2 vU;uniform float uT0;void main(){vU=uv;vec4 p=modelMatrix*vec4(position,1.);p.y+=sin(position.x*.25+uTime*1.4)*.12;gl_Position=toClip(p.xyz);}`,
    /* glsl */`uniform sampler2D t;uniform vec3 uC;uniform float uG,uShow;varying vec2 vU;void main(){float a=texture2D(t,vU).a;float e=texture2D(t,vU+vec2(.004,-.012)).a;
      vec2 q=vU*vec2(220.,55.);float th=.6+.4*sin(q.x*3.1416)*sin(q.y*3.1416);float r=h21(floor(q));if(max(a,e)<.5||r>uShow*1.3)discard;
      vec3 v=normalize(vW-uCam);vec3 c=a>.5?uC*(uSky*.35+uSunCol*.25+uG)*(.72+.38*th):uGnd*.3+uSunCol*.05;gl_FragColor=vec4(atmo(c,vW),1.);}`,
    { t: { value: tex }, uC: { value: new THREE.Color(color) }, uG: { value: glow }, uShow: { value: 1 } }, { side: THREE.DoubleSide });
  const me = new THREE.Mesh(geo, m); me.userData.tex = tex; return me;
}

// ------------------------------------------------------------------ cockpit
const surf = (fn, nu, nv) => { const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const r = fn(p.getX(i) + .5, p.getY(i) + .5); p.setXYZ(i, ...r); } g.computeVertexNormals(); return g; };
export class Cockpit {
  constructor(kind = 'glider', { hull = '#7d5a34', trim = '#d8a64c', dark = '#1d1610' } = {}) {
    const g = this.group = new THREE.Group(), b = new Geo(), n = new Geo(), drive = kind === 'drive';
    // nose: tapering woven composite shell ahead of the glass
    n.add(surf((u, v) => { const a = (u - .5) * Math.PI, z = -1.0 - v * (drive ? 1.7 : 2.9), k = drive ? 1 - v * .22 : Math.pow(1 - v, .62), w = (drive ? 1.02 : .72) * k + .02, h = (drive ? .30 : .36) * k + .01; return [Math.sin(a) * w * (drive ? 1.1 : 1), -.98 + Math.cos(a) * h * (drive ? Math.pow(Math.abs(Math.cos(a)), -.4) * .9 : 1) + v * (drive ? .02 : -.05), z]; }, 20, 12), { color: hull });
    b.add(surf((u, v) => { const a = (u - .5) * .22, z = -1.02 - v * (drive ? 1.66 : 2.8), k = drive ? 1 - v * .22 : Math.pow(1 - v, .62), h = (drive ? .30 : .36) * k + .016; return [Math.sin(a) * (drive ? 1.0 : .72) * k * 1.4, -.976 + h * Math.cos(a) + v * (drive ? .02 : -.05), z]; }, 4, 12), { color: trim, glow: .12 });
    // dash cowl
    b.add(surf((u, v) => { const x = (u - .5) * 2.7, c = 1 - Math.pow(Math.abs(u - .5) * 2, 2.4) * .3; return [x, -.80 + Math.sin(v * Math.PI * .5) * .19 * c + (1 - c) * .16, -1.06 + v * .5 + Math.abs(x) * .12]; }, 24, 6), { color: dark });
    b.tube([[-1.36, -.62, -.92], [-.7, -.66, -1.05], [0, -.655, -1.1], [.7, -.66, -1.05], [1.36, -.62, -.92]], .022, 30, 6, { color: trim });
    for (const s of [-1, 1]) {
      b.tube([[s * 1.32, -.66, -.95], [s * 1.3, .1, -1.02], [s * 1.06, .78, -.86], [s * .5, 1.0, -.7]], .034, 22, 6, { color: dark }); b.tube([[s * 1.30, -.66, -.98], [s * 1.28, .1, -1.05], [s * 1.045, .77, -.89]], .012, 20, 4, { color: trim, glow: .25 });
      if (drive) { b.cyl(.14, .16, .2, 14, { at: [s * .82, -.78, -2.66], rot: [Math.PI / 2, 0, 0], color: dark }); b.cyl(.115, .115, .03, 14, { at: [s * .82, -.78, -2.78], rot: [Math.PI / 2, 0, 0], color: '#fff0c8', glow: 1 }); b.tor(.3, .11, 8, 18, { at: [s * 1.3, -1.02, -2.3], rot: [0, Math.PI / 2, 0], color: '#15120f' }); }
      else { b.cyl(.045, .06, 1.3, 10, { at: [s * 1.02, -.62, -1.75], rot: [Math.PI / 2, 0, 0], color: '#2a2420' }); b.tor(.062, .014, 6, 12, { at: [s * 1.02, -.62, -2.38], color: trim, glow: .6 }); for (let i = 0; i < 4; i++) b.tor(.066, .012, 5, 12, { at: [s * 1.02, -.62, -1.45 - i * .1], color: trim }); }
    }
    // instrument pods
    for (const x of [-.46, .46]) { b.cyl(.13, .15, .09, 20, { at: [x, -.60, -.93], rot: [1.15, 0, 0], color: dark }); b.tor(.13, .014, 6, 22, { at: [x, -.57, -.905], rot: [-.42, 0, 0], color: trim }); }
    this.hull = new THREE.Mesh(n.build(), solid({ gloss: .55, weave: 26, glow: 2 })); this.body = new THREE.Mesh(b.build(), solid({ gloss: .4, glow: 2.2 }));
    // yoke, wrapped in twine
    const y = new Geo(); y.tor(.2, .021, 8, 30, { arc: Math.PI * 1.25, rot: [0, 0, -Math.PI * 1.125 + Math.PI], color: dark });
    for (let i = 0; i < 26; i++) { const a = -Math.PI * .125 + (i / 25) * Math.PI * 1.25; if (Math.abs(((i / 25) - .5)) < .18) continue; y.tor(.025, .006, 4, 8, { at: [Math.cos(a) * .2, Math.sin(a) * .2, 0], rot: [Math.PI / 2, 0, a], color: '#c99a55' }); }
    y.box(.17, .035, .03, { at: [-.09, -.02, 0], rot: [0, 0, .25], color: dark }); y.box(.17, .035, .03, { at: [.09, -.02, 0], rot: [0, 0, -.25], color: dark }); y.cyl(.05, .05, .04, 14, { at: [0, 0, 0], rot: [Math.PI / 2, 0, 0], color: trim }); y.cyl(.03, .04, .4, 10, { at: [0, -.05, -.19], rot: [1.3, 0, 0], color: dark });
    this.yoke = new THREE.Mesh(y.build(), solid({ gloss: .3 })); this.yoke.position.set(0, -.56, -.72); this.yoke.rotation.x = -.35;
    // live gauges
    this.gu = { uM: { value: 0 }, uH: { value: 1 } }; const gg = new THREE.PlaneGeometry(.24, .24);
    const gm = (k) => mat('varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=toClip((modelMatrix*vec4(position,1.)).xyz);}', `varying vec2 vU;uniform float uM,uH;void main(){float r=length(vU);if(r>1.)discard;float a=fract(atan(vU.x,vU.y)/6.28318+.5);float m=${k ? 'uH' : 'uM'};float seg=step(.18,fract(a*${k ? '5.' : '24.'}));float on=step(a,m);vec3 c=${k ? 'mix(vec3(1.,.2,.1),vec3(.65,1.,.35),m)' : 'mix(vec3(1.,.55,.12),vec3(1.,.95,.6),step(.999,m)*(.5+.5*sin(uTime*14.)))'};float ring=smoothstep(.12,.07,abs(r-.76));gl_FragColor=vec4(vec3(.012,.01,.008)+c*ring*seg*(on*1.6+.07)+c*smoothstep(.26,.1,r)*(.12+.7*uBeat),1.);}`, this.gu);
    for (const [x, k] of [[-.46, 0], [.46, 1]]) { const q = new THREE.Mesh(gg, gm(k)); q.position.set(x, -.555, -.895); q.rotation.x = -.42; g.add(q); }
    // hanging charm on a real pendulum
    const ch = this.charm = new THREE.Group(); const cg = new Geo(); cg.cyl(.0035, .0035, .2, 4, { at: [0, -.1, 0], color: '#d9b36a' }); cg.sph(.02, 8, 6, { at: [0, -.215, 0], scale: [1, 1.5, 1], color: '#8a5a2a', grad: '#e2b25c' }); ch.add(new THREE.Mesh(cg.build(), solid({ gloss: .5 })));
    const lf = new THREE.Mesh(new THREE.PlaneGeometry(.15, .15), mat('varying vec2 vU;void main(){vU=uv;gl_Position=toClip((modelMatrix*vec4(position,1.)).xyz);}', 'uniform sampler2D t;varying vec2 vU;void main(){vec4 c=texture2D(t,vU);if(c.a<.4)discard;gl_FragColor=vec4(c.rgb*(uSky*.8+uSunCol*.7),1.);}', { t: { value: leafTex() } }, { side: THREE.DoubleSide })); lf.position.y = -.3; lf.rotation.z = Math.PI; ch.add(lf); ch.position.set(.62, .74, -1.0); this.pa = 0; this.pv = 0;
    g.add(this.hull, this.body, this.yoke, ch); this.off = new THREE.Vector3(); g.traverse(o => { o.frustumCulled = false; });
  }
  resize(asp) { const k = Math.min(1.25, Math.max(.52, asp / 1.75)); this.group.scale.set(k, asp < 1 ? .92 : 1, 1); this.lift = asp < 1 ? -.12 : 0; }
  update(dt, st) {
    this.yoke.rotation.z += (-st.ix * .85 - this.yoke.rotation.z) * Math.min(1, dt * 12); this.yoke.position.z = -.72 + st.iy * .035;
    this.off.x += (-st.ix * .035 - this.off.x) * Math.min(1, dt * 7); this.off.y += (-st.iy * .028 - this.off.y) * Math.min(1, dt * 7);
    const sh = st.shake * .012; this.group.position.set(this.off.x + Math.sin(U.uTime.value * 61) * sh, (this.lift || 0) + this.off.y + Math.sin(U.uTime.value * 47) * sh + Math.sin(U.uTime.value * 1.7) * .004, st.kick * .03); this.group.rotation.z = -st.ix * .03;
    const acc = -Math.sin(this.pa) * 60 - this.pv * 2.2 - st.ax * 5; this.pv += acc * dt; this.pa = clamp(this.pa + this.pv * dt, -1.3, 1.3); this.charm.rotation.z = this.pa - st.roll; this.charm.rotation.x = Math.sin(U.uTime.value * 2.1) * .08;
    this.gu.uM.value += (st.meter - this.gu.uM.value) * Math.min(1, dt * 8); this.gu.uH.value = st.hp;
  }
}
