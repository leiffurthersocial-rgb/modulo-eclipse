import { sfx } from '../../audio/sfx.js';
import { sound } from '../../audio/synth.js';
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
import { run, sim, tween, wait } from '../../core/sim.js';
import { heal, hit } from '../../fight/combat.js';
import { descend, domain, launch, ruin, summon, undomain } from '../../fight/finale.js';
import { orbGeo, projectileMaterial, thing } from '../../fight/projectiles.js';
import { show } from './kit.js';
import { rubble } from '../../fx/debris.js';
import { beam, beams, ring } from '../../fx/decals.js';
import { throwOf } from '../../fx/dice.js';
import { glow } from '../../fx/halos.js';
import { bolt, thread } from '../../fx/lightning.js';
import { PARTICLE, burst } from '../../fx/particles.js';
import { screen, shake } from '../../render/screen.js';
import { uniforms } from '../../render/uniforms.js';
import { Vox, voxMat } from '../../render/voxels.js';
import { tag } from '../../ui/hud.js';
// The three great ones. Each is a different game, and each has more than one ending.
const GREEN = '#4dffa0',
  FELT = (x, y, z) => (hash(x, y, z) > 0.8 ? '#12402b' : '#0e3322'),
  DARK = (x, y, z) => (hash(x, y, z) > 0.8 ? '#1c2a24' : '#121c18');

export const coinGeo = (() => {
  const v = new Vox();
  for (let x = -6; x < 6; x++)
    for (let y = -6; y < 6; y++) {
      const r = hypot(x + 0.5, y + 0.5);
      if (r > 6) continue;
      const rim = r > 4.8,
        mark = abs(x + 0.5) < 1.2 && abs(y + 0.5) < 3.2;
      v.box(x, y, -1, x, y, 0, rim ? '#ffd880' : mark ? GREEN : '#b8882e', rim ? 0.8 : mark ? 2 : 0.15);
    }
  return v.geo(0.07);
})();
export const coinMat = voxMat(0.07, { rough: 0.25, metal: 0.5, rim: '#ffd880' });

const coins = [];
/** A coin that falls, rings once, and is gone. */
export function coin(p, up = 0) {
  if (coins.length > 26) return;
  const o = thing(coinGeo, coinMat),
    v = vec3(rand(-3, 3), up * rand(0.6, 1.3), rand(-3, 3));
  o.scale.setScalar(rand(0.3, 0.5));
  o.position.copy(p);
  coins.push(o);
  run(
    (function* () {
      let t = 0,
        rung = false;
      while (t < 2 && o.parent) {
        const dt = yield;
        t += dt;
        v.y -= 16 * dt;
        o.position.addScaledVector(v, dt);
        o.rotation.x += dt * 13;
        o.rotation.y += dt * 5;
        if (o.position.y < 0.12 && v.y < 0) {
          if (!rung) sfx.tick(1.6);
          rung = true;
          v.y *= -0.45;
          v.x *= 0.6;
          v.z *= 0.6;
          o.position.y = 0.12;
        }
        if (t > 1.6) o.scale.multiplyScalar(0.8);
      }
      o.removeFromParent();
      coins.splice(coins.indexOf(o), 1);
    })(),
  );
}

// Six signs round a drum, each as wide as the drum: 1 to 6
const drumGeo = (() => {
  const v = new Vox(),
    R = 19;
  for (let y = -R; y < R; y++)
    for (let z = -R; z < R; z++) {
      const r = hypot(y + 0.5, z + 0.5);
      if (r > R || r < R - 3) continue;
      const g = (atan2(y + 0.5, z + 0.5) / (PI * 2) + 1) * 6,
        k = floor(g + 0.5) % 6,
        u = (((g + 0.5) % 1) - 0.5) * 20;
      for (let x = -9; x < 9; x++) {
        const edge = abs(u) > 9 || abs(x + 0.5) > 8,
          X = abs(x + 0.5),
          U = abs(u);
        // a die, a coin, a leaf, a crown, an eye, a seven, all as plain as a stamp
        const on = [
          max(X, U) < 5.5 && !(max(X, U) < 3.6 && hypot(X, U) > 1.6),
          hypot(X, U) < 5.4 && hypot(X, U) > 3,
          X + U < 6,
          (u < -2 && u > -5 && X < 6) || (u >= -2 && u < 4 - (X % 4) && X < 6),
          hypot(X * 0.7, U * 1.2) < 4.6 && !(hypot(X, U) > 1.8 && hypot(X, U) < 3),
          (u > 3 && u < 6 && X < 5) || (abs(x + 0.5 - u * 0.6) < 1.5 && u <= 3 && u > -6),
        ][k];
        if (r > R - 1.3 || on || edge)
          v.set(x, y, z, on ? GREEN : edge ? '#d8d0b8' : '#17221d', on ? 2.4 : edge ? 0.12 : 0);
      }
    }
  return v.geo(0.12);
})();
const frameGeo = (() => {
  const v = new Vox();
  v.box(-34, -25, -14, -31, 25, 14, DARK).box(31, -25, -14, 34, 25, 14, DARK);
  v.box(-34, 22, -14, 34, 27, 14, DARK).box(-34, -30, -14, 34, -23, 14, DARK);
  for (let x = -32; x < 33; x += 4)
    v.box(x, 24, 15, x + 1, 25, 15, GREEN, 3).box(x, -27, 15, x + 1, -26, 15, GREEN, 3);
  for (let y = -22; y < 22; y += 4)
    v.box(-33, y, 15, -32, y + 1, 15, '#ffd880', 2).box(32, y, 15, 33, y + 1, 15, '#ffd880', 2);
  v.box(-31, -1, 22, 30, 0, 22, '#ffd880', 1.6);
  return v.geo(0.12);
})();
const mat = voxMat(0.12, { rough: 0.45, bev: 0.6, rim: '#1f7a4c' });

/** Three wheels. If they agree, that is one kind of bad news. If they do not, it is another. */
export function* houseWins(a, d) {
  yield* domain(a, 'Domain: The House Always Wins');
  const frame = thing(frameGeo, mat),
    drums = [-1, 0, 1].map(() => thing(drumGeo, mat)),
    y0 = 4.6,
    place = (y, z = -5) => {
      frame.position.set(0, y, z);
      drums.forEach((o, i) => o.position.set((i - 1) * 3, y, z));
    };
  [frame, ...drums].forEach((o) => o.scale.setScalar(1.25));
  a.pos.set(-3.4, 0, 1.6);
  d.pos.set(3, 0, 1.6);
  a.face(d.pos);
  d.face(vec3(0, 0, -6));
  shots.giant(vec3(0, 3, -4), 3.6, 0.12);
  sfx.crumble();
  yield* tween(0.8, (t) => place(y0 - 9 * (1 - easeOut(t))));
  shake(0.4);
  // he pulls. It turns
  a.pose('up1', 600);
  yield* wait(0.25);
  a.pose('slam', 1800);
  sfx.thud(1);
  const spin = [0, 0, 0],
    // rigged a little, or nobody would ever see it
    first = throwOf(),
    lucky = random() < 0.34,
    out = lucky
      ? [first, first, first]
      : [first, random() < 0.6 ? first : (first % 6) + 1, ((first + floor(random() * 4)) % 6) + 1],
    stopped = [false, false, false];
  const turn = (dt) => {
    drums.forEach((o, i) => {
      if (stopped[i]) return;
      spin[i] += dt * (15 + i * 2);
      o.rotation.x = spin[i];
      if (random() < 0.4) sfx.tick(0.25);
    });
  };
  for (let i = 0; i < 3; i++) {
    const w = i == 2 ? 0.95 : 0.5;
    yield* tween(w, () => {
      turn(sim.dt);
      d.pose('crouch', 200);
    });
    // each stop is a blow. It may as well be
    stopped[i] = true;
    drums[i].rotation.x = ((out[i] - 1) / 6) * PI * 2 + PI * 2;
    sfx.thud(1);
    sfx.chime(440 + i * 110);
    shake(0.35);
    show(a, out[i]);
    ring(drums[i].position.clone().setZ(-1.8), 2.4, a.c, 0.4, false);
    const from = drums[i].position.clone().setZ(-1.8);
    beam(beams[i], from, d.chest(), 0.14, a.c, 1);
    hit(a, d, { dmg: 26, pow: 1, react: ['hit', 'hit2', 'kneel'] });
    yield* tween(0.18, (t) => {
      beam(beams[i], from, d.chest(), 0.14 * (1 - t), a.c, 1 - t);
      turn(sim.dt);
    });
    beams[i].visible = false;
  }
  const won = out[0] == out[1] && out[1] == out[2];
  tag(a, won ? 'Jackpot' : 'So close');
  a.pose(won ? 'win' : 'taunt', 400);
  yield* wait(0.45);
  if (won) {
    // it pays out, all of it, on one head
    heal(a, 110);
    shots.under(d, 3, 6);
    a.pose('up', 500);
    sfx.gong();
    run(undomain(a));
    let k = 0;
    yield* tween(1.15, (t, e) => {
      for (let i = 0; i < 2; i++)
        coin(d.pos.clone().add(vec3(rand(-1.6, 1.6), rand(7, 10), rand(-1.6, 1.6))), -8);
      burst(d.pos.clone().add(vec3(rand(-2, 2), 5, rand(-2, 2))), 4, PARTICLE.gold, 2, {
        dir: vec3(0, -4, 0),
        size: 0.18,
        life: 0.9,
      });
      glow(d.chest(), 2 + t * 2, a.c, 0.4);
      if (e > (k + 1) * 0.18) {
        k++;
        sfx.chime(500 + k * 90);
        hit(a, d, { dmg: 9, pow: 0, react: ['kneel', 'gut'], quiet: 1 });
      }
    });
    const big = thing(coinGeo, coinMat);
    big.scale.setScalar(8);
    big.rotation.x = PI / 2;
    yield* tween(0.2, (t) => big.position.set(d.pos.x, 12 - 11.4 * t * t, d.pos.z));
    ruin(a, d, d.pos.clone().setY(0.3), 150, { frame: '#e8ffd8', r: 4.4, deep: 0.7 });
    big.removeFromParent();
    for (let i = 0; i < 14; i++) coin(d.chest(), 9);
  } else {
    // nearly. The machine takes that badly
    shots.giant(vec3(1, 2, 0), 3, -0.3);
    yield* tween(0.5, (t) => {
      frame.rotation.x = 0.2 * t;
      screen.trauma = max(screen.trauma, 0.4 * t);
      d.pose('brace', 300);
      d.face(vec3(0, 0, -6));
    });
    run(undomain(a));
    sfx.whoosh(1.4);
    const p = d.pos.clone();
    yield* tween(
      0.28,
      (t) => {
        frame.position.set(p.x * t * 0.7, y0 * (1 - t) + 1.6 * t, -5 + (p.z + 4) * t);
        frame.rotation.x = 0.2 + 1.35 * t;
        drums.forEach((o, i) => o.position.copy(frame.position).add(vec3((i - 1) * 3, 0, 0)));
      },
      (t) => t * t,
    );
    ruin(a, d, p, 188, { frame: '#e8ffd8', r: 4.6, deep: 0.8 });
  }
  [frame, ...drums].forEach((o) => {
    rubble(o.position.clone().setY(max(0.5, o.position.y)), 26, 8, 8, 0.34);
    burst(o.position, 40, PARTICLE.luck, 9, { size: 0.2, life: 0.8 });
    o.removeFromParent();
  });
  launch(d, 6, 9, 3);
  yield* wait(1);
}

const slabGeo = (() => {
  const v = new Vox();
  for (let x = -9; x < 9; x++)
    for (let y = 0; y < 26; y++) {
      const e = x == -9 || x == 8 || !y || y == 25,
        X = abs(x + 0.5),
        Y = abs(y - 12.5);
      if (X > 8 && Y > 12) continue;
      const pip = X + Y * 0.8 < 5 || (X > 4.5 && X < 7 && Y > 8.5 && Y < 11);
      v.set(x, y, 0, e || pip ? GREEN : '#10201a', e ? 1.1 : pip ? 1.8 : 0);
    }
  return v.geo(0.1);
})();
const slabMat = voxMat(0.1, { rough: 0.5, bev: 0.5, rim: '#1f7a4c' });

/** Built round them while they watch. It only needs one card taken away. */
export function* houseOfCards(a, d) {
  yield* summon(a, 'House of Cards', { pose: 'seal' });
  const c = vec3(0, 0, -0.5);
  d.pos.copy(c);
  a.pos.set(-4.6, 0, 2.2);
  a.face(c);
  shots.giant(vec3(0, 2, 0), 4, 0.35);
  // pairs of cards leaning on each other, in rings that get smaller
  const cards = [],
    put = (o, g, r, y, lean, spin) => {
      o.rotation.order = 'YXZ';
      o.rotation.set(lean, g, spin);
      o.position.set(c.x + sin(g) * r, y, c.z + cos(g) * r);
    };
  const tiers = [
    [9, 2.9],
    [7, 2.05],
    [5, 1.25],
  ];
  let s = 0;
  for (const [k, [n, r]] of tiers.entries()) {
    a.pose(k % 2 ? 'cast' : 'up1', 500);
    for (let i = 0; i < n; i++) {
      const o = thing(slabGeo, slabMat),
        g = (i / n) * PI * 2 + k * 0.3,
        q = { o, g, r, y: k * 2.35, lean: -0.3, k };
      cards.push(q);
      s++;
      if (s % 2) sfx.rustle(0.5);
      run(
        tween(0.3, (t) => {
          const u = easeOut(t);
          put(o, g, r + (1 - u) * 5, q.y + (1 - u) * 3, q.lean * u, (1 - u) * 4);
        }),
      );
      yield* wait(0.05);
    }
    sfx.tick(0.8);
    d.pose('crouch', 300);
    d.face(a.pos);
    yield* wait(0.1);
  }
  yield* wait(0.25);
  // he goes up the outside of it as if there were stairs
  shots.giant(vec3(0, 3, 0), 5, -0.35);
  a.air = true;
  let step = 0;
  const p0 = a.pos.clone();
  yield* tween(1.25, (t) => {
    const g = -2 + t * 5,
      r = lerp(3.6, 0.4, t),
      y = 7.2 * t;
    a.pos.set(c.x + sin(g) * r, y + abs(sin(t * 25)) * 0.12, c.z + cos(g) * r);
    if (t < 0.12) a.pos.lerpVectors(p0, a.pos, t / 0.12);
    a.face(vec3(a.pos.x + cos(g), 0, a.pos.z - sin(g)));
    a.run = t * 26;
    if (t * 10 > step) {
      step++;
      sfx.tick(0.6);
      ring(a.pos.clone(), 0.6, a.c, 0.25);
    }
  });
  a.run = 0;
  a.pose('idle', 300);
  for (let i = 0; i < 3; i++) {
    hit(a, d, { dmg: 14, pow: 0, react: ['kneel', 'gut'] });
    const q = cards[i * 3 + 1];
    burst(q.o.position, 14, PARTICLE.luck, 3, { size: 0.12, life: 0.6 });
    yield* wait(0.1);
  }
  // and takes out one card, from the bottom, with one finger
  a.pose('taunt', 260);
  sound.music = 0;
  uniforms.uDark.value = 0.35;
  shots.under(d, 2.4, 5.4);
  const one = cards[0],
    from = one.o.position.clone();
  yield* tween(0.7, (t) => {
    one.o.position.copy(from).add(vec3(sin(one.g) * t * 3, t * 0.6, cos(one.g) * t * 3));
    cards.forEach((q, i) => i && (q.o.rotation.z = sin(t * 30 + i) * 0.03 * t));
    d.pose('brace', 200);
    if (random() < 0.25) sfx.tick(0.3);
  });
  sound.music = 1;
  uniforms.uDark.value = 0;
  shots.giant(vec3(0, 2, 0), 3.2, 0.6);
  // all of it, from the outside in, floor by floor
  for (let k = 0; k < 3; k++) {
    const row = cards.filter((q) => q.k == k);
    sfx.crumble();
    a.pose('slam', 900);
    yield* tween(
      0.15,
      (t) => {
        for (const q of row) put(q.o, q.g, q.r * (1 - t * 0.75), q.y * (1 - t) + 0.1, -0.3 - 1.1 * t, t);
        for (const q of cards) if (q.y / 2.35 > k + 0.5) q.o.position.y -= sim.dt * 14;
        a.pos.y -= sim.dt * 14;
      },
      (t) => t * t,
    );
    a.pos.y = max(a.pos.y, 0.4);
    row.forEach((q) => {
      burst(q.o.position, 8, PARTICLE.luck, 5, { size: 0.15, life: 0.5 });
      if (k < 2) q.o.removeFromParent();
    });
    shake(0.4);
    if (k < 2) hit(a, d, { dmg: 30, pow: 1, react: ['kneel'] });
  }
  // he comes down on top of it, feet first
  a.pos.set(c.x, 2.4, c.z + 0.2);
  yield* tween(0.1, (t) => (a.pos.y = 2.4 * (1 - t) + 0.7));
  cards.forEach((q) => q.o.removeFromParent());
  ruin(a, d, c.clone(), 158, { frame: '#e8ffd8', r: 4.2, deep: 0.6 });
  for (let i = 0; i < 26; i++) {
    const g = rand(6.3);
    burst(vec3(c.x + sin(g), 0.6, c.z + cos(g)), 5, PARTICLE.luck, 10, { size: 0.24, life: 0.9 });
  }
  launch(d, 6, 10, 4);
  yield* wait(0.5);
  yield* descend(a, 0.3);
  yield* wait(0.3);
}

// The wheel the arena stands on for a while
const wheelGeo = (() => {
  const v = new Vox();
  for (let x = -40; x < 40; x++)
    for (let z = -40; z < 40; z++) {
      const r = hypot(x + 0.5, z + 0.5);
      if (r > 40 || r < 9) continue;
      const k = floor((atan2(z + 0.5, x + 0.5) / (PI * 2) + 1) * 18) % 18,
        g = ((atan2(z + 0.5, x + 0.5) / (PI * 2) + 1) * 18) % 1,
        line = g * r * 0.35 < 0.55;
      if (r > 37.5)
        v.box(
          x,
          0,
          z,
          x,
          2,
          z,
          r > 39 && (x + z) % 6 == 0 ? GREEN : DARK(x, 0, z),
          r > 39 && (x + z) % 6 == 0 ? 1.6 : 0,
        );
      else if (r > 24)
        v.set(
          x,
          0,
          z,
          line || r < 25.4 ? '#d8b060' : k % 2 ? '#0a120f' : k ? '#186844' : GREEN,
          k ? (line ? 0.5 : 0) : 1.2,
        );
      else v.set(x, 0, z, line && r > 12 ? '#5a4a28' : FELT(x, 0, z));
    }
  return v.geo(0.17);
})();
const wheelMat = voxMat(0.17, { rough: 0.5, bev: 0.4, rim: '#0c3a24' });

/** He puts his own on the table as well. It would not be a bet otherwise. */
export function* allIn(a, d) {
  yield* summon(a, 'All In', { pose: 'taunt' });
  const o = thing(wheelGeo, wheelMat),
    ball = thing(orbGeo, projectileMaterial.luck);
  o.receiveShadow = true;
  d.pos.set(1.1, 0, 0);
  a.pos.set(-1.1, 0, 0);
  a.face(d.pos);
  d.face(a.pos);
  shots.above(a, d);
  sfx.crumble();
  yield* tween(0.7, (t) => {
    o.position.y = -0.6 + 0.66 * easeOut(t);
    o.rotation.y = t * 2;
    a.pos.y = d.pos.y = 0.08 * t;
  });
  // the stake: a part of himself, there on the table where everyone can see it
  const stake = min(70, a.hp - 1);
  a.hp -= stake;
  a.pose('hit2', 500);
  thread(a.chest(), vec3(0, 0.4, 0), 0.5, 0.06, a.c);
  sfx.heart(1);
  tag(a, 'His own, too');
  yield* wait(0.45);
  a.pose('sl', 1600);
  sfx.whoosh(1);
  shots.giant(vec3(0, 0, 0), 1.6, 0.4);
  let g = 0,
    T = 0;
  const near = (g) => abs(atan2(sin(g - PI / 2), cos(g - PI / 2))) < 0.5;
  let armed = true;
  while (T < 2.9) {
    const dt = yield;
    T += dt;
    // round and round, and each time a little nearer
    const w = 9 - T * 1.7,
      r = 5.9 - smooth(clamp((T - 0.5) / 2.4)) * 2.6;
    g += w * dt;
    o.rotation.y += dt * (2.4 - T * 0.6);
    ball.position.set(sin(g) * r, 0.55 + abs(sin(T * 9)) * 0.14, cos(g) * r);
    ball.rotation.x += dt * 12;
    ball.scale.setScalar(1.5);
    glow(ball.position, 1.6, a.c, 0.8);
    burst(ball.position, 2, PARTICLE.luck, 1, { size: 0.14, life: 0.5 });
    if (near(g) && armed) {
      armed = false;
      const from = ball.position.clone();
      bolt(from, d.chest(), { c: a.c, w: 0.05, j: 0.02, fork: 0, life: 0.2 });
      hit(a, d, { dmg: 13, pow: 0, react: ['hit', 'gut', 'hit2'] });
      d.pos.set(1.1, 0.08, 0);
      sfx.tick(1);
    } else if (!near(g)) armed = true;
    if (random() < 0.2) sfx.tick(0.4);
    a.pose('idle', 200);
  }
  // it drops into a pocket
  const good = random() < 0.62;
  sfx.tick(1.4);
  uniforms.uDark.value = 0.4;
  sound.music = 0;
  shots.duel(a, d);
  const p = ball.position.clone(),
    who = good ? d : a;
  yield* tween(0.5, (t) => {
    ball.position.lerpVectors(p, who.pos.clone().multiplyScalar(2.6).setY(0.4), smooth(t));
    ball.position.y += abs(sin(t * 9)) * 0.4 * (1 - t);
    glow(ball.position, 1.5 + t, a.c, 0.9);
  });
  sound.music = 1;
  uniforms.uDark.value = 0;
  show(a, good ? 6 : 1);
  tag(a, good ? 'Paid double' : 'Zero');
  if (good) heal(a, stake * 2);
  else {
    // the house loses this one, and the house is him, and he laughs
    a.pose('win', 500);
    yield* wait(0.25);
  }
  a.pose('up', 700);
  const at = d.pos.clone().setY(0);
  shots.giant(at, 3, -0.3);
  const b0 = ball.position.clone();
  yield* tween(0.4, (t) => {
    ball.position.lerpVectors(b0, vec3(at.x, 8, at.z), smooth(t));
    ball.scale.setScalar(1.5 + t * (good ? 5 : 3));
    glow(ball.position, 3 + t * 3, a.c, 0.8);
    o.rotation.y += 0.05;
  });
  a.pose('slam', 2200);
  yield* tween(0.12, (t) => (ball.position.y = 8 - 7.4 * t * t));
  d.pos.y = 0;
  ruin(a, d, at, good ? 205 : 150, { frame: '#e8ffd8', r: 4.4, deep: 0.7 });
  ball.removeFromParent();
  for (let i = 0; i < 12; i++) coin(at.clone().setY(1), 8);
  rubble(at, 40, 9, 9, 0.35);
  launch(d, 7, 10, 1);
  a.pos.y = 0;
  yield* tween(0.5, (t) => (o.position.y = 0.06 - t));
  o.removeFromParent();
  yield* wait(0.4);
}
