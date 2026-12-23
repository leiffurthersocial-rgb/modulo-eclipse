import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import { PI, abs, atan2, cos, floor, max, pick, rand, random, sin, smooth, vec3 } from '../../core/math.js';
import { settings } from '../../core/settings.js';
import { run, sim, tween, wait } from '../../core/sim.js';
import { clampToArena, dash, direction, evade, hit, strike } from '../../fight/combat.js';
import { bladeGeo, projectileMaterial, thing } from '../../fight/projectiles.js';
import { borrow, pane, paneMat, reflect, shards, unreflect, smash } from './panes.js';
import { everyoneIsYou, knowYourself, theLastPicture } from './picture.js';
import { afterimage } from '../../fx/afterimage.js';
import { ring } from '../../fx/decals.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, puff } from '../../fx/particles.js';
import { spike } from '../../fx/spikes.js';
import { impact, screen, shake, white } from '../../render/screen.js';
import { call } from '../../ui/hud.js';

import { build } from './body.js';

const splinters = [];

export const kit = {
  build,
  aura(f, e) {
    // a glint, somewhere on an edge
    if (random() < 0.12 * e && f.drums) {
      const q = pick(f.drums);
      if (q.visible) glow(f.at(q), rand(0.2, 0.45), random() < 0.5 ? 'glass' : 'white', 1, 0.1);
    }
    if (random() < 0.2 * e)
      puff(
        f.pos.x + rand(-0.8, 0.8),
        f.pos.y + rand(0.6, 2.2),
        f.pos.z + rand(-0.8, 0.8),
        0,
        -0.25,
        0,
        1,
        rand(0.03, 0.06),
        PARTICLE.glass,
        0,
      );
  },

  impact(p, s) {
    shards(p, floor(34 * s), 6 * s + 3);
    if (s >= 0.8 && p.y < 1.8)
      for (let i = 0; i < 7; i++)
        spike('glass', vec3(p.x + cos(i * 0.9) * s, 0, p.z + sin(i * 0.9) * s), rand(0.5, 1) * s, {
          a: i * 0.9,
          tilt: 0.6,
          life: 1.2,
        });
    if (s >= 0.8) sfx.glass(0.5 * s);
  },

  sounds: {
    hit: () => sfx.glass(0.45),
    shot: () => sfx.chime(1400),
  },

  *dash(a, from, to) {
    // in through one, out of the other
    const o = pane(from.clone().lerp(to, 0.12), to, 0.95),
      q = pane(to, from, 0.95);
    a.pose('dash', 1200);
    sfx.chime(1100);
    yield* tween(0.07, (t) => a.pos.lerpVectors(from, o.position, t));
    a.vis(false);
    smash(o, 14);
    a.pos.copy(to);
    yield* wait(0.06);
    a.vis(true);
    smash(q, 14);
    afterimage(a, 0.25);
  },

  *enter(f) {
    // an empty frame, and then somebody in it, and then no frame
    const o = pane(f.pos, vec3(), 1.15);
    f.pose('win').snap();
    sfx.chime(520);
    yield* tween(0.4, (t) => {
      o.scale.y = 1.15 * max(0.02, smooth(t));
      glow(o.position.clone().setY(1.4), t * 2.4, 'glass', 0.4);
    });
    f.vis(true);
    f.dis(0.95, 'glass');
    yield* tween(0.55, (t) => f.dis(0.95 * (1 - t), 'glass'));
    f.dis(0);
    smash(o, 70);
    ring(f.pos, 3.4, 'glass', 0.5);
    impact(0.04, f.K.color);
    f.pose('idle', 90);
    yield* wait(0.45);
  },

  specials: [
    function* yours(a, d) {
      // against another mirror there is nothing to borrow
      if (d.c == a.c) return yield* kit.specials[2](a, d);
      call('That Was Yours', a);
      if (a.pos.distanceTo(d.pos) < 3.4) yield* dash(a, evade(d, a), { look: d.pos });
      yield* borrow(a, d, 'specials');
      yield* wait(0.1);
    },
    function* wrongSide(a, d) {
      call('Wrong Side of the Glass', a);
      const n = direction(a.pos, d.pos);
      a.pose('taunt', 300);
      shots.duel(a, d);
      yield* wait(0.3);
      // everything changes places, except where things are
      screen.mirror = settings.calm ? 0 : 1;
      white(0.5, a.K.color);
      sfx.glass(0.8);
      const G = reflect(a, a.pos.clone(), d.pos, '#e0d4ff');
      a.vis(false);
      G.pose('taunt', 300);
      yield* wait(0.18);
      // they go for her, and it is a very good blow
      d.pose('dash', 900);
      const p = d.pos.clone(),
        q = G.pos.clone().addScaledVector(n, d.K.reach * 0.85);
      yield* tween(0.24, (t) => d.pos.lerpVectors(p, q, t));
      d.pose(pick(d.K.combo), 2600);
      yield* wait(0.07);
      unreflect(G);
      sfx.glass(1.2);
      shake(0.3);
      sim.slowTo = 0.4;
      yield* wait(0.12);
      sim.slowTo = 1;
      screen.mirror = 0;
      white(0.5, a.K.color);
      // she was behind them the whole time
      a.pos.copy(clampToArena(d.pos.clone().addScaledVector(n, 1.9)));
      a.face(d.pos);
      a.yaw = a.yawTo;
      a.vis(true).pose('slW', 800).snap();
      shots.lock(a, d);
      yield* wait(0.14);
      yield* strike(a, d, 'sl', { dmg: 26, pow: 1, stay: 1, react: ['hitUp'] });
      yield* strike(a, d, 'sl2', { dmg: 26, pow: 1, stay: 1 });
      yield* strike(a, d, 'cross', { dmg: 56, pow: 3, fin: 1, vel: [13, 5], stay: 1 });
      shards(d.chest(), 50, 10, n.clone().negate());
      yield* wait(0.35);
    },
    function* sevenYears(a, d) {
      call('Seven Years', a);
      if (a.pos.distanceTo(d.pos) < 4)
        yield* dash(a, clampToArena(d.pos.clone().addScaledVector(direction(d.pos, a.pos), 5)), {
          look: d.pos,
        });
      a.face(d.pos);
      const n = direction(a.pos, d.pos),
        o = pane(a.pos.clone().addScaledVector(n, 1.3), d.pos, 1.3);
      a.pose('up1', 500);
      sfx.chime(700);
      yield* tween(0.28, (t) => (o.scale.y = 1.3 * max(0.02, smooth(t))));
      // straight through it
      a.pose('kick', 2400);
      yield* wait(0.08);
      smash(o, 50);
      shake(0.35);
      shots.wide(a, d);
      const from = o.position.clone(),
        L = [...Array(14)].map((_, i) => {
          const s = thing(bladeGeo, projectileMaterial.glass);
          s.scale.setScalar(rand(0.35, 0.8));
          splinters.push(s);
          return { s, x: rand(-1.3, 1.3), y: rand(0.4, 2.3), v: rand(0.85, 1.15), i };
        }),
        far = d.pos.distanceTo(from),
        place = (q, z, back) => {
          // the cloud narrows towards them and opens again behind
          const k = 0.35 + abs(z - far) / 5;
          q.s.position.set(
            from.x + n.x * z - n.z * q.x * k,
            1.2 + (q.y - 1.2) * k,
            from.z + n.z * z + n.x * q.x * k,
          );
          q.s.rotation.set(0, atan2(n.x, n.z) + (back ? PI : 0), q.i);
          if (random() < 0.4)
            puff(q.s.position.x, q.s.position.y, q.s.position.z, 0, 0, 0, 0.3, 0.07, PARTICLE.glass);
        };
      d.pose('guard', 700);
      let hits = 0;
      yield* tween(0.3, (t) => {
        L.forEach((q) => place(q, t * (far + 3.6) * q.v));
        if (t * (far + 3.6) > far && hits < 1) {
          hits++;
          hit(a, d, { dmg: 32, pow: 1, react: ['hit', 'gut'] });
          shards(d.chest(), 24, 8, n);
        }
      });
      // they stop. They have not finished
      a.pose('cast', 400);
      sfx.chime(1300);
      yield* tween(0.42, (t) =>
        L.forEach((q) => {
          place(q, (far + 3.6) * q.v + smooth(t) * 0.4, t > 0.4);
          if (random() < 0.1) glow(q.s.position, 0.3, 'white', 0.9, 0.08);
        }),
      );
      d.face(d.pos.clone().add(n));
      a.pose('upW', 1600);
      sfx.whoosh(1.2);
      yield* tween(0.2, (t) => {
        L.forEach((q) => place(q, (far + 4) * q.v - t * 5.4, true));
        if (t > 0.62 && hits < 2) {
          hits++;
          impact(0.06, a.K.color);
          hit(a, d, { dmg: 72, pow: 3, fin: 1, vel: [-6, 9] });
          shards(d.chest(), 70, 10, n.clone().negate());
          sfx.glass(1.2);
        }
      });
      L.forEach((q) => (q.s.visible = false));
      yield* wait(0.35);
    },
  ],

  // She holds up a mirror, and does it to the one in there
  *execution(a, d, last) {
    const n = direction(a.pos, d.pos),
      side = vec3(-n.z, 0, n.x),
      gap = max(2.7, d.wide * 2 + 1.3),
      at = d.pos.clone().addScaledVector(side, gap),
      from = at.clone().addScaledVector(n, -(1.4 + d.wide)),
      // halfway, the way a mirror would have it
      o = pane(d.pos.clone().addScaledVector(side, gap / 2), d.pos, 1.05);
    // the real one on one side of the glass, the other one and her on the far side of it
    shots.tableau([d.pos, at, from], side.clone().negate(), 6.2 + gap * 0.4);
    d.pose('kneel', 400);
    sfx.chime(500);
    yield* tween(0.35, (t) => (o.scale.y = 1.05 * max(0.02, t)));
    const G = reflect(d, at, from);
    d.face(d.pos.clone().sub(n));
    G.pose('kneel').snap();
    run(tween(0.2, (t) => G.dis(0.9 * (1 - t), 'glass')));
    yield* dash(a, from, { look: at });
    a.pose('slW', 500);
    yield* wait(0.32);
    a.pose('sl', 2600);
    sfx.slice();
    hit(a, d, { dmg: 40, pow: 2, quiet: 1, mercy: 1, react: ['open'] });
    G.pose('open', 900);
    shards(G.chest(), 30);
    yield* wait(0.3);
    a.pose('slamW', 700);
    sfx.heart(1);
    yield* wait(0.22);
    a.pose('slam', 3000);
    unreflect(G);
    smash(o, 60);
    a.face(d.pos);
    last({ vel: [7, 9] });
    shards(d.chest(), 80, 11);
  },

  ultimates: [everyoneIsYou, knowYourself, theLastPicture],

  reset() {
    screen.shatter = screen.mirror = 0;
    paneMat.u.uGlow.value = 1;
    splinters.length = 0;
  },
};
