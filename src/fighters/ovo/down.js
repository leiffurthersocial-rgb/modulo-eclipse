import { thing } from '../../fight/projectiles.js';
import { Vox, voxMat } from '../../render/voxels.js';
import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import { PI, abs, cos, hash, max, rand, random, sin, vec3 } from '../../core/math.js';
import { run, sim, tween, wait } from '../../core/sim.js';
import { hit } from '../../fight/combat.js';
import { descend, launch, ruin, summon } from '../../fight/finale.js';
import { hole } from '../../fx/blackHole.js';
import { rubble } from '../../fx/debris.js';
import { ring } from '../../fx/decals.js';
import { PARTICLE, puff } from '../../fx/particles.js';
import { shake, warp } from '../../render/screen.js';
import { floorUniforms } from '../../world/floor.js';

const paneMat = voxMat(0.24, { rough: 0.3, bev: 0.4, rim: '#ffc04a' });
const paneGeo = (() => {
  const v = new Vox();
  for (let x = -9; x < 9; x++)
    for (let y = -9; y < 9; y++) {
      const r = max(abs(x + 0.5), abs(y + 0.5));
      if (r > 8 || (r < 6 && hash(x, y) > 0.35 + r * 0.05)) continue;
      v.set(x, y, 0, ...(r > 7 ? ['#ffd070', 1.6] : hash(x, y, 2) > 0.7 ? ['#a8782a', 0.5] : ['#2e2418', 0]));
    }
  return v.geo(0.24);
})();

/** Down is a habit. It can be broken. */
export function* whichWayDown(a, d) {
  yield* summon(a, 'Down Is Where I Say', {
    pose: 'float',
    step: (t) => floorUniforms.uPull.value.set(a.pos.x, a.pos.z, 3, t * 0.8),
  });
  floorUniforms.uPull.value.w = 0;
  a.pose('cast', 300);
  d.air = true;
  const way = vec3(),
    // everything loose agrees with him
    drift = (x, y, z) => {
      for (let i = 0; i < 9; i++)
        puff(
          rand(-9, 9),
          rand(0.3, 7),
          rand(-9, 9),
          x * 14,
          y * 14,
          z * 14,
          0.5,
          rand(0.08, 0.22),
          random() < 0.6 ? PARTICLE.grav : PARTICLE.dust,
          0,
          0,
        );
    },
    fall = function* (to, time) {
      const p = d.pos.clone();
      way.copy(to).sub(p).normalize();
      a.pose(way.y > 0.5 ? 'up1' : way.y < -0.5 ? 'slam' : way.x > 0 ? 'sl' : 'sl2', 900);
      sfx.hum(0.3, 90, 300);
      warp(p.clone().setY(p.y + 1), 1);
      yield* tween(
        time,
        (t) => {
          d.pos.lerpVectors(p, to, t);
          d.pose('fly', 500);
          d.yawTo += 0.2;
          drift(way.x, way.y, way.z);
        },
        (t) => t * t,
      );
    };
  // the piece of wall they found, for as long as it takes to notice
  const wall = thing(paneGeo, paneMat),
    pane = (p, n) => {
      wall.position.copy(p).addScaledVector(n, 0.9).y += 0.9;
      wall.lookAt(p.x, p.y + 0.9, p.z);
      wall.scale.setScalar(1);
      run(tween(0.55, (t) => wall.scale.setScalar(max(0.01, 1 - t * t))));
    };
  wall.scale.setScalar(0.01);
  // three walls that are not there until someone lands on them
  shots.giant(vec3(0, 1, 0), 5.5, 0.25);
  const g0 = rand(PI * 2);
  for (let i = 0; i < 4; i++) {
    const g = g0 + i * 2.3,
      up = i == 2,
      to = up ? vec3(d.pos.x * 0.3, 6.8, d.pos.z * 0.3) : vec3(cos(g) * 7, 2 + i * 0.4, sin(g) * 5);
    yield* fall(to, 0.38 - i * 0.03);
    hit(a, d, { dmg: 19, pow: 2, react: ['fly', 'down'] });
    ring(d.chest(), 3.6, 'grav', 0.45, false);
    pane(d.pos, way);
    rubble(d.pos.clone().setY(max(0.2, d.pos.y)), 16, 5, 4);
    shake(0.5);
    sfx.thud(1.2);
    yield* wait(0.16);
  }
  // hold on. No, the other way
  shots.sky(a, d);
  yield* fall(vec3(0, 7.2, 0), 0.4);
  a.pose('up', 300);
  const top = d.pos.clone();
  yield* tween(0.65, (t) => {
    d.pos.y = top.y + sin(t * PI) * 0.4;
    d.pose('hang', 200);
    hole(top.clone().setY(top.y + 2.2), 0.2 + t * 0.4);
    if (random() < 0.5) rubble(vec3(rand(-6, 6), 0.2, rand(-6, 6)), 2, 1, 12);
  });
  hole(top, 0);
  sim.slowTo = 0.3;
  sfx.heart(1);
  yield* wait(0.1);
  sim.slowTo = 1;
  shots.giant(vec3(0, 0, 0), 4.5, -0.4);
  yield* fall(vec3(0, 0, 0), 0.24);
  ruin(a, d, vec3(0, 0, 0), 178, { frame: '#fff0b0', r: 5, deep: 1, size: 3.4 });
  launch(d, rand(-4, 4), 7, 5);
  wall.removeFromParent();
  yield* descend(a, 0.4);
  yield* wait(0.5);
}
