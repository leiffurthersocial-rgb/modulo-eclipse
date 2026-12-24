import * as THREE from 'three';
import { sfx } from '../../audio/sfx.js';
import { sound } from '../../audio/synth.js';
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
import { parts } from '../../fight/Fighter.js';
import { clampToArena, direction, hit, parried, strike } from '../../fight/combat.js';
import { launch, ruin, summon } from '../../fight/finale.js';
import { props, thing } from '../../fight/projectiles.js';
import { afterimage } from '../../fx/afterimage.js';
import { rubble } from '../../fx/debris.js';
import { arc } from '../../fx/decals.js';
import { glow } from '../../fx/halos.js';
import { bolt } from '../../fx/lightning.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { scene } from '../../render/renderer.js';
import { impact, screen, warp } from '../../render/screen.js';
import { Vox, mesh, voxMat } from '../../render/voxels.js';
// The big clock, and what happens when it reaches twelve
const V = 0.2;
const rim = new Vox();
for (let x = -25; x < 25; x++)
  for (let y = -25; y < 25; y++) {
    const q = hypot(x + 0.5, y + 0.5);
    // Blue enamel, brass edges, and an off-centre ring for the sky that turns inside the day
    const sky = hypot(x + 0.5, y - 4.5);
    if (sky > 8.6 && sky < 10.2) rim.box(x, y, -1, x, y, 0, hash(x, y) > 0.8 ? '#8a6a38' : '#b08a4a', 0.2);
    if (q > 24.6 || q < 15) continue;
    const g = atan2(x + 0.5, y + 0.5),
      h = (g / PI) * 6,
      off = abs(h - Math.round(h)) * q * 0.52;
    if (q > 23.2 || q < 16) rim.box(x, y, -1, x, y, 0, hash(x, y) > 0.7 ? '#8a6a38' : '#c8a05a', 0.25);
    else {
      rim
        .box(x, y, -1, x, y, -1, y > 6 ? '#26305e' : '#141a38')
        .set(
          x,
          y,
          0,
          hash(x, y) > 0.97 ? '#dfe6ff' : y > 6 ? '#26305e' : '#141a38',
          hash(x, y) > 0.97 ? 1.4 : 0.1,
        );
      if (q > 17.4 && q < 22 && off < (Math.round(h) % 3 ? 0.7 : 1.5))
        rim.box(x, y, 0, x, y, 1, '#e8ecff', 1.7);
    }
  }
const rimGeo = rim.geo(V);
// A thin hand with a hollow moon near its tip
const hand = (L, w) => {
  const v = new Vox(),
    m = L - 6 - w;
  for (let y = -4; y < L; y++)
    for (let x = -6; x < 6; x++) {
      const o = hypot(x + 0.5, y - m + 0.5),
        i = hypot(x + 0.5, y - m - 0.6),
        tip = y > m ? max(0.6, ((L - y) / 6) * 1.6) : w * 0.45;
      if (o < 2.6 + w * 0.8 ? i > 1.2 + w * 0.7 : abs(x + 0.5) < max(0.6, tip))
        v.box(x, y, 0, x, y, 1, '#f4f6ff', 1.3);
    }
  return v.geo(V);
};
const longGeo = hand(20, 1.8);
const shortGeo = hand(13, 2.4);
const clockMat = voxMat(V, { rough: 0.35, metal: 0.4, rim: '#8a90ff' });
/** One huge hand for things that sweep or swing, 6.4 units long. */
export const sweepGeo = hand(32, 2.2);
export const sweepMat = clockMat;

const state = (f) => ({ p: f.pos.clone(), y: f.yaw, c: f.cur.slice(), h: f.hov });
/** Hold someone exactly as they are until `rp` is cleared. */
export const hold = (f) => (f.rp = state(f));

export function* twelfthHour(a, d) {
  yield* summon(a, 'The Twelfth Hour', { pose: 'up1', time: 1.1, step: (t) => (a.sway = 1 + t * 10) });
  const C = new THREE.Group(),
    m = mesh(rimGeo, clockMat),
    H = mesh(shortGeo, clockMat),
    M = mesh(longGeo, clockMat),
    c = vec3(0, 6, -8.5);
  C.add(m, H, M);
  H.position.z = 0.25;
  M.position.z = 0.5;
  C.position.copy(c);
  scene.add(C);
  props.push(C);
  clockMat.u.uDis.value = 1;
  clockMat.u.uDisC.value.setRGB(0.6, 0.66, 1);
  const p0 = clampToArena(d.pos.clone(), 4.5);
  d.pos.copy(p0);
  shots.giant(vec3(0, 0, -2), 4.4, 0.2);
  sfx.gong();
  d.pose('guard', 200);
  const set = (h) => {
    H.rotation.z = -(h / 12) * PI * 2;
    M.rotation.z = -h * PI * 2;
  };
  yield* tween(0.7, (t) => {
    clockMat.u.uDis.value = 1 - t;
    C.scale.setScalar(0.8 + 0.2 * t);
    set(0);
  });
  clockMat.u.uDis.value = 0;
  // an hour for every blow, each one sooner than the last
  for (let i = 1; i < 12; i++) {
    const T = lerp(0.34, 0.09, i / 11),
      g = i * 2.45,
      last = i == 11;
    if (i == 3) shots.flurry(d);
    if (i == 8) shots.giant(vec3(0, 0, -2), 4.2, -0.3);
    afterimage(a, 0.55);
    a.pos.copy(clampToArena(d.pos.clone().add(vec3(cos(g) * 1.9, 0, sin(g) * 1.9)), 10));
    a.face(d.pos);
    a.yaw = a.yawTo;
    a.pose(['slW', 'sl2W', 'slamW'][i % 3]).snap();
    a.pose(['sl', 'sl2', 'slam'][i % 3], 2600);
    sfx.tick(1 + i * 0.05);
    sfx.chime(500 + i * 40);
    if (i % 4 == 3) {
      d.face(a.pos);
      parried(d, a, 0);
    } else hit(a, d, { dmg: 8, pow: 0, quiet: 1 });
    arc(d.chest(), 2.2, 'time', [rand(-1, 1), rand(6), rand(6)], 0.25);
    yield* tween(T, (t) => set(i - 1 + easeOut(t)));
    if (last) afterimage(a, 0.5);
  }
  // twelve
  a.pos.copy(clampToArena(d.pos.clone().addScaledVector(direction(d.pos, a.pos), 2.6), 10));
  a.face(d.pos);
  a.pose('up1', 700);
  d.pose('open', 900);
  yield* tween(0.14, (t) => set(11 + t));
  sfx.gong();
  impact(0.08, '#ffffff');
  warp(c, 2, 0.8);
  rubble(d.pos, 40, 6, 9);
  burst(d.chest(), 90, PARTICLE.time, 8, { size: 0.1, life: 2.5 });
  yield* wait(0.16);
  hold(d);
  sim.world = 0;
  sound.music = 0;
  shots.bullet(a, d);
  yield* tween(0.3, (t) => (screen.sat = 1 - t * 0.9));
  // nothing moves but him, and he is in no hurry
  a.pose('idle', 60);
  const q0 = d.chest(),
    B = [],
    g0 = atan2(a.pos.z - d.pos.z, a.pos.x - d.pos.x),
    N = 12;
  const walk = tween(2.1, (t, e) => {
    const g = g0 + t * PI * 2 * 0.92;
    a.pos.set(d.pos.x + cos(g) * 2.9, 0, d.pos.z + sin(g) * 2.9);
    a.yawTo = -g + PI;
    a.run = e * 5;
    if (B.length < N && t > (B.length + 0.5) / N) {
      const o = thing(parts.time.wpn, a.m),
        h = (B.length % 3) * 0.75 - 0.6;
      o.scale.setScalar(0.85);
      o.position.set(q0.x + cos(g) * 2.7, q0.y + h, q0.z + sin(g) * 2.7);
      o.lookAt(q0);
      B.push(o);
      sfx.tick(0.8 + B.length * 0.06);
      a.pose(B.length % 2 ? 'cast' : 'castW', 500);
    }
  });
  yield* walk;
  a.run = 0;
  a.pos.copy(clampToArena(d.pos.clone().add(vec3(cos(g0) * 4.2, 0, sin(g0) * 4.2)), 10));
  a.yawTo = atan2(a.pos.x - d.pos.x, a.pos.z - d.pos.z);
  a.pose('win', 160);
  shots.beyond(a, d);
  yield* wait(0.75);
  // he snaps his fingers
  sfx.tick(1.4);
  sim.world = 1;
  sound.music = 1;
  screen.sat = 1;
  d.rp = null;
  d.pose('open', 900);
  const from = B.map((o) => o.position.clone());
  yield* tween(0.1, (t) => B.forEach((o, i) => o.position.lerpVectors(from[i], q0, t * 0.8)), easeIn);
  sfx.slice();
  for (let i = 0; i < 6; i++) arc(q0, 3, 'time', [rand(6), rand(6), rand(6)], 0.4);
  B.forEach((o) => o.removeFromParent());
  sim.slowTo = 0.4;
  const n = direction(a.pos, d.pos);
  ruin(a, d, d.pos.clone(), 188, { frame: '#f4f4ff' });
  launch(d, n.x * 6, 9, n.z * 6);
  yield* tween(0.8, (t) => {
    if (t > 0.35) sim.slowTo = 1;
    clockMat.u.uDis.value = t;
    set(12 + t * t * 3);
  });
  sim.slowTo = 1;
  C.removeFromParent();
  clockMat.u.uDis.value = 0;
  a.sway = 0;
  a.pose('idle', 150);
  yield* wait(0.3);
}

// An hourglass as tall as a house. It is turned over whenever he does not like how it went
const glassGeo = (() => {
  const v = new Vox(),
    brass = (x, y, z) => (hash(x, y, z) > 0.75 ? '#8a6a38' : '#c8a05a');
  for (let x = -17; x < 17; x++)
    for (let z = -17; z < 17; z++) {
      const q = hypot(x + 0.5, z + 0.5);
      for (const s of [-1, 1]) {
        const y = s > 0 ? 25 : -28;
        if (q < 16.5) v.box(x, y, z, x, y + 2, z, q > 14.5 ? '#e8ecff' : brass, q > 14.5 ? 1 : 0.15);
      }
    }
  for (const [x, z] of [
    [-14, -4],
    [13, -4],
    [-9, 11],
    [8, 11],
    [-9, -12],
    [8, -12],
  ])
    v.box(x, -25, z, x + 1, 24, z + 1, brass, 0.15);
  // only the edges of the glass can be seen
  for (let y = -25; y < 25; y++) {
    const r = 1.6 + 10.6 * Math.sin(min(1, abs(y + 0.5) / 24) * PI * 0.5) ** 1.3;
    for (let k = 0; k < 8; k++) {
      const g = (k / 8) * PI * 2 + 0.2;
      v.set(Math.round(cos(g) * r), y, Math.round(sin(g) * r), '#aab4ff', 0.9);
    }
    if (y % 8 == 0)
      for (let k = 0; k < 90; k++)
        v.set(Math.round(cos(k * 0.07) * r), y, Math.round(sin(k * 0.07) * r), '#5a64c0', 0.5);
  }
  return v.geo(V * 0.82);
})();
// a cone of sand, its point at the neck
const sandGeo = (() => {
  const v = new Vox();
  for (let y = 0; y < 21; y++)
    for (let x = -11; x < 11; x++)
      for (let z = -11; z < 11; z++) {
        const q = hypot(x + 0.5, z + 0.5),
          r = 0.8 + 10 * Math.sin(min(1, y / 24) * PI * 0.5) ** 1.3;
        if (q < r && (q > r - 1.6 || y == 20))
          v.set(x, y, z, hash(x, y, z) > 0.6 ? '#fff2c8' : '#e0b860', 0.9);
      }
  return v.geo(V * 0.82);
})();

export function* onceMore(a, d) {
  yield* summon(a, 'Once More, From the Start', {
    pose: 'win',
    time: 1.1,
    step: (t, e) => (a.sway = -e * 6),
  });
  const F = [],
    marks = [];
  let rec = true,
    T = 0,
    now = 0;
  a.pos.copy(clampToArena(d.pos.clone().addScaledVector(direction(d.pos, a.pos), 5), 9.5));
  a.face(d.pos);
  const C = new THREE.Group(),
    H = mesh(sandGeo, clockMat),
    M = mesh(sandGeo, clockMat);
  C.add(mesh(glassGeo, clockMat), H, M);
  M.rotation.x = PI;
  C.position.set(0, 5.4, -7.5);
  scene.add(C);
  props.push(C);
  clockMat.u.uDis.value = 0;
  let seen = 0,
    turn = 0,
    turns = 0,
    was = false;
  run(
    (function* () {
      while (C.parent) {
        // forwards while they fight, the other way when he takes it back
        const back = sim.world < 1;
        seen += ((a.rp ? now : T) - seen) * min(1, 12 * sim.dt);
        turn += (PI * turns - turn) * min(1, 9 * sim.dt);
        if (back != was) turns += back ? 1 : 0;
        was = back;
        C.rotation.z = turn;
        // what has run through already. Which end that is depends on how often it was turned
        const u = min(0.92, seen / 2.6),
          up = turns % 2 ? M : H,
          low = turns % 2 ? H : M;
        up.scale.setScalar(max(0.1, 1 - u));
        low.scale.setScalar(max(0.1, 0.25 + u * 0.75));
        if (random() < 0.7)
          puff(C.position.x, C.position.y, C.position.z + 0.2, 0, -5, 0, 0.7, 0.16, PARTICLE.time, -3, 0);
        yield;
      }
    })(),
  );
  shots.giant(vec3(0, 0, -2), 4, 0.2);
  yield* wait(0.2);
  run(
    (function* () {
      while (rec) {
        F.push([state(a), state(d), T]);
        T += yield;
      }
    })(),
  );
  // an ordinary beating, the first time
  for (let i = 0; i < 4; i++) {
    marks.push(T + 0.07);
    yield* strike(a, d, a.K.combo[i], { dmg: 6, pow: 1, rest: 0.09 });
  }
  a.pose('upper', 2200);
  marks.push(T);
  hit(a, d, { dmg: 8, pow: 2, react: ['fly'] });
  d.air = true;
  const y = d.pos.clone(),
    n = direction(a.pos, d.pos);
  yield* tween(0.5, (t) => {
    d.pos.set(y.x + n.x * t * 2.5, sin(t * PI * 0.5) * 2.4, y.z + n.z * t * 2.5);
    d.pose('fly', 300);
  });
  rec = false;
  const play = (u) => {
    now = u * T;
    let i = F.length - 1;
    while (i > 0 && F[i][2] > u * T) i--;
    const f = F[i];
    a.rp = f[0];
    d.rp = f[1];
  };
  // back, and again, and again; it hurts every time
  for (let r = 0; r < 3; r++) {
    sfx.tick(0.7);
    sfx.whoosh(1);
    a.sway = -22;
    if (r == 1) shots.lock(a, d);
    else shots.flurry(d);
    let k = 0;
    yield* tween(0.62 - r * 0.14, (t, e) => {
      play(1 - smooth(t));
      screen.sat = 0.25;
      screen.ca = max(screen.ca, 0.8);
      sim.world = 0.2;
      if (e > k * 0.12) {
        k++;
        afterimage(d, 0.3, 'time');
        afterimage(a, 0.3);
        sfx.tick(1.5 - t * 0.6);
      }
    });
    screen.sat = 1;
    sim.world = 1;
    a.sway = 18;
    if (r == 2) break;
    let j = 0;
    yield* tween(T * (r ? 0.36 : 0.6), (t) => {
      play(t);
      if (j < marks.length && t * T > marks[j]) {
        j++;
        hit(a, d, { dmg: 6 + r * 2, pow: 1 });
        arc(d.chest(), 2.2 + r * 0.5, 'time', [rand(-1, 1), rand(6), rand(6)], 0.25);
      }
    });
  }
  // the last time he does it differently
  play(0);
  a.rp = d.rp = null;
  d.air = false;
  d.pos.y = 0;
  d.pose('winded', 300);
  sound.music = 0;
  a.pose('slW', 260);
  a.face(d.pos);
  shots.beyond(a, d);
  sfx.charge(0.6);
  yield* tween(0.65, (t) => {
    glow(a.at(a.handR), 0.8 + t * 3, 'time', 0.8);
    screen.sat = 1 - t * 0.6;
    // every blow so far, gathered in one hand
    if (random() < 0.4)
      bolt(a.at(a.handR), a.at(a.handR).add(vec3(rand(-1.5, 1.5), rand(0, 2), rand(-1.5, 1.5))), {
        w: 0.03,
        life: 0.12,
        c: 'time',
      });
  });
  screen.sat = 1;
  sound.music = 1;
  const m = direction(a.pos, d.pos),
    to = clampToArena(d.pos.clone().addScaledVector(m, 3), 11),
    q = a.pos.clone();
  a.pose('sl', 2600);
  sfx.slice();
  for (let i = 0; i < 6; i++) {
    a.pos.lerpVectors(q, to, (i + 1) / 6);
    afterimage(a, 0.7);
    yield* wait(0.012);
  }
  screen.split = 0.9;
  sim.slowTo = 0.3;
  yield* wait(0.13);
  sim.slowTo = 1;
  ruin(a, d, d.pos.clone(), 176, { frame: '#f4f4ff' });
  launch(d, m.x * 5, 10, m.z * 5);
  a.pose('win', 160);
  yield* tween(0.5, (t) => {
    screen.split = 0.9 * (1 - t);
    clockMat.u.uDis.value = t;
  });
  C.removeFromParent();
  clockMat.u.uDis.value = 0;
  a.sway = 0;
  yield* wait(0.4);
  a.pose('idle', 150);
}
