import { PARTICLE, burst } from '../fx/particles.js';
import { PI, atan2, clamp, cos, lerp, max, sin } from '../core/math.js';
import { glow } from '../fx/halos.js';
import { left, right } from './bout.js';
import { portrait, setShot } from '../camera/director.js';
import { sfx } from '../audio/sfx.js';
import { shake, warp, white } from '../render/screen.js';
import { shots } from '../camera/shots.js';
import { sim, tween } from '../core/sim.js';

export const recorder = { on: 0, f: [], ev: [], ult: false };

export function record() {
  if (!recorder.on || !left || !right || sim.stop > 0) return;
  const g = (f) => ({
    p: f.pos.clone(),
    y: f.yaw,
    c: Float32Array.from(f.cur),
    h: f.hov,
    v: f.root.visible,
    d: f.m.u.uDis.value,
  });
  recorder.f.push({ t: sim.time, a: g(left), b: g(right) });
  // By time, not by count: a fast display records more frames a second
  while (recorder.f.length && recorder.f[0].t < sim.time - 4) recorder.f.shift();
  while (recorder.ev.length && recorder.ev[0].t < sim.time - 4) recorder.ev.shift();
}

export function* replay(w, l) {
  const ev = recorder.ev.filter((e) => e.pow >= 2),
    last = ev[ev.length - 1];
  if (!last || recorder.f.length < 20) return;
  const F = recorder.f.filter((f) => f.t > last.t - 0.75 && f.t < last.t + 0.65);
  if (F.length < 8) return;
  const ex = recorder.ev.filter((e) => e.t >= F[0].t && e.t <= F[F.length - 1].t);
  const keep = [w, l].map((f) => ({ p: f.pos.clone(), c: Float32Array.from(f.cur), y: f.yaw, free: f.free }));
  document.body.classList.add('replay');
  white(0.5);
  const T0 = F[0].t,
    T1 = F[F.length - 1].t,
    at = last.at,
    n = last.n;
  let i = 0,
    k = 0;
  left.free = right.free = left.air = right.air = false;
  left.slide = right.slide = 0;
  setShot(
    (p, q, t) => {
      const u = clamp(t / ((T1 - T0) * 2.4)),
        g = atan2(n.x, n.z) + PI * 0.62 + u * 1.1,
        r = lerp(5.4, 6.4, u) * portrait();
      q.copy(at).y = max(0.9, at.y);
      p.set(at.x + sin(g) * r, max(0.35, at.y - 0.5 + u * 0.9), at.z + cos(g) * r);
      return 40;
    },
    true,
    14,
    [left, right],
  );
  yield* tween((T1 - T0) * 2.4, (t) => {
    const T = T0 + (T1 - T0) * t;
    while (i < F.length - 1 && F[i].t < T) i++;
    for (const [f, q] of [
      [left, F[i].a],
      [right, F[i].b],
    ]) {
      f.rp = q;
      f.vis(q.v);
      f.m.u.uDis.value = q.d;
    }
    while (k < ex.length && ex[k].t <= T) {
      const e = ex[k++];
      burst(e.at, 30 + e.pow * 26, PARTICLE[e.c], 6, { dir: e.n, size: 0.12, life: 1.5, grav: -2 });
      burst(e.at, 16, PARTICLE.gold, 8, { dir: e.n, size: 0.05, life: 1 });
      glow(e.at, 3 + e.pow, e.c, 1, 0.5);
      warp(e.at, 1.2);
      if (e.pow >= 2) {
        sfx.boom(0.7);
        shake(0.3);
      } else sfx.hit(1, e.c);
    }
  });
  left.rp = right.rp = null;
  [w, l].forEach((f, j) => {
    f.pos.copy(keep[j].p);
    f.pos.y = 0;
    f.lastPos.copy(f.pos);
    f.yaw = f.yawTo = keep[j].y;
    f.cur.set(keep[j].c);
    f.vel.fill(0);
    f.vis(true);
    f.m.u.uDis.value = 0;
    f.hov = 0;
  });
  l.yaw = keep[1].y;
  document.body.classList.remove('replay');
  white(0.4);
  shots.ko(l);
}
