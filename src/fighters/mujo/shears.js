import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
  cos,
  easeIn,
  easeOut,
  hash,
  max,
  min,
  rand,
  random,
  sin,
  smooth,
  vec3,
} from '../../core/math.js';
import { sim, tween, wait } from '../../core/sim.js';
import { direction, hit } from '../../fight/combat.js';
import { descend, domain, launch, ruin, summon, undomain } from '../../fight/finale.js';
import { thing } from '../../fight/projectiles.js';
import { arc } from '../../fx/decals.js';
import { glow } from '../../fx/halos.js';
import { thread } from '../../fx/lightning.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { impact, screen, shake } from '../../render/screen.js';
import { uniforms } from '../../render/uniforms.js';
import { Vox, voxMat } from '../../render/voxels.js';

const wax = voxMat(0.06, { rough: 0.6, bev: 0.4 });
const dark = voxMat(0.1, { rough: 0.35, metal: 0.3, rim: '#6a2010' });

/** One life. The flame is a separate thing, because it can be. */
export const candleGeo = (() => {
  const v = new Vox();
  for (let y = 0; y < 14; y++)
    v.cb(4, y, y, 4, (x, Y, z) => (hash(x, Y, z) > 0.7 ? '#bda985' : '#e0cfae'), y > 10 ? 0.4 : 0.06);
  v.round(4, 0, 13, 4).cb(6, 0, 1, 6, '#c8b590').cb(8, 0, 0, 7, '#a8956e');
  v.box(-3, 3, 0, -3, 9, 0, '#e0cfae').box(1, 5, 2, 1, 11, 2, '#e0cfae');
  return v.geo(0.06);
})();
export const candle = (p, s = 1) => {
  const o = thing(candleGeo, wax);
  o.position.copy(p);
  o.scale.setScalar(s);
  o.lit = 1;
  /** Keep it burning for another frame. */
  o.burn = (k = 1) => {
    if (!o.lit) return;
    const y = o.position.y + 0.9 * o.scale.y;
    glow(vec3(o.position.x, y + 0.1, o.position.z), 0.55 * k * s, 'death', 0.7);
    if (random() < 0.5)
      puff(
        o.position.x,
        y,
        o.position.z,
        rand(-0.05, 0.05),
        rand(0.5, 1.1),
        rand(-0.05, 0.05),
        rand(0.15, 0.3),
        0.11 * s,
        PARTICLE.death,
        0,
      );
  };
  o.out = () => {
    if (!o.lit) return;
    o.lit = 0;
    for (let i = 0; i < 7; i++)
      puff(
        o.position.x,
        o.position.y + 0.9 * s,
        o.position.z,
        rand(-0.2, 0.2),
        rand(0.6, 1.4),
        rand(-0.2, 0.2),
        rand(0.7, 1.3),
        0.13 * s,
        PARTICLE.dust,
        0.4,
      );
  };
  return o;
};

const half = (s) => {
  const v = new Vox();
  for (let z = 4; z < 60; z++) {
    const u = (z - 4) / 56,
      wide = 9 * (1 - u ** 2.4) + 1;
    for (let k = 0; k < wide; k++)
      for (let y = 0; y < 2; y++)
        v.set(
          s > 0 ? k : -1 - k,
          y * s,
          z,
          ...(k < 1
            ? ['#ff5a24', 3.4]
            : k < 2
              ? ['#a03414', 0.8]
              : [hash(k, z) > 0.85 ? '#2a242c' : '#121015', 0]),
        );
  }
  for (let z = -22; z < 4; z++) {
    const x = Math.round(-s * (z + 4) * -0.28);
    v.box(x - 1, 0, z, x + 1, s, z, '#2a2228');
  }
  for (let a = 0; a < 40; a++) {
    const q = (a / 40) * PI * 2,
      x = Math.round(-s * 7 + cos(q) * 5),
      z = Math.round(-29 + sin(q) * 8);
    v.box(x, 0, z, x + 1, s, z + 1, a % 6 ? '#3a2c28' : '#a8884e');
  }
  return v.geo(0.1);
};
const halves = [half(1), half(-1)];
const pin = new Vox()
  .cb(5 + 1, -3, 3, 6, '#a8884e', 0.5)
  .round(6, -3, 3, 6)
  .geo(0.1);

/** Shears on their own, any size. `open` in radians; they close on what is in front of them. */
export function shears(s = 1) {
  const o = thing(pin, dark);
  o.scale.setScalar(s);
  o.blades = halves.map((g) => {
    const m = thing(g, dark);
    o.add(m);
    return m;
  });
  o.open = (r) => o.blades.forEach((m, i) => (m.rotation.y = i ? -r : r));
  o.open(0.5);
  return o;
}

/** Red, thin, and longer than it looks. */
export const lifeline = (a, b) => {
  const m = a.clone().lerp(b, 0.5);
  m.y -= 0.25;
  thread(a, m, 0.045, 0.035, 'death');
  thread(m, b, 0.045, 0.035, 'death');
};

/** Everybody has one. Theirs is that one, there, the short one. */
export function* roomOfCandles(a, d) {
  yield* domain(a, 'The Room of Candles');
  a.pos.set(-3.2, 0, 1.2);
  d.pos.set(2.2, 0, 0);
  a.face(d.pos);
  d.face(a.pos);
  d.pose('guard', 300);
  a.pose('idle', 200);
  const C = [];
  for (let i = 0; i < 54; i++) {
    const g = i * 2.4,
      r = 2.6 + Math.sqrt(i) * 1.12;
    C.push(candle(vec3(d.pos.x * 0.4 + cos(g) * r, 0, sin(g) * r), 0.7 + hash(i) * 0.9));
  }
  shots.giant(vec3(0, 0, 0), 2.6, 0.35);
  sfx.drone();
  yield* tween(1.1, (t) => {
    C.forEach((c, i) => {
      c.visible = t * 1.3 > hash(i, 3);
      if (c.visible) c.burn();
    });
  });
  // this one
  const mine = candle(a.pos.clone().setY(1), 1);
  shots.close(a, 0.5, 3);
  a.pose('win', 200);
  const hold = () => {
    mine.position.copy(a.at(a.handL)).y += 0.05;
    mine.burn(1.8);
    lifeline(mine.position.clone().setY(mine.position.y + 0.8), d.chest());
  };
  yield* tween(0.75, () => {
    hold();
    C.forEach((c) => c.burn());
  });
  // the others go out in rows, and each row is felt
  shots.wide(a, d);
  C.sort((p, q) => q.position.length() - p.position.length());
  let gone = 0;
  for (let k = 0; k < 5; k++) {
    a.pose(k % 2 ? 'cast' : 'castW', 500);
    const stop = Math.round(((k + 1) / 5) * C.length);
    while (gone < stop) C[gone++].out();
    sfx.thud(0.5);
    sfx.heart(1);
    uniforms.uDark.value = (k + 1) * 0.13;
    hit(a, d, { dmg: 15, pow: 1, react: ['winded', 'gut', 'kneel'] });
    const w = 0.42 - k * 0.055;
    yield* tween(w, () => {
      hold();
      for (let i = gone; i < C.length; i++) C[i].burn();
    });
  }
  // two fingers
  d.pose('kneel', 200);
  shots.beyond(a, d);
  sim.slowTo = 0.5;
  yield* tween(0.35, (t) => {
    hold();
    a.pose('up1', 260);
    screen.trauma = max(screen.trauma, t * 0.12);
  });
  sim.slowTo = 1;
  mine.out();
  uniforms.uDark.value = 1;
  yield* wait(0.32);
  uniforms.uDark.value = 0;
  C.forEach((c) => {
    burst(c.position.clone().setY(0.4), 3, PARTICLE.death, 5, { size: 0.12, life: 0.9 });
    c.removeFromParent();
  });
  mine.removeFromParent();
  const p = d.pos.clone();
  ruin(a, d, p, 190, { frame: '#ffd0b0', r: 4, deep: 0.5 });
  const n = direction(a.pos, d.pos);
  launch(d, n.x * 8, 9, n.z * 8);
  yield* undomain(a);
  yield* descend(a, 0.2);
}

/** Shears for a thread as thick as a road. */
export function* bothBlades(a, d) {
  yield* summon(a, 'Everything Has an End', {
    pose: 'up',
    time: 1.1,
    step: (t) => lifeline(a.at(a.handL), d.chest().add(vec3(0, t * 0.2, 0))),
  });
  // the thread goes up, and somebody is holding the other side of it
  shots.sky(a, d);
  const c = d.pos.clone().setY(0);
  c.clampLength(0, 4.5);
  const p0 = d.pos.clone();
  d.air = true;
  sfx.charge(0.7);
  yield* tween(
    0.75,
    (t) => {
      d.pos.lerpVectors(p0, c, t).y = 2.6 * t;
      d.pose('hang', 200);
      lifeline(d.chest(), vec3(c.x, 14, c.z));
    },
    smooth,
  );
  const o = shears(1.9),
    n = direction(a.pos, c),
    far = c.clone().addScaledVector(n, -17).setY(3.5),
    near = c.clone().addScaledVector(n, -5.6).setY(3.5);
  o.rotation.y = Math.atan2(n.x, n.z);
  shots.giant(c, 4.4, 0.55);
  sfx.drone();
  sfx.crumble();
  const still = () => {
    d.pos.copy(c).y = 2.6 + sin(sim.time * 3) * 0.05;
    lifeline(d.chest(), vec3(c.x, 14, c.z));
  };
  // open, wide enough for the whole of the floor
  yield* tween(1, (t) => {
    o.position.lerpVectors(far, near, easeOut(t));
    o.open(0.1 + 0.62 * smooth(t));
    still();
    screen.trauma = max(screen.trauma, 0.12 + 0.12 * t);
    for (let i = 0; i < 3; i++)
      puff(
        o.position.x + rand(-4, 4),
        rand(1, 6),
        o.position.z + rand(-4, 4),
        n.x * 3,
        rand(-1, 1),
        n.z * 3,
        0.8,
        0.12,
        PARTICLE.death,
        0,
      );
  });
  // twice, to see where it is
  for (let i = 0; i < 2; i++) {
    yield* tween(
      0.1,
      (t) => {
        o.open(0.72 - 0.42 * t);
        still();
      },
      easeIn,
    );
    sfx.parry(1);
    shake(0.35);
    hit(a, d, { dmg: 24, pow: 1, react: ['hang', 'open'] });
    arc(d.chest(), 3, 'death', [0, rand(6), 0], 0.3);
    yield* tween(0.28, (t) => {
      o.open(0.3 + 0.42 * smooth(t));
      still();
    });
  }
  // nobody breathes
  const music = 0.05;
  shots.above(a, d);
  sim.slowTo = 0.4;
  sfx.heart(1);
  yield* tween(0.3, (t) => {
    o.open(0.72 + t * 0.1);
    o.position.y = 3.5 + sin(t * PI) * music;
    still();
  });
  sim.slowTo = 1;
  yield* tween(0.07, (t) => {
    o.open(0.82 * (1 - t));
    still();
  });
  sfx.slice();
  sfx.gong();
  screen.split = 1;
  impact(0.1, a.K.color);
  uniforms.uDark.value = 0.8;
  yield* wait(0.3);
  uniforms.uDark.value = 0;
  shots.giant(c, 3.4, -0.4);
  // and they are only heavy now
  yield* tween(
    0.2,
    (t) => {
      d.pos.y = 2.6 * (1 - min(1, t));
      d.pose('fly', 700);
    },
    easeIn,
  );
  o.removeFromParent();
  burst(o.position, 60, PARTICLE.death, 7, { size: 0.2, life: 1, r: 3 });
  ruin(a, d, c, 188, { frame: '#ffd0b0', r: 4.2, deep: 0.6 });
  launch(d, n.x * 7, 9, n.z * 7);
  yield* tween(0.35, (t) => (screen.split = 1 - t));
  yield* descend(a, 0.2);
  yield* wait(0.4);
}
