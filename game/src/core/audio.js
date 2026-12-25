// Everything you hear is synthesised: an adaptive step sequencer plus SFX tuned to the current chord.
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const SC = { dor: [0, 2, 3, 5, 7, 9, 10], min: [0, 2, 3, 5, 7, 8, 10], maj: [0, 2, 4, 5, 7, 9, 11], lyd: [0, 2, 4, 6, 7, 9, 11], phr: [0, 1, 3, 5, 7, 8, 10], mix: [0, 2, 4, 5, 7, 9, 10] };
// prog = scale degree per bar; bass/kick/snare/hat = 16-step strings; arp = degree offsets
export const TRACKS = {
  title: { bpm: 84, root: 50, sc: 'dor', prog: [0, 0, 5, 3], kick: '................', snare: '................', hat: '................', bass: 'x...............', arp: [0, 4, 7, 9, 7, 4, 2, 4], arpDiv: 2, wave: 'triangle', cut: 1600, lead: [9, -1, 7, -1, 4, -1, 7, 2] },
  field: { bpm: 116, root: 50, sc: 'mix', prog: [0, 6, 3, 0, 0, 6, 3, 4], kick: 'x...x...x...x.x.', snare: '....x.......x...', hat: '..x...x...x...xx', bass: 'x..x..x.x..x..x.', arp: [0, 2, 4, 7, 9, 7, 4, 2], arpDiv: 1, wave: 'sawtooth', cut: 2200, lead: [7, -1, 9, 11, -1, 9, 7, 4, -1, 4, 7, -1, 2, -1, 0, -1] },
  ret: { bpm: 104, root: 45, sc: 'min', prog: [0, 0, 5, 6, 0, 0, 3, 4], kick: 'x.....x...x.....', snare: '....x.......x..x', hat: 'x.x.x.x.x.x.x.xx', bass: 'x.x.xx.xx.x.xx.x', arp: [0, 4, 7, 4, 9, 7, 4, 2], arpDiv: 1, wave: 'square', cut: 1300, lead: [4, -1, -1, 7, -1, -1, 9, -1, 7, -1, -1, 4, -1, 2, -1, -1] },
  mill: { bpm: 136, root: 41, sc: 'phr', prog: [0, 0, 1, 0, 0, 0, 5, 1], kick: 'x...x...x...x...', snare: '..x...x.x..x..x.', hat: 'xxxxxxxxxxxxxxxx', bass: 'xx.xx.xx.xx.x.xx', arp: [0, 7, 0, 8, 0, 7, 3, 1], arpDiv: 1, wave: 'sawtooth', cut: 1000, clank: 'x..x..x...x.x...', lead: [0, -1, 0, 1, -1, 0, -1, 3, -1, 1, 0, -1, -1, -1, 5, 4] },
  loom: { bpm: 122, root: 53, sc: 'maj', prog: [0, 3, 5, 4], kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', bass: 'x.....x.x.....x.', arp: [0, 4, 2, 7, 4, 9, 7, 11, 9, 7, 4, 7, 2, 4, 0, 2], arpDiv: 1, wave: 'triangle', cut: 4200, mallet: true, lead: [9, 7, -1, 4, 7, -1, 2, 4, -1, 0, -1, 2, 4, -1, -1, -1] },
  city: { bpm: 126, root: 48, sc: 'lyd', prog: [0, 0, 1, 1, 5, 5, 4, 4], kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x.x.x.', bass: '..x.x.x...x.x.xx', arp: [0, 2, 4, 6, 7, 6, 4, 2], arpDiv: 1, wave: 'sawtooth', cut: 2600, lead: [4, -1, 6, 7, -1, -1, 9, -1, 7, 6, -1, 4, -1, 2, -1, -1] },
  detour: { bpm: 92, root: 49, sc: 'lyd', prog: [0, 1, 0, 1], kick: 'x.........x.....', snare: '........x.......', hat: '..x..x..x..x..x.', bass: 'x.....x.........', arp: [0, 4, 6, 9, 11, 9, 6, 4], arpDiv: 1, wave: 'sine', cut: 5000, mallet: true, lead: [11, -1, -1, 9, -1, -1, 6, -1] },
  ocean: { bpm: 144, root: 45, sc: 'min', prog: [0, 0, 5, 5, 3, 3, 6, 4], kick: 'x...x...x..xx...', snare: '....x.......x.xx', hat: 'x.xxx.xxx.xxx.xx', bass: 'x.xxx.xxx.xxx.xx', arp: [0, 2, 4, 7, 4, 7, 9, 7], arpDiv: 1, wave: 'sawtooth', cut: 2000, lead: [7, -1, -1, 9, 7, -1, 4, -1, 2, -1, 4, -1, 0, -1, -1, -1] },
};

export class Audio {
  constructor() { this.ctx = null; this.vol = { music: .8, sfx: .9 }; this.muted = false; this.intensity = .2; this.track = null; this.step = 0; this.next = 0; this.beat = 0; this.over = 0; this.seedRun = 0; this.seedT = 0; }
  /** Call from a user gesture. */
  unlock() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C({ latencyHint: 'interactive' });
    this.comp = c.createDynamicsCompressor(); this.comp.threshold.value = -14; this.comp.ratio.value = 5; this.comp.attack.value = .004; this.comp.release.value = .16;
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : .85; this.comp.connect(this.master).connect(c.destination);
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 18000; this.lp.connect(this.comp);
    this.mus = c.createGain(); this.mus.gain.value = this.vol.music; this.mus.connect(this.lp);
    this.duck = c.createGain(); this.duck.connect(this.mus);
    this.sfx = c.createGain(); this.sfx.gain.value = this.vol.sfx; this.sfx.connect(this.comp);
    const len = c.sampleRate * 2.4, ir = c.createBuffer(2, len, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = .5; this.rev.connect(rg).connect(this.lp);
    this.dly = c.createDelay(1); this.dly.delayTime.value = .3; const fb = c.createGain(); fb.gain.value = .36; this.dly.connect(fb).connect(this.dly); this.dly.connect(this.lp); this.dly.connect(this.rev);
    const nb = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    // wind / engine bed
    const w = c.createBufferSource(); w.buffer = nb; w.loop = true; this.windF = c.createBiquadFilter(); this.windF.type = 'bandpass'; this.windF.Q.value = .7; this.windG = c.createGain(); this.windG.gain.value = 0; w.connect(this.windF).connect(this.windG).connect(this.sfx); w.start();
    this.eng = c.createOscillator(); this.eng.type = 'sawtooth'; this.eng2 = c.createOscillator(); this.eng2.type = 'square'; this.engF = c.createBiquadFilter(); this.engF.frequency.value = 240; this.engG = c.createGain(); this.engG.gain.value = 0;
    this.eng.connect(this.engF); this.eng2.connect(this.engF); this.engF.connect(this.engG).connect(this.sfx); this.eng.start(); this.eng2.start();
    this.timer = setInterval(() => this.tick(), 25); c.resume();
  }
  setMuted(m) { this.muted = m; if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : .85, this.ctx.currentTime, .05); }
  setVol(k, v) { this.vol[k] = v; if (this.ctx) (k === 'music' ? this.mus : this.sfx).gain.setTargetAtTime(v, this.ctx.currentTime, .05); }
  suspend(on) { if (this.ctx) on ? this.ctx.suspend() : this.ctx.resume(); }
  play(name) { if (this.name === name) return; this.name = name; this.track = TRACKS[name]; this.step = 0; if (this.ctx) this.next = this.ctx.currentTime + .08; this.dly?.delayTime.setValueAtTime(60 / this.track.bpm * .75, this.ctx.currentTime); }
  deg(d, oct = 0) { const t = this.track, s = SC[t.sc], n = s.length; return t.root + s[((d % n) + n) % n] + 12 * (Math.floor(d / n) + oct); }
  get chord() { const t = this.track; return t ? t.prog[Math.floor(this.step / 16) % t.prog.length] : 0; }
  tick() {
    if (!this.track || this.ctx.state !== 'running') return; const c = this.ctx, d = 60 / this.track.bpm / 4;
    if (this.next < c.currentTime - .3) this.next = c.currentTime + .05;
    while (this.next < c.currentTime + .13) { this.seq(this.step, this.next, d); this.step++; this.next += d; }
  }
  voice(type, f, t, dur, vol, { cut = 0, q = 1, a = .005, det = 0, to = this.duck, send = 0, dly = 0, f2 = 0, env = 0 } = {}) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); o.detune.value = det;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(.0004, t + dur);
    let n = o; if (cut) { const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = q; fl.frequency.setValueAtTime(cut * (1 + env), t); if (env) fl.frequency.exponentialRampToValueAtTime(cut, t + dur * .6); o.connect(fl); n = fl; }
    n.connect(g); g.connect(to); if (send) { const s = c.createGain(); s.gain.value = send; g.connect(s).connect(this.rev); } if (dly) { const s = c.createGain(); s.gain.value = dly; g.connect(s).connect(this.dly); }
    o.start(t); o.stop(t + dur + .05); o.onended = () => g.disconnect();
  }
  nz(t, dur, vol, { type = 'highpass', f = 6000, f2 = 0, q = .8, to = this.duck, send = 0 } = {}) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0004, t + dur); s.connect(fl).connect(g).connect(to); if (send) { const x = c.createGain(); x.gain.value = send; g.connect(x).connect(this.rev); }
    s.start(t, Math.random()); s.stop(t + dur + .02); s.onended = () => g.disconnect();
  }
  seq(st, t, d) {
    const T = this.track, i = st % 16, bar = Math.floor(st / 16), ch = T.prog[bar % T.prog.length], I = this.intensity + this.over * .4;
    if (i % 4 === 0) this.beatAt = t;
    if (i === 0) { // pad
      const L = d * 16; for (const [n, v] of [[0, .05], [2, .04], [4, .04], [8, .022]]) for (const det of [-7, 7]) this.voice('sawtooth', mtof(this.deg(ch + n, 0)), t, L * 1.15, v * .75, { cut: 500 + I * 1100, a: L * .3, det, send: .5 });
    }
    if (T.kick[i] === 'x' && I > .3) { this.voice('sine', 150, t, .26, .62, { f2: 42, a: .002 }); this.nz(t, .02, .12, { f: 3000 }); const g = this.duck.gain; g.cancelScheduledValues(t); g.setValueAtTime(.55, t); g.linearRampToValueAtTime(1, t + d * 2.6); }
    if (T.snare[i] === 'x' && I > .42) { this.nz(t, .17, .2, { type: 'bandpass', f: 1900, send: .35 }); this.voice('triangle', 200, t, .1, .16, { f2: 130 }); }
    if (T.hat[i] === 'x' && I > .22) this.nz(t, i % 4 === 2 ? .07 : .03, .045 + (i % 4 === 2 ? .03 : 0), { f: 8500 });
    if (T.clank?.[i] === 'x' && I > .35) { this.voice('square', 620 + (st % 7) * 90, t, .09, .035, { cut: 3000, send: .6 }); this.nz(t, .05, .06, { type: 'bandpass', f: 3400, q: 6, send: .5 }); }
    if (T.bass[i] === 'x' && I > .18) this.voice('sawtooth', mtof(this.deg(ch, -1) - (T.root > 46 ? 12 : 0)), t, d * 1.7, .2, { cut: 260 + I * 420, q: 5, env: 2.4 });
    if (i % T.arpDiv === 0) { const n = T.arp[Math.floor(st / T.arpDiv) % T.arp.length], f = mtof(this.deg(ch + n, 1)); const v = .026 + I * .034;
      if (T.mallet) { this.voice('sine', f, t, .32, v * 1.9, { dly: .3, send: .25 }); this.voice('sine', f * 4, t, .06, v * .5); } else this.voice(T.wave, f, t, d * 1.5, v, { cut: T.cut * (.4 + I), q: 3, env: 1.4, dly: .3 }); }
    if (I > .62 || this.name === 'title') { const n = T.lead[Math.floor(st / 2) % T.lead.length]; if (i % 2 === 0 && n >= 0 && (bar % 4 > 0 || I > .9)) { const f = mtof(this.deg(ch + n, 1)); this.voice('sawtooth', f, t, d * 3.4, .05, { cut: 2400, det: 6, dly: .4, send: .3, a: .012 }); this.voice('square', f, t, d * 3.4, .022, { cut: 1800, det: -8, a: .012 }); } }
  }
  /** 0..1 pulse on the beat, drives lights. */
  pulse() { if (!this.ctx || !this.track || !this.beatAt) return 0; const x = (this.ctx.currentTime - this.beatAt) / (60 / this.track.bpm); return x < 0 ? 0 : Math.exp(-x * 5); }
  bed(speed, kind, on) { if (!this.ctx) return; const t = this.ctx.currentTime; this.windG.gain.setTargetAtTime(on ? .035 + speed * .0011 : 0, t, .2); this.windF.frequency.setTargetAtTime(260 + speed * 11, t, .15);
    const dr = kind === 'drive'; this.engG.gain.setTargetAtTime(on ? (dr ? .075 : .03) : 0, t, .2); const f = dr ? 34 + speed * .75 : 52 + speed * .35; this.eng.frequency.setTargetAtTime(f, t, .08); this.eng2.frequency.setTargetAtTime(f * (dr ? .5 : 1.503), t, .08); this.engF.frequency.setTargetAtTime(150 + speed * 5, t, .1); }
  fx(name, p = 0) {
    if (!this.ctx || this.ctx.state !== 'running' || !this.track) return; const t = this.ctx.currentTime, s = { to: this.sfx }, ch = this.chord, N = (n, o = 1) => mtof(this.deg(ch + n, o));
    switch (name) {
      case 'shot': this.voice('square', N([0, 4, 7][p % 3], 1), t, .07, .035, { ...s, cut: 2600 }); this.nz(t, .03, .03, { ...s, f: 5000 }); break;
      case 'hit': this.voice('triangle', N(4, 2), t, .06, .06, s); break;
      case 'lock': this.voice('square', N([0, 2, 4, 7, 9, 11, 14, 16][p % 8], 1), t, .09, .06, { ...s, cut: 4200, dly: .3 }); break;
      case 'lash': this.nz(t, .28, .16, { ...s, type: 'bandpass', f: 900, f2: 5200, q: 2.5, send: .3 }); for (let i = 0; i < Math.min(p, 8); i++) this.voice('sawtooth', N(i * 2, 1), t + i * .028, .16, .05, { ...s, cut: 3800, dly: .3 }); break;
      case 'pop': this.voice('sine', 520 + Math.random() * 200, t, .16, .22, { ...s, f2: 90 }); this.nz(t, .24, .2, { ...s, type: 'bandpass', f: 2400, f2: 420, send: .35 }); this.voice('triangle', N([0, 2, 4, 7, 9][p % 5], 2), t, .3, .075, { ...s, dly: .35, send: .3 }); break;
      case 'boom': this.voice('sine', 120, t, .9, .6, { ...s, f2: 26 }); this.nz(t, 1.1, .4, { ...s, type: 'lowpass', f: 2600, f2: 90, send: .6 }); break;
      case 'seed': { if (t - this.seedT > .7) this.seedRun = 0; this.seedT = t; const n = [0, 2, 4, 7, 9, 11, 14][this.seedRun % 7] + 7 * Math.min(1, Math.floor(this.seedRun / 7)); this.seedRun++; this.voice('sine', N(n, 1), t, .22, .085, { ...s, dly: .25 }); this.voice('sine', N(n, 2), t, .12, .03, s); break; }
      case 'hurt': this.voice('sawtooth', 160, t, .5, .32, { ...s, f2: 38, cut: 900 }); this.nz(t, .3, .3, { ...s, type: 'lowpass', f: 1800, f2: 200 }); this.lp.frequency.cancelScheduledValues(t); this.lp.frequency.setValueAtTime(420, t); this.lp.frequency.exponentialRampToValueAtTime(18000, t + 1.3); break;
      case 'over': this.nz(t, 1.3, .3, { ...s, type: 'bandpass', f: 300, f2: 7000, q: 1.4, send: .5 }); for (let i = 0; i < 6; i++) this.voice('sawtooth', N(i * 2, 1), t + i * .05, .5, .07, { ...s, cut: 5000, dly: .4 }); this.voice('sine', 60, t, .8, .5, { ...s, f2: 120 }); break;
      case 'right': [0, 4, 7, 11].forEach((n, i) => this.voice('triangle', N(n, 1), t + i * .055, .5, .11, { ...s, send: .4, dly: .3 })); break;
      case 'wrong': this.voice('square', 180, t, .16, .1, { ...s, cut: 900 }); this.voice('square', 134, t + .14, .3, .1, { ...s, cut: 800 }); break;
      case 'find': [0, 2, 4, 7, 9, 14].forEach((n, i) => this.voice('sine', N(n, 2), t + i * .06, .7, .08, { ...s, send: .6, dly: .4 })); break;
      case 'skim': this.nz(t, .2, .1, { ...s, type: 'bandpass', f: 3600, f2: 900, q: 2 }); break;
      case 'ui': this.voice('triangle', 660, t, .06, .07, s); break;
      case 'go': this.nz(t, .9, .22, { ...s, type: 'bandpass', f: 400, f2: 5000, q: 1.2, send: .5 }); this.voice('sine', 70, t, .7, .5, { ...s, f2: 34 }); break;
      case 'thud': this.voice('sine', 90, t, .4, .5, { ...s, f2: 30 }); this.nz(t, .15, .2, { ...s, type: 'lowpass', f: 500 }); break;
    }
  }
}
