import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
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
import { sim, tween, wait } from '../../core/sim.js';
import { clampToArena, direction, hit, slash } from '../../fight/combat.js';
import { launch, ruin, summon } from '../../fight/finale.js';
import { pose } from '../../fight/poseFormat.js';
import { thing } from '../../fight/projectiles.js';
import { ring } from '../../fx/decals.js';
import { glow } from '../../fx/halos.js';
import { many } from '../../fx/many.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { camera } from '../../render/renderer.js';
import { impact, shake } from '../../render/screen.js';
import { uniforms } from '../../render/uniforms.js';
import { Vox, voxMat } from '../../render/voxels.js';
import { hat } from './body.js';
import { crows, fly, land, mate, sit, wheel } from './birds.js';
// What thirty years on a post teach somebody about waiting.

const fieldMat = voxMat(0.08, { rough: 0.9, rim: '#8a5a20' });
const stalkGeo = (() => {
  const v = new Vox();
  for (let y = 0; y < 36; y++) v.set(0, y, 0, y % 6 ? '#8f8a3a' : '#6f6a28');
  // leaves that bend over under their own weight
  for (const [y0, dx, dz] of [
    [7, 1, 0],
    [12, 0, 1],
    [16, -1, 0],
    [21, 0, -1],
    [26, 1, 0],
  ])
    for (let k = 1; k < 7; k++)
      v.set(dx * k, y0 + (k < 4 ? k : 6 - k), dz * k, k > 4 ? '#b89a3c' : '#9c9640');
  for (let y = 17; y < 24; y++)
    v.box(-2, y, 0, -1, y, 1, y > 22 ? '#7a3a1c' : y % 2 ? '#ffc850' : '#e8a830', 0.35);
  for (const [x, z] of [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ])
    v.box(x, 34, z, x, 38 - Math.abs(x + z) * 2, z, '#c8a050');
  return v.geo(0.08);
})();
const corn = many(stalkGeo, fieldMat, 430);
const hatMat = voxMat(0.056, { rough: 0.9 });
const hatGeo = hat(new Vox()).geo(0.056);
export const newHat = () => thing(hatGeo, hatMat);
export const dismiss = () => [corn, crows].forEach((m) => m.hide());

/** Corn has grown over all of it, higher than a head, and there is something in it. */
export function* afterDark(a, d) {
  yield* summon(a, 'The Field After Dark', { pose: 'open', step: (t) => (uniforms.uDark.value = t * 0.45) });
  const c = clampToArena(d.pos.clone().setY(0), 4),
    F = [...Array(430)].map((_, i) => {
      const g = i * 2.39996,
        r = 1.7 + 0.5 * Math.sqrt(i);
      return {
        x: cos(g) * r + rand(-0.2, 0.2),
        z: sin(g) * r + rand(-0.2, 0.2),
        s: rand(0.8, 1.12),
        g: rand(6.3),
        f: rand(6.3),
        h: 1,
      };
    }),
    p = vec3();
  let grown = 0,
    t0 = 0,
    // where something is moving, and how much
    who = null;
  const field = () => {
    t0 += sim.dt;
    const e = camera.position,
      vx = d.pos.x - e.x,
      vz = d.pos.z - e.z,
      L = hypot(vx, vz) || 1;
    F.forEach((q, i) => {
      const k = min(1, max(0, grown * 2.4 - hypot(q.x, q.z) * 0.11)),
        by = who ? hypot(q.x - who.x, q.z - who.z) : 9,
        me = hypot(q.x - d.pos.x, q.z - d.pos.z),
        bend = max(0, 1 - by / 1.7) * 0.75 + max(0, 1 - me / 1) * 0.5,
        w = who && by < 1.7 ? atan2(q.x - who.x, q.z - who.z) : q.g;
      p.set(q.x, 0, q.z);
      // nobody should have to look through the first row
      const along = ((q.x - e.x) * vx + (q.z - e.z) * vz) / L,
        off = Math.abs((q.x - e.x) * vz - (q.z - e.z) * vx) / L,
        clear =
          along > -1 && along < L - 0.6
            ? 1 - smooth(min(1, max(0, off / (0.9 + (along / L) * 1.1) - 0.5)))
            : 0,
        y = easeOut(k) * q.h * (1 - clear * 0.8);
      corn.put(
        i,
        p,
        bend + sin(t0 * 1.6 + q.x * 0.5 + q.f * 0.3) * 0.07,
        w,
        0,
        q.s * (k > 0 ? 1 : 0),
        q.s * y,
        q.s * (k > 0 ? 1 : 0),
      );
    });
    corn.count = F.length;
  };
  shots.giant(c, 1.8, 0.4);
  sfx.rustle(1);
  d.pose('guard', 300);
  yield* tween(1, (t) => {
    grown = t;
    d.pos.lerp(c, 0.04);
    field();
  });
  // he takes one step back, and that is the last anybody sees of him
  a.pose('winded', 300);
  yield* tween(0.22, field);
  a.vis(false);
  who = a.pos.clone();
  shots.alone(d);
  sfx.rustle(1);
  sfx.heart(1);
  const eyes = () => {
    for (const s of [-1, 1]) {
      const n = direction(who, d.pos);
      glow(vec3(who.x - n.z * s * 0.13, 1.75, who.z + n.x * s * 0.13), 0.5, 'crow', 1);
    }
  };
  let g = atan2(who.x - c.x, who.z - c.z);
  for (let i = 0; i < 3; i++) {
    // round them, closer than the last time
    const from = g,
      to = g + (i % 2 ? -1 : 1) * rand(2, 3.4),
      R = 3.3 - i * 0.45,
      r0 = hypot(who.x - c.x, who.z - c.z);
    d.pose(['guard', 'crouch', 'brace'][i], 300);
    sfx.rustle(0.8);
    yield* tween(0.62 - i * 0.1, (t) => {
      g = from + (to - from) * smooth(t);
      const r = r0 + (R - r0) * t;
      who.set(c.x + sin(g) * r, 0, c.z + cos(g) * r);
      // they turn to every sound, a moment too late
      d.face(vec3(c.x + sin(g - (to - from) * 0.35), 0, c.z + cos(g - (to - from) * 0.35)));
      field();
      if (t > 0.6) eyes();
      if (random() < 0.4)
        puff(who.x, rand(1, 2.6), who.z, rand(-1, 1), 1, rand(-1, 1), 0.8, 0.09, PARTICLE.crow, -2);
    });
    yield* tween(0.12, () => {
      field();
      eyes();
    });
    // out, and through, and in again on the other side
    const n = direction(who, c),
      s = who.clone(),
      e = c.clone().addScaledVector(n, 3);
    a.vis(true).pose('slW').snap();
    a.pose('sl', 3400);
    let struck = false;
    sfx.whoosh(1);
    yield* tween(0.17, (t) => {
      who.lerpVectors(s, e, t);
      a.pos.copy(who);
      a.yaw = a.yawTo = atan2(n.x, n.z);
      field();
      if (t > 0.4 && !struck) {
        struck = true;
        slash(a, [0.2, 0], 2.6, d.chest());
        sfx.slice();
        hit(a, d, { dmg: 25 + i * 3, pow: 1, react: ['open', 'gut', 'hit2'] });
        d.pos.copy(c);
      }
    });
    a.vis(false);
    g = atan2(who.x - c.x, who.z - c.z);
  }
  // nothing moves
  shots.under(d, 2.2, 3.4);
  who = null;
  d.pose('winded', 200);
  yield* tween(0.6, (t) => {
    field();
    uniforms.uDark.value = 0.45 + t * 0.35;
  });
  sfx.tick(2);
  // harvest
  const back = c.clone().addScaledVector(direction(c, vec3(0, 0, 9)), -1.9);
  a.pos.copy(back);
  a.face(c);
  a.yaw = a.yawTo;
  a.vis(true).pose('slW').snap();
  shots.giant(c, 1.8, 0.3);
  yield* tween(0.3, (t) => {
    field();
    a.pos.y = 0;
    for (const s of [0, 1]) glow(a.at(a.b.hd).add(vec3(s * 0.2 - 0.1, 0.25, 0)), 0.7 + t, 'crow', 1);
  });
  a.pose('spin', 2600);
  impact(0.1, a.K.color, 4);
  sfx.slice();
  uniforms.uDark.value = 0;
  ring(c.clone().setY(0.8), 13, 'crow', 0.5);
  F.forEach((q) => (q.r = hypot(q.x - a.pos.x, q.z - a.pos.z)));
  yield* tween(0.34, (t) => {
    a.spin = t * PI * 2;
    F.forEach((q) => {
      if (q.h == 1 && q.r < t * 15) {
        q.h = rand(0.12, 0.2);
        if (random() < 0.45) burst(vec3(q.x, 1.3, q.z), 3, PARTICLE.crow, 4, { size: 0.16, life: 1 });
      }
    });
    field();
  });
  a.spin = 0;
  a.face(d.pos);
  a.pose('sl', 2000);
  ruin(a, d, c, 172, { frame: a.K.color, size: 3 });
  launch(d, (c.x - a.pos.x) * 4, 9, (c.z - a.pos.z) * 4);
  shots.fall(a, d);
  yield* tween(0.7, field);
  yield* tween(
    0.35,
    (t) => {
      F.forEach((q) => (q.s *= 1 - t * 0.12));
      field();
    },
    easeIn,
  );
  corn.hide();
}

const postGeo = (() => {
  const v = new Vox();
  const wood = (x, y, z) => (hash(x, y, z) > 0.7 ? '#5c4430' : '#4a3626');
  v.box(-1, 0, -1, 0, 46, 0, wood).box(-14, 35, -1, 13, 36, 0, wood);
  for (const x of [-12, 10]) v.box(x, 34, -2, x + 1, 37, 1, '#a87e30');
  v.box(-2, 34, -2, 1, 37, 1, '#a87e30').box(-2, 14, -2, 1, 16, 1, '#a87e30');
  for (let i = 0; i < 30; i++) {
    const g = i * 2.4;
    v.box(
      floor(cos(g) * (2 + (i % 3))),
      0,
      floor(sin(g) * (2 + (i % 3))),
      floor(cos(g) * (2 + (i % 3))),
      2 + (i % 4),
      floor(sin(g) * (2 + (i % 3))),
      '#c8a050',
    );
  }
  return v.geo(0.08);
})();
/** Arms out, feet together, head down. It is a job. */
const CROSS = pose([0, 0, 0], [22, 0, 10], [0, 0, 90], -2, [0, 0, 90], -2, [2, 2], 4, [-2, 2], 6);

/** Somebody has to do it, and he has done it long enough. */
export function* yourTurn(a, d) {
  yield* summon(a, 'Your Turn on the Post', { pose: 'win' });
  const c = clampToArena(d.pos.clone().setY(0), 5),
    n = direction(a.pos, c),
    o = thing(postGeo, fieldMat),
    H = newHat(),
    front = atan2(-n.x, -n.z);
  o.rotation.y = front;
  o.position.copy(c).setY(-3.9);
  shots.giant(c, 2.2, 0.35);
  sfx.crumble();
  d.pose('guard', 500);
  const p0 = d.pos.clone();
  // it comes up right behind them
  yield* tween(
    0.42,
    (t) => {
      o.position.y = -3.9 * (1 - t);
      d.pos.lerpVectors(p0, c, t);
      shake(0.04);
    },
    easeOut,
  );
  sfx.thud(1);
  hit(a, d, { dmg: 26, pow: 1, react: ['open'] });
  d.air = true;
  const hang = () => {
    if (d.poseName != 'x') {
      d.poseName = 'x';
      d.tgt = CROSS;
      d.k = 420;
    }
    d.pos.copy(c).y = 2.86 - 0.79 * d.tall;
    d.pos.addScaledVector(n, -0.24);
    d.yawTo = front;
  };
  yield* tween(0.35, hang);
  // two turns of rope
  for (const s of [d.handL, d.handR]) {
    sfx.tick(1.6);
    burst(d.at(s), 10, PARTICLE.crow, 3, { size: 0.1, life: 0.6 });
    hit(a, d, { dmg: 9, pow: 0, quiet: 1, still: true });
    yield* tween(0.15, hang);
  }
  // and, because he is not a monster, the hat
  a.pose('jab', 500);
  const from = a.at(a.b.hd).add(vec3(0, 0.4, 0));
  sfx.whoosh(0.4);
  const wear = (t = 1) => {
    const h = d.at(d.b.hd).add(vec3(0, 0.34 * d.K.scale * 18.5 * 0.9, 0));
    H.position.lerpVectors(from, h, t);
    H.position.y += sin(t * PI) * 1.2;
    H.rotation.set(0.1, t * 7, 0.12);
  };
  yield* tween(0.42, (t) => {
    hang();
    wear(t);
  });
  sfx.thud(0.3);
  // he goes for a walk
  a.face(a.pos.clone().addScaledVector(n, -3));
  shots.close(d, 0.45, 4.8);
  uniforms.uDark.value = 0.2;
  // one. Two. A few more
  const seats = [...Array(9)].map((_, i) => {
      const s = i < 4 ? i - 4.6 : i < 8 ? i - 2.4 : 0,
        side = s * 0.24;
      return i == 8
        ? c.clone().addScaledVector(n, 0).setY(3.75)
        : vec3(c.x + cos(front) * side, 2.98, c.z - sin(front) * side);
    }),
    order = [3, 5, 0, 7, 1, 6, 2, 4, 8],
    start = seats.map((s, i) => {
      const g = i * 2.1;
      return vec3(s.x + sin(g) * 9, 8 + (i % 3), s.z + cos(g) * 9);
    }),
    p = vec3();
  start.forEach((s, i) => land(i, s));
  let calls = 0;
  yield* tween(1.7, (t) => {
    hang();
    wear();
    order.forEach((k, i) => {
      const u = min(1, max(0, (t * 1.25 - i * 0.09) * 4));
      if (u >= 1) sit(i, seats[k], front + sin(i * 9) * 0.6, 1.15);
      else fly(i, p.lerpVectors(start[i], seats[k], smooth(u)), 1.15);
      if (u >= 1 && calls == i) {
        calls++;
        sfx.tick(0.6);
        hit(a, d, { dmg: 3, pow: 0, quiet: 1, still: true, stop: 0 });
      }
    });
    crows.count = order.length;
  });
  // all of them look at the same thing
  sfx.heart(1);
  uniforms.uDark.value = 0.5;
  yield* tween(0.45, () => {
    hang();
    wear();
    order.forEach((k, i) =>
      sit(i, seats[k], atan2(c.x - seats[k].x + n.x * -0.5, c.z - seats[k].z + n.z * -0.5), 1.15),
    );
  });
  shots.giant(c, 2.6, 0.4);
  a.face(c);
  a.pose('up1', 700);
  sfx.roar();
  uniforms.uDark.value = 0.15;
  let hits = 0;
  const from2 = [...Array(170)].map((_, i) => {
    const m = mate(i);
    return vec3(c.x + sin(m.g) * 15, 3 + m.y * 9, c.z + cos(m.g) * 15);
  });
  from2.forEach((s, i) => land(i, s));
  yield* tween(1.35, (t) => {
    hang();
    from2.forEach((s, i) => {
      const m = mate(i),
        k = smooth(min(1, t * 2.2 - m.r * 0.5 + 0.1)),
        G = m.g + sim.time * (5 + m.r * 4),
        R = 0.5 + m.r * 1.1;
      p.set(c.x + sin(G) * R, 0.8 + m.y * 3.1 + sin(sim.time * 9 + m.f) * 0.3, c.z + cos(G) * R);
      p.lerp(s, 1 - max(0, k));
      fly(i, p, 1.1);
    });
    crows.count = from2.length;
    if (t > 0.35 && t * 14 > hits + 5) {
      hits++;
      hit(a, d, { dmg: 9.5, pow: 0, still: true, stop: 0.015, quiet: hits % 2 });
      burst(c.clone().setY(rand(1, 3)), 10, PARTICLE.crow, 6, { size: 0.12, life: 0.6 });
    }
  });
  o.removeFromParent();
  H.removeFromParent();
  d.pos.copy(c);
  a.pose('slam', 2400);
  ruin(a, d, c, 132, { frame: a.K.color, size: 3 });
  launch(d, n.x * 4, 9, n.z * 4);
  shots.fall(a, d);
  sfx.rustle(1.4);
  yield* tween(0.9, (t) => {
    from2.forEach((s, i) => {
      const m = mate(i),
        R = 1 + t * 16 * (0.5 + m.r);
      fly(i, p.set(c.x + sin(m.g + t) * R, 1 + m.y * 3 + t * t * 12, c.z + cos(m.g + t) * R), 1.1);
    });
  });
  crows.hide();
}

/** They used to be afraid of him from the other side of the fence. Up close it is worse. */
export function* tallerAtNight(a, d) {
  yield* summon(a, 'Taller at Night', {
    pose: 'open',
    step: (t) => {
      uniforms.uDark.value = t * 0.3;
      wheel(floor(70 * t), a.chest(), 1.6, 1.5, sim.time, 1);
    },
  });
  // he goes to pieces, and every piece has wings
  const c = vec3(),
    old = d.pos.clone(),
    q = vec3();
  a.shed(120, PARTICLE.crow, 4, 2, 1.1, 1.3);
  a.vis(false);
  sfx.whoosh(1.2);
  shots.giant(vec3(), 6.2, 0.1);
  d.pose('guard', 300);
  d.face(vec3(0, 0, -9));
  const big = 6.4,
    O = vec3(0, 0, -15);
  let k = 0;
  const flock = (r = 5) => {
    q.set(a.pos.x, a.pos.y + 2.1 * big, a.pos.z);
    wheel(150, q, r, 2.4, sim.time * 0.5, 3.2);
    // the lantern goes with him
    glow(a.at(a.b.hd), 7 * k, 'crow', 0.5);
  };
  yield* tween(0.5, (t) => {
    d.pos.lerpVectors(old, c, t);
    q.set(0, 1 + t * 9, -t * 14);
    wheel(150, q, 1.5 + t * 7, 3 + t * 5, sim.time, 1 + t * 2);
  });
  // behind the gate something stands up that was never that tall
  a.root.scale.setScalar(big);
  a.air = true;
  a.pos.copy(O).setY(-15);
  a.face(vec3(0, 0, 20));
  a.yaw = a.yawTo;
  a.vis(true).pose('idle').snap();
  sfx.drone();
  yield* tween(
    1.05,
    (t) => {
      k = t;
      a.pos.y = -15 + 11.5 * t;
      flock(8 - t * 3);
      shake(0.03 + 0.05 * t);
      uniforms.uDark.value = 0.3 + t * 0.15;
    },
    smooth,
  );
  sfx.roar();
  d.pose('open', 260);
  yield* tween(0.3, () => flock());
  // he mows. They happen to be in the grass
  for (let i = 0; i < 3; i++) {
    const s = i % 2 ? -1 : 1;
    a.pose(i % 2 ? 'sl2W' : 'slW', 260);
    d.pose('guard', 500);
    sfx.whoosh(0.8);
    yield* tween(0.36, () => flock());
    a.pose(i % 2 ? 'sl2' : 'sl', 1500);
    sfx.whoosh(1.6);
    let struck = false;
    const p = d.pos.clone(),
      to = vec3(s * 1.7, 0, i * 0.5);
    yield* tween(0.34, (t) => {
      flock();
      // the edge comes through the whole arena at once
      const x = s * (-11 + 22 * t);
      for (let j = 0; j < 7; j++) {
        const z = -9 + j * 2.7 + sin(t * PI) * 2;
        if (hypot(x, z) > 11) continue;
        puff(x, rand(0.3, 1.5), z, s * 9, 1.5, 0, 0.5, 0.3, PARTICLE.crow, 0);
        if (j % 2) puff(x, 0.2, z, s * 5, 3, 0, 0.8, 0.3, PARTICLE.dust, 0);
      }
      if (t > 0.45 && !struck) {
        struck = true;
        hit(a, d, { dmg: 30, pow: 2, react: ['fly', 'open', 'hitUp'], stop: 0.08 });
        slash(a, [s > 0 ? 0.1 : PI - 0.1, 0], 5, d.chest());
        ring(vec3(p.x, 0.1, p.z), 4, 'crow', 0.4);
        shake(0.6);
      }
      if (struck) {
        const u = min(1, (t - 0.45) / 0.55);
        d.pos.lerpVectors(p, to, u).y = sin(u * PI) * 2.2;
        d.flip = -s * u * PI * 2;
      }
    });
    d.flip = d.pos.y = 0;
    d.pose('kneel', 300);
    yield* tween(0.14, () => flock());
  }
  // he bends down to have a look at them
  a.pose('crouch', 130);
  d.face(vec3(0, 0, -12));
  d.pose('guard', 200);
  shots.giant(vec3(0, 0, -2), 3.8, -0.2);
  const y = a.pos.y;
  yield* tween(0.6, (t) => {
    a.pos.z = O.z + t * 1.2;
    a.pos.y = y - t * 1.5;
    flock();
    d.pos.x += rand(-0.02, 0.02);
  });
  // and all of it is only birds
  sfx.whoosh(1.3);
  a.vis(false);
  a.root.scale.setScalar(1);
  uniforms.uDark.value = 0.45;
  const h = d.pos.clone();
  yield* tween(0.5, (t) => {
    q.set(h.x * t, 11 * (1 - t) + 1.5, -14 * (1 - t) + h.z * t);
    wheel(150, q, 6 * (1 - t) + 1.4, 3, sim.time, 3.2 - 2.2 * t);
  });
  // he has been standing behind them the whole time. He is not tall at all
  const n = vec3(0, 0, -1);
  a.air = false;
  a.pos.copy(clampToArena(h.clone().addScaledVector(n, -1.5))).setY(0);
  a.face(h);
  a.yaw = a.yawTo;
  a.vis(true).pose('slW').snap();
  shots.lock(a, d);
  yield* tween(0.34, () => wheel(60, vec3(h.x, 2.6, h.z), 3, 1.4, sim.time, 1));
  crows.hide();
  d.face(a.pos);
  d.pose('open', 1200);
  yield* wait(0.12);
  a.pose('sl', 3400);
  uniforms.uDark.value = 0;
  slash(a, [PI - 0.6, 0], 3, d.chest());
  ruin(a, d, h, 138, { frame: a.K.color, size: 3.2, r: 4 });
  burst(h.setY(1), 90, PARTICLE.crow, 13, { size: 0.18, life: 1.2 });
  launch(d, n.x * 7, 9, n.z * 7);
  shots.fall(a, d);
  yield* wait(0.8);
}
