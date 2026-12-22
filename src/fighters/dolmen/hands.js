import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
  clamp,
  easeIn,
  easeOut,
  hash,
  hypot,
  max,
  rand,
  random,
  sin,
  smooth,
  vec3,
} from '../../core/math.js';
import { run, sim, tween, wait } from '../../core/sim.js';
import { clampToArena, hit } from '../../fight/combat.js';
import { launch, ruin, summon } from '../../fight/finale.js';
import { thing } from '../../fight/projectiles.js';
import { stoneMat } from './stones.js';
import { rubble } from '../../fx/debris.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { screen, shake } from '../../render/screen.js';
import { Vox } from '../../render/voxels.js';
import { wave } from '../../world/floor.js';

/** A hand the size of a house, palm to +Z, fingers up. */
const handGeo = (() => {
  const v = new Vox(),
    rock = (x, y, z) =>
      (y + (x >> 2) + 80) % 7 == 0
        ? '#565f54'
        : hash(x, y, z) > 0.8
          ? '#a5ae9c'
          : y > 30 && hash(x, z) > 0.4
            ? '#5f9238'
            : '#7f8a7a';
  v.cb(22, 0, 20, 9, rock).round(22, 0, 20, 9);
  for (let i = 0; i < 4; i++) {
    const x = -13 + i * 7,
      h = [12, 16, 15, 10][i];
    v.box(x, 21, -4, x + 3, 21 + h, 2, rock);
    v.box(x, 22 + (h >> 1), -5, x + 3, 22 + (h >> 1), 3, '#4a5248');
  }
  for (let i = 0; i < 13; i++) v.box(11 + (i >> 1), 6 + i, -3, 15 + (i >> 1), 7 + i, 3, rock);
  // an old eye in the palm
  for (let x = -6; x < 6; x++)
    for (let y = 6; y < 16; y++) {
      const q = hypot((x + 0.5) / 1.3, y - 10.5);
      if (q < 1.6 || (q > 3.2 && q < 4.4)) v.set(x, y, 5, '#8cff58', 2.2);
    }
  v.cb(16, -16, -1, 9, rock);
  return v.geo(0.13);
})();
const mirrored = handGeo.clone();
mirrored.scale(-1, 1, 1);
mirrored.index.array.reverse();

/** Under the grass, holding everything up. */
export function* hillHasHands(a, d) {
  yield* summon(a, 'The Hill Has Hands', {
    pose: 'seal',
    step: (t) => {
      screen.trauma = max(screen.trauma, t * 0.35);
      if (random() < 0.4) rubble(vec3(rand(-7, 7), 0.1, rand(-7, 7)), 2, 2, 5);
    },
  });
  const c = clampToArena(d.pos.clone().setY(0), 3),
    side = vec3(1, 0, 0),
    H = [-1, 1].map((s) => {
      const o = thing(s < 0 ? handGeo : mirrored, stoneMat);
      o.s = s;
      o.rotation.order = 'YXZ';
      o.rotation.y = (-s * PI) / 2;
      return o;
    }),
    // Open hands show their palms; closing, they turn to each other
    put = (r, y, lean = 0) =>
      H.forEach((o) => {
        o.rotation.y = (-o.s * PI) / 2 + o.s * 0.75 * clamp((r - 1.8) / 3);
        o.position.copy(c).addScaledVector(side, o.s * r).y = y;
        o.rotation.x = lean;
      });
  d.pos.copy(c);
  d.pose('guard', 300);
  a.pos.copy(clampToArena(c.clone().add(vec3(-5.4, 0, -4)), 10));
  a.face(c);
  shots.giant(c, 5.5, 0.3);
  sfx.crumble();
  sfx.roar();
  yield* tween(1.1, (t) => {
    put(5.4, -6 + 6.8 * easeOut(t), -0.15);
    H.forEach((o) => {
      for (let i = 0; i < 3; i++)
        puff(
          o.position.x + rand(-1.5, 1.5),
          0.2,
          o.position.z + rand(-1.5, 1.5),
          rand(-1, 1),
          rand(2, 7),
          rand(-1, 1),
          0.9,
          0.3,
          PARTICLE.dust,
          -8,
        );
    });
    screen.trauma = max(screen.trauma, 0.25);
  });
  const clap = function* (gap, dmg, react) {
    a.pose('open', 400);
    yield* tween(0.34, (t) => put(5.4 + t * 1.2, 0.8, -0.15 - t * 0.2), smooth);
    a.pose('seal', 2400);
    sfx.whoosh(1.3);
    yield* tween(0.13, (t) => put(6.6 - (6.6 - gap) * t, 0.8, -0.35 + 0.35 * t), easeIn);
    sfx.boom(1.1);
    wave(c, 0.8, 16);
    shake(0.7);
    burst(c.clone().setY(1.6), 60, PARTICLE.dust, 9, { size: 0.3, life: 1 });
    if (dmg) hit(a, d, { dmg, pow: 2, react });
  };
  // over the first, inside the second
  run(
    (function* () {
      yield* wait(0.36);
      d.air = true;
      d.pose('tuck', 900);
      yield* tween(0.42, (t) => {
        d.pos.y = sin(t * PI) * 7;
        d.flip = -t * PI * 4;
      });
      d.flip = d.pos.y = 0;
      d.air = false;
      d.pose('crouch', 900);
    })(),
  );
  yield* clap(1, 0);
  yield* wait(0.3);
  yield* clap(1.7, 40, ['bear']);
  // held, lifted, considered
  d.air = true;
  shots.giant(c, 4, -0.5);
  a.pose('up', 200);
  sfx.charge(0.8);
  yield* tween(1, (t) => {
    const y = smooth(t) * 4.2;
    put(1.7 - t * 0.12, 0.8 + y, 0);
    d.pos.copy(c).y = y + 1.7;
    d.pose('bear', 200);
    d.shakeT = 0.06;
    if (random() < 0.4) rubble(d.chest(), 2, 3, 2, 0.18);
  });
  hit(a, d, { dmg: 30, pow: 2, react: ['bear'] });
  sim.slowTo = 0.35;
  yield* wait(0.12);
  sim.slowTo = 1;
  a.pose('slam', 2000);
  yield* tween(
    0.2,
    (t) => {
      put(1.58, 5 - 6.4 * t, 0);
      d.pos.y = 5.9 * (1 - t);
    },
    easeIn,
  );
  ruin(a, d, c, 160, { frame: '#e4ffd0', r: 5, deep: 1 });
  H.forEach((o) => {
    rubble(o.position.clone().setY(1.5), 50, 8, 9, 0.45);
    o.removeFromParent();
  });
  launch(d, rand(-5, 5), 10, 5);
  yield* wait(0.9);
}
