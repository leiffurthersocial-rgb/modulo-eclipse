import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import { PI, atan2, cos, hypot, lerp, max, min, pick, rand, random, sin, vec3 } from '../../core/math.js';
import { sim, tween, wait } from '../../core/sim.js';
import { clampToArena, direction, hit } from '../../fight/combat.js';
import { launch, ruin, summon } from '../../fight/finale.js';
import { arc } from '../../fx/decals.js';
import { SCORCH } from '../../fx/elements.js';
import { glow } from '../../fx/halos.js';
import { bolt, strikeBolt } from '../../fx/lightning.js';
import { PARTICLE, puff } from '../../fx/particles.js';
import { lamp } from '../../render/lights.js';
import { flash, impact, screen, shake } from '../../render/screen.js';
import { call } from '../../ui/hud.js';
import { crater } from '../../world/floor.js';
// A wolf made of nothing but lightning, drawn joint by joint every frame
const J = {
  hip: [-1.1, 1.25, 0],
  ribs: [-0.2, 1.4, 0],
  chest: [0.7, 1.35, 0],
  neck: [1.2, 1.8, 0],
  head: [1.7, 1.95, 0],
  snout: [2.45, 1.7, 0],
  earL: [1.55, 2.55, 0.25],
  earR: [1.55, 2.55, -0.25],
  tail: [-1.8, 1.75, 0],
  tip: [-2.6, 1.35, 0],
};
const BONES = [
  ['hip', 'ribs', 0.13],
  ['ribs', 'chest', 0.15],
  ['chest', 'neck', 0.12],
  ['neck', 'head', 0.1],
  ['head', 'snout', 0.09],
  ['head', 'earL', 0.05],
  ['head', 'earR', 0.05],
  ['hip', 'tail', 0.07],
  ['tail', 'tip', 0.05],
];

export function wolf(p, yaw, run, s = 1, jaw = 0) {
  const fx = sin(yaw),
    fz = cos(yaw),
    at = (u, y, w) => vec3(p.x + (fx * u + fz * w) * s, p.y + y * s, p.z + (fz * u - fx * w) * s),
    B = (a, b, w) => bolt(a, b, { w: w * s, life: 0.045, j: 0.09, fork: 0.03, hdr: 8 });
  const Q = {};
  for (const k in J) Q[k] = at(J[k][0], J[k][1] + sin(run * 2 + J[k][0]) * 0.1, J[k][2]);
  for (const [a, b, w] of BONES) B(Q[a], Q[b], w);
  B(Q.head, at(2.2, 1.55 - jaw * 0.7, 0), 0.07);
  for (let i = 0; i < 4; i++) {
    const front = i < 2,
      w = i % 2 ? 0.32 : -0.32,
      g = sin(run + (front ? 0 : 2.4) + (i % 2) * 0.6),
      u = front ? 0.8 : -1.1,
      knee = at(u + g * 0.5, 0.72, w);
    B(front ? Q.chest : Q.hip, knee, 0.07);
    B(knee, at(u + g * 1.1 - 0.15, max(0.04, 0.1 - cos(run + i) * 0.35), w), 0.05);
  }
  glow(Q.ribs, 2.4 * s, 'volt', 0.7);
  glow(Q.head, 0.7 * s, 'white', 1.3);
  lamp(Q.ribs, 'volt', 90, 0.08);
  for (let i = 0; i < 5; i++) {
    const q = Q[pick(['hip', 'ribs', 'chest', 'neck', 'tail'])];
    puff(
      q.x,
      q.y,
      q.z,
      -fx * 3 + rand(-1, 1),
      rand(0.5, 2),
      -fz * 3 + rand(-1, 1),
      0.35,
      0.13 * s,
      PARTICLE.volt,
    );
  }
}

export function* thunderHound(a, d) {
  yield* summon(a, 'The Sky Lets Go of Its Dog', {
    pose: 'kneel',
    time: 1.2,
    step(t) {
      a.sway = 1 + t * 8;
      if (random() < 0.3) strikeBolt(vec3(rand(-10, 10), 0, rand(-10, -2)), 0.12);
    },
  });
  a.shed(120, PARTICLE.volt, 2, 0.6, 0.6);
  a.vis(false);
  strikeBolt(a.pos, 0.3);
  sfx.roar();
  shake(0.7);
  shots.wide(a, d);
  let run = 0;
  const g0 = atan2(a.pos.z, a.pos.x),
    p = vec3();
  d.pose('guard', 120);
  yield* tween(1.25, (t, e) => {
    run = e * 17;
    const g = g0 + t * 7.4,
      r = lerp(max(3, hypot(a.pos.x, a.pos.z)), 7.4, min(1, t * 3));
    p.set(cos(g) * r, 0.12 * max(0, sin(run)), sin(g) * r);
    wolf(p, -g, run, 1.25);
    d.face(p);
    if (random() < 0.5) crater(p.x, p.z, 0.8, 0.03, 1.2, SCORCH.volt);
    screen.trauma = max(screen.trauma, 0.16);
  });
  shots.flurry(d);
  for (let i = 0; i < 4; i++) {
    const g = i * 2.5 + 0.4,
      A = clampToArena(d.pos.clone().add(vec3(cos(g) * 5.5, 0, sin(g) * 5.5)), 11),
      n = direction(A, d.pos),
      B = d.pos.clone().addScaledVector(n, 4.5);
    let bit = false;
    yield* tween(0.3, (t) => {
      run += 0.4;
      p.lerpVectors(A, B, t).y = sin(t * PI) * 1.1;
      wolf(p, atan2(n.x, n.z), run, 1.15, sin(t * PI));
      if (t > 0.45 && !bit) {
        bit = true;
        hit(a, d, { dmg: 16, pow: 1 });
        arc(d.chest(), 2.2, 'volt', [rand(-1, 1), rand(6), rand(6)]);
        sfx.zap(1);
      }
    });
    yield* wait(0.06);
  }
  // it takes them by the middle and shakes
  const n = vec3(1, 0, 0.25).normalize(),
    q = d.pos.clone();
  shots.giant(q, 2.6);
  d.air = true;
  sfx.roar();
  yield* tween(1.1, (t, e) => {
    const w = sin(e * 21) * 0.5 * (1 - t * 0.4);
    p.copy(q).addScaledVector(n, -4.4);
    wolf(p, atan2(n.x, n.z) + w * 0.5, 0.8, 1.9, 0.35);
    d.pose('fly', 400);
    d.pos.set(q.x + w * 0.6, 1.9 + sin(e * 13) * 0.3, q.z + w * 2.2);
    d.yawTo += 0.12;
    screen.trauma = max(screen.trauma, 0.35);
    if (random() < 0.2) sfx.zap(0.6);
  });
  sim.slowTo = 0.35;
  const c = d.pos.clone();
  for (let i = 0; i < 5; i++) bolt(vec3(rand(-8, 8), 22, rand(-8, 2)), c, { w: 0.14, life: 0.5, j: 0.1 });
  strikeBolt(c, 0.4);
  sfx.thunder(1.3);
  flash('volt', 1.4);
  ruin(a, d, c, 186, { frame: '#dff6ff', flash: 0.6 });
  launch(d, 7, 8, 1);
  yield* wait(0.35);
  sim.slowTo = 1;
  a.pos.copy(clampToArena(q.addScaledVector(n, -4), 9));
  a.face(d.pos);
  a.vis(true).dis(0.9, 'volt').pose('crouch').snap();
  yield* tween(0.35, (t) => a.dis(0.9 * (1 - t)));
  a.dis(0);
  a.sway = 0;
  a.pose('idle', 150);
  yield* wait(0.4);
}

/** Where the sky kept its dog. The bars walk inward, as they did every night. */
export function* cage(a, d) {
  call('The Old Kennel', a);
  a.pose('cast', 500);
  sfx.charge(0.4);
  yield* wait(0.3);
  const c = d.pos.clone();
  d.pose('guard', 400);
  shots.lock(a, d);
  let n = 0;
  yield* tween(1.15, (t, e) => {
    const r = 3.4 - t * 2.7;
    for (let i = 0; i < 9; i++) {
      const g = (i / 9) * PI * 2 + e * 1.6,
        x = c.x + cos(g) * r,
        z = c.z + sin(g) * r;
      if (random() < 0.45)
        bolt(vec3(x, 4.2, z), vec3(x, 0.05, z), { w: 0.045, life: 0.07, j: 0.07, fork: 0.02 });
      if (random() < 0.1) {
        const h = g + (PI * 2) / 9;
        bolt(vec3(x, 4.2, z), vec3(c.x + cos(h) * r, 4.2, c.z + sin(h) * r), { w: 0.03, life: 0.1 });
      }
    }
    if (e > 0.35 + n * 0.25 && n < 3) {
      n++;
      a.pose(n % 2 ? 'cast2' : 'cast', 900);
      hit(a, d, { dmg: 14, pow: 0 });
      sfx.zap(0.9);
      crater(c.x, c.z, r, 0.04, 1.2, SCORCH.volt);
    }
  });
  a.pose('up1', 900);
  yield* wait(0.1);
  a.pose('slam', 1600);
  strikeBolt(c, 0.26);
  impact(0.06, a.K.color);
  hit(a, d, { dmg: 74, pow: 3, fin: 1, vel: [5, 11] });
  yield* wait(0.45);
}
