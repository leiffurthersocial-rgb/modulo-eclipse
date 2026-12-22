import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
  abs,
  atan2,
  clamp,
  cos,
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
import { sim, tween } from '../../core/sim.js';
import { clampToArena, hit } from '../../fight/combat.js';
import { launch, ruin, summon } from '../../fight/finale.js';
import { thing } from '../../fight/projectiles.js';
import { wisp } from './wake.js';
import { rubble } from '../../fx/debris.js';
import { ring } from '../../fx/decals.js';
import { SCORCH } from '../../fx/elements.js';
import { PARTICLE, burst } from '../../fx/particles.js';
import { impact, screen, shake } from '../../render/screen.js';
import { Vox, voxMat } from '../../render/voxels.js';
import { crater, wave } from '../../world/floor.js';
const S = 0.24;
const boneMat = voxMat(S, { rough: 0.75, bev: 0.5, rim: '#35dcc0' });
const bone = (x, y, z) =>
  hash(x, y, z) > 0.84 ? '#7d9088' : hash(x >> 1, y >> 1, z >> 1) > 0.6 ? '#cfd9cc' : '#aebfb2';
const old = (x, y, z) => (hash(x, y, z) > 0.7 ? '#5f726b' : '#7d9088');
const EYE = '#5affdc';

/** Everyone who was never buried, in one piece. Looks along +Z, its jaw hangs from the origin. */
const skullGeo = (() => {
  const v = new Vox();
  for (let x = -12; x < 12; x++)
    for (let y = -2; y < 21; y++)
      for (let z = -13; z < 12; z++) {
        const X = abs(x + 0.5),
          q = hypot(X / 12, (y - 9) / 12, (z + 0.5) / 12.5);
        // narrow at the temples, flat in the face
        if (q < 1 && q > 0.72 && !(z > 8 && y < 11)) v.set(x, y, z, bone(x, y, z));
      }
  // face, brow and cheekbones
  v.box(-8, -2, 5, 7, 10, 9, bone).box(-10, 10, 7, 9, 12, 11, bone);
  v.box(-11, 3, 3, -8, 4, 10, bone).box(7, 3, 3, 10, 4, 10, bone);
  for (const s of [-1, 1])
    for (let x = 1; x < 9; x++)
      for (let y = 4; y < 11; y++)
        for (let z = 4; z < 13; z++) {
          const X = s > 0 ? x : -1 - x,
            // the sockets slant, so it always looks sorry
            q = hypot((x - 4.5) / 3.9, (y - 7.4 + (x - 4.5) * 0.25) / 3.2);
          if (q < 1) v.set(X, y, z, z < 6 ? '#07100e' : null);
          if (hypot(x - 4.5, y - 7) < 1.3 && z == 6) v.set(X, y, z, EYE, 4);
        }
  for (let y = 0; y < 4; y++) v.box(-1 - (y < 2), y, 7, y < 2, y, 11, null).box(-1, y, 6, 0, y, 6, '#07100e');
  for (let x = -7; x < 7; x++)
    if ((x + 8) % 3) v.box(x, -5, 8, x, -3, 9, (x * 7 + 30) % 11 == 0 ? old : '#e2eadd');
  return v.geo(S);
})();
/** Hinged at the origin, teeth up. */
const jawGeo = (() => {
  const v = new Vox();
  v.box(-9, -4, -1, -7, 3, 3, bone).box(6, -4, -1, 8, 3, 3, bone);
  v.box(-9, -5, 1, -7, -2, 15, bone).box(6, -5, 1, 8, -2, 15, bone).box(-8, -5, 13, 7, -2, 16, bone);
  v.box(-3, -6, 15, 2, -4, 17, bone);
  for (let x = -7; x < 7; x++) if ((x + 9) % 3) v.box(x, -1, 14, x, 1, 15, '#e2eadd');
  return v.geo(S);
})();
/** Spine, five pairs of ribs, collarbones. The neck is at the top. */
const ribGeo = (() => {
  const v = new Vox();
  for (let y = -26; y < 4; y++)
    v.box(-1 - (y % 3 == 0), y, -9, y % 3 == 0 ? 1 : 0, y, -7 + (y % 3 == 0), y % 3 ? old : bone);
  for (let k = 0; k < 6; k++) {
    const y = -2 - k * 4,
      w = 11 - abs(k - 2) * 1.1;
    for (let i = 0; i < 40; i++) {
      const g = (i / 39) * 2.55,
        x = Math.round(sin(g) * w),
        z = Math.round(-cos(g) * 8),
        dy = -Math.round((i / 39) * 3);
      v.box(x, y + dy, z, x, y + dy + 1, z, bone).box(-1 - x, y + dy, z, -1 - x, y + dy + 1, z, bone);
    }
  }
  v.box(-13, 0, -4, 12, 1, -3, bone).box(-1, -14, 5, 0, -2, 6, bone);
  // what it is hungry for
  v.cb(6, -13, -8, 5, EYE, 2.6, -3);
  return v.geo(S);
})();
/** A long bone from the origin along +Z. */
const longBone = (n, w) => {
  const v = new Vox();
  v.box(-w, -w, -2, w - 1, w - 1, 1, bone).box(-w, -w, n - 2, w - 1, w - 1, n + 1, bone);
  v.box(1 - w, 1 - w, 2, w - 2, w - 2, n - 3, bone);
  return v.geo(S);
};
const A1 = 19,
  A2 = 20,
  upperGeo = longBone(A1, 3),
  lowerGeo = longBone(A2, 2.5 | 0),
  // back of the hand up, fingers along +Z
  palmGeo = new Vox()
    .box(-5, -1, 0, 4, 1, 8, (x, y, z) => ((x + 6) % 3 == 0 && z > 1 ? old(x, y, z) : bone(x, y, z)))
    .geo(S),
  jointGeo = (n) =>
    new Vox()
      .box(-1, -1, 0, 0, 0, n - 1, bone)
      .box(-1, -1, n - 1, 1, 1, n, old)
      .geo(S),
  tipGeo = new Vox().box(-1, -1, 0, 0, 0, 4, bone).box(-1, -1, 5, 0, -1, 7, '#dfe8dc').geo(S),
  fingerGeo = jointGeo(6),
  thumbGeo = jointGeo(4);

/** Follows its target with weight: overshoots a little, then settles. */
const spring = (o, dt) => {
  for (let n = 0; n < 2; n++) {
    const h = dt / 2;
    for (const k of ['x', 'y', 'z']) {
      o.v[k] += (o.k * (o.to[k] - o.p[k]) - 2 * Math.sqrt(o.k) * o.damp * o.v[k]) * h;
      o.p[k] += o.v[k] * h;
    }
  }
};
const loose = (p, k, damp = 0.8) => ({ p: p.clone(), to: p.clone(), v: vec3(), k, damp });

/** The whole of it. Set where parts should go, and it gets them there. */
function skeleton(x, z) {
  const skull = thing(skullGeo, boneMat),
    jaw = thing(jawGeo, boneMat),
    ribs = thing(ribGeo, boneMat),
    all = [skull, ribs];
  skull.add(jaw);
  jaw.position.set(0, -2 * S, -4 * S);
  skull.rotation.order = ribs.rotation.order = 'YXZ';
  const G = {
    all,
    body: loose(vec3(x, -8, z - 1.4), 26, 0.75),
    head: loose(vec3(x, -5, z), 34, 0.62),
    look: loose(vec3(x, 0, 0), 30, 0.8),
    tilt: 0,
    gape: 0,
    now: { tilt: 0, gape: 0 },
    hands: [-1, 1].map((s) => {
      const palm = thing(palmGeo, boneMat),
        up = thing(upperGeo, boneMat),
        low = thing(lowerGeo, boneMat),
        fingers = [];
      for (let i = 0; i < 5; i++) {
        const f = thing(i < 4 ? fingerGeo : thumbGeo, boneMat),
          t = thing(tipGeo, boneMat);
        palm.add(f);
        f.add(t);
        t.position.z = (i < 4 ? 7 : 5) * S;
        f.rotation.order = 'YXZ';
        if (i < 4) f.position.set((-3.6 + i * 2.7) * S, 0, 8.5 * S);
        else f.position.set(-s * 5 * S, 0, 3 * S);
        fingers.push([f, t]);
      }
      palm.rotation.order = 'YXZ';
      all.push(palm, up, low);
      return Object.assign(loose(vec3(x + s * 5, -5, z + 2), 60, 0.7), {
        s,
        palm,
        up,
        low,
        fingers,
        curl: 0.2,
        bend: 0.2,
        yaw: 0,
        pitch: 0,
        roll: 0,
        r: vec3(),
      });
    }),
  };
  const a = vec3(),
    b = vec3(),
    e = vec3();
  G.step = (dt) => {
    const T = sim.time,
      soft = 1 - Math.exp(-9 * dt);
    for (const o of [G.body, G.head, G.look, ...G.hands]) spring(o, dt);
    G.now.tilt += (G.tilt - G.now.tilt) * soft;
    G.now.gape += (G.gape - G.now.gape) * (1 - Math.exp(-(G.snap || 9) * dt));
    // it breathes, out of habit
    ribs.position.copy(G.body.p).y += sin(T * 1.7) * 0.1;
    ribs.rotation.set(0.12 + (G.head.p.z - G.body.p.z) * 0.03, (G.head.p.x - G.body.p.x) * 0.08, 0);
    skull.position.copy(G.head.p).y += sin(T * 1.7 - 0.6) * 0.14;
    a.copy(G.look.p).sub(skull.position);
    skull.rotation.set(-atan2(a.y, hypot(a.x, a.z)) * 0.8, atan2(a.x, a.z), G.now.tilt + sin(T * 0.9) * 0.03);
    jaw.rotation.x = 0.05 + G.now.gape * 0.75;
    for (const h of G.hands) {
      h.r.lerp(b.set(h.pitch, h.yaw, h.roll), soft);
      h.bend += (h.curl - h.bend) * (1 - Math.exp(-(h.grip || 11) * dt));
      h.palm.position.copy(h.p);
      h.palm.rotation.set(h.r.x, h.r.y, h.r.z);
      h.fingers.forEach(([f, t], i) => {
        // one after the other, never as a block
        const k = h.bend + sin(T * 2.3 + i * 1.1) * 0.06 + (i < 4 ? (i - 1.5) * 0.07 * h.s : 0);
        f.rotation.set(k, i < 4 ? (i - 1.5) * 0.12 * (1 - h.bend * 0.6) : -h.s * (1.1 - h.bend * 0.7), 0);
        t.rotation.x = k * 1.15 + 0.12;
      });
      // shoulder, elbow, wrist
      a.copy(G.body.p).add(e.set(h.s * 3.1, 0.1, 0.4));
      b.copy(h.p).sub(a);
      const L = max(0.1, b.length()),
        l1 = A1 * S,
        l2 = A2 * S,
        m = min(L, l1 + l2 - 0.02),
        u = clamp((l1 * l1 + m * m - l2 * l2) / (2 * m), -l1, l1),
        out = Math.sqrt(max(0, l1 * l1 - u * u));
      b.divideScalar(L);
      // elbows point up and out, like something climbing
      e.set(h.s * 0.75, 0.8, -0.25)
        .addScaledVector(b, -(h.s * 0.75 * b.x + 0.8 * b.y - 0.25 * b.z))
        .normalize();
      e.multiplyScalar(out).addScaledVector(b, u).add(a);
      const reach = max(1, L / (l1 + l2));
      h.up.position.copy(a);
      h.up.lookAt(e);
      h.low.position.copy(e);
      h.low.lookAt(h.p);
      h.up.scale.z = h.low.scale.z = reach;
    }
    if (random() < 0.5) wisp(skull.position.clone().add(vec3(rand(-2.5, 2.5), rand(0, 5), rand(-1, 2))), 1);
  };
  return G;
}

/** They were forgotten together, so they stayed together. */
export function* theHungryOne(a, d) {
  yield* summon(a, 'The Hungry One', {
    pose: 'float',
    step: () => random() < 0.6 && wisp(vec3(rand(-7, 7), 0.3, rand(-7, 7)), 0.8),
  });
  const c = clampToArena(d.pos.clone().setY(0), 1.6),
    z = -7.2,
    G = skeleton(c.x, z),
    [L, R] = G.hands,
    // time passes, and it does whatever it was told
    act = function* (time, fn) {
      yield* tween(time, (t) => {
        fn?.(t);
        G.step(sim.dt || 0.016);
      });
    },
    slam = (h, big = 1) => {
      const p = h.to.clone().setY(0);
      shake(0.45 * big);
      sfx.boom(0.8 * big);
      wave(p, 0.5 * big, 15);
      crater(p.x, p.z, 1.6 * big, 0.3, 0.6, SCORCH.ghost);
      rubble(p, floor(18 * big), 5, 7);
    };
  d.pos.copy(c);
  a.pos.copy(clampToArena(c.clone().add(vec3(6, 0, 1.4)), 10));
  a.face(c);
  d.face(vec3(c.x, 0, z));
  d.pose('guard', 200);
  shots.giant(vec3(c.x, 1.2, -3), 5.4, 0.2);

  // one hand finds the edge, and then the other
  for (const h of G.hands) {
    const at = vec3(c.x + h.s * 4.6, 0, -4.4);
    h.p.copy(at).setY(-3);
    h.to.copy(at).setY(4.6);
    h.k = 90;
    h.pitch = -0.9;
    h.curl = -0.15;
    crater(at.x, at.z, 1.8, -0.4, 0.4, SCORCH.ghost);
    rubble(at, 20, 6, 9);
    sfx.crumble();
    yield* act(0.36);
    h.to.y = 0.35;
    h.k = 700;
    h.pitch = 0;
    h.curl = 0.45;
    yield* act(0.12);
    slam(h, 0.8);
  }
  // it pulls itself up between them, face last
  sfx.drone();
  G.look.to.set(c.x, -2, -2);
  G.body.to.set(c.x, 2.4, z - 1);
  G.head.to.set(c.x, 4.4, z + 1.4);
  yield* act(0.62, () => {
    screen.trauma = max(screen.trauma, 0.2);
    if (random() < 0.6) rubble(vec3(c.x + rand(-4, 4), 0.1, z + 1.5), 3, 3, 6);
  });
  G.body.to.set(c.x, 4, z - 1.4);
  G.head.to.set(c.x, 6.2, z);
  G.look.to.copy(c).setY(1);
  G.tilt = 0.16;
  yield* act(0.3);
  // and says so
  G.head.to.add(vec3(0, 0.5, 1.6));
  G.gape = 1;
  G.tilt = -0.08;
  sfx.roar();
  d.pose('brace', 500);
  yield* act(0.6, (t) => {
    screen.trauma = max(screen.trauma, 0.45 * (1 - t * 0.5));
    if (random() < 0.35) ring(G.head.p.clone(), 5, 'ghost', 0.4, false);
    d.shakeT = 0.04;
  });
  G.gape = 0.25;

  // the left hand sweeps the table. They jump
  a.pose('castW', 260);
  L.k = 70;
  L.to.set(c.x - 6.4, 1.6, c.z - 0.6);
  L.yaw = 0.5;
  L.roll = -0.9;
  L.curl = 0.1;
  G.body.to.x = c.x - 1;
  G.tilt = 0.2;
  yield* act(0.42);
  a.pose('sl', 1400);
  sfx.whoosh(1.5);
  L.k = 230;
  L.to.set(c.x + 4.6, 0.9, c.z + 0.6);
  L.yaw = 1.2;
  d.air = true;
  d.pose('tuck', 900);
  yield* act(0.42, (t) => {
    d.pos.y = sin(t * PI) * 3;
    d.flip = -t * PI * 2;
    L.k = 230;
    if (t > 0.15 && random() < 0.7) rubble(L.p.clone().setY(0.1), 3, 5, 3);
  });
  d.flip = d.pos.y = 0;
  d.air = false;
  d.pose('crouch', 900);

  // the right one was waiting for exactly that
  R.k = 80;
  R.to.set(c.x + 0.8, 7.4, c.z - 2.2);
  R.pitch = 0.3;
  R.curl = -0.2;
  L.k = 60;
  L.to.set(c.x - 4.8, 0.35, c.z - 3.4);
  L.yaw = 0.2;
  L.roll = 0;
  L.curl = 0.45;
  G.body.to.set(c.x + 0.6, 4, z - 0.6);
  G.look.to.copy(d.pos).setY(0.8);
  yield* act(0.34, () => d.face(vec3(c.x, 0, z)));
  a.pose('slam', 1600);
  R.k = 800;
  R.pitch = 0.75;
  R.to.set(c.x, 2.3, c.z - 1.6);
  yield* act(0.13);
  slam(Object.assign({}, R, { to: d.pos.clone() }), 1.2);
  R.curl = 1.15;
  R.grip = 26;
  hit(a, d, { dmg: 40, pow: 2, react: ['bear'] });
  yield* act(0.22);

  // up, to where it can see them properly
  const held = vec3(),
    hold = () => {
      held.set(0, -1.3, 2.3);
      R.palm.updateWorldMatrix(true, false);
      R.palm.localToWorld(held);
      d.pos.set(held.x, held.y - 1.1, held.z);
      d.yawTo = R.r.y + 0.6;
    };
  d.air = true;
  sfx.charge(1);
  shots.giant(vec3(c.x + 0.4, 3, -4.4), 3.6, 0.55);
  R.k = 34;
  R.pitch = -0.1;
  R.yaw = -0.5;
  R.to.set(c.x + 1.9, 6.2, z + 5.4);
  G.look.k = 60;
  G.body.to.set(c.x - 0.6, 4.2, z - 1.6);
  G.head.to.set(c.x - 0.8, 6.6, z - 0.6);
  G.gape = 0.1;
  G.tilt = 0.38;
  let next = 0.25;
  yield* act(0.95, (t) => {
    hold();
    G.look.to.copy(d.pos).y += 1;
    d.pose(t < 0.6 ? 'bear' : 'open', 260);
    d.shakeT = 0.05;
    d.shed(1, PARTICLE.ghost, 0.5, 1.5, 0.8);
    // curious. The head tips to the other side
    if (t > 0.55) G.tilt = -0.3;
    if (t > next) {
      next += 0.4;
      R.curl = 1.3;
      sfx.heart(0.8);
      hit(a, d, { dmg: 13, pow: 0, react: ['bear'] });
    } else R.curl = 1.12;
  });

  // the mouth opens much further than it should
  G.tilt = 0;
  G.gape = 1.25;
  G.head.to.add(vec3(0.3, 0.5, -1));
  R.to.add(vec3(-1.6, 0.6, 0.3));
  sfx.drone();
  yield* act(0.42, hold);
  sim.slowTo = 0.35;
  yield* act(0.1, hold);
  sim.slowTo = 1;
  // in
  const bite = d.pos.clone().add(vec3(0, 1.2, -2.6));
  G.head.k = 420;
  G.head.to.copy(bite).y -= 0.4;
  yield* act(0.13, hold);
  G.snap = 60;
  G.gape = 0.12;
  R.curl = 0.1;
  yield* act(0.07);
  d.vis(false);
  sfx.thud(1.4);
  shake(0.9);
  impact(0.1, a.K.color);
  burst(bite, 60, PARTICLE.ghost, 8, { size: 0.16, life: 0.9 });
  // two chews. It has no throat
  G.head.k = 60;
  G.head.to.set(c.x, 6.4, z + 1);
  G.look.to.set(c.x, 5, 4);
  R.k = 50;
  R.to.set(c.x + 4.6, 0.4, c.z - 3.6);
  R.pitch = R.yaw = 0;
  R.curl = 0.45;
  G.snap = 24;
  for (let i = 0; i < 2; i++) {
    G.gape = 0.4;
    G.tilt = i ? -0.12 : 0.12;
    yield* act(0.15);
    G.gape = 0.05;
    yield* act(0.12);
    sfx.thud(0.9);
    shake(0.3);
    rubble(G.head.p.clone().add(vec3(0, -1, 2.6)), 6, 3, 2, 0.14);
  }

  // so: back out again, at the floor
  shots.giant(vec3(c.x, 1, -1.5), 4.8, -0.3);
  G.head.to.set(c.x, 7.6, z - 1.2);
  G.look.to.set(c.x, 9, 3);
  G.tilt = 0;
  a.pose('slamW', 300);
  sfx.charge(0.4);
  yield* act(0.36);
  G.head.k = 420;
  G.head.to.set(c.x, 4.8, z + 3);
  G.look.k = 300;
  G.look.to.copy(c);
  G.gape = 1.2;
  a.pose('slam', 2200);
  yield* act(0.12);
  d.vis(true);
  d.pose('fly', 900);
  const from = G.head.p.clone().add(vec3(0, -0.8, 2.4)),
    to = clampToArena(c.clone().add(vec3(0, 0, 1.6)), 8);
  sfx.whoosh(1.5);
  yield* act(0.13, (t) => {
    d.pos.lerpVectors(from, to, t);
    d.flip = t * 5;
  });
  d.flip = d.pos.y = 0;
  ruin(a, d, to, 164, { frame: '#d8fff4', r: 4.4, deep: 0.7 });
  launch(d, rand(-3, 3), 10, 7);

  // still hungry. The hands let go first, then the rest of them remember that they are dead
  G.gape = 0.5;
  G.head.k = 14;
  G.body.k = 9;
  G.head.to.set(c.x, -6, z + 1);
  G.body.to.set(c.x, -9, z);
  G.look.to.set(c.x, 6, 4);
  for (const h of G.hands) {
    h.k = 10;
    h.curl = 0.9;
    h.to.set(c.x + h.s * 3.4, -5, z + 2);
  }
  yield* act(0.85, (t) => {
    for (let i = 0; i < 2; i++) wisp(G.body.p.clone().add(vec3(rand(-5, 5), rand(0, 5), rand(0, 3))), 1.3);
    if (random() < 0.5 * (1 - t)) rubble(vec3(c.x + rand(-5, 5), 0.2, z + rand(1, 3)), 2, 3, 4, 0.2);
  });
  G.all.forEach((o) => o.removeFromParent());
}
