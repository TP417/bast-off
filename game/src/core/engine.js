// Renderer, HDR post chain (bloom, light shafts, film finish, woven wipe) and adaptive quality.
import { THREE, U, NOISE, clamp } from '../gfx/shared.js';

const FS_V = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const fsq = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: FS_V, fragmentShader: 'precision highp float;varying vec2 v;' + frag, uniforms, depthTest: false, depthWrite: false });
const u = (v) => ({ value: v });

const FINAL = /* glsl */`${NOISE}
uniform sampler2D tS,tB,tW,tR;uniform vec2 uRes;uniform vec3 uLift,uGain;
uniform float uT,uBloom,uCA,uBlur,uVig,uGrain,uSat,uWipe,uFlash,uKal,uRays,uHurt,uBars,uFade;uniform vec3 uFlashC,uWipeC;
vec3 film(vec3 x){x*=.92;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec2 kal(vec2 p){vec2 q=p-.5;q.x*=uRes.x/uRes.y;float r=length(q),a=atan(q.y,q.x)+uT*.12;float n=8.;float s=6.28318/n;
 a=abs(mod(a,s)-s*.5);vec2 k=vec2(cos(a),sin(a))*r;k=k*1.05+vec2(.02*sin(uT*.7),.07+.03*cos(uT*.5));k.x/=uRes.x/uRes.y;return mix(p,abs(fract((k+.5)*.5)*2.-1.),uKal);}
void main(){
 vec2 p=v;if(uKal>.001)p=kal(p);
 vec2 d=p-.5;float r2=dot(d,d);
 vec3 c;float ca=uCA*r2;
 if(uBlur>.002){c=vec3(0.);float j=h21(v*uRes+uT);for(int i=0;i<9;i++){float k=(float(i)+j)/9.;vec2 q=p-d*k*uBlur*smoothstep(.0,.35,r2);c+=texture2D(tS,q).rgb*(i<3?vec3(.4,1.,1.6):i<6?vec3(1.):vec3(1.6,1.,.4));}c/=9.;}
 else c=vec3(texture2D(tS,p-d*ca).r,texture2D(tS,p).g,texture2D(tS,p+d*ca).b);
 vec3 b=texture2D(tB,p).rgb,w=texture2D(tW,p).rgb;
 c+=b*uBloom+w*vec3(1.,.42,.2)*uBloom*.55;
 c+=texture2D(tR,p).rgb*uRays;
 c*=1.-uVig*smoothstep(.12,.75,r2*1.35);
 c+=vec3(.9,.06,.02)*uHurt*smoothstep(.08,.5,r2);
 c=mix(c,uFlashC,uFlash);
 c=film(c*uGain)+uLift*(1.-c*.5)*.08;
 float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,uSat);
 c=pow(max(c,0.),vec3(1./2.2));
 c=mix(c,c*c*(3.-2.*c),.35);
 c+=(h21(v*uRes+fract(uT*7.)*91.)-.5)*uGrain*(1.-l*.6);
 // woven wipe: warp threads drop, weft threads cross, cloth closes over the lens
 if(uWipe>.001){vec2 g=vec2(uRes.x/uRes.y,1.)*22.*v;float wa=h11(floor(g.x)),we=h11(floor(g.y)+40.);
  float a1=step(1.-v.y,clamp(uWipe*2.4-wa*.8,0.,1.)*1.01),a2=step(mod(floor(g.y),2.)<1.?v.x:1.-v.x,clamp(uWipe*2.4-1.-we*.4,0.,1.)*1.01);
  float ov=mod(floor(g.x)+floor(g.y),2.);vec2 fg=fract(g)-.5;
  float s1=a1*smoothstep(.5,.42,abs(fg.x)),s2=a2*smoothstep(.5,.42,abs(fg.y));
  vec3 cw=uWipeC*(.55+.6*(1.-fg.x*fg.x*4.))*(.85+.3*wa),cf=uWipeC*(.5+.55*(1.-fg.y*fg.y*4.))*(.75+.4*we)*vec3(1.,.93,.82);
  c=mix(c,ov<.5?cw:cf,max(s1,s2)>0.?(ov<.5?max(s1,s2*step(s1,.5)):max(s2,s1*step(s2,.5))):0.);
  if(s1>.5&&s2<=.5)c=cw;if(s2>.5&&s1<=.5)c=cf;}
 c*=1.-uFade;
 float by=abs(v.y-.5);c*=step(by,.5-uBars*.11);
 gl_FragColor=vec4(c,1.);
}`;

export class Engine {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false });
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.autoClear = false;
    r.info.autoReset = false;
    const gl = r.getContext();
    this.hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.12, 2600);
    this.scene = new THREE.Scene();
    this.overlay = new THREE.Scene();
    this.overlayCam = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);
    this.mobile = matchMedia('(pointer: coarse)').matches;
    this.tier = this.mobile ? 1 : 2; this.scale = 1; this.auto = true; this.acc = 0; this.frames = 0; this.slow = 0;
    this.qs = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.qs.frustumCulled = false; this.qScene = new THREE.Scene(); this.qScene.add(this.qs);
    this.down = fsq(/* glsl */`uniform sampler2D t;uniform vec2 px;uniform float th;void main(){
      vec3 a=texture2D(t,v).rgb*4.;a+=texture2D(t,v+px*vec2(1,1)).rgb+texture2D(t,v+px*vec2(-1,1)).rgb+texture2D(t,v+px*vec2(1,-1)).rgb+texture2D(t,v+px*vec2(-1,-1)).rgb;a/=8.;
      if(th>0.){a=min(a,vec3(14.));float l=max(a.r,max(a.g,a.b));a*=smoothstep(th,th*2.2,l);}gl_FragColor=vec4(a,1.);}`, { t: u(null), px: u(new THREE.Vector2()), th: u(0) });
    this.up = fsq(/* glsl */`uniform sampler2D t;uniform vec2 px;void main(){vec3 a=texture2D(t,v+px*vec2(-1,0)).rgb+texture2D(t,v+px*vec2(1,0)).rgb+texture2D(t,v+px*vec2(0,1)).rgb+texture2D(t,v+px*vec2(0,-1)).rgb;
      a*=2.;a+=texture2D(t,v+px*vec2(1,1)).rgb+texture2D(t,v+px*vec2(-1,1)).rgb+texture2D(t,v+px*vec2(1,-1)).rgb+texture2D(t,v+px*vec2(-1,-1)).rgb;gl_FragColor=vec4(a/12.,1.);}`, { t: u(null), px: u(new THREE.Vector2()) });
    this.up.blending = THREE.CustomBlending; this.up.blendSrc = THREE.OneFactor; this.up.blendDst = THREE.OneFactor; this.up.transparent = true;
    this.rays = fsq(`${NOISE}uniform sampler2D t;uniform vec2 sun;uniform float T;void main(){vec2 d=(sun-v)/22.;vec2 p=v+d*h21(gl_FragCoord.xy+T);vec3 a=vec3(0.);float w=1.;for(int i=0;i<22;i++){a+=min(texture2D(t,p).rgb,vec3(3.))*w;w*=.93;p+=d;}gl_FragColor=vec4(a/14.,1.);}`, { t: u(null), sun: u(new THREE.Vector2()), T: u(0) });
    this.fin = fsq(FINAL, {
      tS: u(null), tB: u(null), tW: u(null), tR: u(null), uRes: u(new THREE.Vector2()), uT: U.uTime, uLift: u(new THREE.Color('#102030')), uGain: u(new THREE.Color(1, 1, 1)),
      uBloom: u(.5), uCA: u(.02), uBlur: u(0), uVig: u(.75), uGrain: u(.05), uSat: u(1.08), uWipe: u(0), uFlash: u(0), uFlashC: u(new THREE.Color('#fff2d8')), uWipeC: u(new THREE.Color('#d9b36a')), uKal: u(0), uRays: u(0), uHurt: u(0), uBars: u(0), uFade: u(0),
    });
    this.fx = this.fin.uniforms; this.rayAmt = .5; this._v = new THREE.Vector3();
    this.resize(); addEventListener('resize', () => this.resize()); addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250));
    this.lost = false;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.resize(true); });
  }
  setTier(t) { this.tier = clamp(t, 0, 2); this.scale = 1; this.onTier?.(this.tier); this.resize(true); }
  /** Fraction of scenery instances to draw at the current tier. */
  get density() { return [0.42, 0.68, 1][this.tier]; }
  resize(force) {
    const w = innerWidth || 1280, h = innerHeight || 720, cap = [1, 1.35, 1.6][this.tier];
    const pr = Math.min(devicePixelRatio || 1, cap) * this.scale;
    const W = Math.max(2, Math.round(w * pr)), H = Math.max(2, Math.round(h * pr));
    if (!force && W === this.W && H === this.H && w === this.w) return;
    this.w = w; this.h = h; this.W = W; this.H = H;
    this.r.setPixelRatio(1); this.r.setSize(W, H, false);
    for (const t of this.rts || []) t.dispose();
    const type = this.hdr ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const rt = (a, b, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, a | 0), Math.max(1, b | 0), { type, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
    this.sceneRT = rt(W, H, { depthBuffer: true, samples: [0, 2, 4][this.tier] });
    this.b = []; const n = this.tier ? 6 : 5; for (let i = 0; i < n; i++) this.b.push(rt(W >> (i + 1), H >> (i + 1)));
    this.wide = rt(W >> 5, H >> 5); this.raysRT = rt(W >> 2, H >> 2);
    this.rts = [this.sceneRT, ...this.b, this.wide, this.raysRT];
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.fx.uRes.value.set(W, H); this.onResize?.(w, h);
  }
  pass(m, target) { this.qs.material = m; this.r.setRenderTarget(target); this.r.render(this.qScene, this.overlayCam); }
  render() {
    if (this.lost) return;
    const r = this.r, b = this.b; r.info.reset();
    r.setRenderTarget(this.sceneRT); r.clear(true, true, false); r.render(this.scene, this.camera);
    this.stats = { calls: r.info.render.calls, tris: r.info.render.triangles };
    let src = this.sceneRT;
    for (let i = 0; i < b.length; i++) {
      this.down.uniforms.t.value = src.texture; this.down.uniforms.px.value.set(1 / src.width, 1 / src.height); this.down.uniforms.th.value = i === 0 ? .85 : 0;
      this.pass(this.down, b[i]); src = b[i];
    }
    const L = b.length - 1; this.down.uniforms.t.value = b[L].texture; this.down.uniforms.px.value.set(1 / b[L].width, 1 / b[L].height); this.down.uniforms.th.value = 0; this.pass(this.down, this.wide);
    const s = this._v.copy(U.uSunDir.value).multiplyScalar(1000).add(this.camera.position).project(this.camera);
    const vis = s.z < 1 ? clamp(1.5 - Math.max(Math.abs(s.x), Math.abs(s.y)), 0, 1) : 0;
    this.fx.uRays.value = vis * this.rayAmt;
    if (vis > 0 && this.tier) { this.rays.uniforms.t.value = b[1].texture; this.rays.uniforms.sun.value.set(s.x * .5 + .5, s.y * .5 + .5); this.rays.uniforms.T.value = U.uTime.value % 10; this.pass(this.rays, this.raysRT); } else this.fx.uRays.value = 0;
    for (let i = L; i > 0; i--) { this.up.uniforms.t.value = b[i].texture; this.up.uniforms.px.value.set(1 / b[i].width, 1 / b[i].height); this.pass(this.up, b[i - 1]); }
    this.fx.tS.value = this.sceneRT.texture; this.fx.tB.value = b[0].texture; this.fx.tW.value = this.wide.texture; this.fx.tR.value = this.raysRT.texture;
    this.pass(this.fin, null);
    if (this.overlay.visible) r.render(this.overlay, this.overlayCam);
  }
  /** Feed real frame times in; trades resolution first, then scenery tier. */
  adapt(ms) {
    if (!this.auto || document.hidden || ms > 250) return;
    this.acc += ms; if (++this.frames < 45) return;
    const avg = this.acc / this.frames; this.acc = this.frames = 0; this.avg = avg;
    if (avg > 19.5) { this.slow++; if (this.slow < 2) return; this.slow = 0;
      if (this.scale > .62) { this.scale = Math.max(.6, this.scale * .87); this.resize(); }
      else if (this.tier > 0) { this.setTier(this.tier - 1); this.scale = .8; this.resize(); }
    } else { this.slow = 0; if (avg < 12 && this.scale < 1) { this.scale = Math.min(1, this.scale * 1.05); this.resize(); } }
  }
}
