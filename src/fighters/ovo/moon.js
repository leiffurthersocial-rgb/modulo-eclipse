import { sfx } from '../../audio/sfx.js';
import { sound } from '../../audio/synth.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
  abs,
  cos,
  easeIn,
  hash,
  hypot,
  lerp,
  max,
  min,
  noise,
  rand,
  random,
  sin,
  smooth,
  sqrt,
  vec3,
} from '../../core/math.js';
import { sim, tween, wait } from '../../core/sim.js';
import { clampToArena, direction, hit } from '../../fight/combat.js';
import { descend, launch, ruin, summon } from '../../fight/finale.js';
import { orbGeo, projectileMaterial, thing } from '../../fight/projectiles.js';
import { blast } from '../../fx/blast.js';
import { rubble } from '../../fx/debris.js';
import { ring } from '../../fx/decals.js';
import { SCORCH } from '../../fx/elements.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { impact, screen } from '../../render/screen.js';
import { uniforms } from '../../render/uniforms.js';
import { Vox, voxMat } from '../../render/voxels.js';
import { call } from '../../ui/hud.js';
import { topple } from '../../world/destruction.js';
import { crater, floorUniforms, wave } from '../../world/floor.js';
import { pillars } from '../../world/arenas.js';
// A moon, small as they go
const R = 13;
const v = new Vox();
const pits = [...Array(15)].map((_, i) => {
  const g = i * 2.4,
    y = 1 - ((i + 0.5) / 15) * 2,
    r = sqrt(1 - y * y);
  return [cos(g) * r, y, sin(g) * r, 0.16 + hash(i) * 0.24];
});
for (let x = -R; x < R; x++)
  for (let y = -R; y < R; y++)
    for (let z = -R; z < R; z++) {
      const q = hypot(x + 0.5, y + 0.5, z + 0.5);
      if (q > R || q < R - 3) continue;
      let deep = 0,
        rim = 0;
      for (const p of pits) {
        const d = hypot((x + 0.5) / q - p[0], (y + 0.5) / q - p[1], (z + 0.5) / q - p[2]);
        if (d < p[3]) deep = 1;
        else if (d < p[3] + 0.07) rim = 1;
      }
      if (deep && q > R - 1) continue;
      const n = noise(x * 0.2 + z * 0.13 + 8, y * 0.22);
      v.set(
        x,
        y,
        z,
        ...(abs(n - 0.5) < 0.012 && !deep
          ? ['#ffc850', 2.2]
          : [deep ? '#8f8676' : rim ? '#fff6e2' : hash(x, y, z) > 0.5 ? '#e2d8c4' : '#cfc4b0', 0.34]),
      );
    }
const moonGeo = v.geo(0.28);
const moonMat = voxMat(0.28, { rough: 0.95, rim: '#ffe2a0' });
const SIZE = R * 0.28;

export function* moonfall(a, d) {
  yield* summon(a, 'Moonfall', {
    pose: 'up',
    time: 1.2,
    step(t) {
      a.sway = 1 + t * 8;
      if (random() < 0.4) rubble(a.pos.clone().add(vec3(rand(-2, 2), 0, rand(-2, 2))), 2, 1, 7, 0.18);
    },
  });
  sfx.drone();
  const c = clampToArena(d.pos.clone(), 3.5),
    m = thing(moonGeo, moonMat);
  moonMat.u.uDis.value = 0;
  d.pos.copy(c);
  const n = direction(a.pos, c);
  a.pos.copy(clampToArena(c.clone().addScaledVector(n, -6.5), 9.5));
  shots.giant(c, 6.4, 0.3);
  d.pose('open', 90);
  const held = SIZE + 2.15;
  let low = false;
  yield* tween(
    1.7,
    (t, e) => {
      m.position.set(c.x, lerp(34, held, t), c.z);
      m.rotation.set(e * 0.25, e * 0.4, 0);
      uniforms.uDark.value = 0.35 * (1 - t);
      // seen from down there it fills everything
      if (t > 0.35 && !low) {
        low = true;
        shots.under(d, 3.4, 4.6);
      }
      floorUniforms.uPull.value.set(c.x, c.z, 4, -0.3 * t);
      if (t > 0.6) d.pose('bear', 160);
      screen.trauma = max(screen.trauma, t * 0.35);
      for (let i = 0; i < 4; i++) {
        const g = rand(PI * 2);
        puff(
          c.x + cos(g) * rand(2, 5),
          0.1,
          c.z + sin(g) * rand(2, 5),
          cos(g) * 5 * t,
          rand(1, 3),
          sin(g) * 5 * t,
          1,
          0.26,
          PARTICLE.dust,
          0,
        );
      }
    },
    smooth,
  );
  sfx.boom(1);
  wave(c, 0.7);
  hit(a, d, { dmg: 22, pow: 1, react: ['bear'] });
  // they hold it up. for a while
  shots.lock(a, d);
  for (let i = 0; i < 3; i++) {
    a.pose(i % 2 ? 'cast' : 'slam', 900);
    const y0 = m.position.y;
    sfx.drop();
    ring(c, 5 + i, 'grav', 0.5);
    crater(c.x, c.z, 1.6 + i * 0.7, 0.16, 1.2, SCORCH.grav);
    wave(c, 0.4 + i * 0.15);
    rubble(c, 18, 6, 6);
    hit(a, d, { dmg: 13, pow: 1, react: ['bear'] });
    yield* tween(0.42, (t, e) => {
      m.position.y = y0 - 0.17 * smooth(min(1, t * 2)) + sin(e * 50) * 0.02;
      m.rotation.y += 0.002;
      d.pose('bear', 240);
      d.pos.y = -0.08 * (i + t);
      d.shakeT = 0.05;
      screen.trauma = max(screen.trauma, 0.3);
      a.pose('up1', 260);
    });
  }
  // then someone sits down on it
  d.pos.y = 0;
  shots.giant(c, 5.6, -0.3);
  const a0 = a.pos.clone(),
    y1 = m.position.y,
    top = () => m.position.y + SIZE;
  a.air = true;
  a.pose('float', 300);
  yield* tween(0.65, (t) => {
    a.pos.lerpVectors(a0, vec3(c.x, top() + 1.2, c.z), smooth(t));
    a.pos.y += sin(t * PI) * 2;
  });
  a.pose('slamW', 500);
  sound.music = 0;
  uniforms.uDark.value = 0.6;
  yield* wait(0.3);
  a.pose('slam', 2000);
  sound.music = 1;
  uniforms.uDark.value = 0;
  yield* tween(
    0.13,
    (t) => {
      m.position.y = lerp(y1, SIZE - 1.1, t);
      a.pos.y = top();
    },
    easeIn,
  );
  d.vis(false);
  floorUniforms.uPull.value.w = 0;
  sim.slowTo = 0.4;
  ruin(a, d, c, 190, { frame: '#fff4d8', size: 3.2, r: 5, deep: 0.8, flash: 0.6 });
  d.pos.copy(c);
  sfx.crumble();
  for (const p of pillars.filter((p) => p.up).slice(0, 4)) topple(p, c, 1);
  // it breaks from the inside
  const o = m.position.clone();
  yield* tween(0.5, (t) => {
    moonMat.u.uDis.value = t;
    moonMat.u.uDisC.value.setRGB(1, 0.7, 0.2);
    for (let i = 0; i < 5; i++) {
      const g = rand(PI * 2),
        h = rand(-1, 1),
        r = sqrt(1 - h * h) * SIZE;
      rubble(vec3(o.x + cos(g) * r, max(0.2, o.y + h * SIZE), o.z + sin(g) * r), 3, 7, 6, 0.5);
      burst(vec3(o.x + cos(g) * r, o.y + h * SIZE, o.z + sin(g) * r), 9, PARTICLE.dust, 5, {
        size: 0.4,
        life: 1.2,
      });
    }
    a.pos.y = lerp(o.y + SIZE, 2, t);
  });
  sim.slowTo = 1;
  m.removeFromParent();
  d.vis(true);
  launch(d, n.x * 7, 9, n.z * 7);
  a.sway = 0;
  yield* descend(a, 0.3);
  yield* wait(0.5);
}

/** Five small moons, let go one at a time. */
export function* satellites(a, d) {
  call('Satellites', a);
  a.pose('up', 300);
  sfx.drop();
  const O = [...Array(5)].map((_, i) => {
    const o = thing(orbGeo, projectileMaterial.grav);
    o.scale.setScalar(0.01);
    o.i = i;
    return o;
  });
  const place = (o, e, r) => {
    const g = e * 5 + (o.i / 5) * PI * 2;
    o.position.set(a.pos.x + cos(g) * r, 1.6 + sin(g * 2) * 0.6, a.pos.z + sin(g) * r);
    glow(o.position, 1.2, 'grav', 0.5);
    puff(o.position.x, o.position.y, o.position.z, 0, 0, 0, 0.35, 0.14, PARTICLE.grav, 0);
  };
  let clock = 0;
  yield* tween(0.8, (t, e) => {
    clock = e;
    for (const o of O) {
      o.scale.setScalar(0.3 + t * 0.9);
      place(o, e, 0.8 + t * 1.3);
    }
  });
  shots.lock(a, d);
  for (const o of O) {
    const last = o.i == 4,
      rest = O.slice(o.i + 1),
      from = o.position.clone(),
      mid = from
        .clone()
        .lerp(d.chest(), 0.5)
        .add(vec3(rand(-1, 1), rand(1, 3), rand(-2, 2)));
    a.pose(o.i % 2 ? 'cross' : 'jab', 1600);
    a.face(d.pos);
    if (last) o.scale.setScalar(2);
    yield* tween(0.2, (t, e) => {
      const q = d.chest();
      o.position.set(
        (1 - t) ** 2 * from.x + 2 * t * (1 - t) * mid.x + t * t * q.x,
        (1 - t) ** 2 * from.y + 2 * t * (1 - t) * mid.y + t * t * q.y,
        (1 - t) ** 2 * from.z + 2 * t * (1 - t) * mid.z + t * t * q.z,
      );
      puff(o.position.x, o.position.y, o.position.z, 0, 0, 0, 0.4, 0.2, PARTICLE.grav, 0);
      glow(o.position, 1.6, 'grav', 0.8);
      for (const r of rest) place(r, clock + e, 2.1);
    });
    clock += 0.2;
    o.removeFromParent();
    blast(d.chest(), 'grav', last ? 1.4 : 0.5);
    rubble(d.chest(), 6, 4, 4, 0.16);
    if (last) {
      impact(0.06, a.K.color);
      hit(a, d, { dmg: 60, pow: 3, fin: 1, vel: [12, 7] });
    } else hit(a, d, { dmg: 15, pow: 1 });
  }
  a.pose('idle');
  yield* wait(0.45);
}
