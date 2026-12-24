import * as THREE from 'three';
import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
  abs,
  clamp,
  cos,
  easeIn,
  easeOut,
  floor,
  hash,
  hypot,
  rand,
  random,
  sin,
  smooth,
  vec3,
} from '../../core/math.js';
import { run, sim, tween, wait } from '../../core/sim.js';
import { hit } from '../../fight/combat.js';
import { launch, ruin, summon } from '../../fight/finale.js';
import { props } from '../../fight/projectiles.js';
import { crackIce } from './coffin.js';
import { afterimage } from '../../fx/afterimage.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, burst } from '../../fx/particles.js';
import { spike } from '../../fx/spikes.js';
import { scene } from '../../render/renderer.js';
import { shake } from '../../render/screen.js';
import { Vox, mesh, voxMat } from '../../render/voxels.js';
// Eight others stood on that wall. They froze where they stood, and nobody ever told them it was over.
const V = 0.11;
const N = 8;
const guardMat = voxMat(V, { rough: 0.35, metal: 0.25, bev: 0.5, rim: '#8ff6ff' });

/** A guard in a long coat and a crested helmet, looking along +Z. The spear is separate. */
const guardGeo = (() => {
  const v = new Vox(),
    coat = (x, y, z) =>
      hash(x >> 1, y >> 1, z) > 0.86 ? '#9fdfe8' : hash(x, y, z) > 0.5 ? '#24505e' : '#183844',
    plate = (x, y, z) => (hash(x, y, z) > 0.75 ? '#e4f4f4' : '#a9c8d2');
  for (let y = 0; y < 11; y++) v.cb(12 - floor(y / 3) * 2, y, y, 8 - floor(y / 5) * 2, coat);
  v.cb(10, 11, 17, 6, coat).cb(12, 15, 18, 7, plate).cb(16, 16, 18, 5, plate);
  v.box(-1, 8, 3, 0, 14, 3, '#8ffff0', 1.2);
  // arms, folded over where the spear stands
  v.box(5, 9, -1, 7, 15, 2, coat)
    .box(-8, 9, -1, -6, 15, 2, coat)
    .box(5, 8, 1, 7, 10, 4, plate)
    .box(-8, 8, 0, -6, 10, 3, plate);
  // helmet: a slit with somebody behind it
  v.cb(8, 19, 26, 8, plate)
    .box(-3, 22, 3, 2, 22, 4, '#0a1a20')
    .box(-3, 22, 4, -2, 22, 4, '#8ffff0', 5)
    .box(1, 22, 4, 2, 22, 4, '#8ffff0', 5);
  for (let i = 0; i < 9; i++)
    v.box(-1, 27, i - 5, 0, 28 + floor(2.6 * sin((i / 8) * PI)), i - 5, '#7fe6e0', 0.8);
  // years of icicles
  for (let x = -7; x < 7; x += 2) v.box(x, 14 - floor(hash(x, 3) * 5), 4, x, 15, 4, '#bdfff4', 0.5);
  return v.geo(V);
})();
/** Pivot in the hands, the point along +Z. */
const spearGeo = (() => {
  const v = new Vox().box(-1, -1, -14, 0, 0, 24, '#183844').box(-1, -1, 22, 0, 0, 24, '#c8d8dc');
  for (let i = 0; i < 10; i++) {
    const w = i < 3 ? i + 1 : (10 - i) * 0.45;
    v.box(-floor(w) - 1, -1, 25 + i, floor(w), 0, 25 + i, '#c4fff8', 1.6);
  }
  return v.geo(V);
})();
/** What they stood in all this time. */
const blockGeo = (() => {
  const v = new Vox();
  for (let y = 0; y < 34; y++) {
    const w = 10 - floor(hash(y >> 2, 1) * 2) - (y > 29 ? (y - 29) * 2 : 0);
    for (let x = -w; x < w; x++)
      for (const z of [-6, 6]) {
        const vein = hash(x >> 1, y >> 2, 5) > 0.93,
          // their outline, dark behind the ice
          man = hypot(x * 0.9, y - 23) < 5 || (y < 18 && abs(x) < 7);
        v.set(x, y, z, vein ? '#c8f4ff' : man ? '#0d2b35' : '#6fbccd', vein ? 0.8 : man ? 0 : 0.3);
        if (z > 0 && y == 22 && (x == -2 || x == 2)) v.set(x, y, z, '#8ffff0', 2.2);
      }
    for (let z = -5; z < 6; z++) v.set(-w, y, z, '#7fc4d2', 0.2).set(w - 1, y, z, '#7fc4d2', 0.2);
  }
  return v.geo(V);
})();

/** The Watch Is Not Over: they are woken one by one, and they still know the drill. */
export function* nightWatch(a, d) {
  yield* summon(a, 'The Watch Is Not Over', {
    pose: 'seal',
    step: () => burst(a.pos, 2, PARTICLE.snow, 4, { size: 0.12, life: 1 }),
  });
  const c = vec3(0, 0, 0.6),
    // a row on the wall, then most of a ring that leaves the camera its side
    post = (i) => vec3((i - 3.5) * 1.75, 0, -4.4),
    seat = (i, r) => {
      const g = PI * (1.12 - (i / (N - 1)) * 1.24);
      return vec3(c.x + cos(g) * r, 0, c.z - sin(g) * r);
    },
    M = [...Array(N)].map((_, i) => {
      const o = new THREE.Group(),
        man = mesh(guardGeo, guardMat),
        spear = mesh(spearGeo, guardMat),
        ice = mesh(blockGeo, guardMat);
      spear.position.set(0.72, 1.15, 0.36);
      spear.rotation.x = -PI / 2;
      man.visible = spear.visible = false;
      o.add(man, spear, ice);
      o.position.copy(post(i)).setY(-4.2);
      scene.add(o);
      props.push(o);
      return Object.assign(o, { spear, man, ice });
    });
  d.pos.copy(c);
  a.pos.set(-7.4, 0, -2.7);
  a.face(vec3(8, 0, -2.7));
  d.face(vec3(0, 0, -8));
  d.pose('guard', 300);
  shots.giant(vec3(0, 0, -2.4), 3.4, 0.16);
  sfx.crumble();
  yield* tween(0.75, (t) =>
    M.forEach((o, i) => {
      o.position.y = -4.2 * (1 - easeOut(clamp(t * 1.7 - abs(i - 3.5) * 0.18)));
      if (random() < 0.12) burst(post(i), 2, PARTICLE.snow, 4, { size: 0.14, life: 0.8 });
    }),
  );
  shake(0.3);
  // Down the row, with the flat of the sword against every block. Wake up
  a.pose('sl', 700);
  let woke = 0;
  yield* tween(0.95, (t) => {
    a.pos.x = -7.4 + 14 * t;
    burst(a.pos, 1, PARTICLE.snow, 2, { size: 0.12, life: 0.6 });
    while (woke < N && a.pos.x > post(woke).x) {
      const o = M[woke++];
      o.ice.visible = false;
      o.man.visible = o.spear.visible = true;
      crackIce(o.position.clone().setY(1.7), 0.6);
      sfx.glass(0.5 + woke * 0.06);
      a.pose(woke % 2 ? 'cross' : 'sl', 1500);
      glow(o.position.clone().setY(2.4), 1.6, 'ice', 0.8, 0.2);
    }
  });
  // About turn, forward, lower. One movement, eight times
  d.pose('open', 200);
  a.face(d.pos);
  const from = M.map((o) => o.position.clone());
  sfx.thud(0.8);
  let steps = 0;
  yield* tween(
    0.55,
    (t) => {
      M.forEach((o, i) => {
        const k = clamp(t * 1.25 - i * 0.03);
        o.position.lerpVectors(from[i], seat(i, 4.5), k).y = 0.16 * abs(sin(t * PI * 3));
        o.lookAt(c.x, o.position.y, c.z);
        o.spear.rotation.x = (-PI / 2) * (1 - smooth(clamp(t * 2 - 1)));
      });
      if (t * 3 > steps) {
        steps++;
        sfx.thud(0.7);
        shake(0.14);
      }
    },
    smooth,
  );
  shots.giant(c.clone().setY(0.4), 2.7, 0.3);
  // one after the other, from wherever they are not looking
  for (let i = 0; i < N; i++) {
    const n = (i * 3) % N,
      o = M[n],
      p = seat(n, 4.5),
      q = seat(n, 3.1);
    d.face(M[(n + 4) % N].position);
    sfx.whoosh(0.6);
    yield* tween(0.06, (t) => o.position.lerpVectors(p, q, t), easeIn);
    if (i == 2 || i == 5) {
      d.face(p);
      d.pose('parryR', 2400);
      sfx.parry();
      burst(d.chest(), 16, PARTICLE.ice, 7, { size: 0.09, life: 0.4 });
    } else hit(a, d, { dmg: 13, pow: 1, react: ['hit', 'hit2', 'gut'], still: true, stop: 0.03 });
    d.pos.copy(c);
    run(tween(0.12, (t) => o.position.lerpVectors(q, p, t)));
    yield* wait(0.05);
  }
  yield* wait(0.12);
  // all of them, and up
  sfx.gong();
  sfx.whoosh(1.4);
  d.free = false;
  d.air = true;
  yield* tween(0.09, (t) => M.forEach((o, i) => o.position.copy(seat(i, 4.5 - 1.3 * t))), easeIn);
  hit(a, d, { dmg: 26, pow: 1, react: ['launch'], still: true });
  crackIce(d.chest(), 0.8);
  yield* tween(
    0.3,
    (t) => {
      M.forEach((o) => (o.spear.rotation.x = -0.72 * t));
      d.pos.set(c.x, 2.2 * t, c.z);
      d.pose('hang', 500);
    },
    easeOut,
  );
  // The officer's part
  a.pos.set(c.x + 6.4, 0, c.z + 1.2);
  a.face(d.pos);
  a.yaw = a.yawTo;
  a.pose('slamW', 2400);
  sim.slowTo = 0.4;
  yield* wait(0.2);
  sim.slowTo = 1;
  const p0 = a.pos.clone(),
    p1 = vec3(c.x - 1.6, 0, c.z + 0.3);
  yield* tween(
    0.17,
    (t) => {
      a.pos.lerpVectors(p0, p1, t).y = 2.5 * sin(t * PI);
      afterimage(a, 0.24);
    },
    easeIn,
  );
  a.pos.copy(p1);
  a.pose('slam', 3000);
  d.pos.copy(c);
  d.air = false;
  sfx.glass(1.6);
  for (let i = 0; i < 12; i++)
    spike('ice', vec3(c.x + cos(i * 0.52) * 1.7, 0, c.z + sin(i * 0.52) * 1.7), rand(1.2, 2.5), {
      a: i * 0.52,
      tilt: 0.6,
      life: 1.5,
    });
  M.forEach((o) => (o.spear.rotation.x = -PI / 2));
  ruin(a, d, c, 172, { frame: '#e8ffff', r: 4.2 });
  launch(d, 5, 10, 6);
  yield* wait(0.5);
  // Dismissed. For now
  sfx.thud(0.8);
  yield* tween(
    0.6,
    (t) =>
      M.forEach((o, i) => {
        o.position.y = -4 * clamp(t * 1.5 - i * 0.06);
        if (random() < 0.2)
          burst(o.position.clone().setY(0.2), 2, PARTICLE.snow, 3, { size: 0.13, life: 0.8 });
      }),
    easeIn,
  );
  M.forEach((o) => o.removeFromParent());
}
