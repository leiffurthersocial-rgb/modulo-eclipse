import * as THREE from 'three';
import { KITS } from '../fighters/kits.js';
import { LIGHT } from '../fx/elements.js';
import { PARTICLE, burst } from '../fx/particles.js';
import { PI, cos, hypot, max, min, pick, rand, random, sin, vec3 } from '../core/math.js';
import { arc, ring } from '../fx/decals.js';
import { glow } from '../fx/halos.js';
import { lamp } from '../render/lights.js';
import { recorder } from './replay.js';
import { screen, shake, warp } from '../render/screen.js';
import { sfx } from '../audio/sfx.js';
import { sim, wait, waitUntil } from '../core/sim.js';
import { tmpQuat } from '../core/scratch.js';

export const direction = (a, b) => {
  const d = vec3(b.x - a.x, 0, b.z - a.z);
  return d.lengthSq() < 1e-4 ? vec3(1, 0, 0) : d.normalize();
};

export const strikeSpot = (a, d, r = a.K.reach) => {
  const n = direction(d.pos, a.pos);
  return vec3(d.pos.x + n.x * r, d.pos.y, d.pos.z + n.z * r);
};

export const clampToArena = (p, r = 9) => {
  const l = hypot(p.x, p.z);
  if (l > r) {
    p.x *= r / l;
    p.z *= r / l;
  }
  return p;
};

export function hit(a, d, o = {}) {
  const { dmg = 40, pow = 1, fin = 0, vel, at = d.chest(), c = a.c, quiet } = o,
    n = direction(a.pos, d.pos);
  recorder.ev.push({ t: sim.time, at: at.clone(), c, pow, n });
  if (d.blocking && !fin) {
    sfx.block();
    burst(at, 18, PARTICLE[d.c], 5, { dir: n.clone().negate(), size: 0.09 });
    ring(at, 1.5, d.c, 0.3, false);
    d.hp = max(1, d.hp - dmg * 0.18 * a.K.power);
    d.pos.addScaledVector(n, 0.25);
    sim.stop = 0.05;
    shake(0.14);
    d.pose('block', 900);
    d.shakeT = 0.08;
    return;
  }
  const q = dmg * a.K.power * a.pw * rand(0.88, 1.12);
  if (a.K.lifesteal) a.hp = min(1000, a.hp + q * a.K.lifesteal);
  if (pow >= 1 || random() < 0.35)
    d.chip(
      at
        .clone()
        .addScaledVector(n, -0.25)
        .add(vec3(rand(-0.2, 0.2), rand(-0.7, 0.7), rand(-0.2, 0.2))),
      1.5 + pow * 0.5,
    );
  if (pow >= 3) {
    d.chip(at.clone().add(vec3(0, rand(0.4, 0.8), 0)), 2.6);
    d.chip(at.clone().add(vec3(0, rand(-1, -0.4), 0)), 2.4);
  }
  d.hp = max(fin ? 0 : 1, d.hp - q);
  a.en = min(100, a.en + q * 0.17);
  d.en = min(100, d.en + q * 0.12);
  const kc = LIGHT[c];
  d.m.u.uFlash.value.setRGB(kc[0] + 0.4, kc[1] + 0.4, kc[2] + 0.4).multiplyScalar(0.45 + pow * 0.8);
  sim.stop = max(sim.stop, [0.07, 0.1, 0.15, 0.24][min(3, pow | 0)]);
  d.shakeT = 0.13 + pow * 0.05;
  shake(0.16 + pow * 0.17);
  screen.kick = max(screen.kick, pow * 0.35);
  screen.ca = max(screen.ca, 0.25 + pow * 0.35);
  burst(at, 14 + pow * 22, PARTICLE[c], 6 + pow * 3, { dir: n, size: 0.09 + pow * 0.03, life: 0.5 });
  burst(at, 6 + pow * 8, PARTICLE.gold, 9 + pow * 3, { dir: n, size: 0.05, life: 0.35, grav: -12 });
  glow(at, 1.8 + pow * 1.1, c, 1.1, 0.14);
  lamp(at, c, 50 + 50 * pow, 0.22);
  KITS[c]?.onHit?.(at, n, pow);
  if (pow >= 2) {
    ring(at, 2 + pow * 0.6, c, 0.35, false);
    warp(at, 0.7 + pow * 0.2);
  }
  if (!quiet) sfx.hit(pow, c);
  if (vel) {
    d.free = true;
    d.air = true;
    d.v.set(n.x * vel[0], vel[1], n.z * vel[0]);
    d.face(a.pos);
    d.pose('fly', 240);
  } else {
    d.pose(pick(['hit', 'hit2']), 900);
    d.vel.fill(0);
    if (!d.air) d.pos.addScaledVector(n, 0.16 + 0.12 * pow);
    d.stagger = 0.3;
    const tw = n.x * cos(d.yaw) - n.z * sin(d.yaw) > 0 ? 1 : -1;
    d.vel[1] += tw * rand(200, 500) * (1 + pow);
    d.vel[2] -= rand(-200, 200) * pow;
    d.vel[3] -= 300 * pow;
  }
}

function slash(a, rot, size = 1.6, at) {
  const y = a.yaw,
    p = at || a.chest().addScaledVector(a.fwd(), 0.55);
  const o = arc(p, size, a.c, [0, 0, 0]);
  if (o) {
    o.quaternion
      .setFromEuler(new THREE.Euler(-PI / 2 + rot[0], 0, rot[2] || 0))
      .premultiply(tmpQuat.setFromAxisAngle(vec3(0, 1, 0), y + PI / 2 + (rot[1] || 0)));
  }
}

// Movement in character: Raika becomes a bolt, Vesper sinks through the floor, Kiln goes off like a rocket
export function* dash(a, to, o = {}) {
  to = clampToArena(to.clone());
  const from = a.pos.clone();
  a.face(to);
  a.slide = 0;
  yield* KITS[a.c].dash(a, from, to, o);
  if (o.look) a.face(o.look);
}

export const evade = (d, a) => {
  const n = direction(a.pos, d.pos),
    s = random() < 0.5 ? 1 : -1;
  return clampToArena(
    vec3(
      d.pos.x - n.z * s * rand(2, 3.4) + n.x * rand(-1, 1.6),
      0,
      d.pos.z + n.x * s * rand(2, 3.4) + n.z * rand(-1, 1.6),
    ),
  );
};

export function* recover(d) {
  yield* waitUntil(() => !d.free, 3);
  if (d.poseName == 'down') {
    yield* wait(0.35);
    d.slide = min(d.slide, 0.1);
    d.pose('rise', 150);
    yield* wait(0.28);
  }
  d.air = false;
  d.pos.y = 0;
  d.stagger = 0;
  d.pose('idle', 170);
}

const STRIKES = {
  jab: ['windR', 'jab', 0.07],
  cross: ['windR', 'cross', 0.1],
  upper: ['upW', 'upper', 0.12],
  kick: ['kickW', 'kick', 0.11],
  sl: ['slW', 'sl', 0.1],
  sl2: ['sl2W', 'sl2', 0.1],
  slam: ['slamW', 'slam', 0.16],
};

export function* strike(a, d, st, o = {}) {
  const [w, s, t] = STRIKES[st];
  a.face(d.pos);
  a.pose(w, 900);
  yield* wait(t / a.K.speed);
  if (!o.stay && !a.air) {
    const p = strikeSpot(a, d);
    a.pos.lerp(p.setY(a.pos.y), 0.85);
  }
  a.pose(s, 2200);
  sfx.swing(a.c);
  if (st == 'sl') slash(a, [0.25, 0], a.K.reach > 1.8 ? 2.4 : 1.6);
  else if (st == 'sl2') slash(a, [PI - 0.2, 0], a.K.reach > 1.8 ? 2.3 : 1.6);
  else if (st == 'upper') slash(a, [PI / 2, 0, 0], 1.6);
  else if (st == 'slam') slash(a, [-PI / 2, 0, 0], 2);
  else if (!a.K.bareFists) slash(a, [0.1, 0], 1.1);
  yield* wait(0.045);
  if (o.miss) return;
  hit(a, d, o);
  yield* wait(o.rest ?? 0.05);
}
