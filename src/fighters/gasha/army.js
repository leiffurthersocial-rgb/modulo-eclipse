import { portrait, setShot } from '../../camera/director.js';
import { spike } from '../../fx/spikes.js';
import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import { camera } from '../../render/renderer.js';
import {
  PI,
  atan2,
  cos,
  easeIn,
  easeOut,
  hash,
  hypot,
  max,
  min,
  rand,
  sin,
  smooth,
  vec3,
} from '../../core/math.js';
import { sim, tween, wait } from '../../core/sim.js';
import { clampToArena, direction, hit, slash } from '../../fight/combat.js';
import { descend, launch, ruin, summon } from '../../fight/finale.js';
import { thing } from '../../fight/projectiles.js';
import { blast } from '../../fx/blast.js';
import { SCORCH } from '../../fx/elements.js';
import { glow } from '../../fx/halos.js';
import { many } from '../../fx/many.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { impact, shake } from '../../render/screen.js';
import { Vox, voxMat } from '../../render/voxels.js';
import { crater, wave } from '../../world/floor.js';
import { MARROW, bony, skull } from './body.js';
// The rest of the army, for when one general is not enough.

export const boneMat = voxMat(0.06, { rough: 0.8, rim: '#6f8a4a' });

/** One bone, a unit long, looking along +Z: `aim(i, from, to, thickness, length)`. */
const boneGeo = (() => {
  const v = new Vox();
  v.box(-1, -1, 0, 0, 0, 15, bony);
  for (const z of [0, 14]) v.box(-2, -1, z, 1, 0, z + 1, bony).box(-1, -2, z, 0, 1, z + 1, bony);
  return v.geo(1 / 16);
})();
/** An arm that ends in an open hand, standing up. */
const armGeo = (() => {
  const v = new Vox();
  v.box(-1, 0, -1, 0, 13, 0, bony).box(-2, 12, -1, 1, 13, 0, bony);
  v.box(-3, 14, -1, 2, 17, 0, bony);
  for (const x of [-3, -1, 1]) v.box(x, 18, -1, x, 21, -1, bony).set(x, 22, 0, bony(x, 22, 0));
  v.box(3, 15, 0, 3, 18, 1, bony);
  v.box(-1, 7, 0, 0, 8, 0, MARROW, 1.2);
  return v.geo(0.066);
})();
export const skullGeo = skull(new Vox(), 0, -3, 0, 5).geo(0.12);
const shieldGeo = (() => {
  const v = new Vox();
  for (let y = 0; y < 22; y++) {
    const w = y < 5 ? 3 + y * 0.8 : 7;
    for (let x = -7; x < 7; x++) {
      if (Math.abs(x + 0.5) > w || hash(x >> 1, y >> 1, 3) > 0.95) continue;
      const z = -Math.floor((x + 0.5) ** 2 / 22),
        rim = Math.abs(x + 0.5) > w - 1 || y > 20;
      v.box(x, y, z - 1, x, y, z, rim ? '#50535a' : (x + 20) % 4 == 0 ? '#2e2018' : '#5c4430');
    }
  }
  skull(v, 1, 9, 2, 3);
  // whoever is holding it
  v.box(-1, 0, -4, 0, 17, -3, bony);
  skull(v, 1, 21, -3, 3);
  return v.geo(0.075);
})();

export const bones = many(boneGeo, boneMat, 220);
const arms = many(armGeo, boneMat, 300, false);
const wall = many(shieldGeo, boneMat, 21);
export const dismiss = () => [bones, arms, wall].forEach((m) => m.hide());

const A = vec3();
const B = vec3();
/** Bones along a path f(0..1), n of them, each a little across the last. */
export function chainOf(f, n, w = 0.9, from = 0) {
  for (let i = 0; i < n; i++) {
    f(i / n, A);
    f((i + 1) / n, B);
    bones.aim(from + i, A, B, w, A.distanceTo(B) * 1.12);
  }
  bones.count = max(bones.count, from + n);
}

/** Three rows of shields that come out of the floor at p and go along n. */
export function rows(list, n, w = 1.25) {
  let i = 0;
  const g = atan2(n.x, n.z);
  for (const { p, up, k } of list)
    for (let j = -3; j <= 3; j++) {
      A.set(p.x - n.z * j * w, -1.8 * (1 - up) + sin(k * 9 + j) * 0.04 * up, p.z + n.x * j * w);
      wall.put(i++, A, 0.12 * sin(k * 9), g + j * 0.05, 0, up > 0.01 ? 1 : 0);
    }
  wall.count = i;
}

/** Everybody who was in the pit, and every one of them has a hand free. */
export function* rollCall(a, d) {
  yield* summon(a, 'Roll Call', {
    pose: 'up',
    step: () => {
      const g = rand(6.3),
        r = rand(2, 9);
      burst(vec3(cos(g) * r, 0.1, sin(g) * r), 3, PARTICLE.dust, 3, { size: 0.2, life: 0.7 });
    },
  });
  const c = d.pos.clone().setY(0),
    H = [...Array(300)].map((_, i) => {
      const g = i * 2.39996,
        r = 0.62 * Math.sqrt(i + 0.5);
      return { x: cos(g) * r, z: sin(g) * r, s: rand(0.85, 1.35), f: rand(6.3), y: rand(6.3) };
    });
  let t0 = 0,
    out = 0,
    low = 0;
  // Every hand reaches for whoever is above it, and the nearest ones have them
  const reach = () => {
    t0 += sim.dt;
    H.forEach((h, i) => {
      const q = hypot(h.x - d.pos.x, h.z - d.pos.z),
        // nobody grabs the general by the leg
        own = hypot(h.x - a.pos.x, h.z - a.pos.z) < 1.5,
        lens = hypot(h.x - camera.position.x, h.z - camera.position.z) < 2.8,
        near = max(0, 1 - q / 2.6),
        up = lens
          ? 0
          : own
            ? a.pos.y / 1.1
            : min(1, max(0, out * 14 - hypot(h.x - c.x, h.z - c.z) * 0.9)) * (1 - low),
        w = atan2(d.pos.x - h.x, d.pos.z - h.z);
      A.set(h.x, -1.55 + up * (1.1 + near * 0.45 + sin(t0 * 4 + h.f) * 0.12), h.z);
      arms.put(i, A, (1 - near) * 0.4 + sin(t0 * 3 + h.f) * 0.15, w + sin(h.y) * 0.4 * near, 0, h.s);
    });
    arms.count = H.length;
  };
  shots.giant(c, 1.6, 0.4);
  a.pose('bear', 260);
  sfx.crumble();
  d.pose('guard', 500);
  yield* tween(0.55, (t) => {
    out = t;
    reach();
    shake(0.03);
  });
  // up on their backs, and off they go
  d.air = true;
  hit(a, d, { dmg: 24, pow: 1, react: ['hitUp'] });
  yield* tween(
    0.3,
    (t) => {
      d.pos.y = 1.35 * t;
      d.flip = (-PI / 2) * t;
      reach();
    },
    easeOut,
  );
  d.pose('fly', 300);
  // past whoever is being passed round, at the one they are passed round for
  setShot(
    (p, l) => {
      p.copy(d.pos).sub(a.pos).setY(0).normalize();
      l.copy(a.pos).lerp(d.pos, 0.35).y = 1.9;
      p.multiplyScalar(4 * portrait()).add(d.pos).y = 2.7;
      return 58;
    },
    true,
    8,
    [a, d],
  );
  const g0 = atan2(c.x, c.z),
    r0 = max(3.5, hypot(c.x, c.z)),
    n0 = direction(vec3(), a.pos);
  let beat = 0;
  yield* tween(2.5, (t) => {
    // once round the whole parade ground
    const g = g0 + smooth(t) * PI * 2.2,
      r = r0 + (6 - r0) * sin(t * PI);
    d.pos.set(sin(g) * r, 1.35 + Math.abs(sin(t * 34)) * 0.32, cos(g) * r);
    d.spin = t * 9;
    a.face(d.pos);
    // he has a good place to watch it from
    a.pos.y = 1.25 * smooth(min(1, t * 5));
    if (t * 7 > beat + 0.6) {
      beat++;
      hit(a, d, { dmg: 13, pow: 0, react: ['fly', 'hang', 'open'], stop: 0.02, quiet: beat % 2 });
      sfx.thud(0.4);
    }
    reach();
    a.pose(beat % 2 ? 'bear' : 'grab', 200);
  });
  // to the front, please
  const p = d.pos.clone(),
    at = clampToArena(a.pos.clone().addScaledVector(n0, -2.3)).setY(0);
  shots.border(a, d, 7);
  a.face(at);
  a.pose('slamW', 300);
  yield* tween(
    0.55,
    (t) => {
      d.pos.lerpVectors(p, at, t).y = 1.35 + sin(t * PI) * 3.6;
      d.flip = -PI / 2 - t * PI * 1.5;
      a.pos.y = 1.25 * (1 - t);
      reach();
    },
    smooth,
  );
  yield* tween(0.16, () => reach());
  a.pose('slam', 3200);
  a.pos.y = 0;
  d.flip = d.spin = d.pos.y = 0;
  yield* tween(0.05, () => reach());
  ruin(a, d, at, 158, { frame: a.K.color, size: 2.8 });
  shots.fall(a, d);
  launch(d, (at.x - a.pos.x) * 3, 9, (at.z - a.pos.z) * 3);
  yield* tween(
    0.8,
    (t) => {
      low = t;
      reach();
    },
    easeIn,
  );
  arms.hide();
  yield* wait(0.2);
}

/** He grows them out of himself, out of the floor, and then he is in every one of them. */
export function* boneForest(a, d) {
  yield* summon(a, 'The Forest Underneath', { pose: 'crouch' });
  const c = clampToArena(d.pos.clone().setY(0), 4.5),
    n = direction(a.pos, c),
    home = a.pos.clone().setY(0),
    watch = atan2(-n.z, n.x) + 0.2;
  // both hands into the floor
  a.face(c);
  a.pose('slam', 1600);
  sfx.crumble();
  shake(0.4);
  crater(home.x, home.z, 1.6, 0.2, 1, SCORCH.bone);
  shots.giant(c, 2.4, 0.35);
  d.pose('guard', 500);
  let done = 0;
  // it starts where he is and gets taller on the way
  yield* tween(0.75, (t) => {
    const R = 1 + t * 13;
    for (; done < R; done += 0.9)
      for (let i = 0; i < 3 + done * 0.6; i++) {
        const g = atan2(n.x, n.z) + rand(-0.95, 0.95),
          p = vec3(home.x + sin(g) * done, 0, home.z + cos(g) * done);
        const X = p.x - c.x,
          Z = p.z - c.z;
        // not where they stand, and not between them and whoever is watching
        if (hypot(X, Z) < 3.4 || cos(atan2(X, Z) - watch) > 0.55) continue;
        spike('bone', p, rand(0.9, 1.7), { a: g, tilt: 0.35, life: 4.6 });
        burst(p.setY(0.2), 5, PARTICLE.dust, 4, { size: 0.2, life: 0.6 });
      }
    shake(0.06);
  });
  sfx.thud(1);
  a.shed(120, PARTICLE.bone, 3, 2, 1.1, 1);
  a.vis(false);
  hit(a, d, { dmg: 16, pow: 1, react: ['hitUp'] });
  // nobody is standing there any more. He is in there somewhere
  const old = d.pos.clone();
  yield* tween(0.3, (t) => d.pos.lerpVectors(old, c, t));
  shots.tableau([c, c], n, 6.4, 1.7);
  sfx.drone();
  d.pose('guard', 400);
  yield* wait(0.25);
  let g = atan2(-n.x, -n.z);
  for (let i = 0; i < 4; i++) {
    g += 1.9 + rand(0.5);
    const e = vec3(c.x + sin(g) * 3, 0, c.z + cos(g) * 3),
      x = vec3(c.x - sin(g) * 2.6, 0, c.z - cos(g) * 2.6);
    // out of this one, past them, into that one
    spike('bone', e, 2, { a: g, tilt: 0.1, life: 1.4 });
    spike('bone', x, 1.8, { a: g + PI, tilt: 0.1, life: 1.6 });
    sfx.crumble();
    yield* wait(0.09);
    a.pos.copy(e);
    a.face(c);
    a.yaw = a.yawTo;
    a.vis(true).pose('slW').snap();
    d.face(i % 2 ? e : x);
    let struck = false;
    yield* tween(0.24, (t) => {
      a.pos.lerpVectors(e, x, smooth(t));
      if (t > 0.35 && !struck) {
        struck = true;
        a.pose(i % 2 ? 'sl2' : 'sl', 3200);
        slash(a, [i % 2 ? 0.5 : PI - 0.5, 0], 2.2, d.chest());
        hit(a, d, { dmg: 16, pow: 1, react: ['gut', 'open', 'hit2', 'hit'], stop: 0.06 });
        d.pos.copy(c);
        // and leaves something in there, every time
        for (let j = 0; j < 3; j++)
          spike('bone', vec3(c.x + rand(-0.7, 0.7), 0, c.z + rand(-0.7, 0.7)), rand(0.5, 0.9), {
            tilt: 0.8,
            life: 1.6,
          });
      }
    });
    a.shed(40, PARTICLE.bone, 3, 1.5, 0.8, 1);
    a.vis(false);
    yield* wait(0.07);
  }
  // the whole floor breathes in
  sfx.charge(0.5);
  d.pose('open', 200);
  yield* tween(0.42, (t) => {
    shake(0.05 + t * 0.12);
    glow(d.chest(), 1 + t * 2, 'bone', 0.5);
    for (let i = 0; i < 3; i++) {
      const w = rand(6.3),
        r = rand(2, 5);
      puff(
        c.x + sin(w) * r,
        0.2,
        c.z + cos(w) * r,
        -sin(w) * r * 2,
        1,
        -cos(w) * r * 2,
        0.4,
        0.2,
        PARTICLE.dust,
        0,
      );
    }
  });
  // one more, and it has been growing for a very long time
  shots.giant(c, 4.4, 0.3);
  impact(0.07, a.K.color, 3);
  sfx.boom(1);
  const top = vec3(),
    foot = c.clone().setY(-0.6);
  d.air = true;
  hit(a, d, { dmg: 26, pow: 1, react: ['hitUp'] });
  const tree = (k) => {
    chainOf(
      (u, o) => o.set(c.x + sin(u * 5) * 0.35 * u, foot.y + u * 7.4 * k, c.z + cos(u * 5) * 0.35 * u),
      18,
      4.6,
    );
    let m = 18;
    // with branches, and the branches have branches
    for (let i = 0; i < 26; i++) {
      const u = 0.25 + (i / 26) * 0.72,
        w = i * 2.4,
        L = (1.1 - u * 0.75) * 2.6 * max(0, k * 1.5 - u);
      if (L < 0.05) continue;
      A.set(c.x + sin(u * 5) * 0.35 * u, foot.y + u * 7.4 * k, c.z + cos(u * 5) * 0.35 * u);
      B.set(A.x + sin(w) * L, A.y + L * 0.55, A.z + cos(w) * L);
      bones.aim(m++, A, B, 1.8, L * 1.05);
      A.copy(B);
      B.set(A.x + sin(w) * L * 0.2, A.y + L * 0.8, A.z + cos(w) * L * 0.2);
      bones.aim(m++, A, B, 1.2, L * 0.85);
    }
    bones.count = m;
    top.set(c.x, foot.y + 7.4 * k, c.z);
  };
  yield* tween(
    0.3,
    (t) => {
      tree(t);
      d.pos.copy(top).y = max(0, top.y - 0.3);
    },
    easeOut,
  );
  d.pose('hang', 200);
  yield* tween(0.35, () => tree(1));
  // he grows out of the end of it
  a.pos.copy(top).add(vec3(-n.x * 0.4, 1.7, -n.z * 0.4));
  a.air = true;
  a.face(d.pos);
  a.vis(true).pose('slamW').snap();
  a.shed(60, PARTICLE.bone, 4, 2, 0.8, 1);
  sfx.roar();
  yield* tween(0.34, () => tree(1));
  a.pose('slam', 3200);
  yield* tween(
    0.2,
    (t) => {
      const y = top.y * (1 - t);
      d.pos.y = y;
      a.pos.y = y + 1.4 * (1 - t);
      tree(1 - t * 0.85);
      burst(vec3(c.x, y, c.z), 12, PARTICLE.bone, 8, { size: 0.2, life: 0.9 });
    },
    easeIn,
  );
  bones.hide();
  a.air = false;
  a.pos.y = d.pos.y = 0;
  a.pos.copy(clampToArena(c.clone().addScaledVector(n, -1.1)));
  a.face(c);
  ruin(a, d, c, 142, { frame: a.K.color, size: 3.5, r: 4.4, deep: 0.65 });
  launch(d, n.x * 6, 9, n.z * 6);
  shots.fall(a, d);
  yield* wait(0.8);
}

const cage = (() => {
  const v = new Vox();
  v.box(-2, -14, -10, 1, 15, -8, bony);
  for (let y = -11; y < 14; y += 4) {
    const w = 9.5 + 2 * cos(y * 0.09);
    for (let i = 0; i < 150; i++) {
      const g = (i / 150) * PI * 2,
        x = cos(g) * w,
        z = sin(g) * (w - 1);
      if (z > 0 && Math.abs(x) < 1.6) continue;
      v.box(
        Math.floor(x),
        y - Math.floor((z + w) * 0.16),
        Math.floor(z),
        Math.floor(x),
        y + 1 - Math.floor((z + w) * 0.16),
        Math.floor(z),
        bony,
      );
    }
  }
  return v.geo(0.1);
})();

/** There is always room. They only have to move together a little. */
export function* roomForOneMore(a, d) {
  yield* summon(a, 'Room for One More', { pose: 'bear' });
  const c = clampToArena(d.pos.clone().setY(0), 6),
    from = a.pos.clone().setY(0),
    S = [...Array(170)].map((_, i) => [i * 2.4, rand(0.9, 1.9), rand(0.1, 4.4), rand(6.3), rand(0.7, 1.2)]);
  shots.figure(a, d);
  a.shed(180, PARTICLE.bone, 3, 2, 1.1, 1.5);
  a.vis(false);
  sfx.crumble();
  d.pose('guard', 600);
  const p0 = d.pos.clone();
  // across the floor, and up round them
  yield* tween(1.05, (t) => {
    const go = smooth(min(1, t * 1.9)),
      close = smooth(max(0, min(1, t * 2 - 0.9)));
    S.forEach(([w, r, y, f, s], i) => {
      const G = w + t * (6 + r);
      A.set(
        c.x + cos(G) * r * (2.4 - close * 1.5),
        y * go * (0.35 + close * 0.65) + 0.1,
        c.z + sin(G) * r * (2.4 - close * 1.5),
      );
      A.lerp(B.copy(from).setY(y * 0.5), 1 - go);
      bones.put(i, A, f + t * 12 * (1 - close), G, f * (1 - close), s);
    });
    bones.count = S.length;
    d.pos.lerpVectors(p0, c, min(1, t * 2));
    if (t > 0.3) shake(0.03);
  });
  bones.hide();
  // he has put on weight
  const big = 1.55,
    o = thing(cage, boneMat),
    inside = () => {
      d.pos.copy(a.pos).y += 1.85;
      d.yaw = d.yawTo = a.yaw;
      o.position.copy(d.pos).y += 1.25;
      o.rotation.y = a.yaw;
      // a light behind them, so that they stand out against it
      glow(A.copy(d.chest()).addScaledVector(a.fwd(), -0.7), 2, 'bone', 0.6);
    };
  o.scale.setScalar(1.05);
  a.pos.copy(c);
  a.root.scale.setScalar(big);
  // nothing in the way of the view
  const chest = a.b.tor.children.find((q) => q.isMesh);
  chest.visible = false;
  a.face(vec3(0, 0, 14));
  a.yaw = a.yawTo;
  a.vis(true).pose('bear').snap();
  d.air = true;
  d.root.scale.setScalar(0.92);
  inside();
  blast(d.chest(), 'bone', 1.2);
  impact(0.08, a.K.color, 3);
  shake(0.7);
  sfx.roar();
  hit(a, d, { dmg: 26, pow: 1, react: ['open'] });
  setShot(
    (p, l, t) => {
      l.copy(a.pos).y += 2.3;
      p.set(a.pos.x + 1.6 - t * 0.5, a.pos.y * 0.5 + 1.7, a.pos.z + 6.2 * portrait());
      return 54;
    },
    true,
    9,
    [a],
  );
  yield* tween(0.55, () => inside());
  // breathe in
  for (let i = 0; i < 4; i++) {
    a.pose('open', 300);
    yield* tween(0.16, (t) => {
      o.scale.setScalar(1.05 + 0.12 * t);
      inside();
    });
    a.pose('grab', 2200);
    yield* tween(0.07, (t) => {
      o.scale.set(1.17 - 0.45 * t, 1.17 - 0.1 * t, 1.17 - 0.45 * t);
      inside();
    });
    sfx.crumble();
    hit(a, d, { dmg: 15 + i * 3, pow: 1, react: ['gut', 'bear', 'open', 'hitUp'], stop: 0.06 });
    burst(d.chest(), 16, PARTICLE.bone, 6, { size: 0.12, life: 0.5 });
    yield* tween(0.09, () => inside());
  }
  // everybody jumps
  a.pose('crouch', 500);
  yield* tween(0.24, () => inside());
  sfx.whoosh(1.3);
  a.air = true;
  a.pose('open', 600);
  yield* tween(
    0.5,
    (t) => {
      a.pos.y = 4.2 * t;
      inside();
    },
    easeOut,
  );
  yield* tween(0.14, () => inside());
  yield* tween(
    0.24,
    (t) => {
      a.pos.y = 4.2 * (1 - t);
      a.flip = 1.35 * t;
      inside();
      if (t < 0.9) puff(a.pos.x, a.pos.y + 1, a.pos.z, 0, 2, 0, 0.5, 0.3, PARTICLE.bone, 0);
    },
    easeIn,
  );
  a.air = false;
  a.flip = a.pos.y = d.pos.y = 0;
  a.root.scale.setScalar(1);
  chest.visible = true;
  d.root.scale.setScalar(1);
  o.removeFromParent();
  a.vis(false);
  a.shed(120, PARTICLE.bone, 7, 2, 1.1, 1.5);
  ruin(a, d, c, 160, { frame: a.K.color, size: 3.6, r: 4.4, deep: 0.7 });
  launch(d, rand(-3, 3), 8, 6);
  wave(c, 1.1, 16);
  shots.fall(a, d);
  // bones everywhere. Then they remember who they were
  const T = S.map(([w, r]) => [cos(w) * (r * 2.6), sin(w) * (r * 2.6)]);
  a.pos.copy(clampToArena(c.clone().add(vec3(-2.4, 0, -2.4))));
  yield* tween(1, (t) => {
    const back = smooth(max(0, t * 2 - 1));
    T.forEach(([x, z], i) => {
      const e = easeOut(min(1, t * 2.4));
      A.set(c.x + x * e, 0.12 + sin(min(1, t * 2.4) * PI) * S[i][2] * 0.6, c.z + z * e);
      A.lerp(B.copy(a.pos).setY(S[i][2] * 0.5), back);
      bones.put(i, A, S[i][3], S[i][0] + e * 3, 0, 0.9 * (1 - back * 0.6));
    });
    bones.count = T.length;
  });
  bones.hide();
  a.face(d.pos);
  a.vis(true).pose('rise').snap();
  a.pose('idle', 160);
  yield* descend(a, 0.1);
}

/** A row of ribs out of the floor round p, `k` from 0 to 1. */
export function ribs(p, k, n = 12, r = 1.5) {
  for (let i = 0; i < n; i++) {
    const g = (i / n) * PI * 2,
      at = (u, o) =>
        o.set(
          p.x + cos(g) * r * (1 - u * u * 0.85),
          u * 2.6 * k - 0.2,
          p.z + sin(g) * r * (1 - u * u * 0.85),
        );
    chainOf(at, 4, 1.1, i * 4);
  }
  if (sin(sim.time * 40) > 0.9) crater(p.x, p.z, r, 0.03, 0.6, SCORCH.bone);
}
