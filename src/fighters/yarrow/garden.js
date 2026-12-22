import * as THREE from 'three';
import { sfx } from '../../audio/sfx.js';
import { sound } from '../../audio/synth.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
  abs,
  clamp,
  cos,
  easeIn,
  easeOut,
  exp,
  floor,
  hash,
  hypot,
  max,
  min,
  rand,
  random,
  sin,
  vec3,
} from '../../core/math.js';
import { sim, tween, wait } from '../../core/sim.js';
import { clampToArena, direction, hit } from '../../fight/combat.js';
import { launch, ruin, summon } from '../../fight/finale.js';
import { props, thing } from '../../fight/projectiles.js';
import { rubble } from '../../fx/debris.js';
import { SCORCH } from '../../fx/elements.js';
import { glow } from '../../fx/halos.js';
import { thread } from '../../fx/lightning.js';
import { PARTICLE, burst, gust, petals, puff } from '../../fx/particles.js';
import { spike } from '../../fx/spikes.js';
import { lamp } from '../../render/lights.js';
import { scene } from '../../render/renderer.js';
import { flash, impact, shake } from '../../render/screen.js';
import { Vox, mesh, voxMat } from '../../render/voxels.js';
import { crater } from '../../world/floor.js';
// Things that grow far too fast: a tree with a hundred springs in it, and a flower with teeth
const V = 0.2;
const bark = (x, y, z) =>
  hash(x, y >> 1, z) > 0.6 ? '#5c3a2c' : hash(x, y, z) > 0.93 ? ['#ff9ad4', 1.5] : '#43291f';
const wood = new Vox();
const disc = (cx, y, cz, r) => {
  for (let x = floor(cx - r); x <= cx + r; x++)
    for (let z = floor(cz - r); z <= cz + r; z++)
      if (hypot(x + 0.5 - cx, z + 0.5 - cz) < r) wood.set(x, y, z, ...[].concat(bark(x, y, z)));
};
const lean = (y) => [sin(y * 0.09) * 3.5, cos(y * 0.07) * 2 - 2];
for (let y = 0; y < 30; y++) disc(...[lean(y)[0], y, lean(y)[1]], 2.4 + 3 * exp(-y * 0.22) + (30 - y) * 0.03);
const TIPS = [...Array(6)].map((_, i) => {
  const g = i * 1.05 + 0.3,
    [bx, bz] = lean(22 + i);
  for (let k = 0; k < 14; k++)
    disc(bx + cos(g) * k * 0.95, 22 + i + floor(k * 0.62), bz + sin(g) * k * 0.95, 1.7 - k * 0.05);
  return [bx + cos(g) * 13, 31 + i, bz + sin(g) * 13, 7 + (i % 3)];
});
for (let i = 0; i < 7; i++) {
  const g = i * 0.9;
  for (let k = 0; k < 12; k++)
    disc(cos(g + k * 0.05) * (3 + k), max(0, 2 - (k >> 2)), sin(g + k * 0.05) * (3 + k) - 1, 1.5 - k * 0.07);
}
const leaves = new Vox();
for (const [X, Y, Z, R] of [...TIPS, [2, 38, -1, 9]])
  for (let x = -R; x <= R; x++)
    for (let y = -R; y <= R; y++)
      for (let z = -R; z <= R; z++) {
        const q = hypot(x, y * 1.5, z);
        if (q > R || q < R - 3 || hash(x + X, y + Y, z + Z) > 0.7) continue;
        const h = hash(z, x, y + R);
        leaves.set(
          floor(X) + x,
          floor(Y) + y,
          floor(Z) + z,
          h > 0.75 ? '#fff0f4' : h > 0.35 ? '#ffa8d8' : '#f070b8',
          h > 0.9 ? 1.6 : 0.22,
        );
      }
const woodGeo = wood.geo(V);
const leafGeo = leaves.geo(V);
const woodMat = voxMat(V, { rough: 0.9, rim: '#7a3a58' });
const leafMat = voxMat(V, { rough: 0.8, rim: '#ff9ad0', bev: 0 });

export function* hundredSprings(a, d) {
  yield* summon(a, 'A Hundred Springs at Once', {
    pose: 'kneel',
    time: 1.1,
    step(t) {
      const g = rand(PI * 2);
      if (random() < 0.4)
        spike('root', vec3(a.pos.x + cos(g) * 2.4 * t, 0, a.pos.z + sin(g) * 2.4 * t), rand(0.3, 0.7), {
          a: g,
          tilt: 0.7,
          life: 2,
        });
    },
  });
  const c = clampToArena(d.pos.clone(), 4),
    T = thing(woodGeo, woodMat),
    L = thing(leafGeo, leafMat);
  d.pos.copy(c);
  a.pos.copy(clampToArena(c.clone().addScaledVector(direction(c, a.pos), 6.5), 9.5));
  a.face(c);
  T.position.set(c.x, -0.1, c.z - 0.6);
  L.position.copy(T.position);
  T.scale.setScalar(0.01);
  L.scale.setScalar(0.01);
  woodMat.u.uDis.value = leafMat.u.uDis.value = 0;
  leafMat.u.uDisC.value.setRGB(1, 0.3, 0.7);
  a.pose('slam', 900);
  sfx.crumble();
  shots.giant(c, 4.6);
  rubble(c, 60, 6, 9);
  crater(c.x, c.z, 2.6, 0.3, 1.2, SCORCH.bloom);
  hit(a, d, { dmg: 30, pow: 2 });
  d.air = true;
  // up it goes, with someone caught in the crown
  let k = 0;
  yield* tween(
    1.9,
    (t, e) => {
      T.scale.set(0.35 + t * 0.65, max(0.01, t), 0.35 + t * 0.65);
      T.rotation.y = (1 - t) * 0.8;
      d.pos.set(c.x, t * 5.6, c.z + 1.3);
      d.pose('hang', 200);
      screen.trauma = max(screen.trauma, 0.3 * (1 - t) + 0.1);
      const g = rand(PI * 2);
      if (random() < 0.5)
        spike('root', vec3(c.x + cos(g) * rand(2, 4.5), 0, c.z + sin(g) * rand(2, 4.5)), rand(0.6, 1.4), {
          a: g,
          tilt: 0.8,
          life: 3,
        });
      for (let i = 0; i < 4; i++)
        puff(
          c.x + rand(-1, 1),
          t * 6 * random(),
          c.z + rand(-1, 1),
          rand(-2, 2),
          rand(2),
          rand(-2, 2),
          0.9,
          0.16,
          PARTICLE.dust,
          -4,
        );
      if (e > 0.5 + k * 0.4 && k < 3) {
        k++;
        hit(a, d, { dmg: 10, pow: 0, quiet: 1 });
        sfx.rustle(1);
      }
      thread(d.chest(), vec3(c.x + rand(-1, 1), d.pos.y + rand(3), c.z - 0.5), 0.08, 0.05, 'bloom');
    },
    easeOut,
  );
  // then every branch opens
  a.pose('up', 500);
  sfx.chime(880);
  flash('bloom', 0.4);
  yield* tween(
    0.8,
    (t) => {
      L.scale.setScalar(max(0.01, t));
      for (const q of TIPS)
        if (random() < 0.5)
          petals(vec3(c.x + q[0] * V * t, q[1] * V * t, c.z - 0.6 + q[2] * V * t), 3, PARTICLE.bloom, 4);
      d.pose('hang', 120);
    },
    easeOut,
  );
  sound.music = 0.2;
  shots.giant(c, 5.4, -0.5);
  yield* tween(0.8, (t) => {
    for (let i = 0; i < 5; i++)
      puff(c.x + rand(-5, 5), rand(5, 9), c.z + rand(-4, 4), 0.8, -1.4, 0, 3, 0.11, PARTICLE.bloom, 0, 0.1);
    glow(d.chest(), 1 + t * 4, 'bloom', 0.6);
    for (let i = 0; i < 3; i++)
      thread(d.chest(), vec3(c.x + rand(-4, 4), 6 + rand(2), c.z + rand(-3, 3)), 0.07, 0.04, 'bloom');
  });
  sound.music = 1;
  // and autumn comes all at once
  a.pose('cross', 1500);
  sim.slowTo = 0.4;
  const p = d.pos.clone();
  ruin(a, d, p, 190, { frame: '#ffe4f2', flash: 0.7 });
  for (const q of TIPS)
    burst(vec3(c.x + q[0] * V, q[1] * V, c.z + q[2] * V), 60, PARTICLE.bloom, 9, {
      size: 0.16,
      life: 2.2,
      grav: -1.5,
      r: 1.4,
    });
  gust(vec3(c.x, 5, c.z), 12, 12);
  launch(d, 3, 5, 7);
  yield* tween(1.2, (t) => {
    if (t > 0.3) sim.slowTo = 1;
    leafMat.u.uDis.value = min(1, t * 1.8);
    woodMat.u.uDis.value = clamp(t * 1.6 - 0.6);
    woodMat.u.uDisC.value.setRGB(1, 0.4, 0.7);
    if (t > 0.5 && random() < 0.6)
      rubble(vec3(c.x + rand(-1, 1), rand(6) * (1 - t) + 0.3, c.z), 3, 3, 3, 0.3);
  });
  T.removeFromParent();
  L.removeFromParent();
  sim.slowTo = 1;
  a.pose('idle', 150);
  yield* wait(0.3);
}

// One petal of the trap: a curved slab, teeth along the rim, throat towards +Z
const petal = new Vox();
for (let y = 0; y < 30; y++) {
  const w = 1.5 + 6.6 * sin(min(1, (y + 2) / 31) ** 0.8 * PI) ** 0.75,
    z0 = floor(-5.5 * sin((y / 30) * PI * 0.8));
  for (let x = -9; x < 9; x++) {
    const X = abs(x + 0.5);
    if (X > w) continue;
    const z = z0 + floor((X / 9) ** 2 * 3),
      edge = X > w - 1.2 || y > 27;
    petal.set(
      x,
      y,
      z,
      ...(hash(x, y) > 0.9 ? ['#ffe27a', 1.6] : edge ? ['#ffd0ea', 0.6] : ['#c8286e', 0.35]),
    );
    petal.set(x, y, z - 1, (x + y) % 7 == 0 ? '#7ac05a' : '#4a7a3a');
    if (edge && y > 9 && (y + (x < 0)) % 3 == 0) petal.box(x, y, z + 1, x, y, z + 4, '#fff4e0', 0.5);
  }
}
const petalGeo = petal.geo(0.15);
const petalMat = voxMat(0.15, { rough: 0.45, rim: '#ff80c0' });

export function* gardenOfTeeth(a, d) {
  yield* summon(a, 'Please Do Not Feed the Flowers', {
    pose: 'win',
    time: 1.1,
    step: () => petals(a.at(a.handR), 2, PARTICLE.bloom, 3),
  });
  const c = clampToArena(d.pos.clone(), 4.5),
    F = new THREE.Group(),
    P = [...Array(7)].map((_, i) => {
      const h = new THREE.Group(),
        q = mesh(petalGeo, petalMat);
      h.rotation.y = (i / 7) * PI * 2;
      q.position.z = -1.05;
      h.add(q);
      F.add(h);
      return q;
    });
  scene.add(F);
  props.push(F);
  petalMat.u.uDis.value = 0;
  F.position.copy(c);
  const open = (o, s = 1, w = 0) => {
    F.scale.setScalar(s);
    // 1 lies flat on the floor, 0 is shut
    P.forEach((q, i) => (q.rotation.x = -1.35 * o + 0.36 * (1 - o) + sin(sim.time * 5 + i * 2) * w));
  };
  a.pos.copy(clampToArena(c.clone().addScaledVector(direction(c, a.pos), 6.5), 9.5));
  a.face(c);
  d.pos.copy(c);
  open(1, 0.01);
  shots.above(a, d);
  sfx.rustle(1);
  d.pose('open', 120);
  rubble(c, 30, 5, 6);
  yield* tween(
    0.9,
    (t) => {
      open(1 - 0.12 * sin(t * PI), max(0.01, t), 0.03);
      d.pos.y = 0.25 * t;
      if (random() < 0.4) petals(c, 3, PARTICLE.bloom, 6);
      if (random() < 0.2) rubble(c.clone().add(vec3(rand(-3, 3), 0, rand(-3, 3))), 4, 3, 5);
    },
    easeOut,
  );
  sound.music = 0.1;
  shots.giant(c, 2.9);
  d.pose('crouch', 120);
  yield* tween(0.7, (t) => {
    open(1 - t * 0.25, 1, 0.05);
    if (random() < 0.3) puff(c.x + rand(-1, 1), 1, c.z + rand(-1, 1), 0, 2, 0, 1, 0.12, PARTICLE.bloom, 0);
  });
  sound.music = 1;
  a.pose('grab', 1200);
  yield* tween(0.11, (t) => open(0.75 * (1 - t)), easeIn);
  sfx.boom(0.9);
  impact(0.07, a.K.color);
  shake(0.8);
  hit(a, d, { dmg: 34, pow: 2 });
  d.vis(false);
  petals(c.clone().setY(3), 60, PARTICLE.bloom, 9);
  yield* wait(0.25);
  // it chews
  for (let i = 0; i < 4; i++) {
    if (i == 2) shots.giant(c, 2.7, -0.6);
    a.pose(i % 2 ? 'grab' : 'cast', 900);
    yield* tween(0.2, (t) => {
      open(0.2 * sin(t * PI));
      F.rotation.y += 0.02;
      F.scale.set(1 + 0.1 * sin(t * PI), 1 - 0.12 * sin(t * PI), 1 + 0.1 * sin(t * PI));
      glow(c.clone().setY(2), 4, d.c, 0.5);
    });
    hit(a, d, { dmg: 15, pow: 1 });
    burst(c.clone().setY(2.2), 26, PARTICLE[d.c], 7, { size: 0.16, life: 0.8, r: 0.8 });
    sfx.thud(0.9);
    yield* wait(0.09);
  }
  // it swallows, thinks about it, and swells
  yield* tween(0.85, (t) => {
    const s = 1 + t * 0.28 + sin(t * 40) * 0.02 * t;
    F.scale.set(s, 1 - t * 0.12, s);
    glow(c.clone().setY(1.8), 3 + t * 6, 'bloom', 0.8);
    lamp(c.clone().setY(2), 'bloom', 200 * t, 0.08);
    screen.trauma = max(screen.trauma, t * 0.4);
    if (random() < t) petals(c.clone().setY(3), 3, PARTICLE.bloom, 6);
  });
  a.pose('up1', 1500);
  sim.slowTo = 0.4;
  d.pos.copy(c).setY(3);
  d.vis(true);
  ruin(a, d, c.clone().setY(2), 184, { frame: '#ffe4f2' });
  burst(c.clone().setY(2.5), 260, PARTICLE.bloom, 14, { size: 0.2, life: 2, grav: -3, r: 1 });
  launch(d, 4, 12, 5);
  yield* tween(0.9, (t) => {
    if (t > 0.25) sim.slowTo = 1;
    open(min(1.15, t * 4), 1.28 - t * 0.3);
    petalMat.u.uDis.value = clamp(t * 1.5 - 0.5);
    petalMat.u.uDisC.value.setRGB(1, 0.35, 0.7);
  });
  sim.slowTo = 1;
  F.removeFromParent();
  a.pose('idle', 150);
  yield* wait(0.4);
}
