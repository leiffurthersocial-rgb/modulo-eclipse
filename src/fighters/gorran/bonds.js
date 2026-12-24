import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
  abs,
  atan2,
  clamp,
  cos,
  easeOut,
  floor,
  hash,
  hypot,
  lerp,
  max,
  min,
  rand,
  random,
  sin,
  smooth,
  vec3,
} from '../../core/math.js';
import { run, tween, wait } from '../../core/sim.js';
import { clampToArena, direction, hit, strike } from '../../fight/combat.js';
import { domain, launch, ruin, summon, undomain } from '../../fight/finale.js';
import { thing } from '../../fight/projectiles.js';
import { chain } from '../../fx/chain.js';
import { rubble } from '../../fx/debris.js';
import { ring, well } from '../../fx/decals.js';
import { SCORCH } from '../../fx/elements.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { impact, screen, shake } from '../../render/screen.js';
import { Vox, voxMat } from '../../render/voxels.js';
import { crater, wave } from '../../world/floor.js';
// A cell, what is left of the chains, and the thing at the other end of the longest one.
const GLOW = '#8a7cff',
  IRONS = (x, y, z) => (hash(x, y, z) > 0.75 ? '#8a8ea6' : hash(x, y, z) > 0.4 ? '#686c82' : '#525568');
const mat = voxMat(0.13, { rough: 0.4, metal: 0.4, bev: 0.6, rim: '#4038a0' });

const cageGeo = (() => {
  const v = new Vox(),
    R = 15;
  for (let x = -R; x < R; x++)
    for (let z = -R; z < R; z++) {
      const r = hypot(x + 0.5, z + 0.5);
      if (r > R) continue;
      // floor and lid, and a dome of ribs over it
      if (r > R - 2.4)
        v.box(x, 0, z, x, 1, z, IRONS).box(x, 26, z, x, 28, z, IRONS).box(x, 13, z, x, 13, z, '#2a2c38');
      else if ((x + 30) % 4 == 0 || (z + 30) % 4 == 0) v.box(x, 0, z, x, 0, z, IRONS);
      const y = 28 + floor(Math.sqrt(max(0, R * R - r * r)) * 0.55);
      if (abs(x + 0.5) < 1 || abs(z + 0.5) < 1) v.box(x, y - 1, z, x, y + 1, z, IRONS);
    }
  for (let i = 0; i < 18; i++) {
    const g = (i / 18) * PI * 2,
      x = Math.round(cos(g) * (R - 1.5)),
      z = Math.round(sin(g) * (R - 1.5));
    v.box(x - 1, 1, z - 1, x, 27, z, IRONS);
    v.box(x - 1, 13, z - 1, x, 14, z, GLOW, i % 3 ? 0 : 3);
  }
  v.box(-3, 36, -3, 2, 40, 2, IRONS).box(-1, 40, -1, 0, 43, 0, GLOW, 2);
  return v.geo(0.13);
})();

/** A very small room, and somebody who knows how it feels swings it round his head. */
export function* solitary(a, d) {
  yield* domain(a, 'Domain: Solitary');
  const o = thing(cageGeo, mat),
    c = vec3(1.6, 0, 0);
  d.pos.copy(c);
  a.pos.set(-4.6, 0, 1);
  a.face(d.pos);
  d.face(a.pos);
  shots.giant(vec3(1.6, 1, 0), 3.2, 0.15);
  o.position.set(c.x, 13, c.z);
  d.pose('crouch', 300);
  yield* tween(0.35, (t) => (o.position.y = 13 * (1 - t * t)));
  o.position.y = 0;
  sfx.thud(1.5);
  sfx.bell(1, 90);
  shake(0.6);
  wave(c, 0.7);
  crater(c.x, c.z, 2.6, 0.12, 0.7, SCORCH.chain);
  hit(a, d, { dmg: 20, pow: 1, react: ['kneel'] });
  // they try the bars, of course
  shots.close(d, 0.5, 4.4);
  for (let i = 0; i < 2; i++) {
    d.pose('windR', 700);
    yield* wait(0.18);
    d.pose('cross', 2400);
    yield* wait(0.05);
    sfx.block();
    o.position.x = c.x + 0.06;
    burst(d.chest().addScaledVector(direction(d.pos, a.pos), 1.2), 16, PARTICLE.metal, 6, {
      size: 0.08,
      life: 0.5,
    });
    yield* wait(0.14);
    o.position.x = c.x;
  }
  // through the bars, from every side
  shots.giant(vec3(1, 1, 0), 2.4, 0.5);
  a.pose('up', 700);
  for (let i = 0; i < 6; i++) {
    const g = i * 2.4,
      p = vec3(c.x + cos(g) * 9, rand(0.6, 5), c.z + sin(g) * 9),
      e = d.chest().add(vec3(-cos(g) * 1.7, rand(-0.5, 0.5), -sin(g) * 1.7));
    if (i == 3) a.pose('cast2', 900);
    yield* tween(0.07, (t) => chain(p, p.clone().lerp(e, t), { size: 0.3 }));
    chain(p, e, { size: 0.3, life: 1.1 - i * 0.12 });
    burst(d.chest(), 10, PARTICLE.chain, 6, { size: 0.12, life: 0.5 });
    hit(a, d, { dmg: 11, pow: i % 2, react: ['hit', 'hit2', 'gut'], stop: 0.03 });
    d.pos.copy(c);
    yield* wait(0.06);
  }
  // he takes hold of the ring on top, and turns
  yield* wait(0.2);
  const ring3 = () => o.position.clone().add(vec3(0, 5.4, 0).applyQuaternion(o.quaternion)),
    n = direction(c, a.pos);
  a.pose('cast', 1600);
  yield* tween(0.18, (t) => chain(a.at(a.handR), a.at(a.handR).lerp(ring3(), t), { size: 0.42 }));
  sfx.parry(false);
  shots.giant(vec3(0, 0, 0), 2.6, 0.2);
  const g0 = atan2(-n.x, -n.z);
  d.air = true;
  // he walks to the middle and drags it out behind him
  const p1 = a.pos.clone(),
    o1 = o.position.clone();
  a.pose('castW', 900);
  yield* tween(
    0.3,
    (t) => {
      a.pos.lerpVectors(p1, vec3(0, 0, 0), min(1, t * 1.3));
      o.position.lerpVectors(o1, vec3(sin(g0) * 4.2, 0, cos(g0) * 4.2), t);
      a.face(o.position);
      d.pos.copy(o.position);
      chain(a.at(a.handR), ring3(), { size: 0.42 });
      rubble(o.position, 1, 3, 5);
    },
    smooth,
  );
  a.pos.set(0, 0, 0);
  let k = 0;
  yield* tween(
    2,
    (t, e) => {
      const g = g0 + t * PI * 5,
        r = 4.2 + 2.4 * clamp(t * 2.4),
        y = 2.2 * smooth(clamp(t * 2));
      a.pose('spin', 600);
      a.yawTo = a.yaw = g;
      o.rotation.set(0, 0, 0);
      o.rotateY(g);
      o.rotateX(-0.95 * clamp(t * 2.2));
      o.position.set(sin(g) * r, y, cos(g) * r);
      d.pos.copy(o.position).y += 0.5;
      d.pos.addScaledVector(vec3(sin(g), 0, cos(g)), 0.8);
      d.pose('hang', 300);
      chain(a.at(a.handR), ring3(), { size: 0.42 });
      screen.trauma = max(screen.trauma, 0.2 + t * 0.2);
      if (e > (k + 1) * 0.4) {
        k++;
        sfx.whoosh(1.2);
        hit(a, d, { dmg: 10, pow: 0, quiet: 1, still: true, stop: 0 });
      }
    },
    (t) => t * t * 0.6 + t * 0.4,
  );
  // let go of, upwards
  shots.giant(vec3(0, 2, 0), 5, 0.5);
  a.pose('slamW', 900);
  run(undomain(a));
  const p = o.position.clone();
  yield* tween(0.4, (t) => {
    o.position.lerpVectors(p, vec3(0, 7.4, -1.2), easeOut(t));
    o.rotation.x += 0.09;
    d.pos.copy(o.position);
    chain(a.at(a.handR), ring3(), { size: 0.42 });
  });
  a.pose('slam', 2600);
  const e = vec3(1.6, 0, 1.6),
    q = o.position.clone();
  yield* tween(0.16, (t) => {
    o.position.lerpVectors(q, e, t * t);
    d.pos.copy(o.position);
    chain(a.at(a.handR), ring3(), { size: 0.42 });
  });
  d.air = false;
  d.pos.copy(e);
  o.removeFromParent();
  for (let i = 0; i < 9; i++) {
    const g = i * 0.7;
    chain(vec3(e.x, 1, e.z), vec3(e.x + cos(g) * 4, rand(0.5, 3), e.z + sin(g) * 4), {
      size: 0.34,
      life: 0.8,
    });
  }
  burst(vec3(e.x, 1, e.z), 120, PARTICLE.metal, 13, { size: 0.16, life: 1, grav: -14 });
  ruin(a, d, e, 128, { frame: '#d8d0ff', r: 4.6, deep: 0.8 });
  launch(d, 6, 10, 4);
  yield* wait(1);
}

/** What happens when there is nothing left on him to break. */
export function* broken(a, d) {
  yield* summon(a, 'Nothing Left to Break', { pose: 'crouch', time: 0.7 });
  // four of them, from the four corners, and he is in the middle
  const p = a.pos.clone().setY(0),
    ends = [0.8, 2.36, 3.93, 5.5].map((g) => vec3(p.x + cos(g) * 7, 4.4, p.z + sin(g) * 7)),
    hold = (o) =>
      ends.forEach((e, i) =>
        chain(a.at([a.handR, a.handL, a.b.tor, a.b.pel][i]), e, { size: 0.38, sag: 0.4 * (1 - k), ...o }),
      );
  let k = 0;
  shots.close(a, 0.45, 6.4);
  sfx.heart(1);
  for (let i = 0; i < 3; i++) {
    a.pose('bear', 400);
    yield* tween(0.34, (t) => {
      k = t;
      a.shakeT = 0.05;
      screen.trauma = max(screen.trauma, 0.15 + i * 0.12);
      hold();
      glow(a.chest(), 1.5 + i + t * 2, a.c, 0.5);
    });
    sfx.block();
    burst(a.chest(), 20, PARTICLE.chain, 6, { size: 0.13, life: 0.5 });
    if (i == 2) break;
    a.pose('crouch', 700);
    yield* tween(0.12, (t) => {
      k = 1 - t;
      hold();
    });
  }
  // and then they are not holding anything
  hold({ life: 0.9 });
  a.pose('win', 2600);
  sfx.parry(true);
  sfx.roar();
  impact(0.1, a.K.color, 3);
  ring(a.chest(), 7, a.c, 0.6, false);
  ring(p, 8, a.c, 0.6);
  wave(p, 1, 15);
  rubble(p, 50, 9, 9);
  crater(p.x, p.z, 3, 0.4, 1.2, SCORCH.chain);
  shake(0.8);
  burst(a.chest(), 110, PARTICLE.chain, 14, { size: 0.18, life: 0.8 });
  yield* wait(0.45);
  // both arms are free, and there is chain on both of them
  shots.lock(a, d);
  const whips = (life = 0.16) => {
    for (const h of [a.handR, a.handL]) {
      const q = a.at(h),
        g = rand(6.3);
      chain(q, q.clone().add(vec3(cos(g) * 1.8, rand(-0.8, 1.4), sin(g) * 1.8)), { size: 0.24, life });
    }
  };
  let i = 0;
  for (const s of ['cross', 'sl', 'sl2', 'upper', 'cross', 'sl2', 'sl']) {
    if (i == 3 || i == 5) {
      // from another side, on the end of a chain
      const to = clampToArena(
          d.pos.clone().add(vec3(rand(-1, 1), 0, rand(-1, 1)).normalize().multiplyScalar(2.6)),
        ),
        f = a.pos.clone();
      a.pose('dash', 2000);
      yield* tween(0.1, (t) => {
        a.pos.lerpVectors(f, to, t);
        chain(a.at(a.handR), d.chest(), { size: 0.26 });
      });
      if (i == 5) shots.bullet(a, d, 1.1);
    }
    whips();
    yield* strike(a, d, s, { dmg: 11 + i * 1.6, pow: i % 3 ? 1 : 0, rest: 0.03 });
    whips(0.22);
    sfx.block();
    shake(0.2);
    i++;
  }
  // the last piece is the one across his shoulders
  a.pose('slamW', 700);
  a.face(d.pos);
  shots.under(d, 1.9, 6, a);
  const beam3 = thing(beamGeo, mat);
  const over = (x) => {
    const m = a.at(a.handR).lerp(a.at(a.handL), 0.5);
    beam3.position.copy(m);
    beam3.rotation.set(x, a.yaw, 0);
  };
  yield* tween(0.5, (t) => {
    over(-0.8 * t);
    beam3.scale.setScalar(min(1, t * 3));
    d.pose('open', 200);
    glow(beam3.position, 2 + t * 2, a.c, 0.5);
  });
  a.pose('slam', 3000);
  yield* tween(0.09, (t) => over(-0.8 + 2.3 * t));
  beam3.removeFromParent();
  const e = d.pos.clone().setY(0);
  burst(d.chest(), 60, PARTICLE.dust, 9, { size: 0.24, life: 0.9 });
  ruin(a, d, e, 140, { frame: '#d8d0ff', r: 4, deep: 0.7 });
  launch(d, a.pos.x < d.pos.x ? 9 : -9, 9, 2);
  yield* wait(0.9);
  a.pose('idle', 150);
}

const beamGeo = (() => {
  const v = new Vox();
  v.box(-20, -3, -3, 19, 2, 2, (x, y, z) =>
    (y + (x >> 3) + 12) % 3 ? (hash(x, y, z) > 0.8 ? '#6b4326' : '#8a5a34') : '#6b4326',
  );
  for (const x of [-18, -6, 5, 16]) v.box(x, -4, -4, x + 1, 3, 3, IRONS);
  for (let x = -14; x < 14; x += 4) v.box(x, -1, 3, x + 1, 0, 3, GLOW, 3);
  return v.geo(0.1);
})();

// An anchor, for something that must never leave
const anchorGeo = (() => {
  const v = new Vox();
  v.box(-3, -20, -3, 2, 22, 2, IRONS).box(-12, 14, -2, 11, 18, 1, IRONS);
  for (let g = -1.25; g <= 1.25; g += 0.02)
    for (let r = 22; r < 28; r++) {
      const w = r > 25 && abs(g) < 0.2 ? 4 : 3;
      for (let z = -w; z < w; z++)
        v.set(floor(sin(g) * r), floor(6 - cos(g) * r), z, IRONS(floor(g * 30), r, z));
    }
  // flukes
  for (const s of [-1, 1])
    for (let i = 0; i < 11; i++)
      for (let k = -(11 - i) * 0.6; k < (11 - i) * 0.6; k++)
        v.box(
          s * 23 - s * floor(k * 0.4) - (s > 0 ? 1 : 0),
          floor(-4 + i + k * 0.3),
          -3,
          s * 23 - s * floor(k * 0.4),
          floor(-4 + i + k * 0.3),
          2,
          i > 8 ? GLOW : IRONS,
          i > 8 ? 2.4 : 0,
        );
  for (let g = 0; g < 6.3; g += 0.08)
    v.box(floor(cos(g) * 5), floor(27 + sin(g) * 5), -1, floor(cos(g) * 5), floor(27 + sin(g) * 5), 0, IRONS);
  // what is written on it is a name
  for (let y = -14; y < 12; y += 4) v.box(-1, y, 3, 0, y + 2, 3, GLOW, 3);
  return v.geo(0.13);
})();

/** There was always something at the other end. He has never been strong enough before. */
export function* whatHeldHim(a, d) {
  yield* summon(a, 'What Held Him Here', { pose: 'grab' });
  const h = vec3(0, 0, -1.4),
    o = thing(anchorGeo, mat);
  o.visible = false;
  a.pos.set(-3.6, 0, 1.4);
  d.pos.set(3.2, 0, 1.2);
  a.face(h);
  d.face(h);
  shots.giant(vec3(-0.6, 1, 0), 2.2, 0.18);
  // straight down, for longer than there is floor
  well(h.clone().setY(0.03), 2.2, 6);
  crater(h.x, h.z, 2.4, 0.5, 1.6, SCORCH.chain);
  rubble(h, 30, 6, 8);
  sfx.crumble();
  let up = -7;
  const eye = () => vec3(h.x, up > -3 ? up + 3.6 : -0.6, h.z),
    lip = vec3(h.x - 1.3, 0.35, h.z + 0.5),
    line = () => {
      if (up < -3.4) {
        chain(a.at(a.handR).lerp(a.at(a.handL), 0.5), lip, { size: 0.42 });
        chain(lip, vec3(h.x, -2.5, h.z), { size: 0.42 });
      } else chain(a.at(a.handR).lerp(a.at(a.handL), 0.5), eye(), { size: 0.42 });
    };
  // hand over hand. The floor knows before anybody sees it
  for (let i = 0; i < 5; i++) {
    a.pose(i % 2 ? 'grab' : 'crouch', 500);
    sfx.block();
    const u = up;
    yield* tween(
      0.36 - i * 0.02,
      (t) => {
        up = u + 1.5 * t;
        a.shakeT = 0.04;
        a.pos.x = -3.6 - 0.12 * (i + t);
        screen.trauma = max(screen.trauma, 0.12 + i * 0.08);
        glow(vec3(h.x, 0.3, h.z), 1.5 + i, a.c, 0.5);
        o.visible = up > -6;
        o.position.set(h.x, up, h.z);
        line();
        if (random() < 0.5)
          puff(h.x + rand(-1, 1), 0, h.z + rand(-1, 1), 0, rand(2, 5), 0, 0.9, 0.16, PARTICLE.chain, 0);
      },
      easeOut,
    );
    wave(h, 0.3 + i * 0.14);
    sfx.thud(0.6 + i * 0.15);
    rubble(h, 6 + i * 3, 5, 6);
    hit(a, d, { dmg: 7 + i * 2, pow: 0, react: ['winded', 'kneel'], quiet: 1 });
  }
  // and now all of it
  a.pose('bear', 900);
  sfx.roar();
  sfx.bell(1.4, 55);
  shots.giant(vec3(0, 3, 0), 5, 0.4);
  const u = up;
  yield* tween(0.75, (t) => {
    up = u + (6.6 - u) * easeOut(t);
    o.position.set(h.x, up, h.z);
    o.rotation.y = t * 2.4;
    line();
    rubble(vec3(h.x, 0.2, h.z), 1, 5, 9);
    d.pose('open', 200);
    d.face(h);
  });
  shake(0.7);
  // round once, because it is that heavy
  const g0 = atan2(h.x - a.pos.x, h.z - a.pos.z);
  let struck = false;
  sfx.whoosh(1.6);
  yield* tween(
    0.95,
    (t) => {
      const g = g0 + t * PI * 2 + t * 0.4,
        r = 5 + sin(t * PI) * 1.6;
      a.yawTo = a.yaw = g;
      a.pose('spin', 500);
      o.position.set(a.pos.x + sin(g) * r, lerp(6.6, 2.6, sin(t * PI)), a.pos.z + cos(g) * r);
      o.rotation.set(0, g + (PI / 2) * (1 - 0.6 * sin(t * PI)), 1.1 * sin(t * PI));
      chain(a.at(a.handR), o.position.clone().add(vec3(0, 2.6, 0)), { size: 0.42 });
      const near = atan2(d.pos.x - a.pos.x, d.pos.z - a.pos.z),
        off = atan2(sin(g - near), cos(g - near));
      if (!struck && t > 0.3 && abs(off) < 0.3) {
        struck = true;
        shake(0.6);
        hit(a, d, { dmg: 42, pow: 2, vel: [3, 7] });
      }
    },
    smooth,
  );
  if (!struck) hit(a, d, { dmg: 42, pow: 2, vel: [3, 7] });
  // then where it has always wanted to go
  shots.under(d, 5, 7);
  a.pose('slamW', 800);
  const p = o.position.clone();
  yield* tween(0.45, (t) => {
    o.position.lerpVectors(p, vec3(d.pos.x, 9.4, d.pos.z), smooth(t));
    o.rotation.set(0, o.rotation.y * (1 - t), 0);
    chain(a.at(a.handR), o.position.clone().add(vec3(0, 3.4, 0)), { size: 0.42 });
  });
  a.pose('slam', 2600);
  d.free = d.air = false;
  const e = d.pos.clone().setY(0),
    y = d.pos.y;
  yield* tween(0.17, (t) => {
    o.position.set(e.x, 9.4 - 6.6 * t * t, e.z);
    d.pos.set(e.x, min(y, max(0, 5 * (1 - t))), e.z);
    chain(a.at(a.handR), o.position.clone().add(vec3(0, 3.4, 0)), { size: 0.42 });
  });
  d.pos.copy(e);
  ruin(a, d, e, 178, { frame: '#d8d0ff', r: 5, deep: 1 });
  sfx.bell(1.6, 49);
  launch(d, 6, 9, 5);
  // it stays where it is. It is good at that
  yield* tween(0.7, () =>
    chain(a.at(a.handR), o.position.clone().add(vec3(0, 3.4, 0)), { size: 0.42, sag: 0.8 }),
  );
  yield* tween(0.5, (t) => (o.position.y = 2.8 - 7 * t * t));
  o.removeFromParent();
  yield* wait(0.2);
}
