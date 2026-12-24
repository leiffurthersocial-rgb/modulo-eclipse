import { classOf, fury } from './classes.js';
import { REACT, STRIKES } from './poses.js';
import { settings } from '../core/settings.js';
import { afterimage } from '../fx/afterimage.js';
import { plate } from '../fx/ward.js';
import { uniforms } from '../render/uniforms.js';
import { countHit } from '../ui/hud.js';
import { wave } from '../world/floor.js';
import * as THREE from 'three';
import { KITS } from '../fighters/kits.js';
import { TINT } from '../fx/elements.js';
import { PARTICLE, burst } from '../fx/particles.js';
import {
  PI,
  cos,
  floor,
  hypot,
  max,
  min,
  pick,
  rand,
  random,
  sin,
  smooth,
  sqrt,
  vec3,
} from '../core/math.js';
import { arc, ring } from '../fx/decals.js';
import { glow } from '../fx/halos.js';
import { lamp } from '../render/lights.js';
import { screen, shake, warp } from '../render/screen.js';
import { sfx } from '../audio/sfx.js';
import { sim, tween, wait, waitUntil } from '../core/sim.js';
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

/** Energy fills more slowly after every ultimate already used in the bout. */
export const charge = (f, n) => {
  f.en = min(100, f.en + n / (1 + f.ults * 0.6));
};

/** Footing lost. At 100 the next thing that happens to them is an execution. */
export function stagger(f, n) {
  // Each execution makes the next one harder to earn
  if (f.hp > 0) f.stun = min(100, f.stun + (n * f.shaky) / f.mass / (1 + 0.8 * f.executed));
}

/** What a blow is multiplied with: who throws it, in what state, and who it lands on. */
export const force = (a, d) => (a.K.power * a.pw * classOf(a.K).deal * fury(a.K, a.hp)) / d.tough;

/** Gives health back, worth as much as the same number would have hurt. */
export const heal = (f, n) => {
  if (f.hp > 0) f.hp = min(1000, f.hp + n / f.tough);
};

export function hit(a, d, o = {}) {
  const { dmg = 40, fin = 0, at = d.chest(), c = a.c, quiet, stop } = o,
    n = direction(a.pos, d.pos);
  let { pow = 1, vel } = o;
  if (d.blocking && !fin) {
    sfx.block();
    plate(d, n.clone().negate());
    burst(at, 18, PARTICLE[d.c], 5, { dir: n.clone().negate(), size: 0.09 });
    ring(at, 1.5, d.c, 0.3, false);
    d.hp = max(d.hp <= 0 ? 0 : 1, d.hp - dmg * 0.18 * force(a, d));
    d.pos.addScaledVector(n, 0.25);
    sim.stop = 0.05;
    shake(0.14);
    d.pose('block', 900);
    d.shakeT = 0.08;
    return;
  }
  const q = dmg * force(a, d) * rand(0.88, 1.12) * settings.damage;
  const steal = (a.K.lifesteal || 0) + (a.loose?.steal || 0);
  if (steal) heal(a, q * d.tough * steal);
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
  if (settings.endless && d.hp - q < 1) d.hp = 1000;
  // Not every exchange ends in the greatest blow there is, or none of them would look great
  if (sim.tame && fin && d.hp > q) {
    pow = min(pow, 2);
    vel &&= [vel[0] * 0.62, vel[1] * 0.75];
  }
  if (!o.mercy) stagger(d, 2 + pow * 5.2 + q * 0.06);
  // A late hit must not lift someone who is already beaten back to 1
  d.hp = max(fin || d.hp <= 0 ? 0 : 1, d.hp - q);
  charge(a, q * d.tough * 0.105);
  charge(d, q * 0.06);
  countHit(a);
  const kc = TINT[c];
  d.m.u.uFlash.value.setRGB(...kc).multiplyScalar(0.45 + pow * 0.35);
  sim.stop = max(sim.stop, stop ?? [0.05, 0.09, 0.15, 0.24][min(3, pow | 0)] * a.mass ** 0.6);
  // The last blow does not hold anything up
  if (d.hp <= 0) {
    sim.over = true;
    sim.stop = min(sim.stop, 0.05);
  }
  d.shakeT = 0.13 + pow * 0.05;
  shake(0.16 + pow * 0.17);
  screen.kick = max(screen.kick, pow * 0.35);
  screen.ca = max(screen.ca, 0.25 + pow * 0.35);
  burst(at, 14 + pow * 22, PARTICLE[c], 6 + pow * 3, { dir: n, size: 0.09 + pow * 0.03, life: 0.5 });
  burst(at, 6 + pow * 8, PARTICLE.gold, 9 + pow * 3, { dir: n, size: 0.05, life: 0.35, grav: -12 });
  glow(at, 1.4 + pow * 0.7, c, 1.1, 0.14);
  lamp(at, c, 50 + 50 * pow, 0.22);
  KITS[c]?.onHit?.(at, n, pow);
  if (pow >= 3) uniforms.uFlare.value = settings.calm ? 0.3 : 1;
  if (pow >= 2) {
    ring(at, 2 + pow * 0.6, c, 0.35, false);
    warp(at, 0.7 + pow * 0.2);
  }
  if (!quiet) sfx.hit(pow, c);
  if (vel) {
    d.free = true;
    d.air = true;
    d.v.set((n.x * vel[0]) / d.mass, vel[1] / d.mass ** 0.5, (n.z * vel[0]) / d.mass);
    d.face(a.pos);
    d.pose('fly', 240);
  } else {
    // Someone heavy barely answers to a light blow, and `still` means they do not answer at all
    if (o.still || (d.mass > 1.2 && pow < 1 && !o.react)) d.shakeT = 0.06;
    else {
      d.pose(pick(o.react || ['hit', 'hit2', 'gut', 'hitUp']), 900);
      d.vel.fill(0);
    }
    if (o.still) return;
    if (!d.air) d.pos.addScaledVector(n, 0.16 + 0.12 * pow);
    const tw = n.x * cos(d.yaw) - n.z * sin(d.yaw) > 0 ? 1 : -1;
    d.vel[1] += tw * rand(200, 500) * (1 + pow);
    d.vel[2] -= rand(-200, 200) * pow;
    d.vel[3] -= 300 * pow;
  }
}

export function slash(a, rot, size = 1.6, at) {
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

/** Keeps a body busy while its power does the work: a pose per beat, and a step with it. Start it with `run`. */
export function* conduct(a, time, poses, every = 0.35, step = 0) {
  let t = 0,
    i = -1;
  while (t < time && !a.free && a.hp > 0) {
    if (floor(t / every) > i) {
      i++;
      a.pose(poses[i % poses.length], 700);
    }
    const u = (t % every) / every;
    if (step)
      a.pos.copy(
        clampToArena(
          a.pos.clone().addScaledVector(a.fwd(), (step / every) * sin(u * PI) * 1.57 * sim.dt),
          10,
        ),
      );
    t += yield;
  }
}

/** Off the floor, each kind in its own way. */
const RISE = {
  *push(d) {
    d.pose('rise', 90);
    yield* wait(0.2);
    d.pose('crouch', 120);
    shake(0.15);
    yield* wait(0.18);
  },
  *scramble(d) {
    d.pose('rise', 420);
    yield* wait(0.13);
    d.pose('crouch', 500);
    yield* wait(0.08);
  },
  *roll(d) {
    const n = d.fwd(),
      s = pick([-1, 1]),
      p = d.pos.clone(),
      to = clampToArena(p.clone().add(vec3(n.z * s * 1.5, 0, -n.x * s * 1.5)), 10);
    d.pose('tuck', 500);
    yield* tween(0.26, (t) => {
      d.pos.lerpVectors(p, to, t);
      d.flip = PI * 2 * smooth(t) - PI * 2;
    });
    d.flip = 0;
  },
  *knee(d) {
    d.pose('kneel', 190);
    yield* wait(0.32);
  },
  // Something picks them up by the chest
  *lifted(d) {
    d.pose('hang', 90);
    yield* tween(0.32, (t) => {
      d.hov = 0.45 * Math.sin(PI * t);
      d.shed(1, PARTICLE[d.c], 0.4, -1, 0.5);
    });
    d.hov = 0;
  },
  // Flat, then standing. No knees in it at all
  *stiff(d) {
    d.pose('idle', 60);
    yield* wait(0.36);
  },
};

export function* recover(d) {
  // The beaten stay where they fall
  if (d.hp <= 0) {
    yield* waitUntil(() => !d.free, 3);
    return;
  }
  // Some knockbacks are caught: a flip in the air and down on both feet
  if (d.free && d.hp > 0 && !d.K.heavy && random() < 0.45) {
    yield* wait(0.2);
    if (d.free && d.hp > 0 && d.pos.y + d.v.y * 0.3 > 0.7) {
      d.tech = 1;
      d.pose('tuck', 600);
      sfx.whoosh(0.5);
      const T = (d.v.y + sqrt(max(0, d.v.y ** 2 + 38 * d.pos.y))) / 19;
      let t = 0;
      while (d.free && t < 2) {
        d.flip = -PI * 2 * smooth(min(1, t / T));
        t += yield;
      }
      d.flip = 0;
      yield* wait(0.16);
    }
  }
  yield* waitUntil(() => !d.free, 3);
  if (d.poseName == 'down') {
    yield* wait(0.35);
    d.slide = min(d.slide, 0.1);
    yield* RISE[classOf(d.K).up](d);
  }
  d.air = false;
  d.pos.y = 0;
  d.pose('idle', 170);
}

// Where a blow lands decides how the body answers
export function* strike(a, d, st, o = {}) {
  const [w, s, t] = STRIKES[st];
  // A big blow is seen coming, steps in and swings on past the target. Quick ones stay quick
  const big = (o.pow ?? 1) >= 2 && !o.stay && !o.miss;
  a.face(d.pos);
  a.pose(w, big ? 520 : 900);
  if (big) {
    const back = direction(d.pos, a.pos);
    yield* tween(((t + 0.1) * a.mass ** 0.5) / a.K.speed, (_, e) => {
      a.pos.addScaledVector(back, 0.9 * sim.dt);
      glow(a.at(a.handR), 0.6 + e * 4, a.c, 0.5);
    });
  } else yield* wait(t / a.K.speed);
  if (!o.stay && !a.air) {
    const p = strikeSpot(a, d).setY(a.pos.y),
      p0 = a.pos.clone();
    if (big) yield* tween(0.055, (t) => a.pos.lerpVectors(p0, p, t));
    else a.pos.lerp(p, 0.85);
  }
  a.pose(s, big ? 3400 : 2400);
  sfx.swing(a.c);
  if (st == 'sl') slash(a, [0.25, 0], a.K.reach > 1.8 ? 2.4 : 1.6);
  else if (st == 'sl2') slash(a, [PI - 0.2, 0], a.K.reach > 1.8 ? 2.3 : 1.6);
  else if (st == 'upper') slash(a, [PI / 2, 0, 0], 1.6);
  else if (st == 'slam') slash(a, [-PI / 2, 0, 0], 2);
  else if (!a.K.bareFists) slash(a, [0.1, 0], 1.1);
  yield* wait(big ? 0.06 : 0.045);
  if (o.miss) return;
  hit(a, d, { react: REACT[st], ...o });
  a.follow(w, big ? 0.3 : 0.14);
  yield* wait(o.rest ?? 0.05);
}

/** Two weapons meet: sparks in both colours, nobody hurt. `f` is the one who stopped it. */
export function parried(f, o, big = 0) {
  const p = f.chest().lerp(o.chest(), 0.5);
  p.y += rand(-0.2, 0.3);
  const n = direction(o.pos, f.pos).negate();
  sfx.parry(big);
  burst(p, 26 + big * 50, PARTICLE.gold, 9 + big * 5, { size: 0.06, life: 0.45, grav: -14 });
  burst(p, 14 + big * 20, PARTICLE[f.c], 6, { dir: n, size: 0.09, life: 0.4 });
  burst(p, 14 + big * 20, PARTICLE[o.c], 6, { dir: n.clone().negate(), size: 0.09, life: 0.4 });
  glow(p, 2 + big * 2, 'white', 1.2, 0.12);
  lamp(p, f.c, 60 + big * 90, 0.18);
  plate(f, n);
  charge(f, 1 + big * 5);
  stagger(o, 5 + big * 16);
  sim.stop = max(sim.stop, 0.045 + big * 0.12);
  shake(0.16 + big * 0.3);
  screen.kick = max(screen.kick, 0.3 + big * 0.7);
  if (big) {
    ring(p, 3, f.c, 0.35, false);
    warp(p, 1.2);
    wave(f.pos, 0.3);
  }
}

/** Step out of the way of a blow and leave a picture of yourself in its path. */
export function slip(f, from, i = 0) {
  const n = direction(from.pos, f.pos),
    s = i % 2 ? 1 : -1;
  afterimage(f, 0.4);
  f.pose(pick(i % 3 == 2 ? ['duck'] : [s > 0 ? 'leanL' : 'leanR']), 2400);
  f.pos.x += -n.z * s * 0.3 + n.x * 0.14;
  f.pos.z += n.x * s * 0.3 + n.z * 0.14;
  sfx.whoosh(0.35);
}
