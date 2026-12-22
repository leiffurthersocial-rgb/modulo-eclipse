import { thing } from '../../fight/projectiles.js';
import { Vox, voxMat } from '../../render/voxels.js';
import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
  atan2,
  cos,
  easeIn,
  easeOut,
  hash,
  hypot,
  max,
  min,
  rand,
  random,
  sin,
  smooth,
  vec3,
} from '../../core/math.js';
import { sim, tween, wait } from '../../core/sim.js';
import { clampToArena, hit } from '../../fight/combat.js';
import { launch, ruin, summon } from '../../fight/finale.js';
import { beam, beams } from '../../fx/decals.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { screen } from '../../render/screen.js';
import { floorUniforms, wave } from '../../world/floor.js';

const waterMat = voxMat(0.24, { rough: 0.15, bev: 0.35, rim: '#8ac4ff' });
/** A bowl of water with a hole in it, arms of foam winding down. */
const bowlGeo = (() => {
  const v = new Vox();
  for (let x = -29; x < 29; x++)
    for (let z = -29; z < 29; z++) {
      const r = hypot(x + 0.5, z + 0.5);
      if (r > 28.5 || r < 3) continue;
      const y = Math.round((r / 28.5) ** 2 * 11),
        arm = ((((Math.atan2(z + 0.5, x + 0.5) / PI) * 2 + r * 0.16 + hash(x, z) * 0.25) % 1) + 1) % 1;
      // the edge breaks up into waves
      if (r > 26 && hash(x, z, 1) > 0.6) continue;
      v.box(
        x,
        y - 1,
        z,
        x,
        y + (arm < 0.16 ? 1 : 0),
        z,
        ...(arm < 0.16
          ? ['#e4f4ff', 0.7]
          : arm < 0.45
            ? ['#2f7cf0', 0.45]
            : [r < 9 ? '#0a1c52' : '#1546a8', 0.12]),
      );
    }
  return v.geo(0.24);
})();

/** Every bath has a drain. */
export function* theDrain(a, d) {
  yield* summon(a, 'Everything Runs Down', {
    pose: 'up1',
    step: () =>
      burst(vec3(rand(-6, 6), 0.1, rand(-6, 6)), 4, PARTICLE.tide, 4, {
        size: 0.14,
        life: 0.8,
        grav: -9,
        up: 1,
      }),
  });
  const o = clampToArena(a.pos.clone().lerp(d.pos, 0.5).setY(0), 2),
    p0 = d.pos.clone().sub(o),
    g0 = atan2(p0.z, p0.x),
    r0 = max(4.5, p0.length()),
    water = (R, deep, sp, n = 40) => {
      for (let i = 0; i < n; i++) {
        const u = Math.sqrt(random()),
          r = 0.5 + u * R,
          g = rand(PI * 2),
          y = deep * u * u + 0.1;
        puff(
          o.x + cos(g) * r,
          y,
          o.z + sin(g) * r,
          -sin(g) * sp - cos(g) * 1.5,
          0,
          cos(g) * sp - sin(g) * 1.5,
          rand(0.25, 0.5),
          rand(0.12, 0.28),
          i % 19 ? PARTICLE.tide : PARTICLE.snow,
          0,
          0.3,
        );
      }
      floorUniforms.uPull.value.set(o.x, o.z, R, -deep * 0.4);
    };
  const bowl = thing(bowlGeo, waterMat);
  bowl.position.copy(o);
  bowl.scale.set(0.01, 0.01, 0.01);
  shots.giant(o, 6, 0.35);
  sfx.splash(1.3);
  sfx.drone();
  a.air = d.air = true;
  const a0 = a.pos.clone(),
    top = o.clone().setY(7);
  let k = 0,
    seen = false;
  // round, and round, and every time a little further in
  yield* tween(2.6, (t) => {
    const g = g0 + t * t * 17,
      r = r0 * (1 - t) ** 0.8 + 0.5;
    water(6.5, min(2.4, t * 4), 6 + t * 8, 12);
    const w = easeOut(min(1, t * 4));
    bowl.scale.set(w, w, w);
    bowl.rotation.y -= (2 + t * 7) * sim.dt;
    d.pos.set(o.x + cos(g) * r, (r / r0) * min(2, t * 4), o.z + sin(g) * r);
    d.yawTo = -g;
    d.pose(sin(g * 2) > 0 ? 'hang' : 'fly', 200);
    a.pos.lerpVectors(a0, top, smooth(min(1, t * 1.6)));
    a.face(o);
    a.pose(t > 0.6 ? 'slamW' : 'up1', 200);
    if (t > 0.2 + k * 0.17) {
      k++;
      hit(a, d, { dmg: 13, pow: 1, react: ['hang', 'fly'] });
      sfx.splash(0.7);
    }
    if (t > 0.3 && !seen) {
      seen = true;
      shots.above(a, d);
    }
    screen.trauma = max(screen.trauma, 0.12 + t * 0.15);
  });
  // the eye
  shots.sky(a, d);
  sfx.charge(0.5);
  yield* tween(0.6, (t) => {
    water(6.5, 2.4, 15, 10);
    bowl.rotation.y -= 10 * sim.dt;
    d.pos.copy(o).y = 0.3;
    d.pose('open', 200);
    glow(a.at(a.handR), 1 + t * 5, 'tide', 0.8);
    beam(beams[2], top.clone().setY(7 + a.tall), o, 0.04 + t * 0.12, 'tide', 0.5);
  });
  sim.slowTo = 0.35;
  yield* wait(0.1);
  sim.slowTo = 1;
  beams[2].visible = false;
  shots.giant(o, 4, -0.5);
  a.pose('slam', 2600);
  yield* tween(
    0.14,
    (t) => {
      a.pos.y = 7 * (1 - t);
      water(6.5 * (1 - t * 0.6), 2.4, 18, 10);
      bowl.scale.set(1 - t * 0.6, 1 + t * 0.8, 1 - t * 0.6);
    },
    easeIn,
  );
  a.air = false;
  floorUniforms.uPull.value.w = 0;
  bowl.removeFromParent();
  // and it all comes back up at once
  ruin(a, d, o, 174, { frame: '#e0ecff', r: 4.4, deep: 0.8 });
  sfx.splash(1.6);
  for (let i = 0; i < 3; i++) wave(o, 0.8 - i * 0.2, 10 + i * 4);
  launch(d, rand(-4, 4), 15, rand(-4, 2));
  yield* tween(0.8, (t) => {
    for (let i = 0; i < 26 * (1 - t); i++)
      puff(
        o.x + rand(-0.9, 0.9),
        rand(3),
        o.z + rand(-0.9, 0.9),
        rand(-2.5, 2.5),
        rand(12, 24),
        rand(-2.5, 2.5),
        rand(0.6, 1.1),
        rand(0.18, 0.42),
        i % 5 ? PARTICLE.tide : PARTICLE.snow,
        -20,
        0.4,
      );
  });
  yield* wait(0.3);
}
