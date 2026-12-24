import { portrait, setShot } from '../../camera/director.js';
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
  sin,
  smooth,
  vec3,
} from '../../core/math.js';
import { sim, tween, wait } from '../../core/sim.js';
import { clampToArena, direction, hit } from '../../fight/combat.js';
import { launch, ruin, summon } from '../../fight/finale.js';
import { PROJECTILE_SHAPE, thing } from '../../fight/projectiles.js';
import { beam, beams, ring } from '../../fx/decals.js';
import { glow } from '../../fx/halos.js';
import { bolt } from '../../fx/lightning.js';
import { many } from '../../fx/many.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { impact, shake } from '../../render/screen.js';
import { uniforms } from '../../render/uniforms.js';
import { Vox, voxMat } from '../../render/voxels.js';
// Everything that is made of stars and the lines between them.

const light = voxMat(0.05, { bev: 0, glow: 1.5 });
const stick = (() => {
  const v = new Vox();
  for (let z = 0; z < 16; z++) if (z % 8 != 7) v.box(-1, -1, z, 0, 0, z, '#ff9a78', 1.7);
  return v.geo(1 / 16);
})();
export const stars = many(PROJECTILE_SHAPE.star, voxMat(0.05, { bev: 0, glow: 1.6 }), 40, false);
export const lines = many(stick, light, 70, false);
export const dismiss = () => [stars, lines].forEach((m) => m.hide());

/**
 * Draws a figure: P are points, L pairs of indices, `k` from 0 to 1 how much of it is there already.
 * `s` is the size of a star, `w` the thickness of a line.
 */
export function figure(P, L, k = 1, s = 1, w = 0.35) {
  P.forEach((p, i) => {
    const u = min(1, max(0, k * P.length * 1.15 - i));
    stars.put(
      i,
      p,
      0,
      uniforms.uT.value * 0.7 + i,
      uniforms.uT.value * 0.4 + i,
      s * u * (1 + 0.15 * sin(sim.time * 5 + i * 2)),
    );
  });
  stars.count = P.length;
  L.forEach(([i, j], n) => {
    const u = min(1, max(0, k * L.length * 1.1 - n));
    at.lerpVectors(P[i], P[j], u);
    lines.aim(n, P[i], at, u > 0.02 ? w : 0, max(0.001, P[i].distanceTo(at)));
  });
  lines.count = L.length;
}
const at = vec3();

// He faces left to right: head, shoulders, both arms, belt, legs and the bow he has been holding all this time
const HUNTER = [
  [-3, 17.5], // 0 head
  [-5.6, 14.6], // 1 back shoulder
  [-0.6, 14.4], // 2 front shoulder
  [-9.6, 13.2], // 3 back elbow
  [-5.4, 14], // 4 the hand on the string
  [3, 14.2], // 5 front elbow
  [7, 14], // 6 the hand on the bow
  [-4.4, 8.8], // 7 belt
  [-2.6, 8.4], // 8
  [-0.8, 8], // 9
  [-7.6, 4], // 10 back knee
  [-9.4, -1], // 11
  [2.6, 4.2], // 12 front knee
  [2.4, -1], // 13
  [5.4, 21.4], // 14 the bow, top
  [8.2, 17.8], // 15
  [8.4, 10.2], // 16
  [5.8, 6.6], // 17 bottom
];
const HUNTER_L = [
  [0, 1],
  [0, 2],
  [1, 2],
  [1, 3],
  [3, 4],
  [2, 5],
  [5, 6],
  [1, 7],
  [2, 9],
  [7, 8],
  [8, 9],
  [7, 10],
  [10, 11],
  [9, 12],
  [12, 13],
  [14, 15],
  [15, 6],
  [6, 16],
  [16, 17],
  [14, 4],
  [17, 4],
];

/** He has been aiming since before there was anybody to aim at. */
export function* hunterLetsGo(a, d) {
  yield* summon(a, 'The Hunter Lets Go', {
    pose: 'up1',
    step: (t) => (uniforms.uDark.value = t * 0.35),
  });
  // behind the gate, so that he stands over all of it
  const O = vec3(-5, 11, -33),
    P = HUNTER.map(([x, y]) => vec3(O.x + x * 1.4, O.y + y * 1.4, O.z)),
    c = clampToArena(d.pos.clone().setY(0), 6);
  shots.giant(vec3(), 8.5, 0.12);
  a.pose('open', 200);
  let k = 0,
    n = 0;
  yield* tween(1.5, (t) => {
    k = t;
    figure(P, HUNTER_L, k, 4.6, 3);
    if (t * 9 > n) {
      n++;
      sfx.chime(300 + n * 75);
    }
    d.face(O);
  });
  d.pose('guard', 300);
  const hand = P[4].clone(),
    back = vec3(-4.4, -0.3, 0),
    tail = vec3(),
    string = (u) => {
      P[4].copy(hand).addScaledVector(back, u);
      P[3].set(O.x - 9.6 * 1.4 - u * 2.2, O.y + 13.2 * 1.4 - u * 0.4, O.z);
      figure(P, HUNTER_L, 1, 4.6, 3);
    },
    // where the arrow goes: a star, with all its light behind it
    loose = function* (to, time, s) {
      const from = P[6].clone(),
        o = thing(PROJECTILE_SHAPE.star, light);
      o.castShadow = false;
      sfx.beam(0.3);
      yield* tween(
        time,
        (t) => {
          o.position.lerpVectors(from, to, t);
          o.scale.setScalar(s * (6 - 3.5 * t));
          o.rotation.z = t * 20;
          tail.lerpVectors(from, to, max(0, t - 0.3));
          bolt(tail.clone(), o.position.clone(), {
            c: 'star',
            w: 0.12 * s,
            j: 0,
            fork: 0,
            life: 0.09,
            hdr: 6,
          });
          for (let i = 0; i < 4; i++)
            puff(
              o.position.x + rand(-0.4, 0.4),
              o.position.y + rand(-0.4, 0.4),
              o.position.z,
              0,
              0,
              0,
              0.6,
              0.16 * s,
              PARTICLE.star,
              0,
            );
          glow(o.position, 2.2 * s, 'star', 0.7);
          string(1 - t);
        },
        easeIn,
      );
      o.removeFromParent();
    };
  // two to find the range, seen from where they land
  const B = d.pos.clone().sub(O).setY(0).normalize();
  setShot(
    (p, l) => {
      p.copy(d.pos).addScaledVector(B, 3.7 * portrait());
      p.x += 1.1;
      p.y = 0.75;
      l.copy(P[6]).lerp(d.pos, 0.62).y = 3.7;
      return 66;
    },
    true,
    8,
    [d],
  );
  for (let i = 0; i < 2; i++) {
    a.pose('castW', 500);
    yield* tween(0.24, string, smooth);
    a.pose('cast', 2600);
    const to = d.chest().add(vec3(i ? 0.4 : -0.4, -0.3, 0));
    yield* loose(to, 0.16, 0.7);
    hit(a, d, { dmg: 30, pow: 1, react: ['open', 'gut'] });
    ring(vec3(d.pos.x, 0.1, d.pos.z), 2.4, 'star', 0.4);
    shake(0.3);
    d.pos.x += (c.x - d.pos.x) * 0.4;
    d.pos.z += (c.z - d.pos.z) * 0.4;
  }
  d.pose('winded', 300);
  // and one because he means it
  sfx.charge(1);
  shots.giant(vec3(), 5.8, -0.1);
  a.pose('up1', 260);
  yield* tween(
    0.95,
    (t) => {
      string(t * 1.5);
      glow(P[6], 2 + t * 5, 'star', 0.8);
      bolt(P[4].clone(), P[6].clone(), { c: 'star', w: 0.06 + t * 0.16, j: 0, fork: 0, life: 0.05, hdr: 6 });
      // a thread of light from the tip to their heart
      if (t > 0.35) bolt(P[6].clone(), d.chest(), { c: 'star', w: 0.012, j: 0, fork: 0, life: 0.05, hdr: 3 });
      uniforms.uDark.value = 0.35 + t * 0.4;
    },
    smooth,
  );
  yield* tween(0.16, () => string(1.5));
  a.pose('slam', 2600);
  yield* loose(d.chest(), 0.2, 1.7);
  const p = d.pos.clone().setY(0);
  uniforms.uDark.value = 0;
  ruin(a, d, p, 178, { frame: a.K.color, size: 2.8, r: 4.2, deep: 0.6, flash: 0.3 });
  launch(d, rand(-2, 2), 9, 6);
  ring(p.clone().setY(0.1), 7, 'star', 0.8);
  shots.fall(a, d);
  yield* tween(0.9, (t) => {
    P.forEach((q) => (q.y += sim.dt * 1.5));
    figure(P, HUNTER_L, 1, 4.6 * (1 - t), 3 * (1 - t));
  });
  dismiss();
}

const JOINTS = [
  [0, 1],
  [1, 2],
  [2, 3],
  [1, 4],
  [4, 5],
  [1, 6],
  [6, 7],
  [7, 8],
  [6, 9],
  [9, 10],
];
const joints = (d) => {
  const b = d.b;
  return [b.hd, b.tor, b.re, d.handR, b.le, d.handL, b.pel, b.rk, null, b.lk, null].map((o, i) => {
    if (o) return d.at(o).add(vec3(0, i == 0 ? 0.2 : i == 1 ? 0.45 : 0, 0));
    const k = d.at(i == 8 ? b.rk : b.lk);
    return k.setY(max(0.08, k.y - d.sl * d.K.scale));
  });
};

/** They did the same for her once. It is a great honour. It is not comfortable. */
export function* amongTheStars(a, d) {
  yield* summon(a, 'Put Among the Stars', { pose: 'seal' });
  shots.figure(a, d);
  d.pose('guard', 500);
  // one star for every joint
  const pinned = [3, 5, 0, 8, 10, 6];
  for (let i = 0; i < 6; i++) {
    a.pose(i % 2 ? 'cast' : 'jab', 2400);
    const from = a.at(a.handR),
      o = thing(PROJECTILE_SHAPE.star, light);
    yield* tween(0.07, (t) => {
      const to = joints(d)[pinned[i]];
      o.position.lerpVectors(from, to, t);
      o.rotation.z = t * 5;
      glow(o.position, 1, 'star', 0.6);
    });
    o.removeFromParent();
    sfx.chime(420 + i * 110);
    hit(a, d, { dmg: 12, pow: i == 5 ? 1 : 0, react: ['open', 'hit', 'hitUp'], stop: 0.03 });
    burst(joints(d)[pinned[i]], 14, PARTICLE.star, 4, { size: 0.1, life: 0.6 });
    yield* wait(0.05);
  }
  // then the lines, and then the body is not needed any more
  d.pose('open', 300);
  d.air = true;
  a.pose('up', 200);
  const y0 = d.pos.clone();
  sfx.hum(1);
  yield* tween(
    1,
    (t) => {
      d.pos.copy(y0).y = 2.1 * smooth(t);
      figure(joints(d), JOINTS, t * 1.2, 0.55, 0.4);
      if (t > 0.5) d.dis((t - 0.5) * 2, 'star');
    },
    (t) => t,
  );
  const P0 = joints(d);
  d.vis(false);
  // up, behind the gate, as large as anybody has ever been
  const mid = P0[1].clone(),
    P1 = P0.map((p) => vec3(((p.x - mid.x) * 0.4 + p.z - mid.z) * 11 - 7, (p.y - mid.y) * 11 + 30, -31)),
    P = P0.map((p) => p.clone());
  shots.giant(vec3(), 8, 0.12);
  sfx.whoosh(1.2);
  yield* tween(
    0.75,
    (t) => {
      P.forEach((p, i) => p.lerpVectors(P0[i], P1[i], t).setY(p.y + sin(t * PI) * 3));
      figure(P, JOINTS, 1, 0.55 + t * 4.4, 0.4 + t * 2.8);
    },
    smooth,
  );
  sfx.gong();
  a.pose('win', 200);
  uniforms.uDark.value = 0.35;
  yield* tween(0.55, () => figure(P, JOINTS, 1, 4.95, 3.2));
  // no. Not quite right. Rub it out
  let L = JOINTS.slice();
  const order = [0, 7, 9, 2, 4];
  for (let i = 0; i < 5; i++) {
    a.pose(i % 2 ? 'sl2' : 'sl', 2400);
    sfx.slice();
    const gone = order[i];
    L = L.filter((l) => l !== JOINTS[gone]);
    const p = P[JOINTS[gone][1]];
    burst(p, 30, PARTICLE.star, 9, { size: 0.5, life: 0.7, grav: -2 });
    hit(a, d, { dmg: 12, pow: 0, quiet: 1, still: true, stop: 0.02 });
    shake(0.15);
    P.forEach((q) => q.add(vec3(rand(-0.3, 0.3), rand(-0.3, 0.3), 0)));
    yield* tween(0.13, () => figure(P, L, 1, 4.95, 3.2));
  }
  // what is left falls down, and somebody somewhere makes a wish
  a.pose('up1', 500);
  const c = clampToArena(y0.clone().setY(0), 6),
    from = P[1].clone();
  sfx.charge(0.4);
  yield* tween(0.35, (t) => {
    P.forEach((p) => p.lerp(from, t * 0.4));
    figure(P, L, 1, 4.95 * (1 - t * 0.3), 3.2 * (1 - t));
    glow(from, 5 * t, 'star', 0.9);
  });
  dismiss();
  a.pose('slam', 2400);
  sfx.whoosh(1.6);
  const o = thing(PROJECTILE_SHAPE.star, light);
  yield* tween(
    0.42,
    (t) => {
      o.position.lerpVectors(from, c, t);
      o.position.y += sin(t * PI) * 3;
      o.scale.setScalar(9 - 5 * t);
      o.rotation.z = t * 24;
      for (let i = 0; i < 6; i++)
        puff(
          o.position.x + rand(-0.5, 0.5),
          o.position.y + rand(-0.5, 0.5),
          o.position.z + rand(-0.5, 0.5),
          0,
          1,
          0,
          0.9,
          0.24,
          PARTICLE.star,
          0,
        );
      glow(o.position, 3.6, 'star', 0.8);
    },
    easeIn,
  );
  o.removeFromParent();
  uniforms.uDark.value = 0;
  d.pos.copy(c);
  d.vis(true).dis(0).pose('fly').snap();
  ruin(a, d, c, 164, { frame: a.K.color, size: 3.6, r: 4.2, deep: 0.65 });
  launch(d, rand(-2, 2), 8, 5);
  shots.fall(a, d);
  yield* wait(0.9);
}

/** Six worlds. Radius, distance, speed, colours, rings. */
const WORLDS = [
  [0.34, 1.9, 3.3, ['#d8b090', '#8a5a44']],
  [0.44, 2.7, 2.7, ['#ffb070', '#c05a38']],
  [0.4, 3.5, 2.2, ['#6a8ad8', '#e8f0ff']],
  [0.72, 4.6, 1.7, ['#e8c898', '#a86a4a']],
  [0.6, 5.9, 1.35, ['#f0d8a8', '#b88858'], true],
  [0.5, 7, 1.1, ['#7a6ad0', '#3a2c78']],
];
const worldGeo = WORLDS.map(([r, , , [c1, c2], rings], i) => {
  const v = new Vox(),
    R = r / 0.08;
  const n = Math.ceil(R * 2.2);
  for (let x = -n; x < n; x++)
    for (let y = -n; y < n; y++)
      for (let z = -n; z < n; z++) {
        const q = hypot(x + 0.5, y + 0.5, z + 0.5);
        if (q < R) {
          if (q > R - 1.8)
            v.set(x, y, z, hash((y + 40) >> 1, i) + hash(x >> 1, y, z >> 1) * 0.4 > 0.6 ? c2 : c1, 0.22);
        } else if (rings && (y == 0 || y == -1) && y == 0) {
          const w = hypot(x + 0.5, z + 0.5);
          if (w > R * 1.35 && w < R * 2.1 && (w | 0) % 3) v.set(x, 0, z, c1, 0.5);
        }
      }
  return v.geo(0.08);
});
const worldMat = voxMat(0.08, { rough: 0.7, rim: '#ffb99a' });

/** It happens once in a very long time. She has worked out when. */
export function* inLine(a, d) {
  yield* summon(a, 'Everything in Line', { pose: 'open' });
  const c = clampToArena(d.pos.clone().setY(0), 4),
    W = WORLDS.map(([, r, v], i) => {
      const o = thing(worldGeo[i], worldMat);
      return Object.assign(o, { r, v, g: i * 2.1, near: 0 });
    }),
    p0 = d.pos.clone();
  let t0 = 0,
    size = 0,
    line = 0;
  // the row will point at the camera's far side, where the eclipse is
  const G = atan2(-0.35, -1),
    step = (hurt) => {
      const dt = sim.dt;
      t0 += dt;
      W.forEach((o, i) => {
        o.g += dt * o.v * (1 - line);
        const off = atan2(sin(G - o.g), cos(G - o.g));
        o.g += off * line * min(1, dt * 14);
        o.position.set(c.x + sin(o.g) * o.r, 1.45 + sin(o.g + i) * 0.5 * (1 - line), c.z + cos(o.g) * o.r);
        o.scale.setScalar(min(1, max(0, size * 6 - i)));
        o.rotation.y += dt * 2;
        o.rotation.z = 0.35;
        // the path it leaves
        if (size > 0.5 && !line)
          puff(o.position.x, o.position.y, o.position.z, 0, 0, 0, 0.8, 0.07, PARTICLE.star, 0);
        if (hurt && i < 3 && t0 > o.near) {
          const q = hypot(o.position.x - d.pos.x, o.position.z - d.pos.z);
          if (q < 1.15) {
            o.near = t0 + 0.9;
            hit(a, d, { dmg: 13, pow: 1, react: ['hit', 'hit2', 'gut', 'open'], stop: 0.03 });
            ring(o.position, 1.6, 'star', 0.3, false);
            sfx.thud(0.6);
          }
        }
      });
    };
  shots.giant(c, 2.4, 0.35);
  a.pose('up1', 200);
  d.pose('guard', 300);
  yield* tween(1, (t) => {
    size = t;
    d.pos.lerpVectors(p0, c, t);
    step();
    if (random3(t)) sfx.chime(300 + t * 500);
  });
  a.pose('open', 200);
  shots.above(a, d);
  // drawn back and forth between them
  yield* tween(2.1, (t) => {
    const o = W[Math.floor(t * 6.9) % 3];
    d.pos.x += (o.position.x * 0.6 + c.x * 0.4 - d.pos.x) * min(1, sim.dt * 5);
    d.pos.z += (o.position.z * 0.6 + c.z * 0.4 - d.pos.z) * min(1, sim.dt * 5);
    step(true);
    if (t > 0.5) a.pose('up', 160);
  });
  // now
  shots.giant(vec3(c.x, 0, c.z), 2.2, 0.62);
  sfx.charge(0.9);
  sfx.drone();
  d.pose('winded', 300);
  a.pose('castW', 200);
  yield* tween(0.85, (t) => {
    line = min(1, t * 1.4);
    d.pos.lerp(c, 0.2);
    step();
    uniforms.uDark.value = t * 0.6;
    if (t > 0.5) {
      const far = W[5].position;
      glow(far, 2 + (t - 0.5) * 9, 'star', 0.9);
      bolt(far.clone(), d.chest(), { c: 'star', w: 0.02, j: 0, fork: 0, life: 0.05, hdr: 5 });
    }
    shake(0.02);
  });
  sfx.gong();
  a.pose('cast2', 2600);
  impact(0.08, a.K.color, 0);
  const from = vec3(sin(G) * 16, 2.4, cos(G) * 16).add(c),
    b = beams.find((x) => !x.visible),
    n = direction(from, c),
    end = d.chest().addScaledVector(n, 7);
  end.y = 0.6;
  sfx.beam(0.8);
  let hits = 0;
  yield* tween(0.7, (t) => {
    if (b) beam(b, from, end, 0.75 * easeOut(min(1, t * 5)), 'star', 1);
    step();
    shake(0.05);
    if (t * 5 > hits) {
      hits++;
      hit(a, d, { dmg: 15, pow: 1, react: ['open'], still: hits > 1, stop: 0.03 });
    }
  });
  if (b) b.visible = false;
  uniforms.uDark.value = 0;
  const p = d.pos.clone().setY(0);
  ruin(a, d, p, 128, { frame: a.K.color, size: 3.4, r: 4 });
  launch(d, n.x * 9, 8, n.z * 9);
  shots.fall(a, d);
  yield* tween(0.8, (t) => {
    line = 0;
    step();
    W.forEach((o) => {
      o.r += sim.dt * 14;
      o.scale.setScalar(1 - t);
    });
  });
  W.forEach((o) => o.removeFromParent());
}
const random3 = (t) => Math.floor(t * 6) != Math.floor((t - 0.02) * 6);

// Low and heavy: snout, ears, back, four legs
const BEAR = [
  [0, 1.05, 2.3], // 0 nose
  [0, 1.75, 1.75], // 1 brow
  [-0.45, 2.15, 1.45], // 2 ear
  [0.45, 2.15, 1.45], // 3 ear
  [0, 1.9, 0.9], // 4 neck
  [0, 2.35, 0.2], // 5 shoulders
  [0, 2.05, -1.2], // 6 rump
  [0, 1.75, -2], // 7 tail
  [-0.6, 0.95, 0.75], // 8 front knees
  [0.6, 0.95, 0.75], // 9
  [-0.65, 0, 1.15], // 10 paws
  [0.65, 0, 1.15], // 11
  [-0.6, 0.95, -1.2], // 12 back knees
  [0.6, 0.95, -1.2], // 13
  [-0.65, 0, -0.85], // 14
  [0.65, 0, -0.85], // 15
];
const BEAR_L = [
  [0, 1],
  [1, 2],
  [1, 3],
  [2, 4],
  [3, 4],
  [0, 4],
  [4, 5],
  [5, 6],
  [6, 7],
  [5, 8],
  [5, 9],
  [8, 10],
  [9, 11],
  [6, 12],
  [6, 13],
  [12, 14],
  [13, 15],
  [8, 12],
  [9, 13],
];
const bearP = BEAR.map(() => vec3());
/** A bear at p, turned by g. `up` stands it on its hind legs, `run` is where it is in its stride. */
export function bear(p, g, { up = 0, run = 0, k = 1, s = 1, claw = 0 } = {}) {
  BEAR.forEach(([x, y, z], i) => {
    const leg = i > 9 ? (i > 13 ? -1 : 1) : 0;
    let Y =
        y + (leg ? max(0, sin(run + (i % 2) * 0.7 + (leg < 0 ? PI : 0))) * 0.5 : Math.abs(sin(run)) * 0.16),
      Z = z + (leg ? cos(run + (i % 2) * 0.7 + (leg < 0 ? PI : 0)) * 0.55 * min(1, run) : 0);
    // the front half goes up round the hips
    if (z > -0.9 && up) {
      const w = up * 1.15,
        dy = Y - 1.2,
        dz = Z + 1.2;
      Y = 1.2 + dy * cos(w) + dz * sin(w);
      Z = -1.2 + dz * cos(w) - dy * sin(w);
      if (i > 9) {
        Z += 1.1 + claw * 1.4 * (i % 2 ? 1 : 0.4);
        Y -= claw * 1.8 * (i % 2 ? 1 : 0.6);
      }
    }
    bearP[i].set(p.x + (x * cos(g) + Z * sin(g)) * s, p.y + Y * s, p.z + (-x * sin(g) + Z * cos(g)) * s);
  });
  figure(bearP, BEAR_L, k, 0.6 * s, 0.55 * s);
  if (k > 0.9) glow(bearP[1], 0.9, 'star', 0.5);
  return bearP;
}
