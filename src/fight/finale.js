import { classOf } from './classes.js';
import { sound } from '../audio/synth.js';
import { setDome } from '../fx/dome.js';
import { uniforms } from '../render/uniforms.js';
import { sfx } from '../audio/sfx.js';
import { shots } from '../camera/shots.js';
import { max, random, smooth, vec3 } from '../core/math.js';
import { sim, tween, wait } from '../core/sim.js';
import { hit } from './combat.js';
import { blast } from '../fx/blast.js';
import { rubble } from '../fx/debris.js';
import { SCORCH } from '../fx/elements.js';
import { glow } from '../fx/halos.js';
import { PARTICLE } from '../fx/particles.js';
import { setMood } from '../render/mood.js';
import { impact, screen, shake, white } from '../render/screen.js';
import { call, cine } from '../ui/hud.js';
import { crater, wave } from '../world/floor.js';
// The beats most ultimates share: the gathering, the blow that ends it, the way back down.

/** Close-up while the sky changes, then the name. `step(t)` draws whatever gathers. */
export function* summon(a, name, { pose = 'up', time = 1, sky = 2.6, k = 150, step } = {}) {
  cine(true);
  setMood(a.c, sky);
  // A reflection has already been introduced
  if (a.credit) time *= 0.4;
  a.credit ? shots.duel(a, a.foe) : shots.vow(a);
  a.pose(pose, k);
  yield* tween(time, (t, e) => {
    glow(a.chest(), 1.5 + t * 2.5, a.c, 0.35);
    if (random() < 0.5) a.shed(2, PARTICLE[a.c], 0.8, 1.6, 0.7);
    step?.(t, e);
  });
  call(name, a, 1);
  impact(0.08, a.K.color);
  wave(a.pos, 0.35);
}

/** The finishing hit of an ultimate at p, with everything that belongs to it. */
export function ruin(a, d, p, dmg, { frame = '#ffffff', flash = 0.5, size = 3, r = 3.7, deep = 0.5 } = {}) {
  // The pale ones would only turn the picture white
  const k = a.K.pale ? 0.6 : 1;
  impact(a.K.pale ? 0.07 : 0.12, frame, classOf(a.K).frame);
  white(flash * k, a.K.color);
  sim.stop = 0.27;
  hit(a, d, { dmg, pow: 3, fin: 1, quiet: 1 });
  if (d.hp <= 0) sim.stop = 0.05;
  blast(p.clone().setY(max(0.4, p.y)), a.c, size * k);
  crater(p.x, p.z, r, deep, 1.7, SCORCH[a.c]);
  rubble(p, 90, 10, 12);
  wave(p, 1, 15);
  sfx.boom(1.4);
  shake(0.9);
}

/** Send them flying. */
export function launch(d, x, y, z) {
  d.free = d.air = true;
  d.v.set(x, y, z);
  d.pose('fly', 240);
}

/** Back to the floor and standing. */
export function* descend(a, time = 0.5) {
  const y = a.pos.y;
  if (y > 0.02) yield* tween(time, (t) => (a.pos.y = y * (1 - t)), smooth);
  a.air = false;
  a.pos.y = a.hov = a.spin = 0;
  a.pose('idle', 150);
}

/** A hand sign, a name, and the world shut out: the start of a domain. */
export function* domain(a, name) {
  cine(true);
  setMood(a.c, 3);
  shots.hero(a);
  a.pose('seal', 260);
  sound.music = 0;
  sfx.drone();
  yield* tween(0.95, (t) => {
    glow(a.at(a.handR), 0.5 + t * 1.6, a.c, 0.9);
    if (random() < 0.6) a.shed(2, PARTICLE[a.c], 0.6, 1.4, 0.8);
    uniforms.uDark.value = t * 0.5;
  });
  call(name, a, 1);
  impact(0.1, a.K.color);
  wave(a.pos, 0.5, 16);
  shots.giant(vec3(0, 0, 0), 5, 0.3);
  sfx.charge(0.8);
  yield* tween(0.85, (t) => {
    setDome(t);
    screen.trauma = max(screen.trauma, 0.2 + t * 0.2);
  });
  // shut: what is inside is not the same place
  sfx.thud(1.2);
  setDome(0);
  uniforms.uDark.value = 0;
  setMood(a.c + ' domain', 40);
  white(0.9, a.K.color);
  sound.music = 1;
  yield* wait(0.12);
}

/** The wall comes down and the old sky is behind it. Run it next to the last blow. */
export function* undomain(a) {
  setMood(a.c, 30);
  sfx.glass(1.4);
  sfx.crumble();
  yield* tween(1.3, (t) => setDome(1, t));
  setDome(0);
}
