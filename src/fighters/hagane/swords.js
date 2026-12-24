import * as THREE from 'three';
import { sfx } from '../../audio/sfx.js';
import { sound } from '../../audio/synth.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
  atan2,
  clamp,
  cos,
  easeOut,
  floor,
  hash,
  lerp,
  max,
  min,
  rand,
  random,
  sin,
  smooth,
  sqrt,
  vec3,
} from '../../core/math.js';
import { tmpMatrix, tmpQuat, tmpScale } from '../../core/scratch.js';
import { run, sim, tween, wait } from '../../core/sim.js';
import { Fighter } from '../../fight/Fighter.js';
import { ghosts } from '../../fight/bout.js';
import { clampToArena, direction, hit, parried, slip, strike } from '../../fight/combat.js';
import { domain, launch, ruin, summon, undomain } from '../../fight/finale.js';
import { bladeGeo } from '../../fight/projectiles.js';
import { afterimage } from '../../fx/afterimage.js';
import { rubble } from '../../fx/debris.js';
import { beam, beams } from '../../fx/decals.js';
import { SCORCH } from '../../fx/elements.js';
import { glow } from '../../fx/halos.js';
import { bolt } from '../../fx/lightning.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { spike } from '../../fx/spikes.js';
import { scene } from '../../render/renderer.js';
import { screen, shake } from '../../render/screen.js';
import { uniforms } from '../../render/uniforms.js';
import { voxMat } from '../../render/voxels.js';
import { crater, filings, wave } from '../../world/floor.js';
// A field of swords that belong to whoever calls them
const N = 150;
const mat = voxMat(0.05, { bev: 0, rough: 0.25, metal: 0.6, rim: '#ffb890' });
const field = new THREE.InstancedMesh(bladeGeo, mat, N);
field.visible = false;
field.frustumCulled = false;
field.castShadow = true;
field.layers.enable(1);
scene.add(field);

const S = [...Array(N)].map(() => ({ p: vec3(), q: new THREE.Quaternion(), s: 0, h: 0 }));
const Z = vec3(0, 0, 1);
const V = vec3();
const aim = (s, dir, k = 1) => s.q.slerp(tmpQuat.setFromUnitVectors(Z, V.copy(dir).normalize()), k);
const draw = () => {
  S.forEach((s, i) => field.setMatrixAt(i, tmpMatrix.compose(s.p, s.q, tmpScale.setScalar(s.s))));
  field.instanceMatrix.needsUpdate = true;
};
export const sheathe = () => (field.visible = false);

const spark = (p, n = 8) => burst(p, n, PARTICLE.gold, 6, { size: 0.05, life: 0.4, grav: -12 });

export function* tenThousand(a, d) {
  yield* domain(a, 'Domain: Ten Thousand Swords');
  sfx.bell(1, 98);
  const c = clampToArena(d.pos.clone(), 4);
  d.pos.copy(c);
  a.pos.copy(clampToArena(c.clone().addScaledVector(direction(c, a.pos), 5.5), 10));
  a.face(c);
  d.face(a.pos);
  // a hill of graves: every sword somebody left behind
  S.forEach((s, i) => {
    const g = i * 2.4,
      r = 2.6 + 9 * sqrt(i / N),
      z = sin(g) * r;
    // none of them between the fight and the lens
    s.p.set(cos(g) * r, 0, z > 3.4 ? -z : z);
    s.h = 0.7 + hash(i, 3) * 0.5;
    s.s = 0;
    s.q.setFromUnitVectors(Z, V.set(hash(i, 1) - 0.5, -2.2, hash(i, 2) - 0.5).normalize());
  });
  field.visible = true;
  shots.giant(vec3(0, 0, -1), 4.6, 0.3);
  d.pose('guard', 200);
  a.pose('idle', 200);
  sfx.crumble();
  yield* tween(1.1, (t, e) => {
    S.forEach((s, i) => {
      const k = clamp(t * 1.8 - (i / N) * 0.8);
      s.s = 1.15 * smooth(k) * (0.8 + s.h * 0.3);
      s.p.y = s.h * 1.15 - (1 - easeOut(k)) * 1.5;
    });
    draw();
    screen.trauma = max(screen.trauma, 0.2 * (1 - t));
    if (random() < 0.3) spark(S[floor(rand(N))].p, 4);
  });
  // he walks through and uses whichever is nearest, and leaves it behind when it breaks
  const steps = a.K.combo;
  shots.flurry(d);
  for (let i = 0; i < 7; i++) {
    const g = i * 2.3 + 0.6;
    const s = S[i * 3];
    afterimage(a, 0.35);
    a.pos.copy(clampToArena(d.pos.clone().add(vec3(cos(g) * 1.9, 0, sin(g) * 1.9)), 10));
    a.face(d.pos);
    a.yaw = a.yawTo;
    s.s = 0;
    draw();
    if (i % 3 == 1) {
      d.face(a.pos);
      d.pose(i % 2 ? 'cross' : 'sl2', 2400);
      a.pose(i % 2 ? 'sl' : 'slam', 2400);
      yield* wait(0.07);
      parried(d, a, i == 4 ? 1 : 0);
      rubble(d.chest(), 6, 5, 5, 0.1);
      yield* wait(0.1);
    } else yield* strike(a, d, steps[i % 5], { dmg: 12, pow: 1, stay: 1, rest: 0.08 });
  }
  // then he puts his hand up, and all of them listen
  a.pos.copy(clampToArena(d.pos.clone().addScaledVector(direction(d.pos, a.pos), 5), 10));
  a.face(d.pos);
  a.pose('up1', 400);
  d.pose('open', 200);
  shots.giant(d.pos, 5, -0.25);
  sfx.hum(1.4, 70, 520);
  filings(d.pos, 3, 5, 1, 'metal', 1.4);
  const from = S.map((s) => s.p.clone()),
    to = S.map((s, i) => {
      const y = 0.25 + 0.75 * hash(i, 9),
        g = i * 2.4,
        r = 6.2 + 1.6 * hash(i, 4);
      return vec3(d.pos.x + cos(g) * r * sqrt(1 - y * y), 1 + y * r, d.pos.z + sin(g) * r * sqrt(1 - y * y));
    });
  yield* tween(1.4, (t) => {
    const at = d.chest();
    S.forEach((s, i) => {
      const k = smooth(clamp(t * 1.5 - hash(i, 5) * 0.5));
      s.p.lerpVectors(from[i], to[i], k);
      if (s.s < 0.9) s.s += 0.05;
      aim(s, V.copy(at).sub(s.p), k * 0.25);
    });
    draw();
    screen.trauma = max(screen.trauma, 0.1 + t * 0.2);
  });
  sound.music = 0;
  yield* wait(0.3);
  a.pose('slam', 1400);
  sound.music = 1;
  sfx.whoosh(1.3);
  const start = S.map((s) => s.p.clone());
  let n = 0;
  yield* tween(1.25, (t) => {
    const at = d.chest();
    S.forEach((s, i) => {
      const u = (t * 1.7 - hash(i, 6) * 0.95) / 0.3;
      if (u <= 0 || s.s == 0) return;
      s.p.lerpVectors(start[i], at, min(1, u * u));
      if (u >= 1) {
        s.s = 0;
        spark(at, 5);
        if (n++ % 24 == 5) hit(a, d, { dmg: 9, pow: 1, react: ['hit', 'gut', 'hit2'] });
      }
    });
    draw();
    screen.trauma = max(screen.trauma, 0.35);
  });
  // one is left, and it is not a small one
  const big = S[0],
    q = d.pos.clone();
  field.visible = true;
  S.forEach((s) => (s.s = 0));
  big.s = 5.4;
  big.q.setFromUnitVectors(Z, V.set(0, -1, 0));
  d.pose('kneel', 200);
  shots.giant(q, 5, 0.4);
  sfx.charge(0.4);
  yield* tween(0.5, (t) => {
    big.p.set(q.x, 26 - 18 * t * t, q.z);
    draw();
    crater(q.x, q.z, 1 + t, 0, 1.2, SCORCH.metal);
  });
  run(undomain(a));
  yield* tween(0.07, (t) => {
    big.p.y = 8 - 3.4 * t;
    draw();
  });
  ruin(a, d, q, 178, { frame: '#ffd8c0', r: 4.2, deep: 0.6 });
  sfx.bell(1.4, 82);
  launch(d, 5, 9, 4);
  yield* tween(1.2, (t) => {
    big.p.y = 4.6 + sin(t * 60) * 0.06 * (1 - t);
    if (t > 0.6) big.s = 5.4 * (1 - (t - 0.6) / 0.4);
    draw();
  });
  field.visible = false;
  a.pose('idle', 150);
  yield* wait(0.3);
}

export function* ironGiant(a, d) {
  yield* summon(a, 'The Iron Remembers', {
    pose: 'kneel',
    time: 1.1,
    step(t) {
      filings(a.pos, 2 + floor(t * 4), 7, t, 'metal', 0.3);
      for (let i = 0; i < 4; i++) {
        const g = rand(PI * 2),
          r = rand(2, 6);
        puff(cos(g) * r, 0.1, sin(g) * r, 0, rand(2, 6) * t, 0, 0.7, rand(0.06, 0.16), PARTICLE.metal, -4);
      }
    },
  });
  const c = clampToArena(d.pos.clone(), 3.5),
    n = direction(a.pos, c),
    // at the back, so that all of it can be seen
    home = vec3(c.x - (n.x < 0 ? -1 : 1) * 4.6, 0, -7.2);
  d.pos.copy(c);
  a.pos.copy(home).addScaledVector(direction(home, c), 1.8);
  a.face(c);
  // every nail, plate and blade in the ground stands up as one body
  const G = new Fighter(a.kind, { ghost: 1 }),
    K = 4;
  ghosts.push(G);
  G.root.scale.setScalar(K);
  G.m.u.uRim.value.set(a.K.rim);
  G.m.u.uTint.value.copy(a.m.u.uTint.value);
  G.m.u.uGlow.value = 1;
  G.b.rl.visible = G.b.ll.visible = false;
  const base = -a.K.leg * a.K.scale * K - 0.4;
  G.pos.copy(home).addScaledVector(direction(home, c), -0.8).y = base - 9;
  G.air = true;
  G.face(c);
  G.yaw = G.yawTo;
  G.pose('kneel').snap();
  // eyes and horns first. The rest of it can be guessed
  uniforms.uDark.value = 0.7;
  G.m.u.uGlow.value = 2.6;
  shots.under(d, 3.4, 4.2);
  d.face(home);
  d.pose('guard', 150);
  sfx.drone();
  sfx.roar();
  const y0 = G.pos.y;
  yield* tween(1.5, (t) => {
    G.pos.y = lerp(y0, base, smooth(t));
    G.pose(t > 0.5 ? 'idle' : 'kneel', 60);
    G.dis(0.75 * (1 - t), 'metal');
    a.air = true;
    a.pos.y = smooth(t) * 1.6;
    a.pose('seal', 160);
    for (let i = 0; i < 9; i++) {
      const g = rand(PI * 2);
      puff(
        home.x + cos(g) * 3.4,
        rand(0.2, 1),
        home.z + sin(g) * 3.4,
        cos(g) * 2,
        rand(3, 9),
        sin(g) * 2,
        1,
        rand(0.1, 0.3),
        random() < 0.5 ? PARTICLE.metal : PARTICLE.dust,
        -9,
      );
    }
    if (random() < 0.4) rubble(G.pos.clone().setY(0.1), 4, 5, 8);
    screen.trauma = max(screen.trauma, 0.35);
  });
  G.dis(0);
  shots.giant(c.clone().lerp(home, 0.5), 5.6, 0.3);
  run(
    tween(0.5, (t) => {
      uniforms.uDark.value = 0.7 * (1 - t);
      G.m.u.uGlow.value = 2.6 - 1.2 * t;
    }),
  );
  // two swings; they get out of the way of the first
  const swing = function* (w, s, dmg, side) {
    a.pose(w, 260);
    G.pose(w, 130);
    yield* wait(0.5);
    a.pose(s, 1200);
    G.pose(s, 620);
    sfx.whoosh(1.4);
    yield* wait(0.17);
    if (dmg) {
      hit(a, d, { dmg, pow: 2, react: ['hit', 'hit2'] });
      d.pos.copy(clampToArena(d.pos.clone().addScaledVector(n, 0.6), 7));
    } else {
      slip(d, a, 0);
      d.pos.copy(clampToArena(d.pos.clone().add(vec3(-n.z * 2.2, 0, n.x * 2.2)), 6));
    }
    sfx.boom(1);
    shake(0.7);
    const q = dmg ? d.pos : c;
    for (let i = 0; i < 9; i++) {
      const u = (i - 4) * 0.9,
        x = s == 'slam' ? q.x + n.x * u : q.x - n.z * u,
        z = s == 'slam' ? q.z + n.z * u : q.z + n.x * u;
      crater(x, z, 1.1, 0.35, 1, SCORCH.metal);
      if (i % 2) rubble(vec3(x, 0.1, z), 7, 5, 8);
      if (i % 2) spike('iron', vec3(x, 0, z), rand(0.6, 1.2), { tilt: 0.4, life: 2.2 });
    }
    wave(q, 0.7, 14);
    yield* wait(0.32 + side * 0);
  };
  yield* swing('slamW', 'slam', 0, 0);
  shots.giant(c, 4.4, 0.5);
  yield* swing('slW', 'sl', 34, 0);
  shots.giant(d.pos, 5, -0.3);
  yield* swing('sl2W', 'sl2', 34, 0);
  // both of them take the sword in two hands
  d.pose('kneel', 200);
  const q = d.pos.clone(),
    b = beams[4];
  uniforms.uDark.value = 0.35;
  shots.giant(q.clone().lerp(home, 0.4), 6, -0.1);
  a.pose('slamW', 160);
  G.pose('slamW', 90);
  sfx.charge(1);
  sfx.hum(1, 60, 700);
  yield* tween(1, (t) => {
    filings(q, 4, 5 + floor(t * 6), 1, 'metal', 0.2);
    const tip = G.at(G.handR).setY(G.pos.y + 14);
    glow(tip, 2 + t * 5, 'metal', 0.8);
    bolt(tip, tip.clone().add(vec3(rand(-4, 4), rand(-5, 0), rand(-4, 4))), {
      w: 0.05,
      life: 0.1,
      c: 'metal',
    });
    screen.trauma = max(screen.trauma, 0.15 + t * 0.25);
  });
  sound.music = 0;
  sim.slowTo = 0.3;
  yield* wait(0.1);
  sim.slowTo = 1;
  sound.music = 1;
  a.pose('slam', 1500);
  G.pose('slam', 800);
  yield* wait(0.13);
  uniforms.uDark.value = 0;
  const m = direction(home, q);
  ruin(a, d, q, 186, { frame: '#f4f8ff', size: 3.4, r: 4.6, deep: 0.8 });
  for (let i = 0; i < 26; i++) {
    const u = i * 0.42,
      s = rand(0.6, 1.6);
    for (const w of [-1, 1])
      spike('iron', vec3(home.x + m.x * u - m.z * w * s, 0, home.z + m.z * u + m.x * w * s), rand(0.7, 1.7), {
        a: atan2(m.x * w, -m.z * w),
        tilt: 0.7,
        life: rand(1.5, 2.6),
      });
  }
  launch(d, m.x * 6, 9, m.z * 6);
  yield* tween(0.35, (t) => beam(b, vec3(q.x, 0, q.z), vec3(q.x, 18, q.z), 0.8 * (1 - t) + 0.02, 'metal'));
  b.visible = false;
  // without him it is only scrap
  yield* tween(0.9, (t) => {
    G.dis(t, 'metal');
    G.pos.y = base - t * 3;
    if (random() < 0.7) rubble(vec3(home.x + rand(-3, 3), rand(2, 7), home.z + rand(-2, 2)), 4, 3, 2, 0.3);
    a.pos.y = 1.6 * (1 - smooth(t));
  });
  G.free_();
  ghosts.splice(ghosts.indexOf(G), 1);
  a.air = false;
  a.pos.y = 0;
  a.pose('idle', 150);
  yield* wait(0.3);
}
