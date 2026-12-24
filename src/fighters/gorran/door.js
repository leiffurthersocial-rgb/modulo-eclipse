import * as THREE from 'three';
import { sfx } from '../../audio/sfx.js';
import { sound } from '../../audio/synth.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
  abs,
  cos,
  easeOut,
  floor,
  hash,
  hypot,
  max,
  rand,
  random,
  sin,
  smooth,
  vec3,
} from '../../core/math.js';
import { tween, wait } from '../../core/sim.js';
import { hit } from '../../fight/combat.js';
import { launch, ruin, summon } from '../../fight/finale.js';
import { props, thing } from '../../fight/projectiles.js';
import { chain } from '../../fx/chain.js';
import { rubble } from '../../fx/debris.js';
import { SCORCH } from '../../fx/elements.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { scene } from '../../render/renderer.js';
import { screen, shake } from '../../render/screen.js';
import { uniforms } from '../../render/uniforms.js';
import { Vox, mesh, voxMat } from '../../render/voxels.js';
import { crater, wave } from '../../world/floor.js';
import { beamGeo, ironMat } from './bonds.js';
// What he was chained to, all that time: a door, and somebody had to keep it shut.
const V = 0.15;
const W = 27;
const H = 50;
const GLOW = '#8a7cff';
const iron = (x, y, z) => (hash(x, y, z) > 0.8 ? '#5c6074' : hash(x, y, z) > 0.35 ? '#3c3f50' : '#2c2e3c');
const edge = (x, y, z) => (hash(x, y, z) > 0.7 ? '#a4a9c0' : '#7c8198');

const doorMat = voxMat(V, { rough: 0.45, metal: 0.4, bev: 0.6, rim: '#4038a0' });

const frameGeo = (() => {
  const v = new Vox();
  for (const s of [-1, 1]) {
    const x = s > 0 ? W + 1 : -W - 8;
    v.box(x, 0, -5, x + 6, H + 2, 4, iron);
    for (let y = 4; y < H; y += 9) v.box(x - (s < 0 ? 0 : 1), y, -6, x + 7 - (s < 0 ? 0 : 1), y + 1, 5, edge);
    // rings, one above the other, where the chains go
    for (const y of [14, 34])
      v.box(x + 1, y, 5, x + 5, y + 4, 7, (X, Y) =>
        abs(X - x - 3) > 1 || Y == y || Y == y + 4 ? edge(X, Y, 0) : undefined,
      );
  }
  // the lintel, and a row of names: everybody who had this work before him
  v.box(-W - 10, H + 3, -6, W + 9, H + 11, 5, iron).box(-W - 12, H + 12, -7, W + 11, H + 14, 6, edge);
  for (let i = -W - 6; i < W + 5; i += 5) {
    const n = 2 + floor(hash(i, 7) * 3);
    v.box(i, H + 5, 6, i, H + 5 + n, 6, GLOW, 1.6).box(i, H + 7, 6, i + 2, H + 7, 6, GLOW, 1.6);
  }
  v.box(-W - 9, -2, -6, W + 8, 0, 6, iron);
  return v.geo(V);
})();

/** One half, hinged at x = 0 and reaching towards +X, or the other way for s = -1. Together they draw a lock. */
const leaf = (s) => {
  const v = new Vox();
  for (let i = 0; i < W; i++) {
    const x = s > 0 ? i : -1 - i,
      // from the middle of the closed door
      m = W - i - 0.5;
    for (let y = 1; y < H + 2; y++) {
      const rim = i < 2 || y < 4 || y > H - 2 || (y % 16 < 2 && m > 14);
      v.box(x, y, -2, x, y, 1, rim ? edge : iron);
      if ((i == 5 || i == 22) && y % 5 == 3) v.box(x, y, 2, x, y, 2, edge);
      const bow = hypot(m, y - 33),
        body = m < 13 && y > 13 && y < 32,
        hole = hypot(m, y - 25) < 3.4 || (m < 1.6 + (25 - y) * 0.16 && y > 16 && y < 25);
      if (body || (bow > 7 && bow < 10.5 && y >= 32)) v.box(x, y, 2, x, y, 3, hole ? '#000' : edge);
      if (body && hole) v.set(x, y, 4, GLOW, 5);
    }
  }
  return v.geo(V);
};
const leafL = leaf(1);
const leafR = leaf(-1);

/** What there is on the other side: nothing, and in the middle of it something that is awake. */
const darkGeo = new Vox().box(-W, 1, -1, W - 1, H + 1, -1, '#010004').geo(V);
const eyeGeo = (() => {
  const v = new Vox();
  for (let x = -19; x < 19; x++)
    for (let y = -11; y < 11; y++) {
      const lid = 11 * (1 - ((x + 0.5) / 19) ** 2),
        r = hypot(x + 0.5, y + 0.5);
      if (abs(y + 0.5) > lid) continue;
      const slit = abs(x + 0.5) < 3 * (1 - abs(y + 0.5) / 11) + 0.3;
      const [c, e] = slit
        ? ['#05020c', 0]
        : r < 4.5
          ? ['#fff', 2.4]
          : r < 9.5
            ? [GLOW, 3]
            : [hash(x, y) > 0.7 ? '#4a3cc0' : '#2a2070', 1.1];
      v.set(x, y, slit ? 1 : 0, c, e);
    }
  return v.geo(V);
})();

/** He lets go of it. Only for a moment, and only because somebody asked for it. */
export function* heWasTheLock(a, d) {
  yield* summon(a, 'He Was the Lock', { pose: 'bow' });
  const Z = -6.4,
    G = new THREE.Group(),
    L = mesh(leafL, doorMat),
    R = mesh(leafR, doorMat),
    eye = mesh(eyeGeo, doorMat),
    // a door that has already lost some of its locks opens further
    open = 1.3 + 0.12 * (a.locks || 0),
    ajar = (w) => {
      L.rotation.y = -w;
      R.rotation.y = w;
    };
  L.position.set(-W * V, 0, 0);
  R.position.set(W * V, 0, 0);
  eye.position.set(0, 3.6, -0.5);
  eye.scale.set(1.25, 0.01, 1);
  const dark = mesh(darkGeo, doorMat);
  dark.position.z = -0.6;
  G.add(mesh(frameGeo, doorMat), L, R, dark, eye);
  G.position.set(0, -10, Z);
  scene.add(G);
  props.push(G);
  a.pos.set(-0.9, 0, -2.2);
  d.pos.set(2.3, 0, 2.6);
  a.face(d.pos);
  d.face(a.pos);
  const n = vec3(0, 0, 1),
    // from the four rings to his wrists and his back
    ends = [
      [-1, 14],
      [1, 14],
      [-1, 34],
      [1, 34],
    ].map(
      ([s, y]) =>
        () =>
          vec3(s * (W + 4) * V, y * V + G.position.y + 0.3, Z + 1),
    ),
    on = () => [a.at(a.handR), a.at(a.handL), a.at(a.b.tor), a.at(a.b.tor)],
    held = (o) => on().forEach((p, i) => ends[i]().y > 0 && chain(ends[i](), p, { size: 0.4, ...o }));

  shots.giant(vec3(0, 0, -2), 3.8, 0.24);
  sfx.crumble();
  sfx.bell(1.4, 49);
  a.pose('bear', 260);
  yield* tween(
    1,
    (t) => {
      G.position.y = -10 * (1 - t);
      screen.trauma = max(screen.trauma, 0.3);
      rubble(vec3(rand(-5, 5), 0.2, Z + 1), 1, 5, 7);
      puff(rand(-5, 5), 0.2, Z + rand(0, 1.5), 0, rand(1, 3), 0, 1, 0.4, PARTICLE.dust, 0);
      a.shakeT = 0.04;
      held();
      d.pose('guard', 200);
    },
    easeOut,
  );
  G.position.y = 0;
  wave(vec3(0, 0, Z + 1), 0.8);
  sfx.thud(1.5);
  // It knows that he is standing there. It has known him for a very long time
  for (let i = 0; i < 3; i++) {
    sfx.heart(1.2);
    sfx.thud(1 + i * 0.2);
    shake(0.35 + i * 0.12);
    a.pose(i % 2 ? 'bear' : 'crouch', 900);
    // one lock on him, one on the door
    const o = a.turning[i];
    if (o?.visible) burst(a.at(o), 30, PARTICLE.chain, 8, { size: 0.13, life: 0.6 });
    burst(vec3(0, 2 + i, Z + 0.8), 26, PARTICLE.metal, 9, { size: 0.15, life: 0.8, grav: -12 });
    burst(vec3(0, 3, Z + 0.8), 20, PARTICLE.chain, 6, { size: 0.16, life: 0.7 });
    if (i == 1) shots.close(a, 0.4, 6);
    yield* tween(0.34, (t) => {
      // blows from the inside
      ajar(0.1 * (i + 1) * sin(t * PI));
      a.pos.z = -2.2 + 0.35 * sin(t * PI) + i * 0.12;
      held();
      glow(vec3(0, 3.4, Z + 0.7), (1 + i) * 2 * sin(t * PI), a.c, 0.5);
    });
  }
  // and he is so tired of it
  sound.music = 0;
  a.pose('idle', 160);
  yield* tween(0.4, () => held());
  held({ life: 1 });
  a.pose('win', 200);
  sfx.crumble();
  shots.giant(vec3(0.4, 0, -2), 3.4, -0.22);
  uniforms.uDark.value = 0.5;
  const p0 = a.pos.clone();
  sfx.drone();
  yield* tween(
    0.85,
    (t) => {
      a.pos.lerpVectors(p0, vec3(-4.2, 0, -2.6), t);
      ajar(open * t);
      eye.scale.y = max(0.01, 1.35 * smooth(max(0, t * 2 - 1)));
      d.pose('open', 120);
      d.face(G.position);
      glow(vec3(0, 3.6, Z + 0.4), 2 + t * 3, a.c, 0.35);
    },
    smooth,
  );
  a.face(d.pos);
  yield* wait(0.25);
  sound.music = 1;
  uniforms.uDark.value = 0.2;

  // It has chains as well. It has had his for company
  const limb = () => [d.handL, d.handR, d.b.lk, d.b.rk, d.b.tor, d.b.pel].map((q) => d.at(q)),
    from = [...Array(6)].map((_, i) => vec3(cos(i * 1.05) * 1.9, 3.4 + sin(i * 1.05) * 2, Z - 0.2)),
    grip = (k) => {
      const l = limb();
      for (let i = 0; i < k; i++) chain(from[i], l[i], { size: 0.32 });
    },
    c = d.pos.clone();
  for (let i = 0; i < 6; i++) {
    sfx.whoosh(0.7);
    yield* tween(0.085, (t) => {
      grip(i);
      chain(from[i], from[i].clone().lerp(limb()[i], t), { size: 0.32 });
    });
    sfx.block();
    burst(limb()[i], 12, PARTICLE.chain, 6, { size: 0.12, life: 0.4 });
    hit(a, d, { dmg: 9, pow: i % 2, react: ['hit', 'gut', 'winded'], stop: 0.03 });
    d.pos.copy(c);
  }
  // all the way across the floor, holding on to whatever there is
  shots.giant(vec3(0.2, 0, -3), 2.1, 0.32);
  d.face(vec3(0, 0, 20));
  const mouth = vec3(0, 0.5, Z + 1.3);
  let last = 0;
  d.air = true;
  yield* tween(
    1.15,
    (t, e) => {
      d.pos.lerpVectors(c, mouth, t).y = 0.12 + 0.4 * smooth(max(0, t * 3 - 2));
      d.pose('down', 500);
      grip(6);
      d.shakeT = 0.04;
      eye.position.x = sin(e * 5) * 0.12;
      screen.trauma = max(screen.trauma, 0.22);
      burst(d.pos, 4, PARTICLE.dust, 3, { size: 0.25, life: 0.7 });
      if (e - last > 0.2) {
        last = e;
        crater(d.pos.x, d.pos.z, 0.9, 0.15, 0.8, SCORCH.chain);
        rubble(d.pos, 6, 4, 5);
        hit(a, d, { dmg: 7, pow: 0, quiet: 1, still: true, stop: 0 });
      }
    },
    // slowly at first. They are strong, for a visitor
    (t) => t * t * (2 - t),
  );
  // Enough. Nobody knows this door the way he does
  a.pose('dash', 2400);
  sfx.roar();
  const p1 = a.pos.clone(),
    at = vec3(0, 0, Z + 3.4);
  shots.giant(vec3(0, 0, -4), 3, 0.1);
  yield* tween(0.14, (t) => {
    a.pos.lerpVectors(p1, at, t);
    grip(6);
  });
  a.face(vec3(0, 0, -20));
  a.pose('open', 1600);
  yield* tween(0.24, () => {
    grip(6);
    d.pose('hang', 700);
    glow(a.at(a.handR), 1.8, a.c, 0.7);
    glow(a.at(a.handL), 1.8, a.c, 0.7);
  });
  a.pose('cross', 3600);
  sfx.whoosh(1.6);
  yield* tween(0.09, (t) => ajar(open * (1 - t * t)));
  ajar(0);
  eye.scale.y = 0.01;
  uniforms.uDark.value = 0;
  // The bar goes back where it belongs
  const bar = thing(beamGeo, ironMat);
  bar.scale.setScalar(2.2);
  bar.position.set(0, 2.1, Z + 1);
  sfx.bell(1.7, 44);
  sfx.parry(true);
  const e = vec3(0, 0, Z + 2);
  d.air = false;
  d.pos.set(0, 0.4, Z + 1.9);
  ruin(a, d, e, 172, { frame: '#d8d0ff', r: 4.4, deep: 0.8 });
  burst(vec3(0, 3.4, Z + 1), 130, PARTICLE.metal, 15, { size: 0.18, life: 1, grav: -13, dir: n });
  launch(d, 3.5, 9, 11);
  a.pos.set(-1.6, 0, Z + 3.2);
  yield* wait(0.55);
  // His back against it, out of habit
  a.face(d.pos);
  a.pose('idle', 160);
  yield* tween(
    0.75,
    (t) => {
      G.position.y = -10.5 * t;
      bar.position.y = 2.1 - 10.5 * t;
      if (random() < 0.6) rubble(vec3(rand(-5, 5), 0.2, Z + 1), 1, 3, 5);
    },
    (t) => t * t,
  );
  G.removeFromParent();
  bar.removeFromParent();
}
