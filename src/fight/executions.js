import { sfx } from '../audio/sfx.js';
import { shots } from '../camera/shots.js';
import { PI, cos, easeIn, max, min, pick, rand, random, sin, smooth, vec3 } from '../core/math.js';
import { run, sim, tween, wait } from '../core/sim.js';
import { KITS } from '../fighters/kits.js';
import { afterimage } from '../fx/afterimage.js';
import { blast } from '../fx/blast.js';
import { rubble } from '../fx/debris.js';
import { arc, ring } from '../fx/decals.js';
import { SCORCH } from '../fx/elements.js';
import { glow } from '../fx/halos.js';
import { PARTICLE, burst } from '../fx/particles.js';
import { impact, screen, shake, warp } from '../render/screen.js';
import { cine, tag } from '../ui/hud.js';
import { crater, wave } from '../world/floor.js';
import { clampToArena, direction, hit, strikeSpot } from './combat.js';
import { deal } from './deck.js';
import { launch } from './finale.js';
// Someone whose guard is gone goes down on one knee, and the other one takes their time.

/** Runs there on foot, at a speed the eye can follow. */
export function* sprint(f, to, sp = 9) {
  const n = direction(f.pos, to);
  f.pose('idle', 300);
  f.face(to);
  let d = Math.hypot(to.x - f.pos.x, to.z - f.pos.z),
    last = 0;
  f.run = 0.01;
  while (d > 0.05) {
    const s = min(d, sp * f.K.speed * (yield));
    f.pos.addScaledVector(n, s);
    d -= s;
    f.run += s * 1.9;
    if (f.run - last > PI) {
      last = f.run;
      burst(f.pos.clone().setY(0.08), 4, PARTICLE.dust, 2, { size: 0.18, life: 0.6, grav: -1 });
      if (f.mass > 1.2) shake(0.12);
    }
  }
  f.run = 0;
}

const hurt = (a, d, at) => {
  for (let i = 0; i < 3; i++)
    burst(at, 16, PARTICLE[i ? a.c : 'gold'], 5, {
      dir: direction(a.pos, d.pos),
      size: 0.1,
      life: 0.9,
      grav: -9,
    });
  d.chip(at, 2.6);
  d.shakeT = 0.15;
};

// Straight through, lifted off the floor, and kicked back off the blade
function* through(a, d, last) {
  shots.grim(a, d);
  a.pose('sl2W', 160);
  sfx.charge(0.4);
  yield* tween(0.45, (t) => glow(a.at(a.handR), 0.8 + t * 1.6, a.c, 0.7));
  const n = direction(a.pos, d.pos);
  a.pose('cross', 3600);
  yield* wait(0.05);
  a.pos.copy(d.pos).addScaledVector(n, -1.15).setY(0);
  sfx.slice();
  sfx.thud(1);
  impact(0.07, a.K.color);
  sim.stop = 0.2;
  hurt(a, d, d.chest());
  hit(a, d, { dmg: 40, pow: 1, quiet: 1, mercy: 1, react: ['gut'] });
  d.air = true;
  yield* wait(0.25);
  a.pose('up', 120);
  yield* tween(0.75, (t) => {
    d.pose('hang', 150);
    d.pos.copy(a.pos).addScaledVector(n, 0.95).y = smooth(t) * 1.15;
    d.shed(1, PARTICLE[a.c], 0.5, -1, 0.7);
    screen.trauma = max(screen.trauma, 0.12 + t * 0.15);
  });
  shots.shoulder(a, d);
  yield* wait(0.2);
  a.pose('kickW', 600);
  yield* wait(0.16);
  a.pose('kick', 3200);
  yield* wait(0.05);
  last({ vel: [14, 6] });
  a.follow('kickW', 0.3);
}

// Overhead, held there a moment, and down across everything the floor has
function* overhead(a, d, last) {
  shots.shoulder(a, d);
  a.pose('grab', 700);
  yield* wait(0.18);
  hit(a, d, { dmg: 18, pow: 1, mercy: 1, react: ['hang'] });
  d.air = true;
  const p = d.pos.clone(),
    top = a.tall * 0.98;
  shots.grim(a, d);
  a.pose('up', 200);
  sfx.charge(0.6);
  yield* tween(
    0.55,
    (t) => {
      d.pos.lerpVectors(p, a.pos, t).y = sin(t * PI * 0.5) * top;
      d.pose('fly', 160);
      d.hip.rotation.z = t;
    },
    smooth,
  );
  yield* tween(0.4, () => {
    d.pos.copy(a.pos).y = top;
    a.shakeT = 0.04;
  });
  const n = a.fwd(),
    q = a.pos.clone().addScaledVector(n, 1.5);
  a.pose('slam', 1700);
  yield* tween(0.13, (t) => d.pos.lerpVectors(a.pos, q, t).setY(top * (1 - t)), easeIn);
  d.pos.y = 0;
  blast(q.clone().setY(0.2), a.c, 1.2);
  crater(q.x, q.z, 2.3, 0.45, 1.2, SCORCH[a.c]);
  rubble(q, 50, 7, 9);
  wave(q, 0.6, 14);
  sfx.boom(1.2);
  shake(0.7);
  sim.stop = 0.16;
  hurt(a, d, q.clone().setY(0.4));
  hit(a, d, { dmg: 40, pow: 1, quiet: 1, mercy: 1, react: ['down'] });
  yield* wait(0.35);
  // and a foot, to be sure
  a.pose('kickW', 260);
  yield* wait(0.3);
  a.pos.copy(q).addScaledVector(n, -0.7);
  a.pose('crouch', 2400);
  yield* wait(0.06);
  crater(q.x, q.z, 1.6, 0.3, 1.5, SCORCH[a.c]);
  last({ vel: [7, 9] });
}

// Past them, back turned. It has already happened
function* afterwards(a, d, last) {
  const n = direction(a.pos, d.pos),
    far = clampToArena(d.pos.clone().addScaledVector(n, 3.4), 9.6);
  shots.grim(a, d);
  a.pose('slW', 260);
  sfx.charge(0.3);
  yield* wait(0.5);
  a.pose('sl', 3600);
  afterimage(a, 0.7);
  sfx.slice();
  const p = a.pos.clone();
  yield* tween(0.07, (t) => a.pos.lerpVectors(p, far, t));
  a.face(far.clone().add(n));
  a.yaw = a.yawTo;
  sound0(0);
  screen.dof = 0.7;
  d.pose('open', 60);
  a.pose('idle', 90);
  yield* wait(0.75);
  sound0(1);
  screen.dof = 0;
  // the cuts arrive one after another
  for (let i = 0; i < 5; i++) {
    arc(d.chest(), 2 + i * 0.25, a.c, [rand(-1, 1), rand(6), rand(6)], 0.3);
    sfx.slice();
    hurt(a, d, d.chest().add(vec3(rand(-0.3, 0.3), rand(-0.6, 0.6), rand(-0.3, 0.3))));
    d.pose(pick(['hit', 'hit2', 'gut']), 1500);
    yield* wait(0.075 - i * 0.008);
  }
  ring(d.pos, 3.4, a.c, 0.5);
  last({ vel: [6, 11], away: n });
}
const sound0 = (v) => (v ? sfx.whoosh(0.8) : sfx.heart(1));

const SHARED = [through, overhead, afterwards];

/** `d` has lost their footing completely. A kit may bring its own: `execution(a, d, last)`. */
export function* execute(a, d) {
  cine(true);
  sim.slowTo = 0.35;
  d.stun = 0;
  d.executed++;
  d.free = d.air = false;
  d.pos.y = 0;
  d.slide = 0;
  d.face(a.pos);
  d.pose('kneel', 260);
  tag(a, 'Stagger');
  warp(d.chest(), 1, 1.4);
  ring(d.pos, 2.6, a.c, 0.5);
  sfx.parry(1);
  yield* wait(0.12);
  sim.slowTo = 1;
  shots.shoulder(a, d);
  const spot = strikeSpot(a, d, 1.5).setY(0);
  if (a.pos.distanceTo(spot) > 0.6) yield* sprint(a, spot, 6.5);
  a.pos.copy(spot);
  a.face(d.pos);
  // Not today: whoever is far behind sometimes has one answer left, and only one
  if (d.brain && a.hp - d.hp > 200 && !d.refused && random() < 0.12 + d.brain.mind.nerve * 0.25) {
    d.refused = true;
    d.en = min(100, d.en + 15);
    yield* reverse(d, a, { dmg: 60, say: 'Not today' });
    cine(false);
    return;
  }
  a.pose('taunt', 200);
  yield* tween(0.3, () => glow(d.chest(), 1.6, a.c, 0.4));
  // The only blow of it that may end the fight
  const last = ({ vel, away }) => {
    impact(0.1, a.K.color);
    blast(d.chest(), a.c, 1.4);
    sfx.boom(1);
    hit(a, d, { dmg: 130, pow: 3, fin: 1, mercy: 1, vel });
    if (away) launch(d, away.x * -vel[0], vel[1], away.z * -vel[0]);
  };
  const own = KITS[a.c].execution,
    list = own ? [own, ...SHARED] : SHARED;
  let i = deal(a.c + ' execution', list.length);
  // Nobody is picked up by someone half their weight, and bare hands do not go through armour
  if (list[i] === overhead && d.mass > a.mass * 1.1) i = list.indexOf(afterwards);
  if (list[i] === through && !a.scy) i = list.indexOf(overhead);
  yield* list[i](a, d, last);
  yield* wait(0.45);
  a.air = false;
  a.pos.y = 0;
  a.pose('idle', 170);
  cine(false);
}

/** The attacker walks into it: their last blow is caught, and what follows is not theirs. */
export function* reverse(d, a, { dmg = 88, say = 'Reversal' } = {}) {
  a.pose('slamW', 700);
  yield* wait(0.1);
  a.pose('slam', 2400);
  d.face(a.pos);
  d.pose('parryR', 3000);
  yield* wait(0.05);
  d.blocking = false;
  sfx.parry(1);
  impact(0.06, d.K.color);
  burst(d.chest(), 60, PARTICLE.gold, 12, { size: 0.06, life: 0.5, grav: -12 });
  warp(d.chest(), 1.3);
  tag(d, say);
  shots.shoulder(d, a);
  a.pose('open', 1400);
  sim.slowTo = 0.2;
  yield* wait(0.1);
  sim.slowTo = 1;
  // round behind, and down
  const c = a.pos.clone(),
    r = max(1.2, d.pos.distanceTo(c));
  run(
    (function* () {
      for (let i = 0; i < 3; i++) {
        afterimage(d, 0.35);
        yield* wait(0.05);
      }
    })(),
  );
  const s0 = Math.atan2(d.pos.z - c.z, d.pos.x - c.x);
  yield* tween(0.2, (t) => {
    const g = s0 + smooth(t) * PI * 0.9;
    d.pos.set(c.x + cos(g) * r, 0, c.z + sin(g) * r);
    d.face(a.pos);
  });
  d.pose('slamW', 900);
  yield* wait(0.14);
  d.pose('slam', 3200);
  yield* wait(0.05);
  hit(d, a, { dmg, pow: 3, fin: 1, vel: [12, 6] });
  d.follow('slamW', 0.3);
  yield* wait(0.35);
}
