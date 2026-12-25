// Unified steering: arrow keys / WASD, phone tilt, or touch-drag. Output is x,y in -1..1 plus lock + boost.
import { clamp } from '../gfx/shared.js'; import { CONFIG } from '../../config.js';

const RAD = Math.PI / 180;
/** Gravity direction in *screen* space from DeviceOrientation angles. Pure, so it is unit-tested. */
export function screenGravity(beta, gamma, angle) {
  const b = beta * RAD, g = gamma * RAD;
  const x = Math.cos(b) * Math.sin(g), y = -Math.sin(b), z = -Math.cos(b) * Math.cos(g);
  const a = ((angle % 360) + 360) % 360;
  const [r, u] = a === 90 ? [-y, x] : a === 180 ? [-x, -y] : a === 270 ? [y, -x] : [x, y];
  return { roll: Math.asin(clamp(r, -1, 1)) / RAD, pitch: Math.atan2(-z, -u) / RAD };
}
const wrap = (d) => ((d + 540) % 360) - 180;

export class Input {
  constructor(el) {
    this.x = this.y = 0; this.lock = false; this.boost = false; this.keys = new Set(); this.mode = 'keys';
    this.tilt = { on: false, seen: 0, roll: 0, pitch: 0, r0: 0, p0: 0, need: true }; this.sens = 1; this.invert = false; this.enabled = false;
    this.stick = null; this.lockIds = new Set(); this.onPause = this.onAny = this.onMute = null; this.bot = null; this.perm = CONFIG.tilt && window.claude?.use?.('permissions') || null; // asked for early: it can take a moment to arrive
    const map = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'k', KeyZ: 'k', ShiftLeft: 'b', ShiftRight: 'b', KeyX: 'b' };
    addEventListener('keydown', e => {
      if (e.target instanceof HTMLInputElement) return;
      const k = map[e.code];
      if (this.enabled) {
        if (k) { e.preventDefault(); this.keys.add(k); if (!e.repeat && k === 'b') this.boost = true; this.mode = 'keys'; }
        if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) { e.preventDefault(); this.onPause?.(); }
      }
      if (e.code === 'KeyM' && !e.repeat) this.onMute?.();
      if (!e.repeat) this.onAny?.(e);
    });
    addEventListener('keyup', e => { const k = map[e.code]; if (k) this.keys.delete(k); });
    addEventListener('blur', () => { this.keys.clear(); this.lockIds.clear(); this.stick = null; });
    el.addEventListener('pointerdown', e => {
      if (!this.enabled) return; e.preventDefault();
      if (e.pointerType === 'mouse') { this.lockIds.add(e.pointerId); return; }
      const drag = !this.tiltLive;
      if (drag && !this.stick && e.clientX < innerWidth * .55) { this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; this.mode = 'touch'; } else this.lockIds.add(e.pointerId);
    });
    addEventListener('pointermove', e => { const s = this.stick; if (s && s.id === e.pointerId) { const R = Math.min(innerWidth, innerHeight) * .17; s.dx = clamp((e.clientX - s.x) / R, -1, 1); s.dy = clamp((e.clientY - s.y) / R, -1, 1); } });
    const up = e => { if (this.stick?.id === e.pointerId) this.stick = null; this.lockIds.delete(e.pointerId); };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    this._ori = (e) => {
      if (e.beta === null || e.gamma === null) return;
      const t = this.tilt, g = screenGravity(e.beta, e.gamma, screen.orientation?.angle ?? window.orientation ?? 0);
      t.roll = g.roll; t.pitch = g.pitch; t.seen = performance.now();
      if (t.need) { t.r0 = clamp(g.roll, -12, 12); t.p0 = g.pitch; t.need = false; }
    };
    const re = () => { this.tilt.need = true; }; screen.orientation?.addEventListener?.('change', re); addEventListener('orientationchange', re);
  }
  get tiltLive() { return this.tilt.on && performance.now() - this.tilt.seen < 1200; }
  recentre() { this.tilt.need = true; }
  /** Must run inside a tap. Returns 'live' | 'denied' | 'none'. */
  async enableTilt() {
    const D = window.DeviceOrientationEvent; if (!D) return 'none';
    // iOS insists the request happens synchronously in the gesture, so ask it first.
    let native = Promise.resolve('granted');
    try { if (typeof D.requestPermission === 'function') native = D.requestPermission(); } catch { native = Promise.resolve('denied'); }
    let ok; try { ok = await native; } catch { ok = 'denied'; }
    if (ok !== 'granted') {
      try { const p = await Promise.race([this.perm, new Promise(r => setTimeout(r, 4000))]); await p?.request?.(['motion']); if (typeof D.requestPermission === 'function') ok = await D.requestPermission(); } catch { /* fall through to drag */ }
    } else if (this.perm) { try { const p = await Promise.race([this.perm, new Promise(r => setTimeout(r, 4000))]); await p?.request?.(['motion']); } catch { /* optional */ } }
    // Whatever the answer was, the real test is whether readings arrive.
    removeEventListener('deviceorientation', this._ori); addEventListener('deviceorientation', this._ori);
    this.tilt.on = true; this.tilt.need = true;
    const t0 = performance.now(); while (performance.now() - t0 < 1100) { if (this.tilt.seen > t0) return 'live'; await new Promise(r => setTimeout(r, 60)); }
    this.disableTilt(); return ok === 'granted' ? 'none' : 'denied';
  }
  disableTilt() { this.tilt.on = false; removeEventListener('deviceorientation', this._ori); }
  update(dt) {
    let x = 0, y = 0; const k = this.keys;
    if (this.bot) { this.bot(this, dt); return; }
    if (k.has('l') || k.has('r') || k.has('u') || k.has('d')) { x = (k.has('r') ? 1 : 0) - (k.has('l') ? 1 : 0); y = (k.has('u') ? 1 : 0) - (k.has('d') ? 1 : 0); if (this.invert) y = -y; }
    else if (this.stick) { const c = v => Math.sign(v) * Math.pow(Math.abs(v), 1.25); x = c(this.stick.dx); y = -c(this.stick.dy); if (this.invert) y = -y; }
    else if (this.tiltLive) {
      const t = this.tilt, S = this.sens, dz = (v) => Math.sign(v) * Math.max(0, Math.abs(v) - 1.3);
      x = clamp(dz(wrap(t.roll - t.r0)) / (19 / S), -1, 1); y = clamp(-dz(wrap(t.pitch - t.p0)) / (15 / S), -1, 1); if (this.invert) y = -y; this.mode = 'tilt';
    }
    const f = this.mode === 'keys' ? 9 : 16, a = 1 - Math.exp(-f * dt); this.x += (x - this.x) * a; this.y += (y - this.y) * a;
    this.lock = k.has('k') || this.lockIds.size > 0;
  }
  takeBoost() { const b = this.boost; this.boost = false; return b; }
}
