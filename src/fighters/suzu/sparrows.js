import * as THREE from 'three';
import { sfx } from '../../audio/sfx.js';
import { sound } from '../../audio/synth.js';
import { shots } from '../../camera/shots.js';
import {
  abs,
  cos,
  easeIn,
  exp,
  hash,
  lerp,
  max,
  min,
  pick,
  rand,
  random,
  sin,
  smooth,
  vec3,
} from '../../core/math.js';
import { tmp, tmpMatrix, tmpScale } from '../../core/scratch.js';
import { run, sim, tween, wait } from '../../core/sim.js';
import { clampToArena, dash, direction, hit, slip } from '../../fight/combat.js';
import { launch, ruin, summon } from '../../fight/finale.js';
import { shot } from '../../fight/projectiles.js';
import { arc } from '../../fx/decals.js';
import { SCORCH } from '../../fx/elements.js';
import { PARTICLE, petals } from '../../fx/particles.js';
import { twister } from '../../fx/twister.js';
import { scene } from '../../render/renderer.js';
import { Vox, voxMat } from '../../render/voxels.js';
import { call } from '../../ui/hud.js';
import { crater } from '../../world/floor.js';
// A flock of paper sparrows that moves as one animal
const N = 120;
const bird = new Vox()
  .box(-1, 0, -3, 0, 1, 2, (x, y, z) => (z == 2 ? ['#ffb050', 1] : ['#2f5a34', 0]))
  .box(-1, 1, 1, 0, 2, 2, '#3c6e40');
for (const s of [-1, 1])
  for (let i = 1; i < 6; i++)
    for (let z = -2 + (i >> 1); z < 1; z++)
      bird.set(
        s < 0 ? -1 - i : i,
        1 + (i >> 1),
        z,
        i > 3 ? '#c8ff6a' : i > 2 ? '#7fb552' : '#3c6e40',
        i > 3 ? 1.9 : 0,
      );

export const flock = new THREE.InstancedMesh(bird.geo(0.055), voxMat(0.055, { bev: 0, rough: 0.7 }), N);
flock.visible = false;
flock.frustumCulled = false;
flock.castShadow = true;
flock.layers.enable(1);
scene.add(flock);
const B = [...Array(N)].map((_, i) => ({
  p: vec3(),
  v: vec3(),
  q: new THREE.Quaternion(),
  k: hash(i),
  h: hash(i, 3),
  u: hash(i, 7) * 2 - 1,
}));
const look = new THREE.Matrix4();
const zero = vec3();
const upward = vec3(0, 1, 0);

/** Every bird steers to where `goal(b, i, out)` wants it. */
function fly(goal, dt, stiff = 5, size = 1) {
  const e = 1 - exp(-stiff * dt);
  B.forEach((b, i) => {
    goal(b, i, tmp);
    tmp.sub(b.p).multiplyScalar(e);
    b.p.add(tmp);
    b.v.lerp(tmp, 0.3);
    if (b.v.lengthSq() > 1e-6) b.q.setFromRotationMatrix(look.lookAt(b.v, zero, upward));
    const f = 0.7 + 0.6 * abs(sin(sim.time * 17 + i));
    flock.setMatrixAt(i, tmpMatrix.compose(b.p, b.q, tmpScale.set(size * (1.7 - f * 0.6), size * f, size)));
  });
  flock.instanceMatrix.needsUpdate = true;
}

export function* sparrowParade(a, d) {
  yield* summon(a, 'A Thousand Paper Sparrows', {
    pose: 'castW',
    time: 1,
    step(t) {
      petals(a.chest(), 3, PARTICLE.wind, 5);
      if (random() < 0.2) sfx.rustle(0.5 + t * 0.5);
    },
  });
  a.pose('spin', 700);
  for (const b of B) {
    b.p.copy(a.chest()).add(vec3(rand(-0.4, 0.4), rand(-0.6, 0.6), rand(-0.4, 0.4)));
    b.v.set(0, 0.01, 0);
  }
  flock.visible = true;
  sfx.whoosh(1);
  sfx.rustle(1);
  shots.storm(a, d);
  let t0 = 0;
  const step = (goal, stiff, size) => (t, e) => {
    const dt = max(0, e - t0);
    t0 = e;
    fly(goal(t, e), dt, stiff, size);
  };
  // once round the whole sky
  yield* tween(
    1.5,
    step(
      (t, e) => (b, i, o) => {
        const g = b.k * 2.2 + e * 3.4,
          r = 4 + 5 * t + b.u * 1.2;
        o.set(cos(g) * r, 1.4 + b.h * 2 + t * 3.4 + sin(g * 2) * 0.8, sin(g) * r - 1);
      },
      6,
      1,
    ),
  );
  t0 = 0;
  // then all of them on one point
  const p0 = d.pos.clone();
  d.air = true;
  let n = 0;
  shots.flurry(d);
  yield* tween(2, (t, e) => {
    step(
      () => (b, i, o) => {
        const g = i * 0.7 + e * (4 + b.k * 5),
          r = 1.7 + b.h * 1.6;
        o.set(d.pos.x + cos(g) * r, d.pos.y + 1 + b.u * 1.7, d.pos.z + sin(g) * r);
      },
      9,
      1,
    )(t, e);
    d.pose('fly', 200);
    d.pos.set(lerp(p0.x, 0, t), smooth(t) * 5, lerp(p0.z, 0, t));
    d.yawTo += 0.2;
    if (e > 0.25 + n * 0.23 && n < 7) {
      n++;
      hit(a, d, { dmg: 11, pow: 0 });
      arc(d.chest(), 2, 'wind', [rand(6), rand(6), rand(6)], 0.3);
      sfx.slice();
      petals(d.chest(), 20, PARTICLE.wind, 6);
    }
  });
  // one great bird: it rears up with its wings open, then folds them and dives
  t0 = 0;
  const from = vec3(0.5, 6.2, -4.6),
    m = vec3(0, 2, 0).sub(from).normalize(),
    axis = vec3(),
    rear = vec3(0, 0.96, 0.28);
  const great = (c, spread, flap) => (b, i, o) => {
    if (i % 4 == 0) {
      // body, neck and beak
      const u = b.k * 4.2 - 2.4;
      return o
        .copy(c)
        .addScaledVector(axis, u)
        .add(vec3(b.u * 0.62 * (1 - abs(u) * 0.28), 0, (b.h - 0.5) * 0.6));
    }
    const w = abs(b.u);
    o.copy(c)
      .addScaledVector(axis, 1 + sin(w * 2.6) * 1.1 - w * 1.2 - b.h * (2.3 - w * 1.5))
      .add(vec3(b.u * 9 * spread, w * 3.2 * spread + (b.h - 0.5) * 1.9 * (1 - w * 0.6), w ** 1.4 * flap));
  };
  shots.giant(vec3(0, 0, -2), 4.4, 0.15);
  a.pose('up1', 300);
  a.pos.set(-4.5, 0, 4);
  a.face(d.pos);
  sound.music = 0.2;
  d.pose('hang', 200);
  yield* tween(1.35, (t, e) => {
    d.pos.set(0, lerp(5, 1.4, smooth(t)), 0);
    axis.copy(rear);
    step(() => great(from, 0.75 + 0.25 * sin(e * 7), sin(e * 7) * 1.6), 8, 2.9)(t, e);
  });
  sound.music = 1;
  a.pose('sl', 1800);
  sfx.whoosh(1);
  sfx.charge(0.3);
  t0 = 0;
  const c = vec3();
  yield* tween(0.42, (t, e) => {
    c.lerpVectors(from, vec3(0, 1.6, 0), easeIn(t));
    axis.copy(rear).lerp(m, min(1, t * 2));
    step(() => great(c, 1 - t * 0.5, -1.5 * t), 26, 2.9)(t, e);
  });
  shots.fall(a, d);
  const p = d.pos.clone();
  sim.slowTo = 0.4;
  ruin(a, d, p, 198, { frame: '#f2ffd0' });
  launch(d, m.x * 12, 4, m.z * 14);
  for (let i = 0; i < 8; i++) arc(p.clone().setY(1.6), 3.6, 'wind', [i * 0.8, i * 1.4, 0], 0.4);
  // they scatter and are only paper again
  const out = B.map((b) =>
    b.p
      .clone()
      .addScaledVector(m, rand(3, 9))
      .add(vec3(rand(-9, 9), rand(1, 8), rand(-5, 5))),
  );
  t0 = 0;
  yield* tween(1.1, (t, e) => {
    if (t > 0.3) sim.slowTo = 1;
    step(() => (b, i, o) => o.copy(out[i]), 4, 1.9 * (1 - t))(t, e);
    if (random() < 0.8) petals(pick(B).p, 3, PARTICLE.wind, 2);
  });
  flock.visible = false;
  a.pose('idle', 150);
  yield* wait(0.2);
}

/** One cut that keeps growing as it goes. */
export function* longCut(a, d) {
  call('The Cut Arrives Later', a);
  if (a.pos.distanceTo(d.pos) < 5)
    yield* dash(a, clampToArena(d.pos.clone().addScaledVector(direction(d.pos, a.pos), 7)), { look: d.pos });
  a.face(d.pos);
  a.pose('slW', 300);
  yield* tween(0.4, () => twister(a.pos, 2.4, 1.2, 8));
  shots.beyond(a, d);
  for (let i = 0; i < 3; i++) {
    const big = i == 2;
    a.pose(i % 2 ? 'sl2' : 'sl', 2400);
    sfx.slice();
    if (big) sim.slowTo = 0.5;
    if (!big && random() < 0.5) {
      const s = shot(a, d, a.chest(), { s: 2, sp: 20, miss: true });
      run(s);
      yield* wait(0.2);
      slip(d, a, i);
    } else
      yield* shot(a, d, a.chest(), {
        s: big ? 4.4 : 2,
        sp: 20,
        hit: big ? { dmg: 84, pow: 3, fin: 1, vel: [13, 6] } : { dmg: 20, pow: 1 },
      });
    sim.slowTo = 1;
    yield* wait(0.1);
  }
  crater(d.pos.x, d.pos.z, 1.6, 0.2, 1.2, SCORCH.wind);
  yield* wait(0.35);
}
