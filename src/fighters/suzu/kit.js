import { threeMoons } from './fan.js';
import { flock, longCut, sparrowParade } from './sparrows.js';
import { build } from './body.js';
import { PARTICLE, attractor, burst, petals, puff } from '../../fx/particles.js';
import {
  PI,
  cos,
  easeOut,
  floor,
  lerp,
  max,
  min,
  pick,
  rand,
  random,
  sin,
  smooth,
  vec3,
} from '../../core/math.js';
import { SCORCH } from '../../fx/elements.js';
import { arc } from '../../fx/decals.js';
import { blast } from '../../fx/blast.js';
import { call, cine } from '../../ui/hud.js';
import { crater, wave } from '../../world/floor.js';
import { direction, hit, strike } from '../../fight/combat.js';
import { impact, screen, white } from '../../render/screen.js';
import { noiseBurst } from '../../audio/synth.js';
import { pillars } from '../../world/arenas.js';
import { rubble } from '../../fx/debris.js';
import { run, sim, tween, wait, waitUntil } from '../../core/sim.js';
import { setMood } from '../../render/mood.js';
import { sfx } from '../../audio/sfx.js';
import { shot } from '../../fight/projectiles.js';
import { shots } from '../../camera/shots.js';
import { topple } from '../../world/destruction.js';
import { twister } from '../../fx/twister.js';
import { uniforms } from '../../render/uniforms.js';

export const kit = {
  build,
  aura(f, e) {
    const p = f.root.position,
      a = sim.time * 6;
    for (let i = 0; i < 0.9 * e; i++) {
      const g = a + rand(1.2) + i * 3,
        r = rand(0.7, 1.1),
        y = rand(0.1, 2.1);
      puff(
        p.x + cos(g) * r,
        p.y + y,
        p.z + sin(g) * r,
        -sin(g) * 3.4,
        0.7,
        cos(g) * 3.4,
        rand(0.25, 0.5),
        0.05,
        random() < 0.7 ? PARTICLE.wind : PARTICLE.snow,
        0,
        2,
      );
    }
  },

  impact(p, s) {
    for (let i = 0; i < 2 + s * 2; i++)
      arc(p.clone(), 1 + s * 0.9, 'wind', [rand(-1.2, 1.2) + PI / 2, rand(6), rand(6)], 0.4);
    burst(p, floor(30 * s), PARTICLE.dust, 8 * s + 3, { size: 0.2, life: 0.9, grav: 0 });
  },

  sounds: {
    hit() {
      noiseBurst(2600, 700, 0.2, 0.3, { q: 3 });
    },
    shot() {
      noiseBurst(800, 3200, 0.16, 0.3, { q: 2.4, a: 0.03 });
    },
  },

  *dash(a, from, to) {
    const L = from.distanceTo(to),
      n = direction(from, to),
      s = pick([-1, 1]) * min(2.4, L * 0.4);
    sfx.whoosh(0.9);
    a.pose('spin', 900);
    a.shed(26, PARTICLE.wind, 2, 0.6, 0.5);
    yield* tween(max(0.17, L / 20), (t) => {
      a.pos.lerpVectors(from, to, t);
      const q = sin(t * PI);
      a.pos.x += -n.z * s * q;
      a.pos.z += n.x * s * q;
      a.pos.y = q * 0.9 + lerp(from.y, to.y, t);
      a.spin = t * PI * 4;
      twister(a.pos, 2.2, 0.9, 7);
      for (let i = 0; i < 3; i++)
        puff(
          a.pos.x + rand(-0.3, 0.3),
          a.pos.y + rand(2),
          a.pos.z + rand(-0.3, 0.3),
          0,
          0.4,
          0,
          0.5,
          0.08,
          PARTICLE.wind,
          0,
        );
    });
    a.spin = 0;
    a.pos.copy(to);
    arc(a.chest(), 1.7, 'wind', [-PI / 2, rand(6), 0], 0.3);
  },

  *enter(f) {
    sfx.whoosh(1);
    yield* tween(0.75, () => twister(f.pos, 5, 1.7, 26));
    f.vis(true).pose('bow').snap();
    f.hov = 1.4;
    for (let i = 0; i < 4; i++) arc(f.chest(), 2.4, 'wind', [PI / 2 + rand(-0.8, 0.8), rand(6), 0], 0.5);
    petals(f.chest(), 70, PARTICLE.wind, 8);
    yield* tween(
      0.45,
      (t) => {
        f.hov = 1.4 * (1 - t);
        f.spin = (1 - t) * -7;
      },
      easeOut,
    );
    f.spin = f.hov = 0;
    f.pose('idle', 90);
  },

  specials: [
    function* (a, d) {
      call('Nine Sparrows', a);
      a.air = true;
      a.pose('float', 300);
      shots.wide(a, d);
      yield* tween(0.3, (t) => (a.pos.y = t * 2.6), easeOut);
      for (let i = 0; i < 9; i++) {
        a.face(d.pos);
        a.pose(i % 2 ? 'sl' : 'sl2', 2200);
        sfx.swing('wind');
        const h = i == 8;
        run(
          shot(a, d, a.chest().add(vec3(rand(-1, 1), rand(-0.4, 0.4), rand(-1, 1))), {
            curve: (i % 2 ? 1 : -1) * rand(1, 3.4),
            sp: 25,
            s: h ? 1.7 : 1,
            hit: h ? { dmg: 40, pow: 3, fin: 1, vel: [10, 7] } : { dmg: 10, pow: 0 },
          }),
        );
        yield* wait(0.1);
      }
      yield* wait(0.5);
      yield* tween(0.25, (t) => (a.pos.y = 2.6 * (1 - t)), smooth);
      a.air = false;
      a.pos.y = 0;
    },
    function* (a, d) {
      call('Whirl Gate', a);
      a.pose('up1', 400);
      yield* wait(0.25);
      const p = d.pos.clone();
      shots.sky(a, d);
      sfx.whoosh(1);
      d.air = true;
      let q = 0;
      yield* tween(1.35, (t, e) => {
        twister(p, 7, 2.3, 30);
        d.pose('fly', 200);
        d.pos.set(p.x + cos(e * 9) * 1.2 * t, t * 4.6, p.z + sin(e * 9) * 1.2 * t);
        d.yawTo += 0.35;
        if (e > q * 0.26 + 0.15 && q < 4) {
          q++;
          hit(a, d, { dmg: 14, pow: 0 });
          arc(d.chest(), 1.8, 'wind', [rand(6), rand(6), 0], 0.3);
        }
      });
      a.pos.copy(d.pos).add(vec3(0.7, 1.6, 0.5));
      a.air = true;
      a.face(d.pos);
      a.yaw = a.yawTo;
      yield* strike(a, d, 'slam', { dmg: 54, pow: 3, fin: 1, stay: 1, rest: 0 });
      d.free = true;
      d.v.set(0, -26, 0);
      yield* waitUntil(() => !d.free, 2);
      blast(d.pos.clone().setY(0.2), 'wind', 1.4);
      crater(d.pos.x, d.pos.z, 1.9, 0.3, 1, SCORCH.wind);
      const y = a.pos.y;
      yield* tween(0.35, (t) => (a.pos.y = y * (1 - t)), smooth);
      a.air = false;
      a.pos.y = 0;
    },
    longCut,
  ],

  reset() {
    flock.visible = false;
  },

  // Up in a spiral, cut at every turn, and one fan to send the leaves home
  *execution(a, d, last) {
    shots.grim(a, d);
    a.pose('upper', 900);
    hit(a, d, { dmg: 40, pow: 1, quiet: 1, mercy: 1, react: ['fly'] });
    const c = d.pos.clone();
    a.air = d.air = true;
    sfx.whoosh(1);
    let k = 0;
    yield* tween(1.05, (t) => {
      const g = t * t * 15,
        y = smooth(t) * 3.6;
      twister(c, y + 1.6, 1.6, 9);
      d.pos.set(c.x + cos(g) * 0.25, y, c.z + sin(g) * 0.25);
      d.yawTo = d.yaw = g;
      d.pose('hang', 300);
      a.pos.set(c.x + cos(-g) * 1.9, y + 0.1, c.z + sin(-g) * 1.9);
      a.face(c);
      a.yaw = a.yawTo;
      if (t > k * 0.13) {
        a.pose(k % 2 ? 'sl' : 'sl2', 3000);
        arc(d.chest(), 2.2, 'wind', [rand(-1, 1), rand(6), rand(6)], 0.25);
        petals(d.chest(), 10, PARTICLE.wind);
        d.shakeT = 0.06;
        sfx.slice();
        k++;
      }
    });
    a.pose('slamW', 700);
    a.pos.set(c.x, d.pos.y + 1.1, c.z);
    yield* wait(0.18);
    a.pose('slam', 3200);
    yield* wait(0.05);
    last({ vel: [0, -20] });
    const y = a.pos.y;
    yield* tween(0.35, (t) => (a.pos.y = y * (1 - t)));
  },

  ultimates: [
    function* (a, d) {
      cine(true);
      a.face(d.pos);
      a.yaw = a.yawTo;
      setMood('wind', 3);
      shots.hero(a);
      a.pose('castW', 150);
      sfx.whoosh(1);
      yield* tween(0.9, (t) => {
        twister(a.pos, 3.4, 1.9, 4 + t * 8);
        a.hov = t * 0.4;
      });
      call('Eye of the Storm', a, 1);
      a.hov = 0;
      a.pose('spin', 900);
      impact(0.07, a.K.color);
      const c = vec3(),
        q0 = a.pos.clone(),
        d0 = d.pos.clone();
      a.air = d.air = true;
      shots.storm(a, d);
      sfx.whoosh(1);
      const cols = [0, 1, 2].map((i) => (i / 3) * 6.28);
      let h = 0;
      yield* tween(1.5, (t, e) => {
        uniforms.uVor.value = t;
        cols.forEach((g, i) => {
          const r = 7 * (1 - smooth(t)),
            p = vec3(cos(g + e * 2) * r, 0, sin(g + e * 2) * r);
          twister(p, 9, 1.6 + t * 1.2, 13);
        });
        a.pos.lerpVectors(q0, vec3(0, 8.4, 0), smooth(t));
        a.spin = e * 8;
        d.pose('fly', 200);
        d.pos.lerpVectors(d0, vec3(cos(e * 6) * 2.4, 3 + sin(e * 3), sin(e * 6) * 2.4), smooth(t));
        d.yawTo += 0.3;
        screen.trauma = max(screen.trauma, 0.25);
        if (random() < 0.12) rubble(vec3(rand(-5, 5), 0, rand(-5, 5)), 4, 3, 8);
      });
      attractor.on = 0.9;
      attractor.p.set(0, 4, 0);
      for (const p of pillars.filter((p) => p.up).slice(0, 3)) topple(p, vec3(), 0.6);
      a.spin = 0;
      yield* tween(1.7, (t, e) => {
        twister(c, 11, 4.2, 44, [PARTICLE.wind, PARTICLE.dust, PARTICLE.dust, PARTICLE.snow], 13);
        const g = 6 + e * 7,
          r = 2.8 + sin(e * 4) * 0.6;
        d.pos.set(cos(g) * r, 3.4 + sin(e * 2.6) * 1.4, sin(g) * r);
        d.yawTo += 0.35;
        d.pose('fly');
        if (e > h * 0.19 + 0.1 && h < 8) {
          h++;
          arc(d.chest(), 2.6, 'wind', [rand(6), rand(6), rand(6)], 0.35);
          hit(a, d, { dmg: 11, pow: 0 });
          sfx.slice();
        }
        screen.trauma = max(screen.trauma, 0.3);
      });
      shots.above(a, d);
      a.pose('up1', 300);
      sim.slowTo = 0.35;
      const m = d.pos.clone();
      yield* tween(0.22, (t) => {
        d.pos.lerpVectors(m, vec3(0, 3.4, 0), t);
      });
      a.pose('sl', 2400);
      sfx.slice();
      screen.split = 0.6;
      run(tween(0.3, (t) => (screen.split = 0.6 * (1 - t))));
      sim.slowTo = 1;
      impact(0.1, '#f2ffd0');
      white(0.6, '#eaffc0');
      attractor.on = 0;
      for (let i = 0; i < 9; i++) arc(vec3(0, 3.4, 0), 4, 'wind', [i * 0.7, i * 1.3, 0], 0.4);
      hit(a, d, { dmg: 188, pow: 3, fin: 1, quiet: 1 });
      d.free = true;
      d.v.set(1, -30, 1);
      yield* waitUntil(() => !d.free, 1.5);
      const p = d.pos.clone();
      sim.stop = 0.15;
      blast(p.clone().setY(0.4), 'wind', 3);
      crater(p.x, p.z, 3.6, 0.5, 1.4, SCORCH.wind);
      rubble(p, 100, 12, 10);
      wave(p, 1.1, 16);
      sfx.boom(1.4);
      uniforms.uVor.value = 0.4;
      yield* tween(
        0.8,
        (t) => {
          a.pos.set(-2.4 * t, 8.4 * (1 - t), -1 * t);
          uniforms.uVor.value = 0.4 * (1 - t);
          twister(a.pos, 2, 1, 5);
        },
        smooth,
      );
      a.air = false;
      a.pos.y = 0;
      a.pose('idle', 150);
      yield* wait(0.3);
    },
    sparrowParade,
    threeMoons,
  ],
};
