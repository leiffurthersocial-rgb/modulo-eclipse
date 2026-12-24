import { thing } from '../../fight/projectiles.js';
import { lamp } from '../../render/lights.js';
import * as THREE from 'three';
import { sfx } from '../../audio/sfx.js';
import { sound } from '../../audio/synth.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
  abs,
  clamp,
  color,
  cos,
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
import { tmp, tmpMatrix, tmpQuat, tmpScale } from '../../core/scratch.js';
import { run, sim, tween, wait } from '../../core/sim.js';
import { clampToArena, direction, hit, parried, slip } from '../../fight/combat.js';
import { domain, launch, ruin, summon, undomain } from '../../fight/finale.js';
import { rubble } from '../../fx/debris.js';
import { arc, beam, beams, ring } from '../../fx/decals.js';
import { SCORCH } from '../../fx/elements.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, attractor, burst, puff } from '../../fx/particles.js';
import { spike } from '../../fx/spikes.js';
import { scene } from '../../render/renderer.js';
import { screen, shake } from '../../render/screen.js';
import { uniforms } from '../../render/uniforms.js';
import { Vox, voxMat } from '../../render/voxels.js';
import { crater } from '../../world/floor.js';
// The jar with its rising poison, and the eight heads
const CELL = 0.46;
const cells = [];
for (let x = -27; x <= 27; x++)
  for (let z = -27; z <= 27; z++) if (hypot(x, z) * CELL < 12.4) cells.push([x * CELL, z * CELL]);
const pool = new THREE.InstancedMesh(
  new THREE.BoxGeometry(CELL, 1, CELL).translate(0, -0.5, 0),
  new THREE.MeshStandardMaterial({
    roughness: 0.12,
    metalness: 0.1,
    emissive: '#3a0a34',
    emissiveIntensity: 0.8,
  }),
  cells.length,
);
pool.visible = false;
pool.frustumCulled = false;
pool.receiveShadow = true;
pool.layers.enable(1);
pool.setColorAt(0, color('#fff'));
scene.add(pool);
const DEEP = color('#5a1458');
const SHEEN = color('#ff62d8');
const mixed = color('#fff');

/** Poison standing `h` deep. Below zero it is out of sight. */
function fill(h, e, r = 13) {
  pool.visible = h > 0;
  cells.forEach(([x, z], i) => {
    const w = sin(x * 0.9 + e * 2.1) + sin(z * 1.1 - e * 1.7) + sin((x + z) * 0.6 + e),
      edge = hypot(x, z) < r ? 1 : 0;
    tmp.set(x, h + floor(w * 2.4) * 0.035, z);
    pool.setMatrixAt(i, tmpMatrix.compose(tmp, tmpQuat.identity(), tmpScale.set(edge, 1, edge)));
    pool.setColorAt(i, mixed.copy(DEEP).lerp(SHEEN, w > 2.1 ? 0.7 : w > 1.75 ? 0.3 : w > 1 ? 0.1 : 0));
  });
  pool.instanceMatrix.needsUpdate = pool.instanceColor.needsUpdate = true;
}

const V = 0.15;
const skin = (x, y, z) =>
  (x + z + y * 2 + 90) % 5 == 0 ? '#6a3a86' : hash(x, y, z) > 0.6 ? '#3a2250' : '#2a183c';
const ringVox = new Vox()
  .cb(10, -5, 4, 7, (x, y, z) => (y < -2 ? (z % 2 ? '#d0b8c8' : '#a88aa4') : skin(x, y, z)))
  .round(10, -5, 4, 7)
  .box(-1, 5, -2, 0, 6, 0, '#ff62d8', 1.6);
const headVox = new Vox()
  .cb(12, -2, 4, 12, skin)
  .round(12, -2, 4, 12)
  .cb(8, -2, 2, 8, skin, 0, 9)
  .cb(10, -3, -3, 12, '#c03a8a', 0.6);
const jawVox = new Vox()
  .cb(10, -2, 0, 12, '#c8aac0', 0, 0)
  .cb(6, -2, 0, 8, '#c8aac0', 0, 9)
  .cb(8, 1, 1, 10, '#ff62d8', 0.9, 0);
for (const s of [-1, 1]) {
  const X = (x) => (s < 0 ? -1 - x : x);
  headVox.box(min(X(5), X(6)), 2, 3, max(X(5), X(6)), 3, 5, '#ff8ae6', 6);
  headVox.box(X(3), -9, 11, X(3), -3, 12, '#fff2fa', 0.5).box(X(2), -5, 11, X(2), -3, 11, '#fff2fa', 0.5);
  // the hood
  for (let y = -6; y < 6; y++)
    for (let x = 5; x < 14 - abs(y) * 0.9; x++)
      headVox.box(
        X(x),
        y,
        -5 - (x >> 2),
        X(x),
        y,
        -4 - (x >> 2),
        x > 12 - abs(y) * 0.9 ? '#ff62d8' : skin(x, y, 0),
        x > 12 - abs(y) * 0.9 ? 1.3 : 0,
      );
}
const mat = voxMat(V, { rim: '#ff80e0', rough: 0.35 });
const HEADS = 8;
const LINKS = 26;
const headMesh = new THREE.InstancedMesh(headVox.geo(V), mat, HEADS);
const jawMesh = new THREE.InstancedMesh(jawVox.geo(V), mat, HEADS);
const linkMesh = new THREE.InstancedMesh(ringVox.geo(V), mat, HEADS * LINKS);
for (const m of [headMesh, jawMesh, linkMesh]) {
  m.visible = false;
  m.frustumCulled = false;
  m.castShadow = true;
  m.layers.enable(1);
  scene.add(m);
}
const O = new THREE.Object3D();
const P = vec3();
const Q = vec3();
const J = vec3();
/** Snake i from its hole at `b` to its head at `h`, bent towards the sky, looking at `look`. */
function snake(i, b, h, look, gape, s, e) {
  const bend = Math.max(2.5, h.y + 1.5),
    at = (t, o) => {
      const u = 1 - t;
      o.set(
        b.x * u * u * u + (b.x * 3 * u * u * t + (h.x * 0.6 + b.x * 0.4) * 3 * u * t * t) + h.x * t * t * t,
        -1.5 * u * u * u + bend * 3 * u * u * t + (bend + 0.8) * 3 * u * t * t + h.y * t * t * t,
        b.z * u * u * u + (b.z * 3 * u * u * t + (h.z * 0.6 + b.z * 0.4) * 3 * u * t * t) + h.z * t * t * t,
      );
      const w = sin(t * 7 - e * 3 + i) * 0.35 * t * u * 4;
      o.x += w;
      o.z -= w * 0.6;
    };
  for (let k = 0; k < LINKS; k++) {
    const t = k / LINKS;
    at(t, P);
    at(t + 1 / LINKS, Q);
    O.position.copy(P);
    O.lookAt(Q);
    const w = s * (1.05 - t * 0.4);
    O.scale.set(w, w, s * 0.9);
    O.updateMatrix();
    linkMesh.setMatrixAt(i * LINKS + k, O.matrix);
  }
  O.position.copy(h);
  O.lookAt(look);
  O.scale.setScalar(s);
  O.rotateX(-gape * 0.4);
  O.updateMatrix();
  headMesh.setMatrixAt(i, O.matrix);
  O.rotateX(gape * 1.05);
  O.position.add(J.set(0, -0.35 * s, 0));
  O.updateMatrix();
  jawMesh.setMatrixAt(i, O.matrix);
}
const flushSnakes = (on = true) => {
  for (const m of [headMesh, jawMesh, linkMesh]) {
    m.visible = on;
    m.instanceMatrix.needsUpdate = true;
  }
};
export const calmBrood = () => {
  pool.visible = false;
  flushSnakes(false);
};

/** Fumes and drops. */
export const spit = (p, n = 20, s = 1) => {
  burst(p, floor(n), PARTICLE.venom, 6 * s, { size: 0.12 * s, life: 0.9, grav: -12, up: 0.8 });
  glow(p, 2.2 * s, 'venom', 0.7, 0.25);
};

// What it is called after: ribs of thick glass, a lip, and somebody else's hand on the lid
const jarGeo = (() => {
  const v = new Vox(),
    R = 44;
  for (let k = 0; k < 280; k++) {
    const g = (k / 280) * PI * 2,
      x = floor(cos(g) * R),
      z = floor(sin(g) * R),
      rib = k % 28 < 3;
    if (rib)
      for (let y = 0; y < 38; y++) {
        const n = y > 27 ? 1 - (y - 27) * 0.022 : 1;
        v.box(
          floor(x * n),
          y,
          floor(z * n),
          floor(x * n) + 1,
          y,
          floor(z * n) + 1,
          y % 9 ? '#3c1636' : '#ff8ae8',
          y % 9 ? 0.25 : 1,
        );
      }
    for (const [y, n, e] of [
      [27, 1, 0.8],
      [38, 0.77, 1.2],
      [40, 0.79, 0.5],
    ])
      v.box(floor(x * n), y, floor(z * n), floor(x * n) + 1, y + 1, floor(z * n) + 1, '#d85ac4', e);
  }
  return v.geo(0.32);
})();

export function* theJar(a, d) {
  yield* domain(a, 'Domain: The Jar');
  const jar = thing(jarGeo, mat);
  const p0 = clampToArena(d.pos.clone(), 4);
  d.pos.copy(p0);
  a.pos.copy(clampToArena(p0.clone().addScaledVector(direction(p0, a.pos), 5), 9));
  a.face(d.pos);
  d.face(a.pos);
  a.pose('taunt', 200);
  d.pose('guard', 200);
  shots.giant(vec3(0, 0, -1), 4.6, 0.3);
  sfx.sink();
  let e = 0;
  const deep = 0.55;
  yield* tween(1.2, (t, s) => {
    fill(deep * smooth(t), (e = s));
    if (random() < 0.3) spit(vec3(rand(-8, 8), deep * t, rand(-8, 8)), 6, 0.5);
  });
  // she lets herself fall backwards and the surface closes
  a.pose('open', 300);
  yield* tween(0.35, (t) => {
    a.hov = -2.6 * t * t;
    fill(deep, (e += sim.dt));
  });
  spit(a.pos.clone().setY(deep), 40, 1);
  sfx.splash(0.8);
  a.vis(false);
  a.hov = 0;
  sound.music = 0;
  sfx.heart(1);
  shots.alone(d);
  d.pose('open', 80);
  yield* tween(0.7, (t) => {
    fill(deep, (e += sim.dt));
    // something goes round under it
    const g = t * 7;
    const w = d.pos.clone().add(vec3(cos(g) * 2, deep + 0.05, sin(g) * 2));
    ring(w, 0.8, 'venom', 0.4);
    // two eyes and a wake, just under the surface
    for (const s of [-0.16, 0.16])
      glow(vec3(w.x + cos(g) * s, deep + 0.12, w.z + sin(g) * s), 0.5, 'venom', 1);
    for (let i = 0; i < 4; i++) {
      const b = g - rand(0.1, 1.1);
      puff(
        d.pos.x + cos(b) * rand(1.7, 2.3),
        deep + 0.05,
        d.pos.z + sin(b) * rand(1.7, 2.3),
        0,
        rand(0.3, 1),
        0,
        0.5,
        rand(0.08, 0.2),
        PARTICLE.venom,
        -1,
      );
    }
    lamp(d.pos.clone().add(vec3(0, 3, -2.2)), 'venom', 60, 0.1);
    d.yawTo += 1.8 * sim.dt;
  });
  sound.music = 1;
  // up, cut, under again
  shots.flurry(d);
  for (let i = 0; i < 5; i++) {
    const g = i * 2.5 + 1,
      u = clampToArena(d.pos.clone().add(vec3(cos(g) * 1.5, 0, sin(g) * 1.5)), 9);
    a.pos.copy(u);
    a.face(d.pos);
    a.yaw = a.yawTo;
    a.vis(true);
    a.pose('duck').snap();
    spit(u.clone().setY(deep), 34, 1);
    sfx.splash(0.6);
    a.pose(i % 2 ? 'sl2' : 'upper', 2200);
    yield* tween(0.09, (t) => {
      a.hov = -1.8 * (1 - t);
      fill(deep, (e += sim.dt));
    });
    a.hov = 0;
    if (i == 1 || i == 3) {
      d.face(a.pos);
      parried(d, a, 0);
    } else {
      hit(a, d, { dmg: 15, pow: 1 });
      arc(d.chest(), 2, 'venom', [rand(-1, 1), rand(6), 0], 0.25);
    }
    lamp(d.pos.clone().add(vec3(0, 3, -2.2)), 'venom', 70, 0.35);
    yield* tween(0.27, () => fill(deep, (e += sim.dt)));
    yield* tween(0.1, (t) => {
      a.hov = -2.4 * t;
      fill(deep, (e += sim.dt));
    });
    a.hov = 0;
    a.vis(false);
    yield* tween(0.1, () => fill(deep, (e += sim.dt)));
  }
  d.pose('kneel', 120);
  // everything in the jar has eaten everything else. What is left fits on one fingertip
  const n = direction(d.pos, vec3(0.01, 0, 0.02));
  a.pos.copy(clampToArena(d.pos.clone().addScaledVector(n, 2.6), 9));
  a.face(d.pos);
  a.yaw = a.yawTo;
  a.vis(true);
  a.pose('up1', 200);
  shots.duel(a, d);
  sfx.hum(1.4, 500, 60);
  attractor.on = 0;
  yield* tween(1.4, (t, s) => {
    jar.scale.set(1 - t * 0.3, 1 - t * 0.35, 1 - t * 0.3);
    const f = a.at(a.handR).add(vec3(0, 0.25, 0));
    fill(deep * (1 - t), e + s, 13 * (1 - t * 0.6));
    for (let i = 0; i < 12; i++) {
      const g = rand(PI * 2),
        r = rand(2, 9) * (1 - t * 0.7);
      const x = a.pos.x + cos(g) * r,
        z = a.pos.z + sin(g) * r;
      puff(
        x,
        0.3,
        z,
        (f.x - x) * 2.2,
        (f.y - 0.3) * 2.4,
        (f.z - z) * 2.2,
        0.42,
        rand(0.05, 0.14),
        PARTICLE.venom,
        0,
        0,
      );
    }
    glow(f, 0.6 + t * 2.4, 'venom', 0.9);
    uniforms.uDark.value = t * 0.6;
  });
  pool.visible = false;
  sound.music = 0;
  // one touch
  const q0 = a.pos.clone(),
    q1 = d.pos.clone().addScaledVector(n, 1);
  a.pose('jab', 300);
  yield* tween(0.35, (t) => a.pos.lerpVectors(q0, q1, smooth(t)));
  sfx.tick(1);
  glow(d.chest(), 1.2, 'venom', 1, 0.5);
  d.pose('open', 60);
  yield* wait(0.25);
  a.pose('win', 120);
  a.yawTo += PI;
  shots.close(d, 0.5, 4.2);
  for (let i = 0; i < 3; i++) {
    sfx.heart(1.2);
    glow(d.chest(), 2 + i, 'venom', 1, 0.3);
    d.shakeT = 0.2;
    ring(d.chest(), 1.4 + i * 0.7, 'venom', 0.4, false);
    yield* wait(0.3 - i * 0.07);
  }
  sound.music = 1;
  uniforms.uDark.value = 0;
  jar.removeFromParent();
  run(undomain(a));
  const q = d.pos.clone();
  for (let i = 0; i < 12; i++)
    spike('venom', vec3(q.x + cos(i * 0.52) * 0.5, 0, q.z + sin(i * 0.52) * 0.5), rand(1, 2.4), {
      a: i * 0.52,
      tilt: 0.8,
      life: 1.5,
    });
  shots.giant(q, 4, 0.4);
  ruin(a, d, q, 190, { frame: '#ffd0f4', flash: 0.6 });
  launch(d, -n.x * 5, 10, -n.z * 5);
  yield* wait(1.1);
  a.pose('idle', 150);
}

export function* eightHeads(a, d) {
  yield* summon(a, 'Eight Heads, One Hunger', {
    pose: 'cast',
    time: 1.1,
    step(t) {
      const g = rand(PI * 2);
      crater(a.pos.x + cos(g) * 2 * t, a.pos.z + sin(g) * 2 * t, 0.7, 0.03, 1.4, SCORCH.venom);
      uniforms.uDark.value = t * 0.35;
    },
  });
  const c = clampToArena(d.pos.clone(), 2.5),
    n = direction(a.pos, c);
  a.pos.set(c.x - n.x * 3, 0, -6);
  a.face(c);
  d.pos.copy(c);
  // eight holes in a fan, at the back of the arena
  const g0 = -PI / 2 - n.x * 0.35,
    H = [...Array(HEADS)].map((_, i) => {
      const g = g0 + (i - 3.5) * 0.36,
        b = vec3(c.x + cos(g) * 9.5, 0, c.z + sin(g) * 9.5);
      return {
        b,
        rest: vec3(c.x + cos(g) * 6.4, 2.6 + ((i * 3) % 4) * 1.15, c.z + sin(g) * 6),
        h: vec3(b.x, -3, b.z),
        g: 0,
      };
    });
  const step = (e, s = 0.66) => {
    H.forEach((q, i) => snake(i, q.b, q.h, d.chest().lerp(q.h, 0.02), q.g, s, e));
    flushSnakes();
  };
  mat.u.uDis.value = 0;
  mat.u.uDisC.value.setRGB(1, 0.2, 0.7);
  shots.giant(c, 6, 0.35);
  sfx.roar();
  d.face(a.pos);
  d.pose('guard', 150);
  a.air = true;
  let e = 0;
  yield* tween(1.7, (t) => {
    e += sim.dt;
    H.forEach((q, i) => {
      const k = smooth(clamp(t * 1.6 - i * 0.07));
      q.h.lerpVectors(tmp.set(q.b.x, -3, q.b.z), q.rest, k);
      q.h.x += sin(e * 2 + i) * 0.35;
      q.h.y += sin(e * 1.6 + i * 2) * 0.3;
      if (k > 0.02 && k < 0.7) {
        if (random() < 0.4) rubble(q.b, 3, 4, 9);
        if (random() < 0.3) crater(q.b.x, q.b.z, 1.3, 0.2, 1.4, SCORCH.venom);
      }
    });
    step(e);
    // she stands on the fourth
    a.pos.copy(H[3].h).y += 0.6;
    a.pose('taunt', 160);
    screen.trauma = max(screen.trauma, 0.3 * (1 - t * 0.5));
  });
  uniforms.uDark.value = 0.1;
  // they do not take turns out of manners
  const order = [0, 6, 2, 7, 1, 5, 4];
  for (let i = 0; i < order.length; i++) {
    const q = H[order[i]],
      from = q.h.clone(),
      miss = i == 0 || i == 2,
      to = d.chest();
    if (i == 1) shots.giant(c, 3.2, -0.25);
    if (i == 4) shots.giant(c, 4.6, 0.3);
    q.g = 1;
    yield* tween(0.16, (t) => {
      q.h.lerpVectors(from, to, t * t);
      step((e += sim.dt));
    });
    q.g = 0;
    if (miss) {
      slip(d, a, i);
      d.pos.copy(
        clampToArena(d.pos.clone().add(vec3(-n.z * 1.6, 0, n.x * 1.6).multiplyScalar(i ? -1 : 1)), 6),
      );
      rubble(to.clone().setY(0.1), 14, 5, 8);
      crater(to.x, to.z, 1.4, 0.35, 1.5, SCORCH.venom);
      sfx.boom(0.6);
    } else {
      hit(a, d, { dmg: 15, pow: 1, react: ['hit', 'gut', 'hit2'] });
      spit(to, 26, 1);
    }
    shake(0.35);
    yield* tween(0.13, (t) => {
      q.h.lerpVectors(to, q.rest, smooth(t));
      step((e += sim.dt));
      a.pos.copy(H[3].h).y += 0.6;
    });
  }
  d.pose('winded', 150);
  // eight mouths, one target
  sfx.hum(0.9, 70, 600);
  shots.giant(c, 5.4, 0);
  yield* tween(0.9, (t) => {
    e += sim.dt;
    H.forEach((q) => {
      q.g = t;
      q.h.y += 0.7 * sim.dt;
      glow(q.h, 1 + t * 2.4, 'venom', 0.8);
    });
    step(e);
    a.pos.copy(H[3].h).y += 0.6;
    a.pose('up', 160);
  });
  a.pose('slam', 1500);
  sfx.beam(1.2);
  const q = d.pos.clone();
  d.pose('brace', 600);
  let k = 0;
  yield* tween(0.9, (t, s) => {
    e += sim.dt;
    step(e);
    H.forEach((o, i) => {
      if (i < 4) beam(beams[i], o.h, q.clone().setY(0.4), 0.13 + sin(s * 40 + i) * 0.03, 'venom');
      for (let j = 0; j < 3; j++) {
        const u = random();
        puff(
          lerp(o.h.x, q.x, u),
          lerp(o.h.y, 0.5, u),
          lerp(o.h.z, q.z, u),
          rand(-1, 1),
          rand(-1, 1),
          rand(-1, 1),
          0.4,
          rand(0.1, 0.24),
          PARTICLE.venom,
          -5,
        );
      }
    });
    crater(q.x + rand(-1, 1), q.z + rand(-1, 1), 1.2, 0.06, 1.7, SCORCH.venom);
    screen.trauma = max(screen.trauma, 0.4);
    if (s > 0.15 + k * 0.2 && k < 4) {
      k++;
      hit(a, d, { dmg: 8, pow: 0, react: ['brace', 'winded'] });
    }
  });
  beams.forEach((b) => (b.visible = false));
  // and all eight bite
  const from = H.map((o) => o.h.clone());
  yield* tween(0.2, (t) => {
    H.forEach((o, i) =>
      o.h.lerpVectors(from[i], tmp.set(q.x + cos(i) * 0.5, 0.8, q.z + sin(i) * 0.5), t * t),
    );
    step((e += sim.dt));
    a.pos.copy(H[3].h).y += 0.6 + 1.5 * t;
  });
  uniforms.uDark.value = 0;
  ruin(a, d, q, 180, { frame: '#ffd0f4', r: 4.4, deep: 0.7 });
  spit(q, 160, 2);
  launch(d, n.x * 6, 11, n.z * 6);
  const y = a.pos.clone(),
    home = clampToArena(q.clone().addScaledVector(n, -3.5), 9);
  yield* tween(1, (t) => {
    mat.u.uDis.value = t;
    H.forEach((o) => (o.h.y -= 2.4 * sim.dt));
    step((e += sim.dt));
    a.pos.lerpVectors(y, home, smooth(t));
  });
  flushSnakes(false);
  mat.u.uDis.value = 0;
  a.air = false;
  a.pos.y = 0;
  a.pose('idle', 150);
  yield* wait(0.3);
}
