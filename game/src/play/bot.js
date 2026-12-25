// Autopilot for the title demo and for automated playtests. It plays by the same collision rules as a person.
import { clamp } from '../gfx/shared.js';
export function makeBot(game) {
  let hold = 0;
  return (I, dt) => {
    const r = game.run; if (!r) return; const m = r.meta, B = m.bounds, fly = m.mode === 'fly'; let tx = 0, ty = m.y0 ?? 6, near = 1e9;
    const near1 = (l, d) => { let b = null, bd = d; for (const e of l) { const q = e.s - r.s; if (q > 4 && q < bd) { bd = q; b = e; } } return b; };
    const q = near1(r.caps, 160) || near1(r.rings, 90) || near1(r.seeds, 80); if (q) { tx = q.x; ty = q.y; } const f = near1(r.forks, 170); if (f) { tx = f.q.ok ? f.X : -f.X; ty = f.y; }
    const o = r.obs.filter(o => !o.done && !o.gone && o.kind !== 'ramp' && o.s > r.s).sort((a, b) => a.s - b.s)[0];
    if (o && o.s - r.s < 95) { near = o.s - r.s; let best = 1e9; const W = m.wrap; const xs = W ? [-W / 2, W / 2] : [B[0], B[1]]; for (let i = 0; i <= 24; i++) for (let j = 0; j <= (fly ? 10 : 0); j++) { const x = xs[0] + (xs[1] - xs[0]) * i / 24, y = fly ? B[2] + (B[3] - B[2]) * j / 10 : r.y; const c = r.world.collide(o, x, y); const d = Math.hypot(r.dx(x, r.x), y - r.y) + (c === 'hit' ? 500 : c === 'near' ? 6 : 0); if (d < best) { best = d; tx = x; ty = y; } } }
    let ax = r.dx(tx, r.x), ay = ty - r.y; if (near > 40) for (const e of [...r.shots, ...r.enemies]) { const ds = e.s - r.s; if (ds > 0 && ds < 34) { const dx = r.dx(r.x, e.x), dy = r.y - e.y, d = Math.hypot(dx, dy); if (d < 4.5) { ax += (dx || .5) / (d + .2) * 9; ay += (dy || .5) / (d + .2) * 5; } } }
    const gx = clamp(ax / 3.2 - r.vx * .06, -1, 1), gy = clamp(ay / 3 - (fly ? r.vy * .06 : 0), -1, 1); const k = 1 - Math.exp(-10 * dt); I.x += (gx - I.x) * k; I.y += ((fly ? gy : .3) - I.y) * k; hold += dt; I.lock = !r.demo && hold % 1.6 < 1.1; if (r.meter >= 1 && !r.demo) I.boost = true; I.mode = 'keys';
  };
}
