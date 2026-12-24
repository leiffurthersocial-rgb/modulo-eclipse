import { hazardous } from './terrain.js';
import { Brain } from './brain.js';
import { duel } from './duel.js';
import { quarry } from '../fx/debris.js';
import { ARENAS, arena, raise } from '../world/arenas.js';
import { setDome } from '../fx/dome.js';
import { settings } from '../core/settings.js';
import { EXCHANGES } from './exchanges.js';
import { night, dawn, totality } from './totality.js';
import { Fighter } from './Fighter.js';
import { KITS } from '../fighters/kits.js';
import { LIGHT } from '../fx/elements.js';
import { PARTICLE, attractor, burst } from '../fx/particles.js';
import { apart, unbind } from './unbound.js';
import { beams } from '../fx/decals.js';
import { call, callName, cine, endCombo, hud, tag, tally } from '../ui/hud.js';
import { cam } from '../camera/director.js';
import { clampToArena, direction, recover } from './combat.js';
import { healFloor, pave, wave } from '../world/floor.js';
import { impact, screen, shake } from '../render/screen.js';
import { deal } from './deck.js';
import { PI, min, rand, random, sin, vec3 } from '../core/math.js';
import { music } from '../audio/synth.js';
import { claim, next, save, score, spoils } from './match.js';
import { props } from './projectiles.js';
import { history, recall, record, remember } from './rivals.js';
import { rebuild } from '../world/destruction.js';
import { setFront } from '../fx/front.js';
import { setHome, setMood, splitSky } from '../render/mood.js';
import { sfx } from '../audio/sfx.js';
import { shots } from '../camera/shots.js';
import { run, sim, together, tween, wait, waitUntil } from '../core/sim.js';
import { uniforms } from '../render/uniforms.js';

export let left = null;
export let right = null;
export const other = (f) => (f === left ? right : left);
export const ghosts = [];

function* enter(f, side) {
  f.pos.set(side * 3.6, 0, 0);
  f.face(vec3());
  f.yaw = f.yawTo;
  f.vis(false);
  shots.arrive(f);
  yield* wait(0.25);
  yield* KITS[f.c].enter(f);
  callName(f);
  yield* wait(0.95);
}

export function* bout(ka, kb) {
  for (const f of [left, right, ...ghosts]) f?.free_();
  ghosts.length = 0;
  props.forEach((p) => p.removeFromParent());
  props.length = 0;
  for (const k in KITS) KITS[k].reset?.();
  beams.forEach((b) => (b.visible = false));
  healFloor();
  // The next place, unless the settings panel holds on to one
  const place = Object.keys(ARENAS);
  raise(ARENAS[settings.place] ? settings.place : place[deal('arena', place.length)]);
  pave(ARENAS[arena].floor);
  quarry(ARENAS[arena].floor);
  // Every place has more than one sky
  setHome(arena, deal('sky ' + arena, ARENAS[arena].skies.length));
  rebuild();
  setDome(0);
  setFront(null);
  splitSky(null);
  attractor.on = 0;
  screen.hole = null;
  Object.assign(sim, { slowTo: 1, slow: 1, stop: 0, world: 1 });
  Object.assign(screen, { split: 0, dof: 0, impact: 0, sat: 1, shatter: 0, mirror: 0 });
  Object.assign(night, { t: 0, seen: false });
  uniforms.uMoon.value = 0;
  uniforms.uDark.value = uniforms.uVor.value = uniforms.uFlare.value = 0;
  setMood('home', 2);
  cine(false);
  document.body.classList.add('intro');
  left = new Fighter(ka, { en: rand(20), home: -1 });
  right = new Fighter(kb, { alt: ka == kb, en: rand(20), home: 1 });
  // The one who stayed brings what they took. Whoever comes to take it back is a little keener
  for (const f of [left, right]) {
    f.spoils = ka != kb && spoils.of === f.c ? [...spoils.list] : [];
    other(f).en += f.spoils.length * 5;
  }
  left.vis(false);
  right.vis(false);
  hud(true);
  music(0.35);
  yield* enter(left, -1);
  yield* enter(right, 1);
  shots.face();
  document.body.classList.remove('intro');
  const past = history(ka, kb),
    met = past.a + past.b;
  call(ARENAS[arena].name, null, 0, met ? `${left.K.name} ${past.a}, ${right.K.name} ${past.b}` : '');
  // Whoever lost the last meeting has not forgotten it
  if (met) {
    const f = past.owed ? left : right;
    f.en = min(100, f.en + 18);
    tag(f, 'Out for revenge');
  }
  sfx.gong();
  music(1);
  yield* wait(1);
  for (const f of [left, right])
    Object.assign(f, {
      brain: new Brain(f.K.mind),
      breath: 100,
      // Bout time, and when their larger moves are ready again
      age: 0,
      ready: { special: rand(3, 6), shoot: rand(0, 2), art: rand(0.4, 1.6), style: rand(2, 5) },
    });
  left.brain.habits = recall(ka, kb);
  right.brain.habits = recall(kb, ka);
  const recent = [];
  // The arena is scenery. Only now and then does it take part, and then once
  let joined = random() < 0.75,
    n = 0;
  while (left.hp > 0 && right.hp > 0) {
    sim.tame = false;
    endCombo();
    let { a, d, play } =
      sim.force && sim.force.list != 'arts'
        ? {}
        : yield* duel(left, right, { recent, place: !joined && n > 2 && hazardous() });
    if (left.hp <= 0 || right.hp <= 0) break;
    n++;
    // The settings panel can ask for a certain move
    const order = sim.force?.list == 'arts' ? null : sim.force;
    if (order) {
      if (!settings.repeat) sim.force = null;
      a = order.side ? right : left;
      d = other(a);
      play = { ultimates: 'ultimate', specials: 'special' }[order.list] || order.i;
    }
    if (!play) continue;
    // Already in the air: these take them from there
    const up = !order && d.free && d.hp > 0 && ['juggle', 'bounce', 'ricochet', 'chase'].includes(play);
    yield* up ? land(a) : together(land(a), land(d));
    if (play == 'terrain') joined = true;
    if (EXCHANGES[play] && play != 'special') recent.push(play);
    if (recent.length > 7) recent.shift();
    if (play == 'unbind') {
      apart(a);
      yield* unbind(a);
      continue;
    }
    if (play == 'totality') {
      yield* totality(left, right);
      continue;
    }
    if (play == 'ultimate' || play == 'both') {
      apart(a);
      dawn(left, right);
      // Let it sink in. Now and then the answer comes at once
      if (random() < 0.75) d.ready.ultimate = d.age + 5;
      a.held = 0;
      a.ults++;
      a.en = 0;
      // Both ready at once: everything they have, in one collision
      if (play == 'both') {
        d.ults++;
        d.en = 0;
        const [x, y] = a.breath + rand(60) > d.breath + rand(60) ? [a, d] : [d, a];
        if (deal('both', 2)) yield* EXCHANGES.beams(x, y, { over: true });
        else yield* EXCHANGES.worlds(x, y);
      } else {
        const list = KITS[a.c].ultimates;
        yield* list[(order?.i ?? deal(a.c + ' ultimate', list.length)) % list.length](a, d);
      }
    } else {
      const own = [
        'beams',
        'clash',
        'vanish',
        'ward',
        'cross',
        'terrain',
        'execute',
        'bulwark',
        'frenzy',
        'ambush',
        'iaido',
        'sigils',
        'harvest',
      ];
      if (!own.includes(play)) shots.auto(a, d);
      const before = d.hp;
      // Only some of them end in the greatest blow there is
      sim.tame =
        !order && play != 'special' && play != 'execute' && left.hp + right.hp > 800 && random() < 0.6;
      if (order?.list == 'specials') {
        const list = KITS[a.c].specials;
        yield* list[order.i % list.length](a, d);
      } else yield* EXCHANGES[play](a, d, { up });
      // It worked, or it did not: both of them will remember
      a.brain.result((before - d.hp) / 3);
      d.brain.result((d.hp - before) / 3);
    }
    // The last step towards an execution has to be earned in the open
    for (const f of [a, d]) f.stun = min(f.stun, 80);
    yield* together(recover(d), own(a, d));
    cine(false);
    if (play == 'ultimate' || play == 'both') setMood('home', 0.8);
  }
  yield* finish(left.hp > 0 ? left : right);
}

/** It worked. What they do while the other one gets up says who they are. */
function* own(a, d) {
  yield* recover(a);
  if (a.hp <= 0 || d.hp <= 0 || !(d.free || d.poseName == 'down')) return;
  const m = a.K.mind,
    n = direction(a.pos, d.pos),
    k = random();
  if (k < m.attack * 0.6) {
    // After them
    a.pose('idle', 160);
    yield* tween(0.6, (t) => {
      a.face(d.pos);
      if (a.pos.distanceTo(d.pos) > 2.4) a.pos.addScaledVector(n, 3 * sin(t * PI) * sim.dt);
    });
  } else if (k < 0.45 + m.nerve * 0.35) {
    a.pose('win', 130);
    yield* wait(0.7);
  } else {
    // Out of reach, before they are up
    a.pose('guard', 260);
    yield* tween(0.5, (t) =>
      a.pos.copy(clampToArena(a.pos.clone().addScaledVector(n, -4 * (1 - t) * sim.dt), 10)),
    );
  }
  a.pose('idle', 160);
}

/** Feet on the floor before a set piece takes over. */
function* land(f) {
  if (f.free) yield* recover(f);
  if (f.pos.y > 0.02 && !f.hov) f.pos.y = 0;
  f.air = false;
}

function* finish(w) {
  const l = other(w);
  sim.tame = false;
  run(dawn(w, l, 2.2));
  cine(true);
  sim.slowTo = 0.16;
  impact(0.12, w.K.color);
  shots.ko(l);
  music(0.2);
  sfx.boom(1);
  yield* wait(0.35);
  sim.slowTo = 0.6;
  // They fade in whatever position the last blow left them, once they have come down
  if (l.pos.y > 0.05 && !l.free) {
    l.free = l.air = true;
    l.v.set(0, 0, 0);
  }
  // Weightless for a moment, then down at full speed
  let hung = 0;
  const flew = l.free;
  yield* waitUntil(() => {
    if ((hung += sim.dt) > 0.22) sim.slowTo = 1;
    return !l.free;
  }, 3);
  if (flew) {
    sim.slowTo = 0.3;
    wave(l.pos, 0.45);
    burst(l.pos.clone().setY(0.1), 40, PARTICLE.dust, 5, { size: 0.3, life: 1.3, grav: -1 });
    sfx.thud(1.3);
    shake(0.5);
    yield* wait(0.07);
  }
  l.fallen = true;
  l.free = l.air = false;
  l.pos.y = 0;
  yield* wait(0.35);
  sim.slowTo = 1;
  l.m.u.uDisC.value.setRGB(...LIGHT[w.c]);
  sfx.dissolve();
  yield* tween(1.5, (t) => {
    l.dis(t * 1.02);
    l.root.updateMatrixWorld();
    l.shed(7, t > 0.3 ? PARTICLE[w.c] : PARTICLE.dust, 0.5, 1.6, 1.4, 1.2);
  });
  l.vis(false);
  if (w.air) {
    w.air = false;
    w.pos.y = 0;
  }
  w.slide = 0;
  w.pose('win', 90);
  w.face(vec3(w.pos.x + (cam.side || 1) * 0, 0, w.pos.z + 5));
  setMood(w.c, 1.2);
  claim(w.c, l.c);
  record(w.c, l.c);
  remember(w.c, l.c, w.brain.habits);
  remember(l.c, w.c, l.brain.habits);
  score[w === left ? 0 : 1]++;
  tally();
  shots.victor(w);
  call(w.K.name + ' wins', w, 1);
  sfx.gong();
  save();
  yield* tween(2.8, (t, e) => {
    KITS[w.c].victory?.(w);
  });
  call('');
  cine(false);
  next();
}
