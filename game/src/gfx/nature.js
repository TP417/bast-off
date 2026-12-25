// Sky dome, GPU-wrapped infinite hemp, terrain and airborne motes.
import { THREE, U, mat, canvasTex, rng, clamp } from './shared.js';

// ------------------------------------------------------------------ sky
export function makeSky() {
  const un = {
    uInv: { value: new THREE.Matrix4() }, uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() },
    uRidge: { value: new THREE.Color() }, uRidgeH: { value: 0.05 }, uSunR: { value: 0.09 }, uSunI: { value: 3 }, uDisc: { value: new THREE.Color('#ffd9a0') },
    uCloud: { value: new THREE.Vector4(0.45, 0.6, 1, 0.01) }, uCloudCol: { value: new THREE.Color('#ffe2c0') }, uStars: { value: 0 }, uMoon: { value: 0 },
  };
  const m = mat(/* glsl */`varying vec3 vR;uniform mat4 uInv;void main(){vec4 p=uInv*vec4(position.xy,1.,1.);vR=p.xyz/p.w-uCam;gl_Position=vec4(position.xy,1.,1.);}`,
    /* glsl */`varying vec3 vR;uniform vec3 uTop,uMid,uRidge,uDisc,uCloudCol;uniform float uRidgeH,uSunR,uSunI,uStars,uMoon;uniform vec4 uCloud;
    void main(){
      vec3 d=normalize(vR);float y=d.y;vec3 hz=fogColor(d);
      vec3 c=mix(hz,uMid,smoothstep(0.,.26,y));c=mix(c,uTop,smoothstep(.16,.8,y));
      float s=max(dot(d,uSunDir),0.);float ang=acos(min(s,1.));
      c+=uFogSun*(pow(s,5.)*.22+pow(s,40.)*.35)*(uMoon>.5?.35:1.);
      float disc=smoothstep(uSunR,uSunR*.965,ang);
      vec3 dc=uDisc*uSunI;
      if(uMoon>.5){vec3 r=normalize(cross(uSunDir,vec3(0,1,0)));vec3 up=cross(r,uSunDir);vec2 q=vec2(dot(d,r),dot(d,up))/uSunR;
        float cr=fbm(q*2.3+3.)*.55+fbm(q*7.)*.3;dc*=.45+.85*smoothstep(.2,.75,cr);dc*=.55+.45*sqrt(max(0.,1.-dot(q,q)));}
      else dc*=.82+.3*smoothstep(uSunR*1.1,0.,ang);
      if(uStars>0.&&y>0.){vec2 q=d.xz/(y+.35)*70.;vec2 id=floor(q);float h=h21(id);vec2 o=h22(id)-.5;float tw=.6+.4*sin(uTime*2.+h*40.);
        c+=uStars*step(.93,h)*smoothstep(.09,.0,length(fract(q)-.5-o*.7))*tw*(1.2+2.*fract(h*37.))*(1.-disc);
        vec2 mw=d.xz/(y+.5);float band=exp(-pow(mw.x*.8+mw.y*.55+.3,2.)*3.5);c+=uStars*band*fbm(mw*5.)*vec3(.10,.12,.22);}
      c=mix(c,dc,disc);
      if(y>.0&&uCloud.y>0.){vec2 q=d.xz/(y+.09)*uCloud.z+vec2(uTime*uCloud.w,0.);
        float n=fbm(q*vec2(.6,1.)+fbm(q*1.7+4.)*.9);float n2=fbm((q+uSunDir.xz*.35)*vec2(.6,1.)+fbm(q*1.7+4.)*.9);
        float a=smoothstep(uCloud.x,uCloud.x+.28,n)*smoothstep(.0,.1,y)*(1.-smoothstep(.3,.62,y))*uCloud.y;
        float li=clamp(.55+(n-n2)*3.2,0.,1.);vec3 cc=mix(uMid*.55+hz*.25,uCloudCol*(1.+pow(s,6.)*1.8),li);
        c=mix(c,cc,a*(1.-disc*.62));}
      if(uRidgeH>0.){float az=atan(d.x,-d.z);for(int i=0;i<3;i++){float k=float(i);float fr=3.+k*4.;
        float h=(fbm(vec2(az*fr+k*9.+uCam.x*.0003*(k+1.),k*3.))-.18)*uRidgeH*(1.35-k*.38)+.004;
        float e=smoothstep(h+.0012,h,y);c=mix(c,mix(uRidge,hz,.78-k*.26+.12*smoothstep(h,h-.04,y)),e);}}
      if(y<0.)c=mix(c,hz,smoothstep(0.,-.02,y));
      gl_FragColor=vec4(c,1.);}`, un, { depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); mesh.frustumCulled = false; mesh.renderOrder = 50;
  const vp = new THREE.Matrix4();
  return {
    mesh, un,
    update(cam) { vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); un.uInv.value.copy(vp).invert(); },
    set(p) {
      un.uTop.value.set(p.top); un.uMid.value.set(p.mid); un.uRidge.value.set(p.ridge || p.fog); un.uRidgeH.value = p.ridgeH ?? 0.09;
      un.uSunR.value = p.sunR ?? 0.09; un.uSunI.value = p.sunI ?? 3; un.uDisc.value.set(p.disc || '#ffd9a0');
      un.uCloud.value.set(...(p.cloud || [0.5, 0, 1, 0])); un.uCloudCol.value.set(p.cloudCol || '#ffe2c0'); un.uStars.value = p.stars || 0; un.uMoon.value = p.moon ? 1 : 0;
    },
  };
}

// ------------------------------------------------------------------ hemp leaf texture
function drawLeaf(g, w, h) {
  g.clearRect(0, 0, w, h);
  const leaflets = [[0, .93, .125], [.42, .84, .115], [-.42, .84, .115], [.86, .62, .095], [-.86, .62, .095], [1.38, .36, .065], [-1.38, .36, .065]];
  g.translate(w / 2, h * .97);
  for (const [a, len, wd] of [...leaflets].reverse()) {
    g.save(); g.rotate(a); const L = len * h * .94, W = wd * w, N = 15;
    const prof = t => Math.pow(Math.sin(Math.PI * Math.pow(t, .72)), .85) * W * (1 - t * .15);
    g.beginPath(); g.moveTo(0, 0);
    for (let s = 1; s >= -1; s -= 2) for (let i = 0; i <= N; i++) {
      const t = s > 0 ? i / N : 1 - i / N; const p = prof(t);
      if (s > 0) { g.lineTo(p * .84, -L * t); g.lineTo(p * 1.12, -L * Math.min(1, t + .045)); } else { g.lineTo(-p * 1.12, -L * Math.min(1, t + .045)); g.lineTo(-p * .84, -L * t); }
    }
    g.closePath();
    const gr = g.createLinearGradient(-W, 0, W, 0); gr.addColorStop(0, '#5f9a35'); gr.addColorStop(.5, '#8cc04c'); gr.addColorStop(.52, '#4f8a30'); gr.addColorStop(1, '#6fa93d');
    g.fillStyle = gr; g.fill();
    g.strokeStyle = 'rgba(214,236,150,.85)'; g.lineWidth = w * .008; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -L * .95); g.stroke();
    g.lineWidth = w * .003; g.strokeStyle = 'rgba(200,226,140,.5)';
    for (let i = 2; i < 13; i++) { const t = i / 14, p = prof(t); g.beginPath(); g.moveTo(0, -L * t); g.lineTo(p * .9, -L * (t + .06)); g.moveTo(0, -L * t); g.lineTo(-p * .9, -L * (t + .06)); g.stroke(); }
    g.restore();
  }
}
let _leaf; export const leafTex = () => _leaf ||= canvasTex(512, 512, drawLeaf);

/** One fibre-hemp plant: straight unbranched stalk, opposite leaf pairs, tufted top. Unit = metres. */
function plantGeo(seed, H = 3.9, leaves = 11, base = [0, 0], out = null) {
  const R = rng(seed), o = out || { p: [], n: [], uv: [], k: [], i: [] };
  const quadStrip = (rows, kind) => { const b = o.p.length / 3; rows.forEach(([l, r, v, n]) => { o.p.push(...l, ...r); o.n.push(...n, ...n); o.uv.push(0, v, 1, v); o.k.push(kind, kind); }); for (let i = 0; i < rows.length - 1; i++) { const a = b + i * 2; o.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } };
  const lean = [(R() - .5) * .5, (R() - .5) * .5];
  const at = (t) => [base[0] + lean[0] * t * t, H * t, base[1] + lean[1] * t * t];
  for (let q = 0; q < 2; q++) { const a = q * Math.PI / 2 + .4, cx = Math.cos(a), cz = Math.sin(a), rows = []; for (let i = 0; i <= 3; i++) { const t = i / 3, c = at(t * .96), r = .028 * (1 - t * .7); rows.push([[c[0] - cx * r, c[1], c[2] - cz * r], [c[0] + cx * r, c[1], c[2] + cz * r], .5, [cz, .1, -cx]]); } quadStrip(rows, 0); }
  let a = R() * 6;
  for (let j = 0; j < leaves; j++) {
    const t = .2 + .77 * (j / (leaves - 1)), c = at(t); a += Math.PI / 2 + (R() - .5) * .6;
    const top = j / (leaves - 1), len = (.62 + .42 * Math.sin(top * 2.6)) * (1 - top * .42) * (.85 + R() * .3), up = .15 + top * .95;
    for (let s = 0; s < 2; s++) {
      const A = a + s * Math.PI, dx = Math.cos(A), dz = Math.sin(A), wd = len * .5, tw = (R() - .5) * .5, rows = [];
      for (let i = 0; i <= 2; i++) {
        const u = i / 2, x = len * u * Math.cos(up * .8), y = len * (Math.sin(up) * u - .55 * u * u);
        const cc = [c[0] + dx * x, c[1] + y, c[2] + dz * x], sx = -dz * wd, sz = dx * wd, ty = tw * wd;
        const nn = [-dx * (.55 * u) + 0, 1, -dz * (.55 * u)];
        rows.push([[cc[0] - sx, cc[1] - ty, cc[2] - sz], [cc[0] + sx, cc[1] + ty, cc[2] + sz], u, nn]);
      }
      quadStrip(rows, .35 + .65 * t);
    }
  }
  if (out) return o;
  return toGeo(o);
}
function toGeo(o) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv, 2)); g.setAttribute('k', new THREE.Float32BufferAttribute(o.k, 1)); g.setIndex(o.i); return g;
}

export const LANE = /* glsl */`uniform vec4 uLane;
float laneW(float s){return uLane.x+uLane.y*smoothstep(.0,.55,sin(s*uLane.z+uLane.w));}
float laneD(vec2 w){return abs(w.x-pathX(-w.y))-laneW(-w.y);}
float gust(vec2 w){return smoothstep(.35,.85,vn(w*vec2(.022,.035)+vec2(uTime*.32,uTime*.75)));}
`;

/** Renders a clump of real plants into a billboard atlas once at boot. */
let _clump;
function clumpTex(renderer) {
  if (_clump) return _clump;
  const o = { p: [], n: [], uv: [], k: [], i: [] }, R = rng(5);
  for (let i = 0; i < 15; i++) plantGeo(100 + i, 3.3 + R() * .8, 10, [(R() - .5) * 2.7, (R() - .5) * 1.6], o);
  const g = toGeo(o); g.instanceCount = 1;
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { t: { value: leafTex() } },
    vertexShader: 'attribute float k;varying vec2 u;varying float vk,y;void main(){u=uv;vk=k;y=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform sampler2D t;varying vec2 u;varying float vk,y;void main(){vec4 c=vk>.01?texture2D(t,u):vec4(.32,.38,.12,1.);if(c.a<.4)discard;gl_FragColor=vec4(c.rgb*(.25+.75*smoothstep(.8,3.9,y))*(gl_FrontFacing?1.:.82),1.);}',
  });
  const rt = new THREE.WebGLRenderTarget(512, 640, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: true });
  const sc = new THREE.Scene(); const me = new THREE.Mesh(g, m); me.frustumCulled = false; sc.add(me);
  const cam = new THREE.OrthographicCamera(-1.8, 1.8, 4.45, 0, .1, 20); cam.position.set(0, 0, 8); cam.updateMatrixWorld();
  const cc = new THREE.Color(), ca = renderer.getClearAlpha(); renderer.getClearColor(cc);
  renderer.setClearColor('#4a7a28', 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(sc, cam); renderer.setRenderTarget(null); renderer.setClearColor(cc, ca);
  g.dispose(); m.dispose(); return _clump = rt.texture;
}

const HEMP_SHADE = /* glsl */`
vec3 hemp(vec3 a,float y,float g,float sd,vec3 v,vec3 n,vec2 w){
 a=mix(a,a*vec3(1.12,1.,.6),vn(w*.018+3.)*.6);a=mix(a,a*vec3(.62,.95,.85),.35);a*=.72+.5*sd;
 a=mix(a,a*1.35+vec3(.02,.03,.012),g*y);
 float ao=.12+.88*smoothstep(.15,.95,y);
 float back=pow(max(dot(v,uSunDir),0.),3.);
 vec3 c=a*mix(uGnd,uSky,.35+.65*y)*ao*1.1;
 c+=a*uSunCol*ao*(max(dot(n,uSunDir),0.)*.75+.18);
 c+=a*vec3(1.35,1.3,.55)*uSunCol*back*smoothstep(.3,1.,y)*.55;
 c+=a*head(n)*(.3+.7*y);
 return c;}
`;

export function makeHemp(engine, { height = 3.9, near = 3600, far = 5600, tileN = 46, tileF = 250, tint = '#ffffff', glow = 0, sway = 1 } = {}) {
  const group = new THREE.Group(), R = rng(77);
  const sh = { uLane: { value: new THREE.Vector4(0, 0, 0, 0) }, uFwd: { value: new THREE.Vector2(0, -1) }, uTint: { value: new THREE.Color(tint) }, uH: { value: height / 3.9 }, uGlowA: { value: glow }, uSwayA: { value: sway }, uFlat: { value: new THREE.Vector4(1e9, 0, 0, 0) } };
  const inst = (n) => { const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { a[i * 4] = R(); a[i * 4 + 1] = R(); a[i * 4 + 2] = R(); a[i * 4 + 3] = .78 + R() * .4; } return new THREE.InstancedBufferAttribute(a, 4); };
  const place = /* glsl */`attribute vec4 iP;uniform vec2 uFwd;uniform float uTile,uH,uSwayA;varying vec2 vU;varying float vY,vG,vS;varying vec3 vN;${LANE}
   vec2 wrapTile(float off){vec2 c=uCam.xz+uFwd*uTile*off;vec2 w=iP.xy*uTile;return w+floor((c-w)/uTile+.5)*uTile;}
   vec2 wind(vec2 w,float g){return vec2(sin(uTime*1.7+w.x*.31+w.y*.17),cos(uTime*1.3+w.y*.23))*.10+vec2(.10,.42)*g+vec2(sin(uTime*5.+iP.z*40.),cos(uTime*4.3+iP.z*30.))*.035;}
  `;
  // near: real geometry
  const gN = plantGeo(11); gN.setAttribute('iP', inst(near));
  const mN = mat(place + /* glsl */`attribute float k;varying float vK;
   void main(){vec2 w=wrapTile(.40);float d=laneD(w);float r=distance(w,uCam.xz);
    float s=iP.w*uH*smoothstep(-.2,1.6,d)*(1.-smoothstep(uTile*.76,uTile*.86,r));
    vec3 p=position;float a=iP.z*6.283;p.xz=rot(a)*p.xz;vN=normal;vN.xz=rot(a)*vN.xz;
    p*=s;float t=p.y/3.9;float g=gust(w);vec2 wi=wind(w,g)*uSwayA*t*t*3.9*.45;
    vec2 dv=w-uCam.xz;float push=exp(-dot(dv,dv)*.09);wi+=normalize(dv+.001)*push*t*1.25*min(uSpeed*.03,1.2);
    p.xz+=wi;p.y-=dot(wi,wi)*.18;
    if(s<.02)p=vec3(0.,-50.,0.);
    vU=uv;vY=clamp(p.y/(3.9*uH),0.,1.);vG=g;vS=iP.z;vK=k;
    gl_Position=toClip(vec3(w.x,ground(w),w.y)+p);}`,
    /* glsl */`uniform sampler2D tL;uniform vec3 uTint;uniform float uGlowA;varying vec2 vU;varying float vY,vG,vS,vK;varying vec3 vN;${HEMP_SHADE}
    void main(){vec4 t=vec4(.30,.36,.11,1.);if(vK>.01){t=texture2D(tL,vU);if(t.a<.42)discard;t.rgb*=.92;}
     vec3 v=normalize(vW-uCam);vec3 n=normalize(vN);if(dot(n,v)>0.)n=-n;
     vec3 c=hemp(t.rgb*uTint*.62,vY,vG,vS,v,n,vW.xz);c+=uTint*uGlowA*t.rgb*pow(vY,3.);
     gl_FragColor=vec4(atmo(c,vW),1.);}`,
    { ...sh, uTile: { value: tileN }, tL: { value: leafTex() } }, { side: THREE.DoubleSide });
  const meN = new THREE.Mesh(gN, mN); meN.frustumCulled = false; group.add(meN);
  // far: billboard clumps
  const gF = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(3.6, 4.45).translate(0, 2.22, 0);
  gF.index = pl.index; gF.attributes.position = pl.attributes.position; gF.attributes.uv = pl.attributes.uv; gF.setAttribute('iP', inst(far));
  const mF = mat(place + /* glsl */`void main(){vec2 w=wrapTile(.45);float d=laneD(w);float r=distance(w,uCam.xz);
    float s=iP.w*uH*smoothstep(.6,2.4,d)*smoothstep(${(tileN * .55).toFixed(1)},${(tileN * .72).toFixed(1)},r);
    vec3 p=position*s;float g=gust(w);vec2 f=normalize(w-uCam.xz);vec2 rt=vec2(-f.y,f.x);float t=p.y/3.9;
    vec2 wi=wind(w,g)*uSwayA*t*t*1.7;vec2 q=w+rt*p.x*(iP.z>.5?1.:-1.)+wi;
    if(s<.02)p.y=-60.;
    vU=uv;vY=clamp(p.y/(3.9*uH),0.,1.);vG=g;vS=iP.z;vN=vec3(-f.x*.5,.85,-f.y*.5);
    gl_Position=toClip(vec3(q.x,ground(w)+p.y-.05,q.y));}`,
    /* glsl */`uniform sampler2D tC;uniform vec3 uTint;uniform float uGlowA;varying vec2 vU;varying float vY,vG,vS;varying vec3 vN;${HEMP_SHADE}
    void main(){vec4 t=texture2D(tC,vU);if(t.a<.34)discard;vec3 a=pow(t.rgb/max(t.a,.5),vec3(1.15));
     vec3 v=normalize(vW-uCam);vec3 c=hemp(a*uTint*.66,vY,vG,vS,v,vN,vW.xz);c+=uTint*uGlowA*a*pow(vY,3.);
     gl_FragColor=vec4(atmo(c,vW),1.);}`,
    { ...sh, uTile: { value: tileF }, tC: { value: clumpTex(engine.r) } }, { side: THREE.DoubleSide });
  const meF = new THREE.Mesh(gF, mF); meF.frustumCulled = false; group.add(meF);
  const setD = () => { gN.instanceCount = Math.floor(near * engine.density); gF.instanceCount = Math.floor(far * engine.density); }; setD();
  const fw = new THREE.Vector3();
  return { group, un: sh, setDensity: setD, update(cam) { cam.getWorldDirection(fw); sh.uFwd.value.set(fw.x, fw.z).normalize(); } };
}

/** Ground sheet that becomes the solid crop canopy in the distance. */
export function makeTerrain(hemp, { dirt = '#6b4a2c', dirt2 = '#a5794a', crop = '#41661f', canopy = 3.4, wet = 0, glow = '#000000', stubble = 1 } = {}) {
  const g = new THREE.PlaneGeometry(2, 2, 110, 130); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setXYZ(i, Math.sign(x) * Math.pow(Math.abs(x), 2.3) * 900, 0, -(Math.pow((y + 1) / 2, 2.6) * 1500 - 26)); }
  const m = mat(/* glsl */`${LANE}varying float vC,vD;varying vec3 vN2;uniform float uCan;
   void main(){vec2 w=vec2(pathX(-uCam.z+max(0.,-position.z)*0.),0.);w=position.xz+vec2(uCam.x,uCam.z);w.x+=(pathX(-w.y)-pathX(-uCam.z));
    float r=distance(w,uCam.xz);float d=laneD(w);vD=d;
    float far=smoothstep(24.,58.,r);float up=smoothstep(.8,4.,d)*far;vC=up;
    float e=3.;float g0=ground(w);vN2=normalize(vec3(g0-ground(w+vec2(e,0.)),e,g0-ground(w+vec2(0.,e))));
    float y=g0+up*(uCan+(gust(w)-.5)*.5);
    gl_Position=toClip(vec3(w.x,y,w.y));}`,
    /* glsl */`${LANE}mat2 rot2(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}varying float vC,vD;varying vec3 vN2;uniform vec3 uDirt,uDirt2,uCrop,uGl;uniform float uWet,uStub,uCan;
   void main(){vec3 v=normalize(vW-uCam);vec2 w=vW.xz;float r=distance(w,uCam.xz);float fd=exp(-r*.018);
    float n=vn(w*.35)*.35+vn(w*3.1)*.3+vn(w*11.)*.35*fd+.17*(1.-fd);float s=-w.y;float x=w.x-pathX(s);
    vec3 a=mix(uDirt,uDirt2,n);
    float tr=smoothstep(.55,.2,abs(abs(x)-1.55));a*=1.-tr*.42*(.7+.3*sin(s*4.)*fd);
    float st=0.;for(int i=0;i<3;i++){float k=float(i);vec2 q=rot2(k*1.1+.35)*w*vec2(17.,2.1);vec2 id=floor(q);float h=h21(id+k*17.);st=max(st,step(.62,h)*smoothstep(.32,.12,abs(fract(q.x)-.5))*smoothstep(.5,.38,abs(fract(q.y)-.5))*(.5+.5*fract(h*31.)));}st*=uStub*fd*(1.-tr*.7);st=mix(uStub*.22*vn(w*vec2(2.,.3)),st,fd);a=mix(a,vec3(.78,.50,.20),st*.6);
    vec3 nn=normalize(vN2+vec3(vn(w*2.3)-.5,0.,vn(w*2.3+20.)-.5)*.5*fd);
    vec3 c=lit(a,nn,v,uWet*(.4+.6*smoothstep(.5,.75,vn(w*.5))));
    float gl=pow(vn(w*1.7+vec2(0.,uTime*.05)),6.)*4.+pow(vn(w*6.),9.)*9.*fd;c+=uGl*gl*(.4+.6*smoothstep(0.,3.,abs(x)))*(.75+.25*sin(uTime*1.7+w.y*.2+w.x*.3));
    // canopy
    float g=gust(w);float cn=vn(w*.9)*.5+vn(w*2.7)*.35+vn(w*7.)*.25*fd;float rows=.9+.1*sin(w.x*4.2);
    vec3 ca=uCrop*mix(vec3(.55,.6,.45),vec3(1.5,1.35,.95),cn)*rows;ca=mix(ca,ca*vec3(1.25,1.02,.6),vn(w*.018+3.)*.75);ca=mix(ca,ca*1.6+vec3(.02,.03,.01),g*.8);
    float back=pow(max(dot(v,uSunDir),0.),3.);vec3 cc=ca*(uSky*.8+uSunCol*(.3+max(dot(vN2,uSunDir),0.)*.9))+ca*vec3(1.35,1.3,.55)*uSunCol*back*.45*cn*1.4;
    c=mix(c,cc,smoothstep(.25,.7,vC));
    float under=smoothstep(.0,2.5,vD)*(1.-smoothstep(.25,.7,vC));c*=1.-under*.72;
    gl_FragColor=vec4(atmo(c,vW),1.);}`,
    { uLane: hemp.un.uLane, uCan: { value: canopy }, uDirt: { value: new THREE.Color(dirt) }, uDirt2: { value: new THREE.Color(dirt2) }, uCrop: { value: new THREE.Color(crop) }, uWet: { value: wet }, uGl: { value: new THREE.Color(glow) }, uStub: { value: stubble } });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; return mesh;
}

/** Wrapped box of drifting quads: pollen, dew, chips, lint, rain, spray. Streaks with speed. */
export function makeMotes({ n = 900, box = [46, 26, 90], size = 0.05, color = '#ffd890', color2 = null, bright = 2, drift = [0.4, 0.2, 0], stretch = 1, spin = 0, additive = true, shape = 0 } = {}) {
  const g = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1), R = rng(9);
  g.index = pl.index; g.attributes.position = pl.attributes.position; g.attributes.uv = pl.attributes.uv;
  const a = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) a[i] = R(); g.setAttribute('iP', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const un = { uBox: { value: new THREE.Vector3(...box) }, uSize: { value: size }, uC1: { value: new THREE.Color(color) }, uC2: { value: new THREE.Color(color2 || color) }, uBr: { value: bright }, uDrift: { value: new THREE.Vector3(...drift) }, uStretch: { value: stretch }, uSpin: { value: spin }, uShape: { value: shape }, uAmt: { value: 1 }, uFwd3: { value: new THREE.Vector3(0, 0, -1) } };
  const m = mat(/* glsl */`attribute vec4 iP;uniform vec3 uBox,uDrift,uFwd3;uniform float uSize,uStretch,uSpin;varying vec2 vU;varying float vS,vF;
    void main(){vec3 c=uCam+uFwd3*uBox.z*.42;vec3 p=iP.xyz*uBox+uDrift*uTime+vec3(sin(uTime*.7+iP.w*30.),cos(uTime*.9+iP.w*50.),0.)*.6;p=p+floor((c-p)/uBox+.5)*uBox;
     vec3 v=p-uCam;float r=length(v);vec3 f=v/r;float sz=uSize*(.5+iP.w*1.1);
     vec3 vel=uDrift-uFwd3*uSpeed;vec3 ax=vel-f*dot(vel,f);float al=length(ax);ax=al>.01?ax/al:vec3(0,1,0);
     vec3 si=normalize(cross(ax,f));float len=sz+al*.012*uStretch*sz*18.*step(.001,uStretch);
     vec2 q=position.xy;if(uSpin>0.){float an=uTime*uSpin*(iP.x-.5)*4.+iP.y*6.;q=rot(an)*q;q.y*=.35+.65*abs(cos(an*1.7));}
     vF=smoothstep(.6,3.5,r)*smoothstep(uBox.z*.9,uBox.z*.55,r);vS=iP.w;vU=uv;
     gl_Position=toClip(p+si*q.x*sz+ax*q.y*len);}`,
    /* glsl */`uniform vec3 uC1,uC2;uniform float uBr,uShape,uAmt;varying vec2 vU;varying float vS,vF;void main(){vec2 q=vU*2.-1.;float a=uShape>.5?step(max(abs(q.x)*(1.3+.6*vS),abs(q.y)),.9):pow(max(1.-dot(q,q),0.),1.6);
     vec3 c=mix(uC1,uC2,fract(vS*7.));${additive ? 'gl_FragColor=vec4(c*uBr*a*vF*uAmt,1.);' : 'if(a*vF<.3)discard;vec3 cc=c*(uSky*.6+uGnd*.5+uSunCol*(.35+.5*vS))*uBr;gl_FragColor=vec4(atmo(cc,vW),1.);'}}`,
    un, additive ? { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide } : { side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = additive ? 80 : 5;
  const cap = n;
  return { mesh, un, update(cam) { cam.getWorldDirection(un.uFwd3.value); }, setDensity(d) { g.instanceCount = Math.floor(cap * clamp(d + .15, 0, 1)); } };
}
