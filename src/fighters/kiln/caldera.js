import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
  cos,
  easeIn,
  easeOut,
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
import { sim, tween, wait } from '../../core/sim.js';
import { clampToArena, dash, direction, hit } from '../../fight/combat.js';
import { launch, ruin, summon } from '../../fight/finale.js';
import { blast } from '../../fx/blast.js';
import { rubble } from '../../fx/debris.js';
import { beam, beams } from '../../fx/decals.js';
import { SCORCH } from '../../fx/elements.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, puff } from '../../fx/particles.js';
import { lamp } from '../../render/lights.js';
import { flash, impact, screen, shake } from '../../render/screen.js';
import { call } from '../../ui/hud.js';
import { crater, floorUniforms } from '../../world/floor.js';
// The arena swells into a volcano with someone standing on it
export function* caldera(a, d) {
  yield* summon(a, 'Caldera', {
    pose: 'kneel',
    time: 1.1,
    step(t) {
      crater(a.pos.x + rand(-2, 2) * t, a.pos.z + rand(-2, 2) * t, 0.8, 0.02, 1.5, SCORCH.fire);
      screen.trauma = max(screen.trauma, 0.15 + t * 0.2);
    },
  });
  a.pose('slam', 1500);
  sfx.boom(1);
  const c = clampToArena(d.pos.clone(), 5),
    n = direction(a.pos, c);
  if (a.pos.distanceTo(c) < 6) a.pos.copy(clampToArena(c.clone().addScaledVector(n, -7), 10));
  shots.giant(c, 3.2);
  const pull = floorUniforms.uPull.value;
  d.pos.copy(c);
  d.pose('open', 200);
  d.air = true;
  let k = 0;
  sfx.drone();
  yield* tween(1.7, (t, e) => {
    const w = 2.6 * smooth(t) + sin(e * 30) * 0.06;
    pull.set(c.x, c.z, 2.7, w);
    d.pos.y = w * 1.25;
    d.pose(sin(e * 5) > 0 ? 'open' : 'winded', 200);
    for (let i = 0; i < 3; i++) {
      const g = rand(PI * 2),
        r = rand(0.4, 3.4);
      crater(c.x + cos(g) * r, c.z + sin(g) * r, 0.6, 0, 1.6, SCORCH.fire);
      puff(
        c.x + cos(g) * r,
        w * 0.6,
        c.z + sin(g) * r,
        0,
        rand(1, 4),
        0,
        1,
        0.28,
        random() < 0.5 ? PARTICLE.fire : PARTICLE.dust,
        1,
      );
    }
    if (random() < 0.3) rubble(c.clone().add(vec3(rand(-2, 2), 0, rand(-2, 2))), 3, 3, 8);
    screen.trauma = max(screen.trauma, 0.2 + t * 0.25);
    if (e > 0.5 + k * 0.4 && k < 3) {
      k++;
      hit(a, d, { dmg: 13, pow: 1 });
    }
  });
  // it goes off
  impact(0.08, a.K.color);
  sfx.boom(1.5);
  shake(1);
  flash('fire', 1);
  blast(c.clone().setY(2.6), 'fire', 2.4);
  hit(a, d, { dmg: 36, pow: 2 });
  const b = beams[4],
    bombs = [...Array(12)].map(() => ({
      g: rand(PI * 2),
      r: rand(4, 10),
      h: rand(5, 10),
      t: rand(0.4),
      s: rand(0.8, 1.4),
    }));
  shots.giant(c, 5.5, -0.5);
  const a0 = a.pos.clone();
  yield* tween(1.7, (t, e) => {
    const w = 2.6 - t * 0.7;
    pull.w = w + sin(e * 50) * 0.08;
    beam(b, vec3(c.x, 1, c.z), vec3(c.x, 26, c.z), (0.95 + sin(e * 40) * 0.12) * (1 - t * 0.4), 'fire');
    glow(vec3(c.x, 3.6, c.z), 7, 'fire', 0.9);
    lamp(vec3(c.x, 5, c.z), 'fire', 260, 0.08);
    d.pos.y = lerp(3.2, 9.5, easeOut(t));
    d.yawTo += 0.3;
    d.pose('fly');
    for (let i = 0; i < 16; i++)
      puff(
        c.x + rand(-0.8, 0.8),
        w * 1.2,
        c.z + rand(-0.8, 0.8),
        rand(-3, 3),
        rand(9, 22),
        rand(-3, 3),
        rand(0.7, 1.4),
        rand(0.2, 0.5),
        PARTICLE.fire,
        -9,
        0.6,
      );
    for (const q of bombs) {
      const u = (e - q.t) / 1.15;
      if (u < 0 || q.done) continue;
      const x = c.x + cos(q.g) * q.r * u,
        z = c.z + sin(q.g) * q.r * u,
        y = 3 * (1 - u) + sin(min(1, u) * PI) * q.h;
      for (let i = 0; i < 3; i++)
        puff(x, y, z, rand(-0.6, 0.6), rand(1), rand(-0.6, 0.6), 0.5, 0.4 * q.s, PARTICLE.fire, 1);
      glow(vec3(x, y, z), 1.6, 'fire', 0.8);
      if (u >= 1) {
        q.done = 1;
        if (hypot(x, z) < 11.5) {
          blast(vec3(x, 0.2, z), 'fire', 0.7);
          crater(x, z, 1.3, 0.25, 1.7, SCORCH.fire);
        }
        sfx.boom(0.4);
      }
    }
    if (t > 0.72) {
      const u = smooth((t - 0.72) / 0.28);
      a.air = true;
      a.pose('slamW', 500);
      a.pos.lerpVectors(a0, vec3(c.x, 11.4, c.z), u);
      a.shed(5, PARTICLE.fire, 1, -2, 0.6, 1.4);
    }
    screen.trauma = max(screen.trauma, 0.4);
  });
  b.visible = false;
  // and he puts the lid back on
  sim.slowTo = 0.25;
  a.pos.set(d.pos.x + 0.4, d.pos.y + 1.7, d.pos.z + 0.3);
  shots.close(a, 0.6, 4);
  yield* wait(0.13);
  sim.slowTo = 1;
  a.pose('slam', 2600);
  impact(0.06, a.K.color);
  shots.giant(c, 3, 0.6);
  const y0 = d.pos.y;
  yield* tween(
    0.24,
    (t) => {
      d.pos.set(c.x, y0 * (1 - t), c.z);
      a.pos.set(c.x, y0 * (1 - t) + 1.4, c.z);
      a.shed(9, PARTICLE.fire, 1, 5, 0.6, 1.6);
      pull.w = 1.9 * (1 - t);
    },
    easeIn,
  );
  pull.w = 0;
  a.pos.y = 0;
  a.air = false;
  ruin(a, d, c, 182, { frame: '#ffe0a8', flash: 0.6, r: 4.2, deep: 0.7 });
  launch(d, n.x * 7, 10, n.z * 7);
  sim.slowTo = 0.4;
  yield* wait(0.25);
  sim.slowTo = 1;
  yield* wait(0.5);
  a.pose('idle', 150);
}

/** One long breath in, a longer one out. */
export function* bellows(a, d) {
  call('Bellows', a);
  if (a.pos.distanceTo(d.pos) < 4.2)
    yield* dash(a, clampToArena(d.pos.clone().addScaledVector(direction(d.pos, a.pos), 5)), { look: d.pos });
  a.face(d.pos);
  a.pose('hitUp', 160);
  yield* tween(0.55, (t) => {
    const m = a.at(a.b.hd);
    for (let i = 0; i < 5; i++) {
      const q = m.clone().add(vec3(rand(-2, 2), rand(-1, 2), rand(-2, 2)));
      puff(
        q.x,
        q.y,
        q.z,
        (m.x - q.x) * 4,
        (m.y - q.y) * 4,
        (m.z - q.z) * 4,
        0.24,
        0.12,
        PARTICLE.ember,
        0,
        0,
      );
    }
    glow(a.chest(), 1 + t * 3, 'fire', 0.7);
  });
  a.pose('brace', 900);
  d.pose('guard', 500);
  shots.lock(a, d);
  sfx.beam(1.3);
  let n = 0;
  yield* tween(1.3, (t, e) => {
    const m = a.at(a.b.hd).addScaledVector(a.fwd(), 0.5);
    m.y += 0.25;
    const v = d.chest().sub(m),
      l = v.length();
    v.normalize();
    // it pushes back
    a.pos.x -= v.x * 0.5 * sim.dt;
    a.pos.z -= v.z * 0.5 * sim.dt;
    a.shakeT = 0.04;
    for (let i = 0; i < 26; i++) {
      const s = rand(13, 19),
        w = 2.6;
      puff(
        m.x,
        m.y,
        m.z,
        v.x * s + rand(-w, w),
        v.y * s + rand(-w, w * 1.2),
        v.z * s + rand(-w, w),
        rand(0.3, 0.62),
        rand(0.16, 0.42),
        PARTICLE.fire,
        3,
        1.1,
      );
    }
    glow(m, 2, 'fire', 0.8);
    const q = m.clone().addScaledVector(v, l * rand(0.4, 1));
    lamp(q, 'fire', 130, 0.1);
    crater(q.x, q.z, rand(0.6, 1.3), 0.02, 1.6, SCORCH.fire);
    d.pos.addScaledVector(direction(a.pos, d.pos), 0.012);
    screen.trauma = max(screen.trauma, 0.26);
    if (e > 0.18 + n * 0.22 && n < 5) {
      n++;
      hit(a, d, { dmg: 11, pow: 0, quiet: n % 2 });
    }
  });
  blast(d.chest(), 'fire', 1.5);
  impact(0.06, a.K.color);
  sfx.boom(1);
  hit(a, d, { dmg: 56, pow: 3, fin: 1, vel: [12, 8] });
  yield* wait(0.45);
}
