import { Matrix4 } from 'three';
import { many } from '../../fx/many.js';
import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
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
import { clampToArena, direction, hit } from '../../fight/combat.js';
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

const CLOAK = 46;
const cloak = many(boulderGeo, stoneMat, CLOAK);
export const shrug = () => cloak.hide();
/** Where every stone goes: on which part of him, and where on it. */
const SEAT = [...Array(CLOAK)].map((_, i) => {
  const k = ['tor', 'tor', 'ra', 'la', 're', 'le', 'rl', 'll'][i % 8],
    h = (n) => hash(i, n) * 2 - 1,
    body = k == 'tor';
  return {
    k,
    p: body
      ? vec3(h(1) * 0.42, 0.25 + hash(i, 2) * 0.75, h(3) * 0.36)
      : vec3(h(1) * 0.12, -0.1 - hash(i, 2) * 0.4, h(3) * 0.12),
    s: (body ? 0.34 : 0.24) + hash(i, 4) * 0.12,
    r: hash(i, 5) * 6.28,
    g: hash(i, 6) * 6.28,
    d: 3 + hash(i, 7) * 6,
  };
});

/** Everything on that hill was part of him to begin with. */
export function* wholeHill(a, d) {
  yield* summon(a, 'The Rest of the Hill', {
    pose: 'crouch',
    step: () => dirt(a.pos, 1.8, 4),
  });
  const n = direction(d.pos, a.pos),
    c = clampToArena(d.pos.clone().setY(0), 5),
    o = clampToArena(c.clone().addScaledVector(n, 4.6), 8),
    p0 = d.pos.clone(),
    a0 = a.pos.clone(),
    q = vec3(),
    w = vec3(),
    HUGE = 2.55;
  let size = 1,
    on = 0;
  // stones fly to him in the order they find him
  const wear = () => {
    a.root.updateMatrixWorld(true);
    SEAT.forEach((s, i) => {
      const u = smooth(max(0, min(1, on * 1.7 - (i / CLOAK) * 0.7)));
      q.copy(s.p);
      (a.b[s.k] || a.b.tor).localToWorld(q);
      const R = s.d * (1 - u);
      w.set(
        a.pos.x + cos(s.g + on * 4) * s.d,
        -0.5 + sin(min(1, u * 2) * PI) * 2,
        a.pos.z + sin(s.g + on * 4) * s.d,
      );
      if (u < 1) q.lerp(w, min(1, R / s.d));
      cloak.put(i, q, s.r + (1 - u) * 5, s.g + a.yaw, 0, u > 0 ? s.s * size * 1.15 : 0);
      if (u > 0.93 && !s.on) {
        s.on = true;
        if (i % 3 == 0) sfx.thud(0.5);
        shake(0.08);
        dirt(q, 0.3, 2);
      }
    });
    cloak.count = CLOAK;
  };
  SEAT.forEach((s) => (s.on = false));
  shots.giant(o.clone().lerp(c, 0.5), 3.3, 0.35);
  sfx.crumble();
  sfx.drone();
  d.pose('guard', 300);
  yield* tween(1.35, (t) => {
    on = t;
    size = 1 + (HUGE - 1) * smooth(max(0, t * 1.3 - 0.3));
    a.root.scale.setScalar(size);
    a.pos.lerpVectors(a0, o, smooth(t));
    d.pos.lerpVectors(p0, c, min(1, t * 2));
    a.face(c);
    if (t > 0.4) a.pose('bear', 160);
    wear();
    screen.trauma = max(screen.trauma, 0.15 + t * 0.2);
  });
  sfx.roar();
  wave(a.pos, 0.7);
  yield* tween(0.35, wear);
  // a foot, a fist, the other fist. Nothing about it is quick, and there is nowhere to go
  const blows = [
    ['up1', 'slam', 0.45, 24],
    ['slamW', 'slam', 0.42, 30],
    ['slamW', 'slam', 0.32, 34],
  ];
  for (const [i, [back, go, dur, dmg]] of blows.entries()) {
    a.pose(back, 190);
    d.pose('guard', 400);
    sfx.whoosh(0.5);
    yield* tween(dur, wear);
    a.pose(go, 1500);
    yield* tween(0.13, wear);
    const s = i % 2 ? -1 : 1,
      p = d.pos.clone(),
      to = clampToArena(c.clone().add(vec3(-n.z * s * 1.2, 0, n.x * s * 1.2)), 8);
    hit(a, d, { dmg, pow: 2, react: ['hitUp', 'kneel', 'fly'], stop: 0.09 });
    crater(p.x, p.z, 2.3, 0.35, 1, SCORCH.earth);
    rubble(p, 34, 7, 10, 0.3);
    burst(p.clone().setY(0.4), 40, PARTICLE.dust, 9, { size: 0.3, life: 0.9, grav: -4 });
    wave(p, 0.7);
    sfx.boom(1);
    shake(0.6);
    yield* tween(0.34, (t) => {
      d.pos.lerpVectors(p, i == 2 ? c : to, t).y = sin(t * PI) * 1.4;
      wear();
    });
    d.pos.y = 0;
    d.pose('kneel', 260);
  }
  // both hands, from as far up as they go
  shots.giant(c, 4.6, -0.3);
  a.pose('up', 240);
  sfx.charge(0.6);
  d.pose('open', 200);
  yield* tween(0.62, (t) => {
    wear();
    glow(q.copy(a.pos).setY(a.tall * HUGE * 0.95), 2 + t * 4, 'earth', 0.6);
    shake(0.05);
  });
  a.pose('slam', 1500);
  yield* tween(0.15, wear, easeIn);
  ruin(a, d, c, 136, { frame: '#e4ffd0', r: 4.8, deep: 0.85, size: 3.4 });
  launch(d, -n.x * 7, 10, -n.z * 7);
  // and then it is a hill again, and he is under it
  sfx.crumble();
  SEAT.forEach((s, i) => {
    cloak.getMatrixAt(i, M);
    q.setFromMatrixPosition(M);
    rubble(q, 3, 4, 4, 0.34);
    dirt(q, 0.4, 2);
  });
  cloak.hide();
  a.pose('kneel', 400);
  yield* tween(0.35, (t) => a.root.scale.setScalar(HUGE + (1 - HUGE) * t), easeOut);
  a.root.scale.setScalar(1);
  yield* wait(0.5);
}
const M = new Matrix4();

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
