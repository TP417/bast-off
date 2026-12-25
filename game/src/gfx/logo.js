// The title: letters spun from thousands of loose hemp fibres that blow apart on take-off.
import { THREE, U } from './shared.js';
export class Logo {
  constructor() { this.group = new THREE.Group(); this.un = { uTime: U.uTime, uBlow: { value: 0 }, uIn: { value: 0 }, uTint: { value: new THREE.Color('#ffffff') } }; this.key = ''; }
  layout(asp) {
    const tall = asp < 1, key = tall ? 'p' : 'l'; const w = tall ? 3.5 : 8.6; this.group.scale.setScalar(Math.min(1.15, (asp * 2 * 6 * Math.tan(34 * Math.PI / 180)) * (tall ? .9 : .84) / w) * (tall ? 1.5 : 1)); this.group.position.set(0, tall ? 1.5 : .95, -6); if (key === this.key) return; this.key = key;
    const cv = document.createElement('canvas'), W = cv.width = tall ? 420 : 900, H = cv.height = tall ? 300 : 170, g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '146px Dela, Impact, sans-serif';
    if (tall) { g.fillText('BAST', W / 2, 78, W); g.fillText('OFF', W / 2, 222, W); } else g.fillText('BAST OFF', W / 2, H / 2 + 4, W); const d = g.getImageData(0, 0, W, H).data, pts = [];
    for (let y = 0; y < H; y += 2.1) for (let x = 0; x < W; x += 2.6) { const jx = x + Math.random() * 2.4, jy = y + Math.random() * 2, i = ((jy | 0) * W + (jx | 0)) * 4 + 3; if (d[i] > 120) pts.push((jx - W / 2) / W * w, -(jy - H / 2) / W * w, Math.random(), Math.random()); }
    for (const m of this.meshes || []) { this.group.remove(m); m.geometry.dispose(); m.material.dispose(); }
    const q = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1, 1, 5); q.index = pl.index; q.attributes.position = pl.attributes.position; q.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(pts), 4)); q.instanceCount = pts.length / 4;
    const make = (back) => { const m = new THREE.Mesh(q, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...this.un, uBack: { value: back } }, vertexShader: /* glsl */`attribute vec4 a;uniform float uTime,uBlow,uIn,uBack;varying float vC,vT;void main(){float t=position.y;float an=(a.z-.5)*.55+sin(a.x*2.3+a.y*3.)*.22+1.35;float L=(.10+.11*a.w)*(1.+uBack*.7);vec2 d=vec2(cos(an),sin(an));vec2 n=vec2(-d.y,d.x);
      float cv=(t*t-.25)*(a.z-.5)*.32;vec3 p=vec3(a.xy+d*t*L+n*(position.x*(.019+.016*uBack)+cv),(a.w-.5)*.16);p+=vec3(.05,-.075,-.12)*uBack;p.x+=sin(uTime*1.5+a.y*5.+a.x)*.014;p.y+=sin(uTime*1.1+a.x*2.)*.018;
      float k=clamp((1.-uIn)*2.2-a.z*1.1,0.,1.);p+=vec3((a.z-.5)*9.+3.,(a.w-.3)*5.,-5.+a.w*4.)*k*k;
      float b=clamp(uBlow*1.7-a.z*.5,0.,1.2);p+=vec3((a.x*1.2+(a.w-.5)*4.)*b,(a.y+(a.z-.3)*3.)*b,b*b*7.);p.xy+=vec2(sin(b*9.+a.w*20.),cos(b*8.+a.z*20.))*b*.5;
      vC=a.w;vT=t+.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`, fragmentShader: /* glsl */`uniform vec3 uTint;uniform float uTime,uBack;varying float vC,vT;void main(){if(uBack>.5){gl_FragColor=vec4(mix(vec3(.10,.008,.002),vec3(.42,.035,.008),vC),1.);return;}vec3 c=mix(vec3(.38,.17,.045),vec3(1.05,.80,.46),vC*vC*.8+.2*vT);c*=uTint*(1.+.5*pow(.5+.5*sin(uTime*1.3-vC*2.+gl_FragCoord.x*.004),12.));gl_FragColor=vec4(c,1.);}` })); m.frustumCulled = false; m.renderOrder = 200 + back; this.group.add(m); return m; }; this.meshes = [make(0), make(1)];
  }
}
