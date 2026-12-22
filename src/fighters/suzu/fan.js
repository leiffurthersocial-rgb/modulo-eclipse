import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
  abs,
  atan2,
  cos,
  easeIn,
  easeOut,
  floor,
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
import { tween, wait } from '../../core/sim.js';
import { clampToArena, direction, hit } from '../../fight/combat.js';
import { launch, ruin, summon } from '../../fight/finale.js';
import { thing } from '../../fight/projectiles.js';
import { arc } from '../../fx/decals.js';
import { PARTICLE, puff } from '../../fx/particles.js';
import { twister } from '../../fx/twister.js';
import { screen } from '../../render/screen.js';
import { Vox, voxMat } from '../../render/voxels.js';
import { wave } from '../../world/floor.js';

const fanMat = voxMat(0.11, { rough: 0.7, bev: 0.4, rim: '#b8ff6a' });
/** Open, upright, taller than a house. Its face to +Z. */
const fanGeo = (() => {
  const v = new Vox();
  for (let x = -46; x < 46; x++)
    for (let y = 0; y < 48; y++) {
      const r = hypot(x + 0.5, y + 0.5),
        g = Math.atan2(y + 0.5, x + 0.5),
        rib = abs(((g * 9) / PI) % 1) < 0.14;
      if (r > 45 || g < 0.24 || g > PI - 0.24 || (r < 16 && !rib)) continue;
      const z = floor(abs((((g * 9) / PI) % 1) - 0.5) * 4);
      const moon = r > 22 && r < 40 && hypot(x + 0.5, y - 31) < 7;
      v.set(
        x,
        y,
        z,
        ...(rib
          ? ['#4a3422', 0]
          : r > 42
            ? ['#b6ff5a', 1.6]
            : moon
              ? ['#d8ff8a', 1.1]
              : [hash(x, y) > 0.7 ? '#23402e' : '#1a3226', 0]),
      );
      if (rib) v.set(x, y, z - 1, '#33241a');
    }
  return v.geo(0.11);
})();

/** The first opens the door. The second takes the walls. */
export function* threeMoons(a, d) {
  yield* summon(a, 'Open the Whole Fan', { pose: 'castW', step: (t) => twister(a.pos, 2.6, 1.6, 3 + t * 5) });
  const c = clampToArena(d.pos.clone().setY(0), 3),
    n = direction(a.pos, c),
    o = thing(fanGeo, fanMat),
    home = c.clone().addScaledVector(n, -6.5),
    base = c.clone().addScaledVector(n, -9.5);
  o.rotation.order = 'YXZ';
  o.rotation.y = atan2(n.x, n.z);
  a.pos.copy(home);
  a.face(c);
  d.pos.copy(c);
  d.face(home);
  shots.giant(c, 5, 0.6);
  sfx.rustle(1);
  yield* tween(
    0.6,
    (t) => {
      o.scale.set(t, t, 1);
      o.position.copy(base);
    },
    easeOut,
  );
  const far = 5.2,
    gale = (t, k) => {
      for (let i = 0; i < 16 * k; i++)
        puff(
          home.x + rand(-4, 4) * n.z + n.x * rand(10),
          rand(0.1, 5),
          home.z - rand(-4, 4) * n.x + n.z * rand(10),
          n.x * rand(16, 30),
          rand(-0.5, 1.5),
          n.z * rand(16, 30),
          0.5,
          rand(0.06, 0.2),
          random() < 0.7 ? PARTICLE.wind : PARTICLE.dust,
          0,
        );
      screen.trauma = max(screen.trauma, 0.18 * k * (1 - t));
    };
  // they lean into it, and lose ground every time
  for (let i = 0; i < 2; i++) {
    a.pose('slW', 320);
    yield* tween(0.32, (t) => (o.rotation.x = -0.35 * t), smooth);
    a.pose('sl', 1600);
    sfx.whoosh(1.4);
    wave(home, 0.5 + i * 0.3, 17);
    d.pose('brace', 700);
    const p = d.pos.clone(),
      q = c.clone().addScaledVector(n, (far * (i + 1)) / 2);
    hit(a, d, { dmg: 24, pow: 1, react: ['brace'] });
    yield* tween(0.75, (t) => {
      o.rotation.x = -0.35 + 0.75 * easeOut(min(1, t * 3)) - 0.4 * t;
      gale(t, 1 + i * 0.5);
      d.pos.lerpVectors(p, q, easeOut(t));
      d.shakeT = 0.05;
      // blades in the wind
      if (random() < 0.3) arc(d.chest(), 1.7, 'wind', [rand(6), rand(6), rand(6)], 0.2);
    });
  }
  // the third is not for leaning into
  shots.wide(a, d);
  a.pose('slamW', 260);
  sfx.charge(0.5);
  yield* tween(0.55, (t) => (o.rotation.x = -0.75 * smooth(t)));
  a.pose('slam', 2000);
  sfx.whoosh(1.6);
  sfx.boom(0.7);
  d.air = true;
  const p = d.pos.clone();
  let k = 0;
  yield* tween(1.15, (t) => {
    o.rotation.x = -0.75 + 1.2 * easeOut(min(1, t * 4));
    const g = t * 11,
      R = 3.4 * sin(t * PI) + 0.4;
    d.pos.set(p.x * (1 - t) + cos(g) * R, 5.4 * sin(t * PI * 0.62), p.z * (1 - t) + sin(g) * R);
    d.pose('fly', 400);
    d.spin = g;
    twister(vec3(p.x * (1 - t), 0, p.z * (1 - t)), 7, 2.4, 12);
    gale(t, 0.6);
    if (t > k * 0.24) {
      k++;
      hit(a, d, { dmg: 8, pow: 1, react: ['fly'] });
    }
  });
  d.spin = 0;
  shots.fall(a, d);
  const y = d.pos.y,
    q = d.pos.clone().setY(0);
  // closed, it is only a very large stick
  yield* tween(
    0.2,
    (t) => {
      o.scale.set(1 - 0.85 * t, 1, 1);
      o.position.lerpVectors(base, q.clone().addScaledVector(n, -1), t);
      o.rotation.x = 0.45 + 1.1 * t;
      d.pos.y = y * (1 - t);
    },
    easeIn,
  );
  ruin(a, d, q, 168, { frame: '#e8ffd0', r: 4 });
  launch(d, n.x * 8, 9, n.z * 8);
  yield* tween(0.45, (t) => o.scale.set(0.15 * (1 - t), 1 - t, 1 - t));
  o.removeFromParent();
  yield* wait(0.4);
}
