import { sfx } from '../../audio/sfx.js';
import { sound } from '../../audio/synth.js';
import { shots } from '../../camera/shots.js';
import { PI, abs, cos, easeIn, floor, hash, hypot, rand, random, sin, smooth } from '../../core/math.js';
import { tween, wait } from '../../core/sim.js';
import { clampToArena, direction, hit } from '../../fight/combat.js';
import { launch, ruin, summon } from '../../fight/finale.js';
import { thing } from '../../fight/projectiles.js';
import { hold } from './clock.js';
import { rubble } from '../../fx/debris.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { screen, shake } from '../../render/screen.js';
import { Vox, voxMat } from '../../render/voxels.js';
import { wave } from '../../world/floor.js';

const frameMat = voxMat(0.13, { rough: 0.4, metal: 0.5, bev: 0.4, rim: '#c8c0ff' });
/** An hourglass without its glass: two plates, four posts, and the narrow part. */
const glassGeo = (() => {
  const v = new Vox();
  for (const y of [-26, 24])
    for (let x = -15; x < 15; x++)
      for (let z = -15; z < 15; z++) {
        const r = hypot(x + 0.5, z + 0.5);
        if (r < 14.6)
          v.box(
            x,
            y,
            z,
            x,
            y + 1,
            z,
            r > 13 ? '#e8d8ff' : hash(x, z) > 0.8 ? '#8a6a34' : '#6a4e26',
            r > 13 ? 1.2 : 0,
          );
      }
  for (let i = 0; i < 4; i++) {
    const x = Math.round(cos((i * PI) / 2 + 0.78) * 12.4),
      z = Math.round(sin((i * PI) / 2 + 0.78) * 12.4);
    v.box(x - 1, -24, z - 1, x, 23, z, '#a8844a');
  }
  for (let y = -4; y < 4; y++)
    for (let i = 0; i < 60; i++) {
      const r = 2.6 + abs(y + 0.5) * 0.9;
      v.set(Math.round(cos(i / 9.5) * r), y, Math.round(sin(i / 9.5) * r), '#d8ccff', 0.9);
    }
  return v.geo(0.13);
})();

/** They have exactly as long as it takes. */
export function* hourOfSand(a, d) {
  yield* summon(a, 'As Long as It Takes', { pose: 'seal', step: () => random() < 0.12 && sfx.tick(1) });
  const c = clampToArena(d.pos.clone().setY(0), 3),
    o = thing(glassGeo, frameMat),
    Y = 3.45;
  o.position.set(c.x, 12, c.z);
  d.pos.copy(c);
  shots.giant(c, 5, 0.5);
  // down it comes, and round them
  yield* tween(0.4, (t) => (o.position.y = 12 + (Y - 12) * t), easeIn);
  sfx.boom(1);
  sfx.glass(0.5);
  wave(c, 0.6);
  shake(0.5);
  hit(a, d, { dmg: 16, pow: 1, react: ['brace'] });
  a.pos.copy(clampToArena(c.clone().addScaledVector(direction(c, a.pos), 5.5), 10));
  a.face(c);
  a.pose('cast', 200);
  let level = 0;
  const sand = (from, to, fill) => {
    for (let i = 0; i < 9; i++)
      puff(
        c.x + rand(-0.15, 0.15),
        from,
        c.z + rand(-0.15, 0.15),
        rand(-0.2, 0.2),
        to > from ? 8 : -8,
        rand(-0.2, 0.2),
        0.35,
        rand(0.08, 0.16),
        PARTICLE.time,
        0,
        0,
      );
    // the heap below
    for (let i = 0; i < 18; i++) {
      const r = Math.sqrt(random()) * 1.6,
        g = rand(PI * 2);
      puff(
        c.x + cos(g) * r,
        0.15 + fill * (1.9 - r * 0.8) * random(),
        c.z + sin(g) * r,
        0,
        0,
        0,
        0.16,
        rand(0.14, 0.26),
        PARTICLE.time,
        0,
        0,
      );
    }
  };
  // it fills. They notice
  yield* tween(1.35, (t) => {
    level = t;
    sand(Y, 0, t);
    d.pose(t < 0.35 ? 'guard' : t < 0.7 ? 'hang' : 'bear', 160);
    d.shakeT = 0.04;
    if (floor(t * 9) != floor((t - 0.02) * 9)) sfx.tick(1);
  });
  hit(a, d, { dmg: 26, pow: 1, react: ['gut'] });
  // and then he turns it over
  a.pose('up1', 500);
  sfx.gong();
  d.air = true;
  shots.giant(c, 4, -0.3);
  yield* tween(
    0.7,
    (t) => {
      o.rotation.z = PI * t;
      d.pos.set(c.x + sin(t * PI) * 2, Y - 1 - cos(t * PI) * 2.4, c.z);
      d.flip = t * PI;
      d.pose('hang', 300);
      for (let i = 0; i < 10; i++)
        puff(
          d.pos.x + rand(-1, 1),
          d.pos.y + rand(2),
          c.z + rand(-1, 1),
          rand(-3, 3),
          rand(-3, 3),
          rand(-3, 3),
          0.6,
          0.18,
          PARTICLE.time,
          -5,
        );
    },
    smooth,
  );
  d.flip = 0;
  // the last grain
  yield* tween(0.9, (t) => {
    sand(Y, 0, t);
    d.pos.set(c.x, (Y + 1.4) * (1 - t * 0.1), c.z);
    d.pose('open', 200);
  });
  screen.sat = 0;
  hold(d);
  sound.music = 0;
  a.pose('taunt', 300);
  yield* wait(0.5);
  sfx.tick(1);
  yield* wait(0.3);
  d.rp = null;
  sound.music = 1;
  screen.sat = 1;
  a.pose('slam', 2400);
  sfx.glass(1.6);
  o.removeFromParent();
  rubble(c.clone().setY(3), 90, 11, 8, 0.4);
  burst(c.clone().setY(2.4), 220, PARTICLE.time, 13, { size: 0.16, life: 1.3, grav: -8 });
  d.pos.y = 0;
  ruin(a, d, c, 150 + level * 22, { frame: '#e8e0ff', r: 4.2 });
  launch(d, rand(-6, 6), 11, -4);
  yield* wait(0.9);
}
