import { sfx } from '../../audio/sfx.js';
import { sound } from '../../audio/synth.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
  abs,
  atan2,
  clamp,
  cos,
  easeIn,
  easeOut,
  hash,
  lerp,
  max,
  min,
  noise,
  rand,
  random,
  sin,
  smooth,
  vec3,
} from '../../core/math.js';
import { sim, tween, wait } from '../../core/sim.js';
import { clampToArena, hit } from '../../fight/combat.js';
import { launch, ruin, summon } from '../../fight/finale.js';
import { thing } from '../../fight/projectiles.js';
import { blast } from '../../fx/blast.js';
import { rubble } from '../../fx/debris.js';
import { SCORCH } from '../../fx/elements.js';
import { glow } from '../../fx/halos.js';
import { thread } from '../../fx/lightning.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { lamp } from '../../render/lights.js';
import { impact, screen, warp } from '../../render/screen.js';
import { uniforms } from '../../render/uniforms.js';
import { Vox, voxMat } from '../../render/voxels.js';
import { call } from '../../ui/hud.js';
import { crater } from '../../world/floor.js';
// A second heart for the opponent, beating outside of them
const v = new Vox();
for (let x = -14; x < 14; x++)
  for (let y = -14; y < 16; y++)
    for (let z = -9; z < 9; z++) {
      const X = (x + 0.5) / 10.5,
        Y = (y + 0.5) / 10.5,
        Z = (z + 0.5) / 10.5,
        q = X * X + 2.25 * Z * Z + Y * Y - 1;
      if (q ** 3 - X * X * Y ** 3 - 0.1125 * Z * Z * Y ** 3 > 0) continue;
      const n = noise(x * 0.3 + z * 0.3 + 5, y * 0.34);
      v.set(
        x,
        y,
        z,
        ...(abs(n - 0.5) < 0.045
          ? ['#ff6a7a', 4]
          : hash(x, y, z) > 0.6
            ? ['#a80c26', 0.5]
            : ['#7a0a1c', 0.3]),
      );
    }
v.cb(4, 9, 17, 4, '#8c1024', 0.6)
  .box(4, 10, -2, 7, 15, 1, '#8c1024', 0.6)
  .box(-9, 9, -1, -7, 14, 1, '#c03048', 0.8);
const heartGeo = v.geo(0.16);
const heartMat = voxMat(0.16, { rough: 0.25, rim: '#ff2040' });

export function* secondHeart(a, d) {
  yield* summon(a, 'The Second Heart', {
    pose: 'grab',
    time: 1.1,
    step: (t) => t > 0.4 && random() < 0.08 && sfx.heart(0.8),
  });
  const c = vec3(0, 5.6, -2.2),
    h = thing(heartGeo, heartMat),
    p0 = d.pos.clone(),
    q0 = clampToArena(d.pos.clone(), 3);
  h.position.copy(c);
  h.scale.setScalar(0.01);
  heartMat.u.uDis.value = 0;
  d.air = true;
  d.pose('hang', 200);
  shots.giant(vec3(0, 0, -1), 4.2, 0.3);
  sfx.sink();
  hit(a, d, { dmg: 18, pow: 1 });
  const veins = (w) => {
    for (let i = 0; i < 3; i++)
      if (random() < 0.6)
        thread(
          d.chest().add(vec3(rand(-0.3, 0.3), rand(-0.5, 0.5), 0)),
          c.clone().add(vec3(rand(-1, 1), rand(-1.6, 0), 0.6)),
          0.1,
          w,
        );
    if (random() < 0.5) {
      const u = random(),
        q = d.chest().lerp(c, u);
      puff(q.x, q.y, q.z, 0, 4, 0, 0.4, 0.14, PARTICLE.blood, 0);
    }
  };
  // it grows out of what is taken from them
  yield* tween(1, (t) => {
    h.scale.setScalar(max(0.01, easeOut(t) * 0.85));
    h.rotation.y = 0.4 - t * 0.4;
    d.pos.lerpVectors(p0, vec3(q0.x, 0.9, q0.z), smooth(t));
    veins(0.04);
  });
  shots.flurry(d);
  const beats = [0.62, 0.55, 0.48, 0.4, 0.33, 0.27, 0.22];
  for (let i = 0; i < beats.length; i++) {
    if (i == 3) shots.giant(vec3(0, 0, -1), 4.4, -0.35);
    sfx.heart(1);
    hit(a, d, { dmg: 10, pow: 0, quiet: 1 });
    d.pose('open', 700);
    d.shakeT = 0.12;
    uniforms.uFlare.value = max(uniforms.uFlare.value, 0.4);
    warp(c, 1.2);
    glow(c, 7, 'blood', 0.9, 0.2);
    lamp(c, 'blood', 170, 0.3);
    yield* tween(beats[i], (t) => {
      const k = sin(min(1, t * 2.2) * PI) * 0.17 + sin(clamp(t * 2.2 - 0.75) * PI) * 0.08;
      h.scale.setScalar(0.85 + i * 0.035 + k);
      if (t > 0.4) d.pose('hang', 200);
      veins(0.03 + k * 0.3);
      screen.trauma = max(screen.trauma, k);
      for (let j = 0; j < 2; j++)
        puff(rand(-9, 9), rand(6, 10), rand(-9, 5), 0, -10, 0, 0.9, 0.07, PARTICLE.blood, 0, 0);
    });
  }
  // she simply closes her hand
  a.face(d.pos);
  a.pos.copy(clampToArena(a.pos, 7));
  shots.close(a, 0.5, 3);
  a.pose('up1', 300);
  sound.music = 0;
  yield* tween(0.55, (t) => glow(a.at(a.handR), 0.8 + t * 1.6, 'blood', 0.7));
  shots.giant(vec3(0, 0, -1), 4.2, 0.2);
  sim.slowTo = 0.5;
  yield* tween(
    0.3,
    (t) => {
      h.scale.set(1.1 - t * 0.7, 1.1 + t * 0.2, 1.1 - t * 0.7);
      for (let i = 0; i < 6; i++)
        thread(c.clone().add(vec3(cos(i) * 2.6, sin(i * 2) * 2.6, 0.5)), c, 0.06, 0.05);
    },
    easeIn,
  );
  h.removeFromParent();
  sound.music = 1;
  burst(c, 420, PARTICLE.blood, 15, { size: 0.24, life: 1.7, grav: -14, drag: 0.6, r: 1.4 });
  for (let i = 0; i < 24; i++) {
    const g = rand(PI * 2),
      r = rand(8);
    crater(cos(g) * r, sin(g) * r, rand(0.8, 1.8), 0, 1.4, SCORCH.blood);
  }
  sfx.heart(1.2);
  const p = d.pos.clone();
  ruin(a, d, p, 186, { frame: '#ffd8dc' });
  a.hp = min(1000, a.hp + 40);
  launch(d, 3, 9, 4);
  yield* wait(0.3);
  sim.slowTo = 1;
  yield* wait(0.5);
  a.pose('idle', 150);
}

/** On a short lead, and not gently. */
export function* leash(a, d) {
  call('Short Lead', a);
  a.face(d.pos);
  a.pose('slW', 500);
  yield* wait(0.2);
  a.pose('sl', 2000);
  sfx.slice();
  const line = (w = 0.05) => thread(a.at(a.handR), d.chest(), 0.05, w);
  yield* tween(0.12, (t) => thread(a.at(a.handR), a.at(a.handR).lerp(d.chest(), t), 0.05, 0.06));
  hit(a, d, { dmg: 14, pow: 1 });
  d.air = true;
  shots.wide(a, d);
  let g = atan2(d.pos.z - a.pos.z, d.pos.x - a.pos.x);
  const o = a.pos.clone(),
    r0 = max(2.5, d.pos.distanceTo(o));
  for (let i = 0; i < 3; i++) {
    const s = i % 2 ? -1 : 1,
      r = lerp(r0, 4, min(1, (i + 1) / 2)),
      g0 = g,
      w = (i == 2 ? 2.2 : 1.5) * s;
    a.pose(s > 0 ? 'slW' : 'sl2W', 700);
    sfx.whoosh(0.8);
    yield* tween(
      0.34,
      (t) => {
        g = g0 + w * t;
        d.pos.set(o.x + cos(g) * r, sin(t * PI) * (2.6 + i), o.z + sin(g) * r);
        clampToArena(d.pos, 11);
        d.pose('fly', 300);
        a.face(d.pos);
        line(0.05);
        puff(d.pos.x, d.pos.y + 0.8, d.pos.z, 0, -1, 0, 0.6, 0.13, PARTICLE.blood, -6);
      },
      (t) => t * t,
    );
    a.pose(s > 0 ? 'sl' : 'sl2', 2200);
    const p = d.pos.clone().setY(0.2);
    blast(p, 'blood', 0.7 + i * 0.3);
    crater(p.x, p.z, 1.3 + i * 0.4, 0.22, 1.1, SCORCH.blood);
    rubble(p, 16 + i * 10, 5, 7);
    sfx.boom(0.6 + i * 0.2);
    if (i < 2) hit(a, d, { dmg: 20, pow: 1, react: ['fly'] });
    else {
      impact(0.06, a.K.color);
      hit(a, d, { dmg: 66, pow: 3, fin: 1, vel: [9, 8] });
    }
  }
  yield* wait(0.4);
}
