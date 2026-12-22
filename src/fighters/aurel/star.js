import { screen } from '../../render/screen.js';
import * as THREE from 'three';
import { sfx } from '../../audio/sfx.js';
import { sound } from '../../audio/synth.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
  abs,
  atan2,
  cos,
  easeOut,
  hypot,
  max,
  min,
  noise,
  rand,
  sin,
  smooth,
  sqrt,
  vec3,
} from '../../core/math.js';
import { run, sim, tween, wait } from '../../core/sim.js';
import { clampToArena, dash, direction, hit, slip, strike } from '../../fight/combat.js';
import { domain, launch, ruin, summon, undomain } from '../../fight/finale.js';
import { afterimage } from '../../fx/afterimage.js';
import { blast } from '../../fx/blast.js';
import { rubble } from '../../fx/debris.js';
import { beam, beams } from '../../fx/decals.js';
import { SCORCH } from '../../fx/elements.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, puff } from '../../fx/particles.js';
import { scene } from '../../render/renderer.js';
import { uniforms } from '../../render/uniforms.js';
import { Vox, mesh, voxMat } from '../../render/voxels.js';
import { crater } from '../../world/floor.js';
// A sun small enough to throw, in two halves
const V = 0.3;
const halves = [new Vox(), new Vox()];
for (let x = -12; x < 12; x++)
  for (let y = -12; y < 12; y++)
    for (let z = -12; z < 12; z++) {
      const q = hypot(x + 0.5, y + 0.5, z + 0.5);
      if (q > 11.6 || (q < 9.6 && abs(y + 0.5) > 1)) continue;
      const n = noise(x * 0.25 + z * 0.13, y * 0.25 - z * 0.21);
      halves[y < 0 ? 0 : 1].set(
        x,
        y,
        z,
        q < 9.6 ? '#fff6dc' : n > 0.62 ? '#fff2c8' : n > 0.4 ? '#ffc868' : '#f08a30',
        n > 0.62 ? 2.2 : 1.3,
      );
    }
const fireMat = voxMat(V, { rim: '#ffd9a0', bev: 0 });
export const star = new THREE.Group();
const half = halves.map((v) => mesh(v.geo(V), fireMat));
half.forEach((m) => (m.castShadow = false));
star.add(...half);
star.visible = false;
scene.add(star);
const whole = () => half.forEach((m) => (m.position.set(0, 0, 0), m.rotation.set(0, 0, 0)));

const corona = (p, r, n = 10) => {
  for (let i = 0; i < n; i++) {
    const g = rand(PI * 2),
      h = rand(-1, 1),
      k = sqrt(1 - h * h),
      X = cos(g) * k,
      Z = sin(g) * k;
    puff(
      p.x + X * r,
      p.y + h * r,
      p.z + Z * r,
      X * 3,
      h * 3 + 1,
      Z * 3,
      rand(0.4, 0.9),
      rand(0.12, 0.34),
      PARTICLE.sun,
      0.5,
    );
  }
  glow(p, r * 3.4, 'sun', 0.55);
};

export function* endlessNoon(a, d) {
  yield* domain(a, 'Domain: Endless Noon');
  // a white sky, one sun straight overhead, and no shade anywhere
  whole();
  fireMat.u.uDis.value = 0;
  star.visible = true;
  star.scale.setScalar(1.15);
  star.position.set(0, 11.5, -5);
  const p = clampToArena(d.pos.clone(), 4);
  d.pos.copy(p);
  a.pos.copy(clampToArena(p.clone().addScaledVector(direction(p, a.pos), 6), 10));
  a.face(p);
  shots.giant(p, 4.6, 0.25);
  a.pose('idle', 200);
  d.pose('open', 200);
  sfx.beam(2.4);
  yield* tween(0.8, () => {
    star.rotation.y += 0.6 * sim.dt;
    corona(star.position, 4, 5);
  });
  // they try to reach him; it is a long way in this heat
  d.face(a.pos);
  yield* dash(d, clampToArena(a.pos.clone().addScaledVector(direction(a.pos, d.pos), 2), 10), {
    look: a.pos,
  });
  yield* strike(d, a, d.K.combo[0], { miss: true, stay: true });
  slip(a, d, 0);
  yield* wait(0.12);
  shots.flurry(d);
  // light falls like something with weight
  const b = beams[4];
  for (let i = 0; i < 6; i++) {
    const g = i * 2.4,
      last = i > 1,
      q = last ? d.pos.clone() : clampToArena(d.pos.clone().add(vec3(cos(g) * 2, 0, sin(g) * 2)), 11);
    if (!last) slip(d, a, i);
    sfx.chime(500 + i * 120);
    crater(q.x, q.z, 1.2, 0.16, 1.7, SCORCH.sun);
    if (last) hit(a, d, { dmg: 13, pow: 1, react: ['gut', 'winded'] });
    blast(q.clone().setY(0.2), 'sun', 0.5);
    yield* tween(0.2, (t) => beam(b, q, star.position, 0.55 * (1 - t) + 0.02, 'sun'));
  }
  b.visible = false;
  d.pose('kneel', 200);
  shots.giant(d.pos.clone().lerp(a.pos, 0.4), 5.6, 0.45);
  a.pose('up1', 400);
  sfx.charge(1);
  // he lifts one finger and the sun leans in to listen
  const s0 = star.position.clone(),
    hi = vec3(d.pos.x, 8.5, d.pos.z);
  yield* tween(1, (t) => {
    star.position.lerpVectors(s0, hi, smooth(t));
    star.scale.setScalar(1.15 - t * 0.75);
    star.rotation.y += (1.8 + t * 12) * sim.dt;
    corona(star.position, 4 * star.scale.x, 9);
    screen.trauma = max(screen.trauma, t * 0.4);
  });
  a.pose('slam', 1600);
  sim.slowTo = 0.3;
  yield* wait(0.12);
  sim.slowTo = 1;
  star.visible = false;
  const q = d.pos.clone();
  run(undomain(a));
  shots.giant(q, 5, -0.3);
  ruin(a, d, q, 186, { frame: '#fff4d8', flash: 0.6, r: 4.4, deep: 0.6 });
  d.air = true;
  yield* tween(0.8, (t, e) => {
    beam(
      b,
      vec3(q.x, -0.4, q.z),
      vec3(q.x, 26, q.z),
      (1.7 + sin(e * 50) * 0.1) * (1 - t) ** 0.6 + 0.02,
      'sun',
    );
    d.pos.y = 3 * easeOut(t);
    d.pose('open', 300);
    corona(vec3(q.x, 1, q.z), 1.4, 6);
  });
  b.visible = false;
  launch(d, 4, 4, 5);
  a.pose('idle', 150);
  yield* wait(0.4);
}

export function* sunComesDown(a, d) {
  yield* summon(a, 'The Sun Comes Down', { pose: 'up', time: 0.9 });
  const p0 = clampToArena(d.pos.clone(), 5),
    n = direction(a.pos, p0);
  d.pos.copy(p0);
  whole();
  fireMat.u.uDis.value = 0;
  star.visible = true;
  star.rotation.set(0, 0, 0);
  a.air = true;
  const y0 = a.pos.clone(),
    top = clampToArena(p0.clone().addScaledVector(n, -6.5), 10).setY(4.6);
  shots.giant(p0, 5.2, 0.35);
  sfx.drone();
  d.pose('guard', 150);
  yield* tween(1.5, (t, e) => {
    a.pos.lerpVectors(y0, top, smooth(min(1, t * 1.5)));
    a.pose('up', 200);
    star.scale.setScalar(0.05 + smooth(t) * 1.05);
    star.position.copy(a.pos).y += 2.4 + 3.6 * star.scale.x;
    star.rotation.y = e * 0.8;
    corona(star.position, 3.6 * star.scale.x, 12);
    // everything loose goes up to meet it
    for (let i = 0; i < 3; i++)
      puff(rand(-9, 9), 0.1, rand(-9, 9), 0, rand(3, 8), 0, 1.2, rand(0.04, 0.12), PARTICLE.dust, 1);
    screen.trauma = max(screen.trauma, 0.12 + t * 0.25);
  });
  a.pose('slam', 900);
  sfx.whoosh(1.2);
  const s0 = star.position.clone(),
    stop = p0.clone().addScaledVector(n, -2.6).setY(4.6);
  yield* tween(0.75, (t) => {
    star.position.lerpVectors(s0, stop, t * t);
    star.rotation.x += 3 * sim.dt;
    corona(star.position, 3.7, 12);
  });
  // they catch it. For a moment it looks as if they could hold it
  shots.wide(a, d);
  d.face(star.position);
  d.pose('brace', 900);
  sfx.boom(0.8);
  let k = 0;
  yield* tween(1.35, (t, e) => {
    const s = clampToArena(p0.clone().addScaledVector(n, t * 3.2), 10);
    d.pos.copy(s);
    star.position.copy(s).addScaledVector(n, -2.6).y = 4.6 - t * 0.5 + sin(e * 40) * 0.05;
    corona(star.position, 3.7, 12);
    crater(s.x, s.z, 1, 0.1, 1.6, SCORCH.sun);
    rubble(s, 1, 4, 7);
    d.shakeT = 0.1;
    screen.trauma = max(screen.trauma, 0.4);
    if (e > 0.2 + k * 0.28 && k < 4) {
      k++;
      hit(a, d, { dmg: 11, pow: 0, react: ['brace'] });
    }
  });
  // then he cuts it in half, with them behind it
  uniforms.uDark.value = 0.7;
  sound.music = 0;
  a.pos.copy(star.position).addScaledVector(n, -5.5).y = 3;
  a.face(d.pos);
  a.yaw = a.yawTo;
  a.pose('slW').snap();
  shots.beyond(a, d);
  sim.slowTo = 0.3;
  yield* wait(0.16);
  sim.slowTo = 1;
  sound.music = 1;
  const from = a.pos.clone(),
    to = clampToArena(d.pos.clone().addScaledVector(n, 3), 11);
  a.pose('sl', 4000);
  sfx.slice();
  for (let i = 1; i <= 6; i++) {
    a.pos.lerpVectors(from, to, i / 6);
    a.update(0);
    afterimage(a, 0.5);
    yield* wait(0.012);
  }
  a.air = false;
  a.pose('win', 160);
  uniforms.uDark.value = 0;
  screen.split = 0.9;
  star.rotation.set(0, atan2(n.x, n.z), 0.32);
  const q = d.pos.clone();
  ruin(a, d, q, 190, { frame: '#fff4d8', flash: 0.6, r: 4, deep: 0.5 });
  launch(d, n.x * 5, 10, n.z * 5);
  shots.giant(q, 3.4, 0.5);
  yield* tween(1.1, (t) => {
    screen.split = max(0, 0.9 - t * 3);
    half[1].position.set(t * 1.4, t * 2.2, 0);
    half[0].position.set(-t * 1.4, -t * 1.6, 0);
    half[1].rotation.z = -t * 0.7;
    half[0].rotation.z = t * 0.4;
    fireMat.u.uDis.value = t;
    corona(star.position, 3.4, 8);
  });
  screen.split = 0;
  star.visible = false;
  a.pose('idle', 150);
  yield* wait(0.3);
}
