import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
  abs,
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
import { hit } from '../../fight/combat.js';
import { descend, domain, launch, ruin, summon, undomain } from '../../fight/finale.js';
import { thing } from '../../fight/projectiles.js';
import { blast } from '../../fx/blast.js';
import { ring } from '../../fx/decals.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { impact, screen, shake } from '../../render/screen.js';
import { Vox, voxMat } from '../../render/voxels.js';
import { wave } from '../../world/floor.js';

const INK = '#0b0b10';
const PAPER = '#e6dabf';

export const inkMat = voxMat(0.08, { rough: 0.5, bev: 0.3 });

/** One stroke along +Z, a metre long: full where the brush lands, dry and split where it leaves. */
export const strokeGeo = (() => {
  const v = new Vox();
  for (let z = 0; z < 40; z++)
    for (let x = -5; x < 5; x++) {
      const u = z / 40,
        w = 4.6 * min(1, (z + 2) / 5) * (1 - u * u * 0.55),
        dry = u > 0.45 && hash(x + 9, 3) < (u - 0.45) * 1.5;
      if (abs(x + 0.5) > w || dry) continue;
      const edge = abs(x + 0.5) > w - 1;
      v.set(x, 0, z, ...(edge ? [PAPER, 0.5] : [INK, 0]));
    }
  return v.geo(0.025);
})();

/** Lays a stroke from a to b, as wide as asked, and leaves it standing in the air. */
export const stroke = (a, b, w = 1, roll = 0) => {
  const o = thing(strokeGeo, inkMat);
  o.position.copy(a);
  o.lookAt(b);
  o.rotateZ(roll);
  o.len = a.distanceTo(b);
  o.w = w;
  o.castShadow = false;
  o.scale.set(w * 4, w * 2, 0.001);
  o.draw = (t) => o.scale.setZ(max(0.001, o.len * t));
  return o;
};

/** Paint coming off something. */
export const drip = (p, n = 6, r = 0.3, up = 1) => {
  for (let i = 0; i < n; i++)
    puff(
      p.x + rand(-r, r),
      p.y + rand(-r, r),
      p.z + rand(-r, r),
      rand(-1, 1),
      rand(-1, up),
      rand(-1, 1),
      rand(0.4, 1),
      rand(0.06, 0.2),
      PARTICLE.ink,
      -8,
    );
};

/** A name stamp. The character on its face means nothing in any language. */
export const sealGeo = (() => {
  const v = new Vox();
  for (let x = -10; x < 10; x++)
    for (let z = -10; z < 10; z++) {
      const X = x < 0 ? -1 - x : x,
        mark = X > 8 || z > 8 || z < -9 || (X < 2 && z < 6) || (z % 5 == 0 && X < 7) || (X == 5 && z > 0);
      if (mark) v.box(x, 0, z, x, 1, z, '#ff3a20', 1.6);
      v.box(x, 2, z, x, 5, z, '#7c1a10');
      if (hypot(x + 0.5, z + 0.5) < 7.5) v.box(x, 6, z, x, 14, z, hash(x, z) > 0.7 ? '#4a4850' : '#34323a');
      if (hypot(x + 0.5, z + 0.5) < 5) v.box(x, 15, z, x, 18, z, '#c8a868');
    }
  return v.geo(0.1);
})();

/** The brush, for a page the size of an arena. Its tip is at the origin. */
const brushGeo = (() => {
  const v = new Vox();
  for (let y = 0; y < 70; y++) {
    const r = y < 22 ? 5.6 * Math.sqrt(sin(min(1, 0.04 + (y / 22) * 0.72) * PI)) : y < 27 ? 4.4 : 2.6;
    for (let x = -6; x < 6; x++)
      for (let z = -6; z < 6; z++) {
        const q = hypot(x + 0.5, z + 0.5);
        if (q < r && q > r - 2)
          v.set(
            x,
            y,
            z,
            y < 15 ? INK : y < 22 ? PAPER : y < 27 ? '#c8302a' : y % 12 == 0 ? '#c8a868' : '#5a3826',
          );
      }
  }
  return v.geo(0.16);
})();

/** A tiger as somebody who had only heard of one would paint it. */
const cat = (() => {
  const stripe = (x, y, z) => ((z + Math.round(abs(x + 0.5) * 0.6) + (y >> 1) + 60) % 5 < 2 ? INK : PAPER),
    body = new Vox()
      .box(-4, 0, -12, 3, 7, 8, stripe)
      .round(8, 0, 7, 21, -2)
      .box(-3, -1, -10, 2, -1, 6, PAPER, 0.2),
    head = new Vox()
      .box(-4, -3, 0, 3, 4, 6, (x, y, z) => (y > 1 && z < 5 ? stripe(x, y, z + 1) : PAPER))
      .box(-3, -3, 7, 2, 0, 9, PAPER)
      .box(-1, 0, 10, 0, 0, 10, INK)
      .box(-5, 4, 1, -3, 6, 2, INK)
      .box(2, 4, 1, 4, 6, 2, INK)
      .box(-3, 1, 7, -2, 2, 7, '#ff3a20', 5)
      .box(1, 1, 7, 2, 2, 7, '#ff3a20', 5),
    jaw = new Vox()
      .box(-3, -1, 0, 2, 0, 5, PAPER)
      .box(-3, 1, 4, -3, 2, 4, '#fff', 1)
      .box(2, 1, 4, 2, 2, 4, '#fff', 1),
    leg = new Vox()
      .box(-2, -9, -2, 0, 1, 1, (x, y) => (y % 4 == 0 ? INK : PAPER))
      .box(-2, -10, -2, 0, -10, 3, INK),
    tail = new Vox();
  for (let i = 0; i < 16; i++)
    tail.box(-1, (i * i) >> 4, -i, 0, ((i * i) >> 4) + 1, -i, i % 4 < 2 ? INK : PAPER);
  return Object.fromEntries(Object.entries({ body, head, jaw, leg, tail }).map(([k, v]) => [k, v.geo(0.08)]));
})();

export function tiger(s = 1) {
  const o = thing(cat.body, inkMat),
    add = (g, x, y, z, to = o) => {
      const m = thing(g, inkMat);
      to.add(m);
      m.position.set(x * 0.08, y * 0.08, z * 0.08);
      return m;
    };
  o.scale.setScalar(s);
  o.head = add(cat.head, 0, 5, 9);
  o.jaw = add(cat.jaw, 0, -4, 5, o.head);
  o.tail = add(cat.tail, 0, 5, -12);
  o.legs = [
    [-3, 6],
    [4, 6],
    [-3, -9],
    [4, -9],
  ].map(([x, z]) => add(cat.leg, x, 1, z));
  /** Runs: `g` is how far, `open` how wide the mouth is. */
  o.gait = (g, open = 0) => {
    o.legs.forEach((l, i) => (l.rotation.x = sin(g + (i > 1 ? 2.2 : 0) + (i % 2) * 0.5) * 0.95));
    o.rotation.x = sin(g + 0.8) * 0.14;
    o.head.rotation.x = -sin(g + 0.8) * 0.14 - open * 0.45;
    o.jaw.rotation.x = open * 0.9;
    o.tail.rotation.y = sin(g * 0.5) * 0.4;
  };
  return o;
}

/** Nothing here yet. Then somebody starts to paint. */
export function* blankPage(a, d) {
  const n = vec3(1, 0, 0);
  yield* domain(a, 'The Blank Page');
  a.pos.set(-4.6, 0, 0);
  d.pos.set(1.6, 0, 0);
  a.face(d.pos);
  d.face(a.pos);
  d.pose('guard', 300);
  a.pose('slW', 300);
  shots.wide(a, d);
  yield* wait(0.35);
  const S = [],
    // three strokes nobody could stand between
    plan = [
      [vec3(-7, 0.9, -1.5), vec3(8, 1.8, 1), 1.5, 'sl'],
      [vec3(6.5, 3.6, 1.2), vec3(-3, 0.3, -1.6), 1.7, 'sl2'],
      [vec3(1.7, 6.5, -0.4), vec3(1.5, -0.4, 0.4), 2.1, 'slam'],
    ];
  for (const [from, to, w, pose] of plan) {
    a.pose(pose, 1800);
    sfx.swing('ink');
    sfx.whoosh(1);
    const s = stroke(from, to, w, PI / 2);
    S.push(s);
    yield* tween(
      0.17,
      (t) => {
        s.draw(t);
        drip(from.clone().lerp(to, t), 9, 0.7, 2);
      },
      easeOut,
    );
    impact(0.05, '#ffffff');
    hit(a, d, { dmg: 18, pow: 2, react: pose == 'slam' ? ['kneel'] : ['hit', 'hit2'] });
    a.pose(pose + 'W', 420);
    yield* wait(0.26);
  }
  // things that live between the lines
  shots.sky(a, d);
  a.pose('up', 300);
  sfx.roar();
  const T = [0, 1, 2].map((i) => {
      const o = tiger(1.25);
      o.g = (i / 3) * PI * 2 + 0.6;
      o.visible = false;
      return o;
    }),
    c = d.pos.clone();
  let bit = 0;
  yield* tween(1.5, (t, e) => {
    T.forEach((o, i) => {
      const u = (e - i * 0.34) / 0.68;
      o.visible = u > 0 && u < 1;
      if (!o.visible) return;
      const q = 7 * (1 - u * 2);
      o.position.set(c.x + cos(o.g) * q, 0.9 + sin(u * PI) * 1.1, c.z + sin(o.g) * q);
      o.rotation.y = atan2(-cos(o.g), -sin(o.g));
      o.gait(u * 13, u > 0.25 && u < 0.6 ? 1 : 0.2);
      drip(o.position, 2, 0.5);
      if (u > 0.47 && bit === i) {
        bit++;
        hit(a, d, { dmg: 19, pow: 1, react: ['open', 'hitUp', 'gut'] });
      }
    });
  });
  T.forEach((o) => o.removeFromParent());
  // finished. It only has to be signed
  d.pose('kneel', 200);
  shots.hero(a);
  a.pose('up1', 400);
  a.air = true;
  yield* tween(0.35, (t) => (a.pos.y = smooth(t) * 1.2));
  shots.giant(c, 5, 0.5);
  const o = thing(sealGeo, inkMat);
  o.scale.setScalar(2.6);
  o.position.set(c.x, 13, c.z);
  sfx.drum();
  yield* tween(0.45, (t) => {
    o.position.y = 13 - t * 1.4;
    glow(o.position.clone().setY(o.position.y - 0.2), 4, 'white', 0.25 * t);
    screen.trauma = max(screen.trauma, t * 0.3);
  });
  a.pose('slam', 1800);
  yield* tween(0.15, (t) => (o.position.y = 11.6 * (1 - t) + 0.1), easeIn);
  sfx.thud(1.6);
  sim.stop = 0.18;
  S.forEach((s) => {
    for (let i = 0; i < 8; i++) drip(s.position.clone().addScaledVector(n, i), 3, 0.6, 2);
    s.removeFromParent();
  });
  ruin(a, d, c, 188, { frame: '#ffffff', flash: 0.4, r: 4.4, deep: 0.5 });
  burst(c.clone().setY(0.4), 160, PARTICLE.ink, 13, { size: 0.3, life: 1.2, grav: -10 });
  yield* wait(0.3);
  yield* tween(0.18, (t) => (o.position.y = 0.1 + t * 7), easeOut);
  o.removeFromParent();
  launch(d, 7, 9, rand(-3, 3));
  yield* undomain(a);
  yield* descend(a, 0.25);
}

/** The oldest exercise there is. It takes a lifetime, or about four seconds. */
export function* oneBreath(a, d) {
  yield* summon(a, 'One Breath, One Circle', {
    pose: 'up1',
    step: (t) => drip(a.at(a.handR), 3, 0.2 + t * 0.4),
  });
  const R = 4.7,
    c = d.pos.clone().setY(0);
  if (hypot(c.x, c.z) > 4) c.multiplyScalar(4 / hypot(c.x, c.z));
  const p0 = d.pos.clone(),
    b = thing(brushGeo, inkMat),
    g0 = rand(PI * 2);
  a.air = true;
  d.pose('guard', 300);
  shots.giant(c, 6.5, 0.45);
  sfx.drone();
  const at = (g, r = R) => vec3(c.x + cos(g) * r, 0, c.z + sin(g) * r);
  // down out of the clouds
  yield* tween(
    0.5,
    (t) => {
      d.pos.lerpVectors(p0, c, t);
      b.position.copy(at(g0)).setY(16 * (1 - t));
      a.pos.lerpVectors(a.pos, at(g0 + PI, 3).setY(4.5), t * 0.3);
      a.face(b.position);
    },
    easeIn,
  );
  sfx.thud(1.2);
  shake(0.6);
  wave(b.position, 0.6);
  // round once, slow, then not slow at all
  const L = [];
  let last = g0,
    n = 0;
  yield* tween(1.5, (t) => {
    const g = g0 + t * t * (3 - 2 * t) * PI * 2 * 0.965,
      p = at(g);
    b.position.copy(p);
    b.rotation.set(-sin(g + PI / 2) * -0.4, 0, cos(g + PI / 2) * -0.4);
    a.face(p);
    a.pose('cast', 200);
    if (g - last > 0.13) {
      const s = stroke(at(last).setY(0.1), p.clone().setY(0.1), 1.9 - t * 0.9);
      s.draw(1.25);
      s.g = g;
      L.push(s);
      last = g;
    }
    drip(p.setY(0.4), 9, 1, 5);
    screen.trauma = max(screen.trauma, 0.16 + t * 0.16);
    if (t > 0.3 + n * 0.22 && n < 3) {
      n++;
      hit(a, d, { dmg: 11, pow: 1, react: ['hit', 'hit2'] });
      ring(d.pos, 2, 'ink', 0.4);
    }
  });
  // up goes the brush, and the ring comes in
  shots.above(a, d);
  sfx.charge(0.9);
  const from = b.position.clone();
  d.pose('brace', 300);
  yield* tween(0.95, (t) => {
    b.position.lerpVectors(from, vec3(c.x, 11, c.z), smooth(min(1, t * 1.3)));
    b.rotation.x *= 0.94;
    b.rotation.z *= 0.94;
    const r = R * (1 - t * t * 0.8);
    L.forEach((s) => {
      s.position.copy(at(s.g, r)).setY(0.1);
      s.scale.x = s.w * 4 * (1 - t * 0.35);
      s.scale.z = s.len * 1.25 * (r / R);
    });
    for (let i = 0; i < 12; i++) {
      const g = rand(PI * 2),
        q = at(g, r);
      puff(
        q.x,
        0.1,
        q.z,
        -cos(g) * 2,
        rand(3, 9) * (0.4 + t),
        -sin(g) * 2,
        rand(0.4, 0.8),
        rand(0.12, 0.3),
        PARTICLE.ink,
        -12,
      );
    }
    if (random() < 0.3) d.shakeT = 0.05;
  });
  hit(a, d, { dmg: 26, pow: 2, react: ['open'] });
  shots.giant(c, 3.2, -0.5);
  a.pose('slamW', 600);
  sim.slowTo = 0.35;
  yield* wait(0.12);
  sim.slowTo = 1;
  a.pose('slam', 1700);
  // the dot in the middle
  yield* tween(0.17, (t) => (b.position.y = 11 * (1 - t)), easeIn);
  L.forEach((s) => s.removeFromParent());
  blast(c.clone().setY(0.4), 'ink', 1.6);
  ruin(a, d, c, 208, { frame: '#fff6e0', flash: 0.35, r: 4.3, deep: 0.7 });
  for (let i = 0; i < 3; i++)
    burst(c.clone().setY(0.3), 90, PARTICLE.ink, 8 + i * 4, { size: 0.32, life: 1.4, grav: -11, up: 0.8 });
  const g = rand(PI * 2);
  launch(d, cos(g) * 7, 10, sin(g) * 7);
  yield* wait(0.35);
  yield* tween(0.4, (t) => (b.position.y = t * 15), easeIn);
  b.removeFromParent();
  yield* descend(a, 0.35);
}
