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
  floor,
  hash,
  hypot,
  lerp,
  max,
  min,
  pick,
  rand,
  sin,
  smooth,
  vec3,
} from '../../core/math.js';
import { run, tween, wait } from '../../core/sim.js';
import { direction, hit } from '../../fight/combat.js';
import { descend, domain, launch, ruin, summon, undomain } from '../../fight/finale.js';
import { thing } from '../../fight/projectiles.js';
import { legVox } from './body.js';
import { afterimage } from '../../fx/afterimage.js';
import { rubble } from '../../fx/debris.js';
import { SCORCH } from '../../fx/elements.js';
import { glow } from '../../fx/halos.js';
import { bolt, thread } from '../../fx/lightning.js';
import { PARTICLE, burst } from '../../fx/particles.js';
import { scene } from '../../render/renderer.js';
import { impact, shake } from '../../render/screen.js';
import { uniforms } from '../../render/uniforms.js';
import { Vox, voxMat } from '../../render/voxels.js';
import { crater, wave } from '../../world/floor.js';
// A needle the length of a street, a cocoon, and as much of her as fits into the picture.
const ROSE = '#ff6a98';
const line = (a, b, life = 0.05, w = 0.03) => thread(a, b, life, w, 'silk');

const needleGeo = (() => {
  const v = new Vox(),
    steel = (x, y, z) => (hash(x, y, z) > 0.93 ? '#fff4f6' : '#e8b4c4');
  for (let z = -40; z < 40; z++) {
    const w = z > 20 ? (40 - z) / 7 : z < -26 ? 4 : 2.6;
    for (let x = -4; x < 4; x++)
      for (let y = -3; y < 3; y++) {
        if (hypot(x + 0.5, y + 0.5) > w) continue;
        if (z < -28 && z > -38 && abs(x + 0.5) < 2) continue;
        v.set(x, y, z, z > 26 ? ROSE : steel(x, y, z), z > 26 ? 2.4 : 0.3);
      }
  }
  return v.geo(0.1);
})();
const steel = voxMat(0.1, { rough: 0.2, metal: 0.6, bev: 0.5, rim: '#ff9ab8' });

/** In, under, and out again, all the way across. Then it is pulled tight, and the room with it. */
export function* longSeam(a, d) {
  yield* summon(a, 'The Long Seam', { pose: 'up1' });
  const o = thing(needleGeo, steel),
    n = direction(a.pos, d.pos),
    s = vec3(-n.z, 0, n.x),
    dive = [],
    // over and under in long arcs, and the last one ends in them
    c = vec3(0, 0, 0),
    path = (u, out) => {
      const k = u * 4;
      return out
        .copy(c)
        .addScaledVector(n, -9 + u * 16)
        .addScaledVector(s, sin(k * 1.7) * 1.8 * (1 - u))
        .setY(sin(k * PI + 0.5) * 3 * (1 - u * 0.25) + 0.4);
    },
    q = vec3(),
    tail = [];
  d.pos.copy(c).addScaledVector(n, 4.6);
  a.pos.copy(c).addScaledVector(n, -6.8).addScaledVector(s, 2.4);
  a.face(d.pos);
  d.face(a.pos);
  shots.border(a, d, 11);
  a.pose('cast', 600);
  const strand = (w = 0.1) => {
    for (let i = 1; i < tail.length; i++)
      if (tail[i].y > -0.4 || tail[i - 1].y > -0.4) line(tail[i - 1], tail[i], 0.05, w);
    if (tail.length) line(a.at(a.handR), tail[0], 0.05, w * 0.6);
    // short ones on the floor between the holes. That is what makes it sewing
    for (let i = 1; i < dive.length; i++)
      for (let k = 0; k < 5; k++) {
        const p = dive[i - 1]
          .clone()
          .lerp(dive[i], (k + 0.2) / 5)
          .setY(0.08);
        line(p, p.clone().lerp(dive[i].clone().setY(0.08), 0.1 + k * 0.05), 0.05, w * 0.8);
      }
  };
  let was = 1,
    every = 0;
  yield* tween(
    2.3,
    (t) => {
      path(t * 0.86, o.position);
      path(t * 0.86 + 0.02, q);
      o.lookAt(q);
      o.scale.setScalar(min(1, t * 6));
      const under = o.position.y < 0 ? -1 : 1;
      if (under != was) {
        // through the floor. It is only cloth
        was = under;
        const p = o.position.clone().setY(0);
        dive.push(p);
        crater(p.x, p.z, 1.5, 0.3, 1.4, SCORCH.silk);
        rubble(p, 20, 6, 9);
        wave(p, 0.5);
        shake(0.35);
        sfx.thud(0.9);
        burst(p, 26, PARTICLE.silk, 7, { size: 0.15, life: 0.7 });
      }
      if (every++ % 4 == 0) tail.push(o.position.clone());
      strand();
      if (under < 0) wave(o.position, 0.12);
      glow(o.position, 1.5, 'silk', 0.4);
      d.pose(t > 0.6 ? 'brace' : 'guard', 300);
    },
    (t) => t,
  );
  // the last stitch goes through what is left
  const from = o.position.clone(),
    at = d.chest();
  a.pose('sl', 1600);
  sfx.whoosh(1.4);
  o.lookAt(at);
  yield* tween(0.14, (t) => {
    o.position.lerpVectors(from, at, t);
    strand();
  });
  tail.push(at.clone());
  impact(0.08, a.K.color, 1);
  hit(a, d, { dmg: 52, pow: 2, react: ['gut'] });
  sfx.slice();
  shots.lock(a, d);
  const out = at.clone().addScaledVector(n, 7).setY(5);
  o.lookAt(out);
  yield* tween(0.35, (t) => {
    o.position.lerpVectors(at, out, easeOut(t));
    strand();
    line(at, o.position, 0.05, 0.05);
    d.pose('gut', 300);
  });
  // she winds it round her hand, once
  a.pose('castW', 400);
  uniforms.uDark.value = 0.45;
  sound.music = 0;
  yield* tween(0.4, () => {
    strand(0.06);
    line(at, o.position, 0.05, 0.06);
    d.pose('kneel', 200);
  });
  uniforms.uDark.value = 0;
  sound.music = 1;
  a.pose('upper', 2600);
  shots.giant(vec3(0, 0.5, 0), 2, 0.4);
  sfx.crumble();
  sfx.slice();
  // everything between the holes is drawn together
  const p0 = d.pos.clone();
  for (const p of dive) {
    wave(p, 1, 14);
    rubble(p, 16, 8, 12);
  }
  d.air = true;
  yield* tween(0.26, (t) => {
    tail.forEach((p) => p.lerp(c.clone().setY(1.2), t * 0.45));
    strand(0.08);
    d.pos.lerpVectors(p0, c, t * t).y = sin(t * PI) * 1.6;
    d.pose('fly', 300);
  });
  d.air = false;
  d.pos.copy(c);
  o.removeFromParent();
  for (let i = 0; i < 12; i++) {
    const g = (i / 12) * PI * 2;
    bolt(vec3(c.x, 1, c.z), vec3(c.x + cos(g) * 6, 0.1, c.z + sin(g) * 6), {
      c: 'silk',
      w: 0.1,
      j: 0,
      fork: 0,
      life: 0.5,
    });
  }
  ruin(a, d, c.clone(), 186, { frame: '#ffe0ea', r: 4.6, deep: 0.8 });
  launch(d, n.x * 6, 11, n.z * 6);
  yield* wait(0.95);
}

const cocoonGeo = (() => {
  const v = new Vox();
  for (let y = -16; y < 16; y++) {
    const r = 9.4 * Math.sqrt(max(0, 1 - (y / 16.5) ** 2)) * (y > 0 ? 0.92 : 1);
    for (let x = -10; x < 10; x++)
      for (let z = -10; z < 10; z++) {
        const q = hypot(x + 0.5, z + 0.5);
        if (q > r || q < r - 1.8) continue;
        const wrap = (y * 2 + floor(atan2(z, x) * 2.6) + 90) % 7;
        v.set(x, y, z, wrap == 0 ? ROSE : wrap < 4 ? '#f2dfe4' : '#c9a9b4', wrap == 0 ? 0.9 : 0.05);
      }
  }
  return v.geo(0.085);
})();
const silk = voxMat(0.085, { rough: 0.7, rim: '#ff8ab0' });
const mothGeo = (() => {
  const v = new Vox();
  v.box(-1, -1, -3, 0, 0, 3, '#2a141e');
  for (let x = 1; x < 6; x++)
    for (let z = -3; z < 4; z++) {
      if (x + abs(z) > 7) continue;
      const m = x == 3 && abs(z) < 2;
      v.set(x, 0, z, m ? '#fff' : ROSE, m ? 3 : 0.8).set(-1 - x, 0, z, m ? '#fff' : ROSE, m ? 3 : 0.8);
    }
  return v.geo(0.06);
})();
const moths = new THREE.InstancedMesh(mothGeo, silk, 90);
moths.visible = false;
moths.frustumCulled = false;
moths.layers.enable(1);
scene.add(moths);
const o3 = new THREE.Object3D();
export const clearMoths = () => (moths.visible = false);

/** They will be something else when they come out. That takes about four seconds. */
export function* chrysalis(a, d) {
  yield* domain(a, 'Domain: The Sewing Room');
  const c = vec3(0.9, 0, 0),
    top = vec3(c.x, 14, c.z);
  d.pos.copy(c);
  a.pos.set(-2.6, 0, 1.2);
  a.face(d.pos);
  d.face(a.pos);
  shots.flurry(d);
  // round and round them, faster than she can be watched
  const o = thing(cocoonGeo, silk);
  o.scale.set(1, 0.01, 1);
  a.pose('grab', 700);
  let k = 0;
  a.air = true;
  yield* tween(1.35, (t, e) => {
    const g = -1.2 + t * t * 26;
    a.pos.set(c.x + cos(g) * 2, 0.2 + t * 1.6, c.z + sin(g) * 2);
    a.face(c);
    a.yaw = a.yawTo;
    if (floor(t * 30) % 3 == 0) afterimage(a, 0.18);
    line(a.at(a.handR), vec3(c.x, 0.3 + t * 1.9, c.z), 0.12, 0.035);
    // it closes from the feet up
    o.position.set(c.x, 0.1 + 1.3 * t, c.z);
    o.scale.set(0.92, max(0.02, t), 0.92);
    d.pose('crouch', 400);
    if (e > (k + 1) * 0.3) {
      k++;
      sfx.rustle(1);
      hit(a, d, { dmg: 9, pow: 0, react: ['crouch'], quiet: 1, still: true });
    }
  });
  d.vis(false);
  o.scale.setScalar(1);
  // and up
  shots.giant(vec3(0.6, 2, 0), 3.4, 0.25);
  const hang = (y, z = 0) => {
    o.position.set(c.x + sin(z) * 0.8, y, c.z);
    o.rotation.z = z;
    line(o.position.clone().add(vec3(0, 1.3, 0)), top, 0.05, 0.05);
    d.pos.set(o.position.x, max(0, y - 1.2), c.z);
  };
  d.air = true;
  sfx.whoosh(0.8);
  yield* tween(0.6, (t) => {
    hang(1.4 + 2.4 * easeOut(t), sin(t * 6) * 0.2 * t);
    a.pos.set(c.x - 2.6 * t, 1.8 * (1 - t), c.z + 1.6 * t);
    a.face(c);
  });
  a.air = false;
  a.pos.y = 0;
  // something in there knocks
  for (let i = 0; i < 4; i++) {
    a.pose(i % 2 ? 'cast' : 'castW', 900);
    const g = i * 1.9,
      e = o.position.clone();
    sfx.heart(1);
    // needles, from wherever she keeps them
    for (let j = 0; j < 3; j++) {
      const f = vec3(e.x + cos(g + j * 2.1) * 6, e.y + rand(-1, 2), e.z + sin(g + j * 2.1) * 6);
      bolt(f, e.clone().lerp(f, -0.2), { c: 'silk', w: 0.06, j: 0, fork: 0, life: 0.35 });
    }
    hit(a, d, { dmg: 17, pow: 1, at: e, still: true });
    burst(e, 24, PARTICLE.silk, 6, { size: 0.12, life: 0.6 });
    silk.u.uGlow.value = 1 + i;
    yield* tween(0.26, (t) => {
      hang(3.8, sin(t * 9 + i) * 0.22 * (1 - t));
      o.scale.setScalar(1 + sin(t * PI) * 0.08 * (i + 1));
      glow(o.position, 2 + i * 0.8, a.c, 0.4);
    });
  }
  a.pose('seal', 300);
  sound.music = 0;
  uniforms.uDark.value = 0.5;
  shots.under(d, 3.6, 5);
  yield* tween(0.7, (t) => {
    hang(3.8 + rand(-0.03, 0.03) * t * 2, rand(-0.02, 0.02));
    silk.u.uGlow.value = 4 + t * 5;
    glow(o.position, 3 + t * 2, a.c, 0.5);
  });
  sound.music = 1;
  uniforms.uDark.value = 0;
  // it opens. They were never the ones who were going to hatch
  silk.u.uGlow.value = 1;
  const e = o.position.clone();
  o.removeFromParent();
  sfx.glass(1.2);
  sfx.rustle(1.5);
  shots.giant(vec3(0.6, 2, 0), 3.2, -0.3);
  a.pose('win', 1400);
  moths.visible = true;
  const M = [...Array(90)].map(() => ({
    g: rand(6.3),
    y: rand(-1, 1),
    r: rand(1.5, 7),
    w: rand(2, 5) * pick([-1, 1]),
    f: rand(6.3),
  }));
  run(
    (function* () {
      yield* tween(1.9, (t, s) => {
        M.forEach((m, i) => {
          const r = m.r * easeOut(min(1, t * 1.6)) + 0.9,
            g = m.g + m.w * s * 0.4;
          o3.position.set(
            e.x + cos(g) * r,
            max(0.3, e.y + m.y * r * 0.5 + t * 2 + sin(s * 7 + m.f) * 0.3),
            e.z + sin(g) * r,
          );
          o3.rotation.set(0.4, -g + (m.w > 0 ? 0 : PI), sin(s * 34 + m.f) * 0.8);
          o3.scale.setScalar(0.95 * (1 - t ** 4));
          o3.updateMatrix();
          moths.setMatrixAt(i, o3.matrix);
        });
        moths.instanceMatrix.needsUpdate = true;
      });
      moths.visible = false;
    })(),
  );
  d.vis(true);
  d.pos.copy(e).y -= 1.2;
  d.pose('hang', 900);
  yield* wait(0.5);
  run(undomain(a));
  const y = d.pos.y;
  yield* tween(0.26, (t) => (d.pos.y = y * (1 - t * t)));
  d.air = false;
  d.pos.y = 0;
  ruin(a, d, d.pos.clone(), 158, { frame: '#ffe0ea', r: 4, deep: 0.5 });
  launch(d, 6, 8, 3);
  yield* wait(1);
}

const legGeo = legVox(new Vox(), 1.25, 5).geo(0.17);
const shell = voxMat(0.17, { rough: 0.35, bev: 0.7, rim: '#8a2c4c' });
const faceGeo = (() => {
  const v = new Vox();
  // the same porcelain, a great deal larger, and it has more eyes than anybody would paint
  for (let x = -11; x < 11; x++)
    for (let y = -14; y < 14; y++) {
      const r = hypot((x + 0.5) / 10.5, (y - 1) / (y < 1 ? 15 : 13));
      if (r > 1) continue;
      const z = floor((1 - r * r) * 5);
      v.box(x, y, -3, x, y, z, r > 0.93 ? '#4a1a2c' : hash(x, y, 1) > 0.9 ? '#d9c6c8' : '#efe3e2', 0.06);
    }
  const eye = (x, y, w, h, e) => {
    for (const s of [-1, 1])
      for (let i = 0; i < w; i++)
        for (let j = 0; j < h; j++)
          v.box(s > 0 ? x + i : -1 - x - i, y + j, 3, s > 0 ? x + i : -1 - x - i, y + j, 6, ROSE, e);
  };
  eye(3, 1, 4, 2, 6);
  eye(2, 5, 2, 2, 5);
  eye(6, 5, 2, 1, 5);
  eye(4, 8, 1, 1, 5);
  v.box(-2, -8, 4, 1, -8, 6, '#a02848', 0.6);
  // and what is behind it
  for (let x = -13; x < 13; x++)
    for (let y = -10; y < 18; y++)
      for (let z = -16; z < -3; z++) {
        const q = hypot((x + 0.5) / 13, (y - 4) / 14, (z + 9) / 7.5);
        if (q < 1 && q > 0.82) v.set(x, y, z, hash(x, y, z) > 0.8 ? '#24141f' : '#130b11');
      }
  return v.geo(0.14);
})();

/** Everybody has only ever seen the part of her that fits through a door. */
export function* therest(a, d) {
  yield* summon(a, 'The Rest of Her', { pose: 'seal' });
  // up, into the dark, where the remainder is
  const p = a.pos.clone(),
    c = vec3(0, 0, 0);
  a.pose('up', 700);
  a.air = true;
  yield* tween(0.4, (t) => {
    a.pos.y = t * t * 9;
    line(a.at(a.b.pel), a.at(a.b.pel).setY(16));
  });
  a.vis(false);
  d.pos.copy(c);
  d.pose('guard', 300);
  sound.music = 0;
  uniforms.uDark.value = 0.45;
  shots.giant(vec3(0, 2, 0), 3.6, 0.3);
  yield* wait(0.35);
  // eight of them come down out of the sky, one after another, all round the edge
  const legs = [...Array(8)].map((_, i) => {
      const o = thing(legGeo, shell),
        g = ((i + 0.5) / 8) * PI * 2;
      o.rotation.order = 'YXZ';
      return { o, g, r: 5.4, y: 14, lift: 0 };
    }),
    // the tip of a leg is where it stands. The rest of it goes up and in
    stand = (q) => {
      const x = sin(q.g) * q.r,
        z = cos(q.g) * q.r,
        L = 31 * 1.25 * 0.17,
        H = 13 * 1.25 * 0.17;
      q.o.rotation.set(0, q.g - PI / 2, 0);
      q.o.position.set(x - sin(q.g) * L, q.y + H + q.lift, z - cos(q.g) * L);
    },
    face = thing(faceGeo, shell),
    all = () => legs.forEach(stand);
  face.position.set(0, 16, -1.5);
  for (const i of [0, 4, 2, 6, 1, 5, 3, 7]) {
    const q = legs[i];
    yield* tween(0.1, (t) => {
      q.y = 14 * (1 - t * t);
      all();
    });
    const e = vec3(sin(q.g) * q.r, 0, cos(q.g) * q.r);
    crater(e.x, e.z, 1.1, 0.3, 1, SCORCH.silk);
    rubble(e, 9, 5, 7);
    wave(e, 0.35);
    sfx.thud(0.8);
    shake(0.25);
    d.face(e);
    d.pose('crouch', 400);
    yield* wait(0.05);
  }
  // then the face comes down to see what it caught
  sfx.drone();
  uniforms.uDark.value = 0.2;
  yield* tween(0.8, (t) => {
    face.position.set(0, 16 - 9.4 * easeOut(t), 0.9);
    face.rotation.x = 0.45 * t;
    d.pose('open', 200);
    d.face(face.position);
    glow(face.position.clone().add(vec3(0, 0, 1)), 3 * t, a.c, 0.35);
  });
  sound.music = 1;
  uniforms.uDark.value = 0;
  // it walks on them
  for (let k = 0; k < 4; k++) {
    // the ones at the back, so that nothing comes between her face and the light
    const q = legs[[3, 5, 2, 4][k]],
      r0 = q.r;
    if (k == 2) shots.giant(vec3(0, 1, 0), 3, -0.12);
    yield* tween(0.13, (t) => {
      q.lift = 3 * t;
      q.r = lerp(r0, 1.7, t);
      all();
      face.rotation.z = sin(k + t) * 0.12;
    });
    yield* tween(0.07, (t) => {
      q.lift = 3 * (1 - t * t);
      q.r = lerp(1.7, 1, t);
      all();
    });
    rubble(c, 12, 6, 7);
    crater(rand(-0.6, 0.6), rand(-0.6, 0.6), 1.2, 0.2, 1, SCORCH.silk);
    sfx.thud(1);
    hit(a, d, { dmg: 18 + k, pow: 1, react: ['hit', 'hit2', 'gut', 'kneel'] });
    d.pos.copy(c);
    run(
      tween(0.25, (t) => {
        q.r = lerp(1, 4.4, t);
        q.lift = sin(t * PI) * 1.4;
      }),
    );
  }
  yield* tween(0.28, all);
  // all of them, at the same time
  shots.giant(vec3(0, 2, 0), 3.4, -0.3);
  sfx.charge(0.5);
  const R = legs.map((q) => q.r);
  yield* tween(0.5, (t) => {
    legs.forEach((q, i) => {
      q.lift = 3.4 * smooth(t);
      q.r = lerp(R[i], 5.6, t);
    });
    face.position.y = 6.6 + t;
    all();
    d.pose('brace', 200);
  });
  yield* tween(0.1, (t) => {
    legs.forEach((q) => {
      q.lift = 3.4 * (1 - t * t);
      q.r = lerp(5.6, 0.5, t);
    });
    face.position.y = 7.6 - 3.2 * t;
    all();
  });
  ruin(a, d, c, 172, { frame: '#ffe0ea', r: 4.8, deep: 0.9 });
  launch(d, 7, 10, 3);
  yield* wait(0.35);
  // and back up. She is needed down here
  a.pos.copy(p).setY(9);
  a.vis(true).pose('hang').snap();
  a.face(d.pos);
  run(
    (function* () {
      yield* tween(0.8, (t) => {
        legs.forEach((q) => (q.y = 16 * t * t));
        face.position.y = 3.8 + 14 * t * t;
        all();
      });
      [face, ...legs.map((q) => q.o)].forEach((o) => o.removeFromParent());
    })(),
  );
  yield* tween(0.6, (t) => {
    a.pos.y = 9 * (1 - t);
    line(a.at(a.b.pel), a.at(a.b.pel).setY(16));
  });
  yield* descend(a, 0.1);
  yield* wait(0.25);
}
