import * as THREE from 'three';
import { sfx } from '../../audio/sfx.js';
import { sound } from '../../audio/synth.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
  atan2,
  clamp,
  color,
  cos,
  easeIn,
  easeOut,
  exp,
  floor,
  hash,
  hypot,
  lerp,
  max,
  min,
  noise,
  rand,
  random,
  sin,
  smooth,
  sqrt,
  vec3,
} from '../../core/math.js';
import { tmp, tmpMatrix, tmpQuat, tmpScale } from '../../core/scratch.js';
import { sim, tween, wait } from '../../core/sim.js';
import { clampToArena, direction, hit } from '../../fight/combat.js';
import { descend, launch, ruin, summon } from '../../fight/finale.js';
import { rubble } from '../../fx/debris.js';
import { beam, beams, ring } from '../../fx/decals.js';
import { SCORCH } from '../../fx/elements.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, attractor, burst, puff } from '../../fx/particles.js';
import { scene } from '../../render/renderer.js';
import { impact, screen, shake } from '../../render/screen.js';
import { uniforms } from '../../render/uniforms.js';
import { Vox, mesh, voxMat } from '../../render/voxels.js';
import { crater, floorUniforms, wave } from '../../world/floor.js';
// A breaking wave as wide as the arena, and the thing that lives under it
const COLS = 50;
const ROWS = 9;
const CELL = 0.5;
export const surf = new THREE.InstancedMesh(
  new THREE.BoxGeometry(CELL, 1, CELL).translate(0, 0.5, 0),
  new THREE.MeshStandardMaterial({
    roughness: 0.12,
    metalness: 0.2,
    transparent: true,
    opacity: 0.88,
    emissive: '#0a2050',
    emissiveIntensity: 0.35,
  }),
  COLS * ROWS,
);
surf.visible = false;
surf.frustumCulled = false;
surf.castShadow = surf.receiveShadow = true;
surf.layers.enable(1);
const deep = color('#2a62c8');
const foam = color('#e8f4ff');
const mixed = color('#fff');
surf.setColorAt(0, foam);
scene.add(surf);
// Steep in front, a long back
const SHAPE = [0.25, 0.72, 1, 0.94, 0.78, 0.6, 0.42, 0.26, 0.12];

/** The wave at distance q along n, h high. */
export function setSurf(n, q, h, e) {
  surf.visible = true;
  let k = 0;
  for (let j = 0; j < COLS; j++)
    for (let i = 0; i < ROWS; i++) {
      const s = (j - COLS / 2 + 0.5) * CELL,
        u = q - (i - 1) * CELL + sin(j * 0.31 + e * 2) * 0.35,
        x = n.x * u - n.z * s,
        z = n.z * u + n.x * s,
        r = hypot(x, z),
        // Falls away at the rim, and well before it reaches the lens
        edge = clamp((12.7 - r) * 1.4) * smooth(clamp((6.5 - z) * 0.3)),
        w = SHAPE[i] * h * (0.86 + 0.24 * noise(j * 0.35 + e, i * 0.4 + e * 2)) * edge,
        y = max(0.001, floor(w * 5) / 5);
      tmpMatrix.compose(
        tmp.set(x, 0, z),
        tmpQuat.setFromAxisAngle(up, atan2(n.x, n.z)),
        tmpScale.set(1, y, 1),
      );
      surf.setMatrixAt(k, tmpMatrix);
      const f = (i == 1 || i == 2 ? 0.55 : 0) + (hash(j, i, floor(e * 9)) > 0.86 ? 0.5 : 0);
      surf.setColorAt(k++, mixed.copy(deep).lerp(foam, min(1, f)));
      if (i < 3 && edge > 0.3 && random() < 0.09)
        puff(
          x,
          y,
          z,
          n.x * 6 + rand(-1, 1),
          rand(0, 3),
          n.z * 6 + rand(-1, 1),
          rand(0.4, 0.8),
          rand(0.1, 0.24),
          random() < 0.5 ? PARTICLE.snow : PARTICLE.tide,
          -13,
        );
    }
  surf.instanceMatrix.needsUpdate = surf.instanceColor.needsUpdate = true;
}
const up = vec3(0, 1, 0);

// The whale, nose along +Z, mouth on a hinge
const skin = (x, y, z) => {
  const q = noise(x * 0.3 + 4, z * 0.22);
  return hash(x, y, z) > 0.985
    ? ['#9fd0ff', 5]
    : q > 0.72
      ? '#6a7fae'
      : hash(x, y, z) > 0.5
        ? '#1a2748'
        : '#141e3a';
};
const body = new Vox();
const jawVox = new Vox();
for (let z = -34; z < 30; z++) {
  const t = (z + 34) / 64,
    r = z > 0 ? 9.5 * sqrt(max(0, 1 - (z / 31) ** 2.6)) : 9.5 * max(0.12, 1 - (-z / 36) ** 1.5);
  for (let x = -10; x < 10; x++)
    for (let y = -10; y < 10; y++) {
      const q = hypot((x + 0.5) / 1.05, y + 0.5);
      if (q > r || q < r - 2.6) continue;
      const belly = y < -2;
      if (z > 4 && y < -1) {
        // lower jaw, pleated
        jawVox.set(x, y, z - 4, ...(x % 3 == 0 ? ['#4a6ac0', 0.5] : ['#c8d4e8', 0]));
        continue;
      }
      if (z > 4 && y < 1) {
        body.set(x, y, z, (x + z) % 2 ? '#f0e8d0' : '#2a1420');
        continue;
      }
      body.set(
        x,
        y,
        z,
        ...[].concat(belly && t < 0.7 ? (x % 3 == 0 ? '#7f92bc' : '#b8c6de') : skin(x, y, z)),
      );
    }
}
for (const s of [-1, 1]) {
  const X = (x) => (s < 0 ? -1 - x : x);
  for (let i = 0; i < 13; i++)
    for (let z = -i >> 1; z < 7 - i * 0.4; z++) {
      body
        .set(X(8 + i), -4 - (i >> 1), z - 2 - i, '#141e3a')
        .set(X(8 + i), -5 - (i >> 1), z - 2 - i, '#8fa4cc');
      body.set(X(i), 0, -34 - z + (i >> 1), '#1a2748').set(X(i), 1, -34 - z + (i >> 1), '#141e3a');
    }
  body.set(X(9), 1, 12, '#dff0ff', 9).set(X(9), 1, 13, '#dff0ff', 9).set(X(9), 2, 12, '#dff0ff', 7);
}
const whaleMat = voxMat(0.17, { rim: '#3a68ff', rough: 0.3 });
export const whale = new THREE.Group();
const jaw = new THREE.Group();
whale.add(mesh(body.geo(0.17), whaleMat), jaw);
jaw.position.z = 4 * 0.17;
jaw.add(mesh(jawVox.geo(0.17), whaleMat));
whale.visible = false;
scene.add(whale);
const gape = (t) => (jaw.rotation.x = t * 0.85);

const splash = (p, s) => {
  sfx.splash(min(1.4, s));
  burst(p, floor(130 * s), PARTICLE.tide, 11 * s, { size: 0.2, life: 1.3, grav: -14, up: 1.1, r: 0.8 });
  burst(p, floor(70 * s), PARTICLE.snow, 9 * s, { size: 0.16, life: 1.1, grav: -13, up: 1 });
  wave(p, 0.4 * s, 13);
  ring(p, 4 * s, 'tide', 0.7);
};

export function* moonTide(a, d) {
  yield* summon(a, 'High Tide, No Shore', {
    pose: 'up',
    time: 1.1,
    step(t) {
      const g = rand(PI * 2);
      puff(
        a.pos.x + cos(g) * 3,
        0.1,
        a.pos.z + sin(g) * 3,
        -cos(g) * 3,
        rand(2, 6) * t,
        -sin(g) * 3,
        0.8,
        0.14,
        PARTICLE.tide,
        0,
      );
    },
  });
  const n = direction(a.pos, d.pos),
    a0 = a.pos.clone(),
    d0 = clampToArena(d.pos.clone(), 5);
  sfx.beam(2.6);
  sfx.drone();
  d.pose('guard', 120);
  a.air = true;
  let caught = false,
    k = 0;
  const qd = d0.x * n.x + d0.z * n.z;
  d.pos.copy(d0);
  shots.giant(vec3(), 2.8, -0.12);
  // it stands up behind her, and she stands on it
  yield* tween(2.5, (t, e) => {
    const q = lerp(-11.5, 10, t < 0.35 ? t * 0.35 : lerp(0.1225, 1, ((t - 0.35) / 0.65) ** 1.35)),
      h = 4.7 * smooth(min(1, t * 2.6)) * (1 - smooth(clamp((t - 0.9) * 10)) * 0.6);
    setSurf(n, q, h, e);
    a.pose('glide', 260);
    const s = lerp(0, 1, smooth(min(1, t * 3)));
    a.pos.lerpVectors(a0, tmp.set(n.x * (q - 0.8), h * 0.95, n.z * (q - 0.8)), s);
    if (!caught && q > qd - 1.6) {
      caught = true;
      hit(a, d, { dmg: 34, pow: 2 });
      splash(d.pos, 0.8);
      d.air = true;
    }
    if (caught) {
      d.pos.set(n.x * (q + 0.7), 1.2 + sin(e * 9) * 0.9, n.z * (q + 0.7));
      d.pose('fly', 200);
      d.yawTo += 0.3;
      if (e > k * 0.2 + 1.5 && k < 4) {
        k++;
        hit(a, d, { dmg: 9, pow: 0 });
      }
    }
    screen.trauma = max(screen.trauma, 0.15 + t * 0.3);
    crater(n.x * q + rand(-5, 5), n.z * q + rand(-5, 5), 1.2, 0, 0.9, SCORCH.tide);
  });
  surf.visible = false;
  splash(d.pos, 1.2);
  // everything runs back to the middle
  const p0 = d.pos.clone(),
    y0 = a.pos.clone(),
    g0 = atan2(p0.z, p0.x),
    r0 = hypot(p0.x, p0.z),
    pull = floorUniforms.uPull.value;
  shots.above(a, d);
  sfx.sink();
  attractor.p.set(0, 0.4, 0);
  yield* tween(1.7, (t, e) => {
    attractor.on = 0.5;
    uniforms.uVor.value = t;
    pull.set(0, 0, 5, -1.9 * smooth(t));
    a.pos.lerpVectors(y0, tmp.set(2.5, 6.4, 2.5), smooth(t));
    const g = g0 + t * t * 14,
      r = lerp(r0, 0.3, smooth(t));
    d.pos.set(cos(g) * r, lerp(p0.y, -0.9, t), sin(g) * r);
    d.yawTo = -g;
    for (let i = 0; i < 22; i++) {
      const q = rand(PI * 2),
        R = sqrt(random()) * 9;
      puff(
        cos(q) * R,
        0.35 - 1.6 * t * exp(-R * R * 0.05),
        sin(q) * R,
        -sin(q) * 9 - cos(q) * 3,
        0.4,
        cos(q) * 9 - sin(q) * 3,
        0.5,
        rand(0.12, 0.3),
        random() < 0.3 ? PARTICLE.snow : PARTICLE.tide,
        0,
        0.6,
      );
    }
    screen.trauma = max(screen.trauma, 0.25);
  });
  attractor.on = 0;
  shots.giant(vec3(), 4.5);
  a.pose('slamW', 400);
  sim.slowTo = 0.3;
  yield* wait(0.13);
  sim.slowTo = 1;
  a.pose('up', 1500);
  const b = beams[4];
  ruin(a, d, vec3(), 184, { frame: '#dfeaff' });
  splash(vec3(), 1.5);
  d.air = true;
  yield* tween(0.95, (t, e) => {
    pull.w = -1.9 * (1 - min(1, t * 3));
    beam(
      b,
      vec3(0, -0.5, 0),
      vec3(0, 11 * easeOut(min(1, t * 2)) * (1 - t * 0.4), 0),
      1.25 * (1 - t) ** 0.5 + 0.05,
      'tide',
    );
    d.pos.y = 9 * easeOut(min(1, t * 1.6));
    d.pose('fly');
    uniforms.uVor.value = 1 - t;
    for (let i = 0; i < 12; i++)
      puff(
        rand(-1, 1),
        rand(1, 7),
        rand(-1, 1),
        rand(-4, 4),
        rand(4, 13),
        rand(-4, 4),
        1.1,
        0.24,
        i % 3 ? PARTICLE.tide : PARTICLE.snow,
        -13,
      );
    screen.trauma = max(screen.trauma, 0.35);
    glow(vec3(0, 2, 0), 5, 'tide', 0.7 * (1 - t));
  });
  b.visible = false;
  pull.w = uniforms.uVor.value = 0;
  launch(d, 4, 1, 3);
  yield* descend(a, 0.6);
}

export function* leviathan(a, d) {
  yield* summon(a, 'Something Older Than the Sea', {
    pose: 'cast',
    time: 1.1,
    sky: 4,
    step: (t) => (uniforms.uDark.value = t * 0.55),
  });
  const c = clampToArena(d.pos.clone(), 3);
  sfx.drone();
  shots.wide(a, d);
  a.pose('kneel', 200);
  d.pose('guard', 120);
  whaleMat.u.uDis.value = 0;
  whale.scale.setScalar(1);
  gape(0);
  sfx.roar();
  // the back of it goes round once, slowly
  const swim = (g, r, y, tilt = 0) => {
    whale.visible = true;
    whale.position.set(c.x + cos(g) * r, y, c.z + sin(g) * r);
    whale.rotation.set(0, 0, 0);
    whale.lookAt(c.x + cos(g + 0.1) * r, y + tilt, c.z + sin(g + 0.1) * r);
  };
  yield* tween(2.3, (t, e) => {
    const g = 0.4 + t * 6.6,
      r = 7.4 - t * 2.6;
    swim(g, r, -0.9 + sin(t * PI) * 0.75 - smooth(clamp((t - 0.8) * 5)) * 3);
    d.face(whale.position);
    for (let i = 0; i < 7; i++) {
      const h = g - rand(0.6),
        q = r + rand(-1.4, 1.4);
      puff(
        c.x + cos(h) * q,
        0.2,
        c.z + sin(h) * q,
        rand(-2, 2),
        rand(1, 5),
        rand(-2, 2),
        0.8,
        0.2,
        random() < 0.4 ? PARTICLE.snow : PARTICLE.tide,
        -9,
      );
    }
    if (random() < 0.4) crater(whale.position.x, whale.position.z, 1.7, 0.05, 1.1, SCORCH.tide);
    if (random() < 0.3) rubble(whale.position.clone().setY(0.1), 4, 3, 6);
    screen.trauma = max(screen.trauma, 0.2 + 0.12 * sin(e * 4));
  });
  whale.visible = false;
  shots.alone(d);
  sound.music = 0;
  sfx.heart(0.8);
  d.pose('open', 60);
  yield* tween(0.8, (t) => {
    crater(d.pos.x, d.pos.z, 1 + t * 3, 0.01, 1.6, SCORCH.tide);
    floorUniforms.uPull.value.set(d.pos.x, d.pos.z, 3.5, -0.8 * t);
    burst(d.pos.clone().setY(0.1), 2, PARTICLE.tide, 3, { size: 0.12, grav: 3 });
  });
  sound.music = 1;
  floorUniforms.uPull.value.w = 0;
  // straight up, mouth first
  const p = d.pos.clone();
  shots.giant(p, 5.6, 0.7);
  impact(0.07, a.K.color);
  splash(p, 1.4);
  rubble(p, 90, 8, 15);
  crater(p.x, p.z, 4, 0.55, 1.4, SCORCH.tide);
  shake(1);
  sfx.boom(1.4);
  hit(a, d, { dmg: 48, pow: 2, quiet: 1 });
  d.air = true;
  uniforms.uDark.value = 0.15;
  whale.visible = true;
  whale.rotation.set(-PI / 2, 0, 0);
  yield* tween(
    0.85,
    (t) => {
      whale.position.set(p.x, lerp(-7, 5.2, t), p.z);
      whale.rotation.z = t * 0.5;
      gape(t < 0.5 ? 1 : max(0, 1 - (t - 0.5) * 5));
      d.pos.set(p.x, max(0.3, whale.position.y + 3.6), p.z);
      d.pose('hang', 300);
      if (t > 0.66) d.vis(false);
      for (let i = 0; i < 12; i++) {
        const g = rand(PI * 2);
        puff(
          p.x + cos(g) * 1.8,
          rand(0.3, 5),
          p.z + sin(g) * 1.8,
          cos(g) * 3,
          rand(1, 8),
          sin(g) * 3,
          1,
          0.22,
          i % 3 ? PARTICLE.tide : PARTICLE.snow,
          -14,
        );
      }
      screen.trauma = max(screen.trauma, 0.4);
    },
    easeOut,
  );
  sim.slowTo = 0.35;
  yield* wait(0.18);
  sim.slowTo = 1;
  // and all of it comes down again
  const w0 = whale.position.clone(),
    q = vec3(p.x * 0.4 - 1, 0, p.z * 0.4 + 1.5);
  yield* tween(
    0.6,
    (t) => {
      whale.position.lerpVectors(w0, tmp.copy(q).setY(1.2), t);
      whale.rotation.x = lerp(-PI / 2, 0.12, t);
      for (let i = 0; i < 6; i++)
        puff(
          whale.position.x + rand(-2, 2),
          whale.position.y + rand(-2, 2),
          whale.position.z + rand(-3, 3),
          0,
          1,
          0,
          0.8,
          0.2,
          PARTICLE.tide,
          -12,
        );
    },
    easeIn,
  );
  splash(q, 1.6);
  d.pos.copy(q).setY(1);
  ruin(a, d, q, 200, { frame: '#dfeaff', size: 3.2, r: 4.5, deep: 0.6 });
  d.vis(true);
  uniforms.uDark.value = 0;
  launch(d, 4, 11, 6);
  whaleMat.u.uDisC.value.setRGB(0.2, 0.5, 1);
  yield* tween(1, (t) => {
    whaleMat.u.uDis.value = t;
    whale.position.y = 1.2 - t * 2;
    for (let i = 0; i < 9; i++)
      puff(
        q.x + rand(-2, 2),
        rand(2.5),
        q.z + rand(-4, 4),
        rand(-2, 2),
        rand(1, 5),
        rand(-2, 2),
        0.9,
        0.2,
        PARTICLE.tide,
        -9,
      );
  });
  whale.visible = false;
  a.pose('idle', 150);
  yield* wait(0.3);
}

export const calmSea = () => {
  surf.visible = whale.visible = false;
};
export { splash };
