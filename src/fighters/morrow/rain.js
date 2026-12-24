import { screen } from '../../render/screen.js';
import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import { PI, cos, hash, min, rand, random, sin, smooth, vec3 } from '../../core/math.js';
import { tween, wait } from '../../core/sim.js';
import { clampToArena, heal, hit } from '../../fight/combat.js';
import { launch, ruin, summon } from '../../fight/finale.js';
import { ring } from '../../fx/decals.js';
import { glow } from '../../fx/halos.js';
import { thread } from '../../fx/lightning.js';
import { PARTICLE, puff } from '../../fx/particles.js';
import { spike } from '../../fx/spikes.js';
import { uniforms } from '../../render/uniforms.js';

/** It has been raining all this time, and nobody asked whose it was. */
export function* everyDrop(a, d) {
  yield* summon(a, 'Give It Back', { pose: 'up', step: () => random() < 0.03 && sfx.heart(0.6) });
  const c = clampToArena(d.pos.clone().setY(0), 3.5),
    N = 90,
    P = [...Array(N)].map((_, i) => {
      const r = 1.6 + hash(i, 1) * 5.5,
        g = i * 2.4;
      return { p: vec3(c.x + cos(g) * r, 0.4 + hash(i, 2) * 5, c.z + sin(g) * r), k: hash(i, 3) };
    }),
    dir = vec3();
  d.pos.copy(c);
  shots.wide(a, d);
  sfx.splash(0.6);
  // down, for a while
  yield* tween(1, () => {
    for (let i = 0; i < 26; i++)
      puff(rand(-10, 10), rand(6, 9), rand(-10, 10), 0, -17, 0, 0.5, rand(0.05, 0.1), PARTICLE.blood, -8, 0);
    if (random() < 0.5) ring(vec3(rand(-7, 7), 0, rand(-7, 7)), 0.7, 'blood', 0.35);
    d.pose('guard', 200);
  });
  // and then not
  sfx.heart(1);
  a.pose('seal', 1200);
  shots.beyond(a, d);
  // no sky and no colour: only what is hanging in the air
  uniforms.uDark.value = 0.85;
  screen.sat = 0.25;
  const hang = (len, turn) =>
    P.forEach((q) => {
      if (q.gone) return;
      dir.copy(d.pos).setY(1.2).sub(q.p).normalize();
      dir.x *= turn;
      dir.z *= turn;
      dir.y = dir.y * turn + (1 - turn);
      dir.normalize();
      const tip = q.p.clone().addScaledVector(dir, len);
      thread(q.p, tip, 0.04, 0.045, 'white');
      // what is pointed at somebody is red
      if (turn > 0.5) thread(tip, tip.clone().addScaledVector(dir, 0.22), 0.04, 0.07, 'blood');
    });
  shots.under(d, 2, 3.4);
  yield* tween(0.7, () => hang(0.18, 0));
  screen.sat = 1;
  // every drop turns its point inwards
  sfx.charge(0.6);
  shots.giant(c, 3.4, 0.6);
  yield* tween(0.75, (t) => {
    hang(0.18 + t * 0.45, smooth(t));
    d.pose('open', 120);
  });
  uniforms.uDark.value = 0.6;
  a.pose('slam', 1400);
  let n = 0;
  const end = vec3();
  yield* tween(1.3, (t) => {
    P.forEach((q) => {
      if (q.gone) return;
      const u = (t - q.k * 0.72) / 0.14;
      dir.copy(d.pos).setY(1.2).sub(q.p);
      if (u > 0) {
        end.copy(q.p).addScaledVector(dir, min(1, u));
        thread(end, end.clone().addScaledVector(dir.normalize(), -0.9), 0.05, 0.06, 'blood');
      } else thread(q.p, q.p.clone().addScaledVector(dir.normalize(), 0.6), 0.04, 0.05, 'blood');
      if (u < 1) return;
      q.gone = 1;
      if (n++ % 15 == 4) {
        hit(a, d, { dmg: 14, pow: 1, react: ['hit', 'gut', 'hit2', 'open'] });
        sfx.slice();
      }
    });
  });
  // it has to go somewhere
  uniforms.uDark.value = 0.6;
  d.pose('kneel', 260);
  yield* tween(0.7, (t) => {
    for (let i = 0; i < 12; i++) {
      const g = rand(PI * 2),
        r = 3.5 * (1 - t) + 0.3;
      puff(
        c.x + cos(g) * r,
        0.1,
        c.z + sin(g) * r,
        -cos(g) * 3,
        0.6,
        -sin(g) * 3,
        0.4,
        0.2,
        PARTICLE.blood,
        0,
      );
    }
    glow(d.chest(), 1 + t * 4, 'blood', 0.7);
  });
  uniforms.uDark.value = 0;
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < 7 + k * 5; i++) {
      const g = (i / (7 + k * 5)) * PI * 2;
      spike('blood', vec3(c.x + cos(g) * (0.5 + k * 1.2), 0, c.z + sin(g) * (0.5 + k * 1.2)), 3.4 - k * 0.8, {
        a: g,
        tilt: 0.25 + k * 0.2,
        life: 1.7,
        g: 0.05,
      });
    }
  ruin(a, d, c, 170, { frame: '#ffd0d8', r: 4.2 });
  heal(a, 40);
  launch(d, rand(-5, 5), 12, -4);
  yield* wait(0.9);
}
