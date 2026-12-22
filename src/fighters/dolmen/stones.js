import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import { PI, cos, easeIn, easeOut, hash, hypot, max, min, rand, random, sin, vec3 } from '../../core/math.js';
import { sim, tween, wait } from '../../core/sim.js';
import { direction, hit } from '../../fight/combat.js';
import { launch, ruin, summon } from '../../fight/finale.js';
import { thing } from '../../fight/projectiles.js';
import { blast } from '../../fx/blast.js';
import { rubble } from '../../fx/debris.js';
import { SCORCH } from '../../fx/elements.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { impact, screen, shake } from '../../render/screen.js';
import { Vox, voxMat } from '../../render/voxels.js';
import { crater, wave } from '../../world/floor.js';

const rock = (x, y, z) =>
  (y + (x >> 2) + 60) % 6 == 0 ? '#565f54' : hash(x, y, z) > 0.8 ? '#a5ae9c' : '#7f8a7a';

/** A standing stone, 2 metres and a bit, its carved face to the front. */
export const menhirGeo = (() => {
  const v = new Vox();
  for (let y = 0; y < 26; y++) {
    const k = y > 21 ? y - 21 : 0;
    v.box(-5 + k, y, -2, 4 - (k >> 1), y, 2, y > 23 ? '#5f9238' : rock);
  }
  for (let x = -4; x < 4; x++)
    for (let y = 9; y < 18; y++) {
      const q = hypot(x + 0.5, y - 13);
      if (q < 1.2 || (q > 2.4 && q < 3.6)) v.set(x, y, 3, '#8cff58', 2);
    }
  return v.geo(0.09);
})();

/** A flat one, to lie on top. Also a piece of floor, if it is large enough. */
export const slabGeo = (() => {
  const v = new Vox();
  for (let x = -14; x < 14; x++)
    for (let z = -14; z < 14; z++) {
      if (hypot(x + 0.5, z + 0.5) > 16.5 + hash(x, z) * 2) continue;
      const low = -3 - Math.floor(hash(x >> 2, z >> 2) * 4);
      v.box(x, low, z, x, 0, z, (X, y, Z) =>
        y == 0 ? (hash(X, Z) > 0.5 ? '#4c5a48' : '#59625a') : rock(X, y, Z),
      );
    }
  return v.geo(0.1);
})();

export const boulderGeo = (() => {
  const v = new Vox();
  for (let x = -8; x < 8; x++)
    for (let y = -7; y < 7; y++)
      for (let z = -8; z < 8; z++)
        if (hypot(x + 0.5, (y + 0.5) * 1.1, z + 0.5) < 6.8 + hash(x >> 1, y >> 1, z >> 1) * 1.6)
          v.set(x, y, z, ...(hash(x, y, z) > 0.97 ? ['#8cff58', 1.6] : [rock(x, y, z), 0]));
  return v.geo(0.1);
})();

export const stoneMat = voxMat(0.09, { rough: 0.95, bev: 0.5 });

const dirt = (p, r, n = 4) => {
  for (let i = 0; i < n; i++)
    puff(
      p.x + rand(-r, r),
      p.y + rand(0.2),
      p.z + rand(-r, r),
      rand(-1, 1),
      rand(1, 4),
      rand(-1, 1),
      rand(0.5, 1),
      rand(0.12, 0.28),
      PARTICLE.dust,
      -6,
    );
};

/** Eight stones, an old arrangement. They have been leaning for a while. */
export function* circle(a, d) {
  yield* summon(a, 'Old Stones', {
    pose: 'up',
    step: () => dirt(a.pos, 1.6, 3),
  });
  const c = d.pos.clone().setY(0);
  if (hypot(c.x, c.z) > 4) c.multiplyScalar(4 / hypot(c.x, c.z));
  const p0 = d.pos.clone();
  d.pose('guard', 300);
  shots.giant(c, 6, 0.4);
  const ring = [...Array(8)].map((_, i) => {
    const o = thing(menhirGeo, stoneMat),
      g = (i / 8) * PI * 2;
    o.scale.setScalar(2.1);
    o.rotation.order = 'YXZ';
    // the carved side looks in
    o.rotation.y = -g - PI / 2;
    o.base = vec3(c.x + cos(g) * 4.6, 0, c.z + sin(g) * 4.6);
    o.position.copy(o.base).setY(-6);
    return o;
  });
  sfx.crumble();
  sfx.drone();
  let n = 0;
  yield* tween(1.25, (t) => {
    d.pos.lerpVectors(p0, c, min(1, t * 3));
    ring.forEach((o, i) => {
      const u = max(0, min(1, (t - i * 0.07) / 0.4));
      o.position.y = -5.2 * (1 - easeOut(u));
      if (u > 0 && u < 1) dirt(o.base, 0.8, 2);
      if (u >= 1 && i === n) {
        n++;
        sfx.thud(0.8);
        shake(0.25);
        wave(o.base, 0.25);
      }
      if (u >= 1) glow(o.base.clone().setY(2.5), 1.6, 'earth', 0.5);
    });
    screen.trauma = max(screen.trauma, 0.2);
  });
  // one touch
  shots.hero(a);
  a.pose('cast', 500);
  sfx.heart(1);
  yield* wait(0.45);
  shots.giant(c, 5, -0.4);
  // they come down one on the next, faster and faster
  let e = 0;
  const fall = ring.map((_, i) => i * 0.15 - i * i * 0.006),
    down = ring.map(() => false);
  while (down.includes(false)) {
    e += yield;
    ring.forEach((o, i) => {
      const u = max(0, min(1, (e - fall[i]) / 0.3));
      o.rotation.x = 1.36 * u * u;
      if (u < 1 || down[i]) return;
      down[i] = true;
      const q = o.base.clone().lerp(c, 0.75);
      rubble(q, 10, 5, 7);
      burst(q.setY(0.4), 24, PARTICLE.dust, 6, { size: 0.25, life: 0.9, grav: -4 });
      wave(q, 0.4);
      sfx.boom(0.6);
      hit(a, d, { dmg: 10, pow: 1, react: ['kneel', 'gut'] });
    });
  }
  d.pose('kneel', 300);
  yield* wait(0.2);
  // a doorway needs a lintel
  const cap = thing(slabGeo, stoneMat);
  cap.scale.setScalar(1.7);
  a.air = true;
  a.pose('up', 700);
  const from = a.pos.clone(),
    top = c.clone().setY(9);
  sfx.whoosh(1);
  yield* tween(
    0.4,
    (t) => {
      a.pos.lerpVectors(from, top, t);
      cap.position.copy(a.pos).y += a.tall + 0.7;
      cap.rotation.y = t * 2;
    },
    easeOut,
  );
  shots.giant(c, 3.4, 0.6);
  sim.slowTo = 0.35;
  yield* wait(0.14);
  sim.slowTo = 1;
  a.pose('slam', 1500);
  yield* tween(
    0.22,
    (t) => {
      a.pos.copy(top).y = 9 * (1 - t) + 1.2 * t;
      cap.position.copy(a.pos).y -= 0.4;
    },
    easeIn,
  );
  cap.removeFromParent();
  ring.forEach((o) => {
    rubble(o.base.clone().lerp(c, 0.6), 16, 8, 8, 0.4);
    o.removeFromParent();
  });
  a.pos.y = 0;
  a.air = false;
  ruin(a, d, c, 160, { frame: '#e4ffd0', r: 4.6, deep: 0.8 });
  const v = direction(a.pos, p0);
  launch(d, v.x * 7 || 6, 10, v.z * 7 || 3);
  yield* wait(0.8);
}

/** They thought the floor was neutral. */
export function* floorIsMine(a, d) {
  yield* summon(a, 'The Floor Is Mine', {
    pose: 'crouch',
    step: (t) => {
      dirt(d.pos, 2.4, 4);
      screen.trauma = max(screen.trauma, t * 0.3);
    },
  });
  const c = d.pos.clone().setY(0),
    s = thing(slabGeo, stoneMat);
  s.scale.setScalar(2);
  s.position.copy(c);
  a.pose('upper', 500);
  crater(c.x, c.z, 3, 0.9, 0.6, SCORCH.earth);
  sfx.crumble();
  sfx.boom(1);
  shake(0.7);
  shots.giant(c, 5, 0.3);
  d.pose('brace', 700);
  d.air = true;
  const H = 9;
  let k = 0;
  // up goes the piece they are standing on
  yield* tween(
    1.15,
    (t) => {
      s.position.y = H * t;
      s.rotation.set(sin(t * 7) * 0.09, t * 0.5, cos(t * 6) * 0.09);
      d.pos.set(c.x, s.position.y + 0.1, c.z);
      if (random() < 0.7) rubble(s.position.clone().add(vec3(rand(-2, 2), -0.8, rand(-2, 2))), 1, 2, 1, 0.3);
      dirt(c, 2.4, 3);
      if (t > (k + 1) * 0.3) {
        k++;
        hit(a, d, { dmg: 12, pow: 1, react: ['gut', 'kneel'] });
      }
    },
    easeOut,
  );
  d.pose('kneel', 300);
  shots.close(a, 0.5, 3.4);
  a.pose('upW', 260);
  sfx.charge(0.7);
  yield* tween(0.6, (t) => {
    glow(a.at(a.handR), 1 + t * 3, 'earth', 0.9);
    dirt(a.pos, 1, 3);
    s.position.y = H + sin(t * 9) * 0.12;
    d.pos.y = s.position.y + 0.1;
  });
  // from below, through all of it
  a.air = true;
  a.pos.x = c.x;
  a.pos.z = c.z;
  a.pose('upper', 2600);
  wave(c, 0.8, 16);
  blast(c.clone().setY(0.2), 'earth', 1);
  shots.giant(c, 4.5, -0.6);
  yield* tween(0.2, (t) => {
    a.pos.y = (H - 1.6) * t;
    burst(a.pos.clone(), 8, PARTICLE.dust, 3, { size: 0.3, life: 0.8 });
  });
  s.removeFromParent();
  impact(0.1, a.K.color);
  sim.stop = 0.2;
  rubble(s.position, 70, 8, 6, 0.5);
  blast(s.position.clone(), 'earth', 1.8);
  sfx.boom(1.3);
  hit(a, d, { dmg: 44, pow: 2, react: ['fly'] });
  const y0 = d.pos.y;
  yield* tween(
    0.5,
    (t) => {
      d.pos.y = y0 + 3 * t;
      a.pos.y = H - 1.6 + 5.6 * t;
      d.pose('hang', 300);
    },
    easeOut,
  );
  a.pose('slamW', 700);
  sim.slowTo = 0.25;
  yield* wait(0.12);
  sim.slowTo = 1;
  a.pose('slam', 2600);
  const y1 = d.pos.y;
  yield* tween(
    0.26,
    (t) => {
      d.pos.y = y1 * (1 - t);
      a.pos.y = d.pos.y + 1.3 * (1 - t);
      d.pose('fly', 900);
      dirt(d.pos, 0.6, 5);
    },
    easeIn,
  );
  a.pos.y = 0;
  a.air = false;
  ruin(a, d, c, 158, { frame: '#e4ffd0', r: 4.4, deep: 0.9 });
  const v = rand(PI * 2);
  launch(d, cos(v) * 6, 9, sin(v) * 6);
  yield* wait(0.8);
}
