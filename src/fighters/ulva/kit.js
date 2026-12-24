import { sfx } from '../../audio/sfx.js';
import { noiseBurst, tone } from '../../audio/synth.js';
import { shots } from '../../camera/shots.js';
import { PI, abs, cos, floor, max, min, rand, random, sin, smooth, vec3 } from '../../core/math.js';
import { run, sim, together, tween, wait } from '../../core/sim.js';
import { clampToArena, dash, direction, evade, hit, strike, strikeSpot } from '../../fight/combat.js';
import { evenTheSun, longHunt, underTheSkin } from './moon.js';
import { howl, lope, pack, pounce } from './wolf.js';
import { afterimage } from '../../fx/afterimage.js';
import { rubble } from '../../fx/debris.js';
import { arc, ring } from '../../fx/decals.js';
import { SCORCH } from '../../fx/elements.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { impact, screen, warp } from '../../render/screen.js';
import { call } from '../../ui/hud.js';
import { crater, wave } from '../../world/floor.js';
import { build } from './body.js';

const claws = (a, d, tilt = 0) => {
  const p = d.chest();
  for (let i = -1; i < 2; i++)
    arc(p.clone().add(vec3(0, i * 0.24, 0)), 1.6, 'beast', [-PI / 2 + tilt, 0, tilt], 0.24);
};

export const kit = {
  build,
  aura(f, e) {
    // what is left of the light in its eyes
    if (random() < 0.5 * e) {
      const p = f.at(f.b.hd);
      puff(
        p.x + rand(-0.25, 0.25),
        p.y + 0.5,
        p.z + rand(-0.2, 0.2),
        0,
        rand(0.2, 0.7),
        0,
        0.5,
        rand(0.03, 0.06),
        PARTICLE.beast,
        0.3,
      );
    }
    if (random() < 0.35 * e)
      puff(
        f.pos.x + rand(-0.5, 0.5),
        f.pos.y + rand(0.2, 1.8),
        f.pos.z + rand(-0.5, 0.5),
        0,
        rand(0.2, 0.5),
        0,
        0.8,
        rand(0.07, 0.13),
        PARTICLE.void,
        0.2,
      );
  },

  impact(p, s) {
    // three lines across whatever it was
    for (let i = -1; i < 2; i++)
      arc(
        p.clone().add(vec3(0, i * 0.3 * s, 0)),
        1.5 * s + 0.6,
        'beast',
        [-PI / 2, rand(-0.4, 0.4), 0.6],
        0.25,
      );
    burst(p, floor(26 * s), PARTICLE.void, 5 * s + 2, { size: 0.18, life: 0.8, grav: 0.4 });
  },

  onHit(at, n, pow) {
    burst(at, 6 + pow * 8, PARTICLE.blood, 6, { dir: n, size: 0.07, life: 0.5, grav: -10 });
  },

  sounds: {
    hit() {
      noiseBurst(1500, 420, 0.13, 0.22, { q: 3 });
      tone(150, 60, 0.14, 0.16, { type: 'sawtooth' });
    },
    shot() {
      noiseBurst(3200, 700, 0.18, 0.2, { q: 2 });
    },
  },

  *dash(a, from, to) {
    // on all fours, and the last part of it in the air
    const L = from.distanceTo(to),
      h = min(1.1, L * 0.14);
    a.pose('dash', 700);
    sfx.rustle(1);
    let n = 0;
    yield* tween(
      max(0.16, L / 25),
      (t) => {
        a.pos.lerpVectors(from, to, t).y =
          t > 0.45 ? sin(((t - 0.45) / 0.55) * PI) * h : abs(sin(t * 22)) * 0.12;
        a.hov = -0.25;
        if (t * 4 > n) {
          n++;
          afterimage(a, 0.25);
          burst(a.pos.clone().setY(0.1), 6, PARTICLE.dust, 3, { size: 0.16, life: 0.6, grav: -1 });
        }
      },
      smooth,
    );
    a.hov = 0;
    a.pos.copy(to);
  },

  *enter(f) {
    // something comes out of the dark at a trot, and thinks better of it
    const w = pack[0],
      n = direction(vec3(), f.pos),
      from = f.pos
        .clone()
        .addScaledVector(n, 6)
        .add(vec3(0, 0, -2.5));
    w.show(from, f.pos).fade(1);
    run(tween(0.4, (t) => w.fade(1 - t)));
    yield* lope(w, f.pos, 0.95);
    w.o.rotation.y = f.yaw;
    howl(1, w);
    yield* tween(0.6, (t) => w.howl(t));
    w.shed(70, 3);
    f.vis(true).pose('crouch').snap();
    f.dis(0.95, 'beast');
    yield* tween(0.4, (t) => {
      w.fade(t);
      f.dis(0.95 * (1 - t));
    });
    w.hide();
    f.dis(0);
    f.pose('idle', 120);
    yield* wait(0.2);
  },

  victory(f) {
    const w = pack[0];
    if (!w.o.visible) {
      const s = vec3(cos(f.yawTo), 0, -sin(f.yawTo));
      w.show(f.pos.clone().addScaledVector(s, 1.5), f.pos.clone().addScaledVector(s, 1.5).add(f.fwd()));
      w.shed(40);
      howl(1);
    }
    w.howl(0.5 + 0.5 * sin(sim.time * 1.4));
  },

  specials: [
    function* fetch(a, d) {
      call('Fetch', a);
      if (a.pos.distanceTo(d.pos) < 4.5)
        yield* dash(a, clampToArena(d.pos.clone().addScaledVector(direction(d.pos, a.pos), 5.4)), {
          look: d.pos,
        });
      a.face(d.pos);
      a.pose('cast', 700);
      howl(0.8);
      const w = pack[0],
        n = direction(a.pos, d.pos);
      w.show(a.pos.clone().add(vec3(-n.z, 0, n.x)), d.pos).fade(0.6);
      w.shed(24);
      run(tween(0.25, (t) => w.fade(0.6 * (1 - t))));
      shots.wide(a, d);
      d.pose('guard', 400);
      yield* lope(w, () => d.pos.clone().addScaledVector(n, -1.3), 0.42);
      // by the ankle
      w.bite(0.5);
      hit(a, d, { dmg: 20, pow: 1, react: ['hit2'] });
      yield* wait(0.08);
      d.pose('down', 420);
      d.air = true;
      a.pose('upW', 300);
      const p = d.pos.clone(),
        to = strikeSpot(d, a, 1.5).setY(0);
      let k = 0;
      yield* tween(0.75, (t) => {
        d.pos.lerpVectors(p, to, smooth(t)).y = 0.05;
        d.face(a.pos);
        // walking backwards with something heavy
        const q = d.pos.clone().addScaledVector(n, -1.5);
        w.at(q, d.pos).run(sim.dt, 0.6).bite(0.3);
        if (t * 6 > k) {
          k++;
          crater(d.pos.x, d.pos.z, 0.7, 0.07, 0.6, SCORCH.beast);
          rubble(d.pos, 5, 2, 4);
        }
      });
      // good
      w.shed(30);
      w.hide();
      d.pose('hang', 700);
      yield* wait(0.06);
      yield* strike(a, d, 'upper', { dmg: 34, pow: 2, stay: 1, react: ['hitUp'] });
      claws(a, d, 0.5);
      yield* wait(0.1);
      yield* strike(a, d, 'slam', { dmg: 54, pow: 3, fin: 1, vel: [9, 10], stay: 1 });
      claws(a, d, -0.5);
      yield* wait(0.35);
    },
    function* bothSides(a, d) {
      call('Both Sides at Once', a);
      const w = pack[0],
        n = direction(a.pos, d.pos),
        side = vec3(-n.z, 0, n.x);
      w.show(a.pos.clone().add(side), d.pos).fade(0.5);
      w.shed(20);
      run(tween(0.2, (t) => w.fade(0.5 * (1 - t))));
      shots.lock(a, d);
      d.pose('guard', 500);
      // out wide, one to the left and one to the right
      yield* together(
        dash(a, clampToArena(d.pos.clone().addScaledVector(side, -2.6)), { look: d.pos }),
        lope(w, d.pos.clone().addScaledVector(side, 2.7), 0.34),
      );
      const c = d.pos.clone();
      for (let i = 0; i < 4; i++) {
        const s = i % 2 ? -1 : 1;
        if (i % 2) {
          // hers
          a.pose(i == 1 ? 'slW' : 'sl2W', 900);
          yield* wait(0.05);
          const p = a.pos.clone(),
            q = c.clone().addScaledVector(side, i == 1 ? 1.9 : -1.9);
          a.pose(i == 1 ? 'sl' : 'sl2', 2600);
          yield* tween(0.09, (t) => a.pos.lerpVectors(p, q, t));
          afterimage(a, 0.3);
          a.face(c);
        } else {
          yield* pounce(w, d, { time: 0.19, h: 0.7 });
          const p = w.o.position.clone().setY(0),
            q = c.clone().addScaledVector(side, i ? 2.7 : -2.7);
          run(
            tween(0.16, (t) =>
              w
                .at(
                  p
                    .clone()
                    .lerp(q, t)
                    .setY(sin(t * PI) * 0.4),
                  q,
                )
                .leap(0.5 + t / 2)
                .bite(0),
            ),
          );
        }
        claws(a, d, 0.5 * s);
        hit(a, d, { dmg: 15, pow: 1, react: ['hit', 'hit2', 'gut'] });
        yield* wait(0.1);
      }
      // and then from both
      w.at(w.o.position.clone().setY(0), d.pos).stand();
      a.face(d.pos);
      a.pose('crouch', 900);
      sfx.charge(0.2);
      yield* wait(0.2);
      const p = a.pos.clone(),
        q = c.clone().multiplyScalar(2).sub(p);
      a.pose('spin', 2600);
      yield* together(
        pounce(w, d, { time: 0.16, h: 0.9 }),
        tween(0.16, (t) => a.pos.lerpVectors(p, q, t * 0.42)),
      );
      impact(0.06, a.K.color);
      claws(a, d, 0.7);
      claws(a, d, -0.7);
      w.shed(50, 4);
      w.hide();
      a.pose('sl', 2600);
      hit(a, d, { dmg: 56, pow: 3, fin: 1, vel: [6, 12] });
      yield* wait(0.45);
    },
    function* voice(a, d) {
      call('Voice of the Valley', a);
      if (a.pos.distanceTo(d.pos) < 3) yield* dash(a, evade(d, a), { look: d.pos });
      a.face(d.pos);
      a.pose('win', 500);
      shots.duel(a, d);
      sfx.charge(0.25);
      yield* wait(0.25);
      howl(1.4);
      const n = direction(a.pos, d.pos);
      yield* tween(0.75, (t, e) => {
        const p = a.at(a.b.hd).addScaledVector(n, 0.4);
        if (floor(e * 5) != floor((e - sim.dt) * 5)) {
          ring(p.clone().addScaledVector(n, 1.4), 2 + t * 3, 'beast', 0.35, false);
          warp(p, 0.8, 2);
          wave(a.pos, 0.25, 12);
        }
        d.pose('brace', 300);
        d.shakeT = 0.05;
        d.pos.copy(clampToArena(d.pos.clone().addScaledVector(n, 1.6 * sim.dt), 9.5));
        screen.trauma = max(screen.trauma, 0.25);
      });
      hit(a, d, { dmg: 20, pow: 1, react: ['open'] });
      // everything after a howl is quick
      a.pose('crouch', 900);
      yield* wait(0.12);
      const p = a.pos.clone();
      a.pose('dash', 1400);
      a.air = true;
      yield* tween(0.24, (t) => {
        a.pos.lerpVectors(p, d.pos, t * 0.86).y = sin(t * PI) * 1.7;
      });
      a.pos.y = 0.35;
      hit(a, d, { dmg: 16, pow: 1, react: ['down'] });
      d.pose('down', 700);
      d.air = true;
      const at = d.pos.clone();
      yield* tween(0.16, (t) => {
        d.pos.copy(at).addScaledVector(n, t * 1.6);
        a.pos.copy(at).addScaledVector(n, t * 1.6 - 0.35).y = 0.35;
      });
      rubble(d.pos, 20, 4, 5);
      // on top, both hands
      for (let i = 0; i < 4; i++) {
        a.pose(i % 2 ? 'slW' : 'sl2W', 1600);
        yield* wait(0.06);
        a.pose('slam', 3000);
        hit(a, d, { dmg: 9, pow: 0, react: ['down'] });
        d.pose('down', 900);
        claws(a, d, i % 2 ? 0.7 : -0.7);
        crater(d.pos.x, d.pos.z, 1 + i * 0.2, 0.06, 0.6, SCORCH.beast);
        yield* wait(0.07);
      }
      a.pose('slamW', 900);
      yield* wait(0.14);
      a.pose('slam', 3200);
      crater(d.pos.x, d.pos.z, 2, 0.3, 1, SCORCH.beast);
      hit(a, d, { dmg: 40, pow: 3, fin: 1, vel: [8, 8] });
      const y = a.pos.y;
      yield* tween(0.15, (t) => (a.pos.y = y * (1 - t)));
      a.air = false;
      yield* wait(0.35);
    },
  ],

  // It sits down in front of them and waits for her to say the word
  *execution(a, d, last) {
    const w = pack[0],
      n = direction(a.pos, d.pos),
      b = d.pos.clone().addScaledVector(n, 2 + d.wide);
    // all three of them: her, the one on one knee, and what is waiting behind
    shots.tableau([a.pos, d.pos, b], n, 6.6 + d.wide);
    a.pose('taunt', 260);
    w.show(b, d.pos).fade(1);
    d.pose('kneel', 400);
    sfx.heart(1);
    yield* tween(0.75, (t) => {
      w.sit(sim.time).fade(max(0, 1 - t * 1.6));
      w.jaw.rotation.x = 0.15 + t * 0.3;
      glow(w.mouth(), 0.4 + t, 'beast', 0.4);
    });
    hit(a, d, { dmg: 40, pow: 1, quiet: 1, mercy: 1, react: ['open'] });
    a.pose('up1', 700);
    yield* wait(0.3);
    // the word
    a.pose('slam', 2600);
    howl(1);
    yield* pounce(w, d, { time: 0.2, h: 0.6 });
    claws(a, d, 0.6);
    claws(a, d, -0.6);
    w.shed(60, 4);
    w.hide();
    last({ vel: [9, 9] });
  },

  ultimates: [longHunt, evenTheSun, underTheSkin],

  reset() {
    pack.forEach((w) => {
      w.out = false;
      w.hide();
    });
  },
};
