import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import { PI, atan2, cos, easeIn, rand, sin, smooth, vec3 } from '../../core/math.js';
import { sim, tween, wait } from '../../core/sim.js';
import { clampToArena, direction, hit } from '../../fight/combat.js';
import { hold, sweepGeo, sweepMat } from './clock.js';
import { thing } from '../../fight/projectiles.js';
import { arc, ring } from '../../fx/decals.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, burst } from '../../fx/particles.js';
import { impact, screen } from '../../render/screen.js';
import { call } from '../../ui/hud.js';
// There is a good deal of room between one second and the next. He is the only one who has ever been in there.

const N = 11;
export function* betweenSeconds(a, d) {
  call('Between Two Seconds', a);
  a.pose('up1', 500);
  d.pose('guard', 400);
  shots.duel(a, d);
  sfx.tick(0.6);
  yield* wait(0.3);
  // tick. The other half of it does not come yet
  hold(d);
  sim.world = 0.02;
  sfx.gong();
  impact(0.05, a.K.color);
  ring(vec3(a.pos.x, 0.1, a.pos.z), 9, 'time', 0.5);
  const c = d.pos.clone(),
    q = d.chest().clone(),
    n = direction(c, a.pos),
    g0 = atan2(n.z, n.x),
    start = a.pos.clone(),
    r0 = start.distanceTo(c),
    H = [];
  yield* tween(0.25, (t) => (screen.sat = 1 - 0.85 * t));
  shots.figure(a, d);
  a.pose('idle', 200);
  // he takes a walk, and wherever he has been, a hand of the clock stays in the air
  let last = -1;
  yield* tween(1.65, (t) => {
    const g = g0 + t * PI * 2,
      r = r0 + (3 - r0) * sin(min1(t * 3) * PI * 0.5) * (t > 0.85 ? (1 - t) / 0.15 : 1);
    a.pos.copy(clampToArena(vec3(c.x + cos(g) * r, 0, c.z + sin(g) * r), 10.8));
    a.face(vec3(a.pos.x - sin(g), 0, a.pos.z + cos(g)));
    const i = Math.floor(t * N);
    if (i > last && i < N) {
      last = i;
      const o = thing(sweepGeo, sweepMat),
        h = 0.5 + ((i * 7) % N) * 0.24;
      o.position.set(c.x + cos(g) * 2.5, h, c.z + sin(g) * 2.5);
      o.scale.setScalar(0.01);
      // the hands point along +Y
      o.up.set(0, 0, 1);
      o.lookAt(q);
      o.rotateX(PI / 2);
      o.from = o.position.clone();
      H.push(o);
      a.pose(i % 2 ? 'cast' : 'castW', 700);
      sfx.tick(1 + i * 0.05);
    }
    H.forEach((o) => {
      o.scale.setScalar(o.scale.x + (0.2 - o.scale.x) * 0.2);
      glow(o.position, 0.6, 'time', 0.7);
    });
  });
  a.pos.copy(start);
  a.face(c);
  a.pose('win', 260);
  shots.lock(a, d);
  yield* tween(0.42, () =>
    H.forEach((o) => {
      o.position.copy(o.from).y += rand(-0.01, 0.01);
      glow(o.position, 0.9, 'time', 0.8);
    }),
  );
  // tock
  a.pose('cast', 2600);
  sfx.tick(0.5);
  sim.world = 1;
  screen.sat = 1;
  d.rp = null;
  yield* tween(0.11, (t) => H.forEach((o) => o.position.lerpVectors(o.from, q, t * 0.86)), easeIn);
  for (const [i, o] of H.entries()) {
    if (i < 6) {
      hit(a, d, {
        dmg: 4,
        pow: 0,
        at: o.position.clone(),
        quiet: i % 2,
        react: ['hit', 'open', 'hit2'],
        stop: 0.02,
      });
      arc(q, 2, 'time', [rand(6), rand(6), rand(6)], 0.3);
    }
    burst(o.position, 10, PARTICLE.time, 6, { size: 0.1, life: 0.6 });
    o.removeFromParent();
    if (i % 2) yield* wait(0.025);
  }
  impact(0.07, a.K.color, 4);
  sfx.gong();
  hit(a, d, { dmg: 66, pow: 3, fin: 1, vel: [12, 8] });
  yield* wait(0.3);
  a.pose('idle', 160);
  yield* wait(0.2);
}
const min1 = (x) => smooth(Math.min(1, x));
