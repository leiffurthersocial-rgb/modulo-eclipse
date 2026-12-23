import { Vox, voxMat } from '../render/voxels.js';
import * as THREE from 'three';
import { sfx } from '../audio/sfx.js';
import { shots } from '../camera/shots.js';
import { PI, cos, easeIn, easeOut, rand, random, sin, vec3 } from '../core/math.js';
import { run, tween, wait } from '../core/sim.js';
import { clampToArena, dash, direction, evade, hit, strike, strikeSpot } from './combat.js';
import { thing } from './projectiles.js';
import { blast } from '../fx/blast.js';
import { rubble } from '../fx/debris.js';
import { arc, ring } from '../fx/decals.js';
import { SCORCH } from '../fx/elements.js';
import { glow } from '../fx/halos.js';
import { thread } from '../fx/lightning.js';
import { PARTICLE, burst, puff } from '../fx/particles.js';
import { spike } from '../fx/spikes.js';
import { lamp } from '../render/lights.js';
import { impact, shake } from '../render/screen.js';
import { call } from '../ui/hud.js';
import { arena, pillars } from '../world/arenas.js';
import { crater, wave } from '../world/floor.js';
// The place joins in. One set piece for each arena, and in every one the place does the last of the work.

const vineMat = voxMat(0.08, { rough: 0.9, bev: 0.4 });
/** A metre of vine along +Z, stretched to fit. */
const vineGeo = (() => {
  const v = new Vox();
  for (let z = 0; z < 16; z++) {
    const g = z * 0.8;
    v.box(-1, -1, z, 0, 0, z, z % 5 ? '#4a6a34' : '#5f8a3e');
    v.set(Math.round(Math.cos(g) * 1.5 - 0.5), Math.round(Math.sin(g) * 1.5 - 0.5), z, '#38502a');
    if (z % 4 == 1) v.set(z % 8 == 1 ? 1 : -2, 1, z, '#9adf6a', 0.6);
  }
  return v.geo(0.08).scale(1, 1, 1 / 1.28);
})();

/** Kicked to a spot, still on their feet, more or less. */
function* shoveTo(a, d, to) {
  yield* dash(a, strikeSpot(a, d), { look: d.pos });
  yield* strike(a, d, 'kick', { dmg: 20, pow: 2, rest: 0, react: ['gut'] });
  const p = d.pos.clone();
  yield* tween(
    0.34,
    (t) => {
      d.pos.lerpVectors(p, to, t);
      puff(d.pos.x, 0.1, d.pos.z, rand(-1, 1), rand(1, 3), rand(-1, 1), 0.6, 0.24, PARTICLE.dust, -2);
    },
    easeOut,
  );
}

/** The temple is only standing out of habit. */
function* collapse(a, d) {
  const up = pillars
    .filter((t) => t.up)
    .sort((p, q) => d.pos.distanceTo(p.o.position) - d.pos.distanceTo(q.o.position));
  const T = up.slice(0, 3).reverse();
  if (!T.length) return yield* quicksand(a, d);
  call('The Roof Is Next', null);
  sfx.crumble();
  shots.wide(a, d);
  a.face(d.pos);
  a.pose('slamW', 400);
  yield* wait(0.25);
  a.pose('slam', 2600);
  wave(a.pos, 0.8, 18);
  shake(0.7);
  sfx.boom(1);
  for (const [i, t] of T.entries()) {
    const last = i == T.length - 1,
      o = thing(t.o.geometry, t.o.material),
      n = direction(t, d.pos),
      axis = vec3(n.z, 0, -n.x),
      q0 = t.o.quaternion.clone(),
      turn = new THREE.Quaternion();
    o.position.copy(t.o.position);
    t.up = false;
    t.o.visible = false;
    // out from under the first two
    if (!last) run(dash(d, evade(d, a), { look: a.pos }));
    else {
      d.face(t);
      d.pose('brace', 500);
      shots.giant(d.pos.clone(), 2.6, 0.4);
    }
    yield* tween(last ? 0.62 : 0.42, (u) => {
      turn.setFromAxisAngle(axis, u * u * 1.5);
      o.quaternion.copy(turn).multiply(q0);
      if (random() < 0.7)
        puff(
          o.position.x + n.x * u * 4,
          4 * (1 - u),
          o.position.z + n.z * u * 4,
          0,
          -1,
          0,
          0.8,
          0.3,
          PARTICLE.dust,
          -2,
        );
    });
    o.removeFromParent();
    const far = Math.min(t.h * 0.8, Math.hypot(t.x - d.pos.x, t.z - d.pos.z));
    for (let k = 1; k <= 4; k++) {
      const p = vec3(t.x + (n.x * far * k) / 4, 0.3, t.z + (n.z * far * k) / 4);
      rubble(p, 14, 5, 7, 0.32);
      burst(p, 16, PARTICLE.dust, 5, { size: 0.36, life: 1.3, grav: -1 });
      if (Math.hypot(p.x, p.z) < 11) crater(p.x, p.z, 1.3, 0.2, 0.4, SCORCH[a.c]);
    }
    shake(0.5);
    sfx.boom(0.9);
    sfx.crumble();
    if (last) {
      impact(0.07, a.K.color);
      hit(a, d, { dmg: 40, pow: 2, react: ['down'] });
    }
  }
  // under a good deal of roof, and then not
  yield* wait(0.35);
  yield* dash(a, strikeSpot(a, d), { look: d.pos });
  a.pose('upW', 500);
  yield* wait(0.16);
  a.pose('upper', 3200);
  yield* wait(0.05);
  rubble(d.pos, 50, 8, 11, 0.32);
  hit(a, d, { dmg: 66, pow: 3, fin: 1, vel: [9, 12] });
  yield* wait(0.4);
}

/** When there is nothing left to fall over, the floor will do. */
function* quicksand(a, d) {
  yield* shoveTo(a, d, clampToArena(d.pos.clone().addScaledVector(direction(a.pos, d.pos), 2.5)));
  crater(d.pos.x, d.pos.z, 2.6, 0.6, 0.4, SCORCH[a.c]);
  rubble(d.pos, 40, 7, 9);
  sfx.boom(1);
  yield* strike(a, d, 'slam', { dmg: 74, pow: 3, fin: 1, vel: [9, 9], rest: 0.3 });
}

/** The lake has been frozen for a long time. Not all of it. */
function* throughIce(a, d) {
  const n = direction(a.pos, d.pos),
    c = clampToArena(d.pos.clone().addScaledVector(n, 1.6), 6);
  yield* shoveTo(a, d, c);
  call('Thin Ice', null);
  shots.above(a, d);
  d.pose('open', 500);
  // it can be heard first
  for (let i = 0; i < 3; i++) {
    sfx.glass(0.4 + i * 0.3);
    for (let k = 0; k < 4; k++) {
      const g = rand(PI * 2);
      thread(
        c.clone().setY(0.08),
        vec3(c.x + cos(g) * (1 + i), 0.08, c.z + sin(g) * (1 + i)),
        0.6,
        0.04,
        'ice',
      );
    }
    d.pose(i % 2 ? 'leanR' : 'leanL', 700);
    yield* wait(0.17);
  }
  crater(c.x, c.z, 1.9, 1.2, 0.2, SCORCH.ice);
  sfx.splash(1);
  burst(c.clone().setY(0.2), 60, PARTICLE.snow, 7, { size: 0.2, life: 1, grav: -10, up: 0.8 });
  d.air = true;
  yield* tween(0.28, (t) => (d.pos.y = -2.6 * t), easeIn);
  d.vis(false);
  hit(a, d, { dmg: 22, pow: 1, quiet: 1 });
  // a light goes past underneath, and a walks after it
  const to = clampToArena(
    c
      .clone()
      .addScaledVector(n, -4.5)
      .add(vec3(rand(-2, 2), 0, rand(-2, 2))),
    7,
  );
  shots.wide(a, d);
  a.pose('idle', 300);
  yield* tween(0.75, (t) => {
    const p = c.clone().lerp(to, t);
    d.pos.copy(p).y = -2.6;
    glow(p.clone().setY(0.1), 2, d.c, 0.6);
    if (random() < 0.3) ring(p, 1.2, d.c, 0.4);
    a.face(p);
  });
  yield* dash(a, strikeSpot(a, d).setY(0), { look: to });
  a.pose('slamW', 700);
  yield* wait(0.16);
  a.pose('slam', 3200);
  yield* wait(0.05);
  impact(0.07, a.K.color);
  for (let i = 0; i < 11; i++)
    spike('ice', vec3(to.x + cos(i * 0.57) * 1.2, 0, to.z + sin(i * 0.57) * 1.2), rand(1.2, 2.3), {
      a: i * 0.57,
      tilt: 0.6,
      life: 1.5,
      g: 0.05,
    });
  sfx.glass(1);
  sfx.splash(1);
  d.pos.copy(to).y = 0.1;
  d.vis(true);
  burst(to.clone().setY(0.3), 90, PARTICLE.snow, 10, { size: 0.2, life: 1.2, grav: -12, up: 0.9 });
  hit(a, d, { dmg: 78, pow: 3, fin: 1, vel: [5, 13] });
  yield* wait(0.5);
}

/** The forge breathes out on a schedule. One of them has been counting. */
function* vents(a, d) {
  const n = direction(a.pos, d.pos),
    side = vec3(-n.z, 0, n.x);
  call('Mind the Vents', null);
  shots.wide(a, d);
  sfx.drone();
  const erupt = (p, big = 0) =>
    run(
      (function* () {
        crater(p.x, p.z, 1.1 + big * 0.6, 0.2, 1.7, SCORCH.fire);
        yield* tween(0.22, () => glow(p.clone().setY(0.2), 2 + big, 'fire', 0.8));
        sfx.boom(0.5 + big * 0.5);
        shake(0.25 + big * 0.3);
        blast(p.clone().setY(0.4), 'fire', 0.6 + big * 0.6);
        yield* tween(0.5 + big * 0.2, (t) => {
          for (let i = 0; i < 9 + big * 8; i++)
            puff(
              p.x + rand(-0.4, 0.4) * (1 + big),
              rand(0.6),
              p.z + rand(-0.4, 0.4) * (1 + big),
              rand(-1, 1),
              rand(8, 18) * (1 - t * 0.6),
              rand(-1, 1),
              rand(0.4, 0.8),
              rand(0.2, 0.42),
              PARTICLE.fire,
              -10,
              0.6,
            );
          lamp(p.clone().setY(1.5), 'fire', 120, 0.08);
        });
      })(),
    );
  const o = d.pos.clone();
  for (let i = 0; i < 4; i++) {
    const s = i % 2 ? 1 : -1,
      p = d.pos.clone();
    erupt(p);
    yield* wait(0.14);
    d.pose('dash', 900);
    const to = clampToArena(
      o
        .clone()
        .addScaledVector(side, s * rand(1.4, 2.4))
        .addScaledVector(n, i * 0.7),
    );
    yield* tween(0.18, (t) => (d.pos.lerpVectors(p, to, t).y = sin(t * PI) * 0.8));
    d.pos.y = 0;
    d.pose('crouch', 900);
    yield* wait(0.07);
  }
  // the next one is where a wants them to stand
  yield* dash(a, strikeSpot(a, d), { look: d.pos });
  yield* strike(a, d, a.K.combo[1], { dmg: 18, pow: 1 });
  a.pose('grab', 1500);
  yield* wait(0.08);
  hit(a, d, { dmg: 10, pow: 0, react: ['hang'] });
  const c = d.pos.clone();
  erupt(c, 1);
  shots.giant(c, 3.2, 0.4);
  yield* wait(0.2);
  a.pose('kick', 3000);
  const back = clampToArena(a.pos.clone().addScaledVector(direction(d.pos, a.pos), 1.8)),
    a0 = a.pos.clone();
  yield* tween(0.1, (t) => (a.pos.lerpVectors(a0, back, t).y = sin(t * PI) * 0.4));
  a.pos.y = 0;
  impact(0.07, a.K.color);
  hit(a, d, { dmg: 78, pow: 3, fin: 1, c: 'fire', vel: [3, 15] });
  yield* wait(0.6);
}

/** The garden won against the people who lived here. It is not picky. */
function* vines(a, d) {
  call('The Garden Bites', null);
  shots.lock(a, d);
  const c = d.pos.clone(),
    roots = [...Array(5)].map((_, i) => {
      const g = i * 1.257 + rand(0.4);
      return vec3(c.x + cos(g) * 1.9, 0, c.z + sin(g) * 1.9);
    }),
    // thick, thorned, and in two pieces so that they can bend
    limbs = roots.map(() => [thing(vineGeo, vineMat), thing(vineGeo, vineMat)]),
    lay = (o, p, q, w) => {
      o.position.copy(p);
      o.lookAt(q);
      o.scale.set(w, w, p.distanceTo(q));
    },
    vine = (i, q) => {
      const m = roots[i].clone().lerp(q, 0.5);
      m.y += 0.7;
      lay(limbs[i][0], roots[i], m, 1.15);
      lay(limbs[i][1], m, q, 0.85);
    };
  sfx.crumble();
  sfx.rustle(1);
  roots.forEach((p) => {
    rubble(p, 6, 3, 5);
    crater(p.x, p.z, 0.7, 0.3, 0.3, SCORCH.earth);
  });
  // two of them can be cut
  yield* tween(0.3, (t) => roots.forEach((p, i) => vine(i, p.clone().lerp(d.chest(), t))));
  d.pose('sl', 2400);
  sfx.slice();
  arc(d.chest(), 2, d.c, [0, rand(6), 0], 0.25);
  roots
    .splice(0, 2)
    .forEach((p) => burst(p.setY(0.8), 16, PARTICLE.earth, 5, { size: 0.14, life: 0.7, grav: -8 }));
  limbs.splice(0, 2).forEach((l) => l.forEach((o) => o.removeFromParent()));
  const hold = () => roots.forEach((_, i) => vine(i, i ? d.at(i % 2 ? d.b.rk : d.b.lk) : d.chest()));
  yield* tween(0.2, hold);
  hit(a, d, { dmg: 14, pow: 1, react: ['hang'] });
  d.air = true;
  // over, and over, and over
  shots.wide(a, d);
  const f = direction(vec3(0, 0, 0), c.lengthSq() > 1 ? c : vec3(1, 0, 0));
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1,
      from = d.pos.clone(),
      to = clampToArena(c.clone().addScaledVector(f, -s * 2.4));
    d.pose('fly', 700);
    sfx.whoosh(1);
    yield* tween(0.42 - i * 0.06, (t) => {
      d.pos.lerpVectors(from, to, t).y = from.y * (1 - t) + sin(Math.min(1, t * 1.05) * PI) * 4.4;
      hold();
    });
    d.pos.y = 0;
    sfx.boom(0.8);
    shake(0.4);
    crater(to.x, to.z, 1.6, 0.3, 0.4, SCORCH.earth);
    rubble(to, 24, 5, 8);
    hit(a, d, { dmg: 20, pow: 2, react: ['down'] });
    yield* tween(0.14, hold);
  }
  // held out, politely, for somebody else to finish
  const p = d.pos.clone();
  d.pose('hang', 300);
  yield* tween(0.35, (t) => {
    d.pos.y = p.y + 0.9 * easeOut(t);
    hold();
  });
  let held = true;
  run(
    (function* () {
      while (held) {
        hold();
        yield;
      }
      limbs.flat().forEach((o) => o.removeFromParent());
    })(),
  );
  yield* dash(a, strikeSpot(a, d).setY(0), { look: d.pos });
  held = false;
  yield* strike(a, d, a.K.combo[4], { dmg: 72, pow: 3, fin: 1, stay: 1, vel: [13, 7], rest: 0.35 });
}

const HAZARDS = { temple: collapse, lake: throughIce, forge: vents, garden: vines };

/** Some places leave the two of them alone. */
export const hazardous = () => arena in HAZARDS;

/** What this arena does when it has had enough of both of them. */
export const terrain = (a, d) => (HAZARDS[arena] || quicksand)(a, d);
