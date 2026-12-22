import { coldMirrors } from './mirrors.js';
import { glacierSword, hail } from './glacier.js';
import { build } from './body.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import {
  PI,
  atan2,
  cos,
  easeOut,
  floor,
  hypot,
  max,
  min,
  rand,
  random,
  sin,
  smooth,
  vec3,
} from '../../core/math.js';
import { SCORCH } from '../../fx/elements.js';
import { SPIKES, spike } from '../../fx/spikes.js';
import { blast } from '../../fx/blast.js';
import { call, cine } from '../../ui/hud.js';
import { clampToArena, dash, direction, hit, strike, strikeSpot } from '../../fight/combat.js';
import { coffin, crackIce, encase } from './coffin.js';
import { crater, wave } from '../../world/floor.js';
import { glow } from '../../fx/halos.js';
import { impact, shake, white } from '../../render/screen.js';
import { rubble } from '../../fx/debris.js';
import { setMood } from '../../render/mood.js';
import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import { sim, tween, wait } from '../../core/sim.js';
import { sound } from '../../audio/synth.js';
import { tmp } from '../../core/scratch.js';

export const kit = {
  build,
  aura(f, e) {
    if (random() < 0.8 * e) {
      const b = f.root.position;
      puff(
        b.x + rand(-0.6, 0.6),
        rand(0.2, 2.4) + b.y,
        b.z + rand(-0.6, 0.6),
        rand(-0.2, 0.2),
        rand(-0.7, -0.1),
        rand(-0.2, 0.2),
        rand(0.6, 1.4),
        0.045,
        PARTICLE.snow,
        -0.2,
      );
    }
    if (random() < 0.16 * e) {
      f.at(f.handR, tmp);
      puff(tmp.x, tmp.y, tmp.z, 0, -0.5, 0, 0.7, 0.09, PARTICLE.ice, -0.6);
    }
  },

  impact(p, s) {
    burst(p, floor(40 * s), PARTICLE.snow, 5 + 3 * s, { size: 0.09, life: 1.6, grav: -3 });
    if (p.y < 1.6)
      for (let i = 0; i < 4 + 4 * s; i++) {
        const a = rand(6.3),
          r = rand(0.4, 1 + s * 0.8);
        spike('ice', vec3(p.x + cos(a) * r, 0, p.z + sin(a) * r), rand(0.5, 1) * (0.7 + s * 0.35), {
          a,
          tilt: 0.5,
          life: rand(1.4, 2.6),
        });
      }
  },

  sounds: {
    hit() {
      sfx.glass(0.35);
    },
    shot() {
      sfx.glass(0.4);
    },
  },

  *dash(a, from, to) {
    const L = from.distanceTo(to),
      n = direction(from, to);
    a.pose('glide', 700);
    sfx.glass(0.3);
    sfx.whoosh(0.6);
    yield* tween(
      max(0.16, L / 21),
      (t) => {
        a.pos.lerpVectors(from, to, t);
        const p = a.pos;
        crater(p.x, p.z, 0.6, 0, 0.85, SCORCH.ice);
        for (let i = 0; i < 4; i++)
          puff(
            p.x + rand(-0.3, 0.3),
            0.1,
            p.z + rand(-0.3, 0.3),
            -n.x * 2 + rand(-1, 1),
            rand(1, 3),
            -n.z * 2 + rand(-1, 1),
            rand(0.4, 0.9),
            0.08,
            PARTICLE.snow,
            -3,
          );
        if (random() < 0.45)
          spike(
            'ice',
            vec3(p.x - n.x * 0.7 + rand(-0.4, 0.4), 0, p.z - n.z * 0.7 + rand(-0.4, 0.4)),
            rand(0.35, 0.75),
            { a: atan2(-n.z, -n.x), tilt: 0.8, life: rand(0.7, 1.3) },
          );
      },
      smooth,
    );
    a.pos.copy(to);
  },

  *enter(f) {
    sfx.glass(0.5);
    for (let i = 0; i < 16; i++)
      spike('ice', f.pos.clone().add(vec3(rand(-0.5, 0.5), 0, rand(-0.5, 0.5))), rand(1.2, 2.1), {
        a: i * 0.4,
        tilt: 0.22,
        life: 0.75,
      });
    crater(f.pos.x, f.pos.z, 2.6, 0, 1.3, SCORCH.ice);
    yield* wait(0.7);
    f.vis(true).pose('win').snap();
    burst(f.chest(), 110, PARTICLE.snow, 7, { size: 0.12, life: 1.4, grav: -4 });
    sfx.glass(1);
    shake(0.4);
    yield* wait(0.35);
    f.pose('idle', 90);
  },

  specials: [
    function* (a, d) {
      call('Winter Walks First', a);
      if (a.pos.distanceTo(d.pos) < 5)
        yield* dash(a, clampToArena(d.pos.clone().addScaledVector(direction(d.pos, a.pos), 6)), {
          look: d.pos,
        });
      a.face(d.pos);
      a.pose('slamW', 400);
      yield* wait(0.32);
      a.pose('slam', 1900);
      yield* wait(0.05);
      const n = direction(a.pos, d.pos),
        L = a.pos.distanceTo(d.pos);
      shots.wide(a, d);
      for (let i = 1; i <= 11; i++) {
        const p = a.pos.clone().addScaledVector(n, 0.8 + ((L - 0.6) * i) / 11);
        crater(p.x, p.z, 1.3, 0, 1.2, SCORCH.ice);
        for (let k = -1; k < 2; k++)
          spike(
            'ice',
            vec3(p.x - n.z * k * (0.25 + i * 0.05), 0, p.z + n.x * k * (0.25 + i * 0.05)),
            (0.7 + i * 0.13) * rand(0.8, 1.15),
            { a: atan2(n.z, n.x) + k * 0.5, tilt: 0.55, life: 1.7 },
          );
        burst(p, 12, PARTICLE.snow, 4, { size: 0.12, life: 0.8 });
        sfx.glass(0.35);
        shake(0.12);
        yield* wait(0.032);
      }
      hit(a, d, { dmg: 104, pow: 3, fin: 1, vel: [4, 11] });
      yield* wait(0.6);
    },
    function* (a, d) {
      call('Glass Coffin', a);
      yield* dash(a, strikeSpot(a, d), { look: d.pos });
      a.pose('cast', 900);
      yield* wait(0.12);
      d.pose('block', 700);
      encase(d);
      sfx.glass(0.8);
      yield* tween(0.2, (t) => coffin.r.scale.setScalar(t * 1), easeOut);
      d.shakeT = 0;
      crater(d.pos.x, d.pos.z, 2.2, 0, 1.4, SCORCH.ice);
      yield* wait(0.25);
      a.pose('slW', 260);
      sim.slowTo = 0.4;
      shots.lock(a, d);
      yield* wait(0.17);
      sim.slowTo = 1;
      yield* strike(a, d, 'sl', { dmg: 30, pow: 1, rest: 0 });
      impact(0.07, a.K.color);
      const p = d.chest();
      crackIce(p, 1);
      hit(a, d, { dmg: 86, pow: 3, fin: 1, vel: [11, 6] });
      yield* wait(0.4);
    },
    hail,
  ],

  // Frozen where they kneel. A walk around it, and one fingertip
  *execution(a, d, last) {
    shots.grim(a, d);
    a.pose('cast', 200);
    sfx.sink();
    d.pose('kneel', 300);
    yield* wait(0.2);
    encase(d, 1);
    sfx.glass(0.4);
    hit(a, d, { dmg: 40, pow: 1, quiet: 1, mercy: 1, react: ['kneel'] });
    yield* tween(0.35, (t) => coffin.r.scale.setScalar(easeOut(t)));
    const c = d.pos.clone(),
      p = a.pos.clone().sub(c),
      g0 = atan2(p.z, p.x),
      r = max(1.6, p.length());
    a.pose('taunt', 200);
    yield* tween(0.85, (t) => {
      const g = g0 + smooth(t) * PI;
      a.pos.set(c.x + cos(g) * r, 0, c.z + sin(g) * r);
      a.face(c);
      a.run = t * 9 + 0.01;
      puff(c.x + rand(-0.8, 0.8), rand(2), c.z + rand(-0.8, 0.8), 0, -0.4, 0, 1, 0.08, PARTICLE.snow, 0);
    });
    a.run = 0;
    a.pose('cast', 500);
    yield* wait(0.3);
    sfx.chime(1320);
    yield* wait(0.28);
    crackIce(d.chest(), 1.2);
    last({ vel: [10, 8] });
  },

  ultimates: [
    function* (a, d) {
      // stillness, then everything breaks at once
      cine(true);
      a.face(d.pos);
      a.yaw = a.yawTo;
      setMood('ice', 2.4);
      shots.hero(a);
      a.pose('win', 140);
      sfx.glass(0.4);
      yield* tween(1, (t) => {
        for (let i = 0; i < 3; i++)
          puff(
            rand(-9, 9),
            rand(3, 8),
            rand(-9, 9),
            rand(-1, 0),
            -1.2,
            rand(-0.4, 0.4),
            3,
            0.07,
            PARTICLE.snow,
            0,
            0.3,
          );
        glow(a.at(a.handR), 1 + t * 2, 'ice', 0.4);
      });
      call('Absolute Winter', a, 1);
      a.pose('slam', 900);
      yield* wait(0.12);
      impact(0.07, a.K.color);
      sfx.glass(1);
      wave(a.pos, 0.35, 9);
      shots.storm(a, d);
      const o = a.pos.clone();
      yield* tween(0.9, (t) => {
        const r = t * 13;
        for (let i = 0; i < 9; i++) {
          const g = rand(6.3),
            q = vec3(o.x + cos(g) * r, 0, o.z + sin(g) * r);
          if (hypot(q.x, q.z) < 12) {
            crater(q.x, q.z, 1.9, 0, 1.5, SCORCH.ice);
            burst(q.setY(0.1), 5, PARTICLE.snow, 3, { size: 0.13, life: 1 });
            if (random() < 0.35 && hypot(q.x - d.pos.x, q.z - d.pos.z) > 2 && r > 1.5)
              spike('ice', q.setY(0), rand(0.8, 1.8), { a: g, tilt: 0.4, life: rand(4.5, 5.2) });
          }
        }
      });
      // peaks close round them
      shots.grip(d);
      for (let k = 0; k < 2; k++) {
        for (let i = 0; i < 9; i++) {
          const g = (i / 9) * 6.28 + k * 0.35,
            R = 3 - k * 1.05;
          spike('ice', vec3(d.pos.x + cos(g) * R, 0, d.pos.z + sin(g) * R), 2.1 - k * 0.5, {
            a: g + PI,
            tilt: 0.3,
            life: 3.1,
            g: 0.16,
          });
        }
        sfx.glass(0.7);
        shake(0.4);
        d.pose('block', 500);
        yield* wait(0.22);
      }
      encase(d);
      sfx.glass(1);
      yield* tween(0.3, (t) => coffin.r.scale.setScalar(t * 1.15), easeOut);
      d.shakeT = 0;
      // she walks away; one tap of the sword
      const n = direction(a.pos, d.pos);
      a.pos.copy(d.pos).addScaledVector(n, -2.7);
      a.face(d.pos);
      a.yaw = a.yawTo;
      a.pose('idle').snap();
      shots.beyond(a, d);
      yield* wait(0.35);
      a.face(a.pos.clone().addScaledVector(n, -3));
      sound.music = 0.1;
      const w0 = a.pos.clone();
      yield* tween(1.3, (t) => {
        a.pos.copy(w0).addScaledVector(n, -1.5 * t);
        for (let i = 0; i < 2; i++)
          puff(rand(-6, 6), rand(1, 6), rand(-6, 6), -0.5, -0.8, 0, 2, 0.06, PARTICLE.snow, 0, 0.3);
      });
      a.pose('win', 160);
      yield* wait(0.4);
      sim.slowTo = 0.3;
      yield* wait(0.12);
      sim.slowTo = 1;
      sound.music = 1;
      shots.fall(a, d);
      impact(0.12, '#dffffa');
      white(0.8, '#d8fff8');
      sim.stop = 0.25;
      sim.slowTo = 0.4;
      const p = d.pos.clone();
      for (const s of SPIKES.ice.L) s.life = min(s.life, s.t + rand(0.25));
      crackIce(d.chest(), 2);
      hit(a, d, { dmg: 268, pow: 3, fin: 1, quiet: 1 });
      blast(p.clone().setY(0.6), 'ice', 3);
      crater(p.x, p.z, 3.8, 0.5, 1.7, SCORCH.ice);
      rubble(p, 60, 9, 12);
      wave(p, 1, 15);
      sfx.boom(1.4);
      d.free = true;
      d.v.set(n.x * 7, 8, n.z * 7);
      d.pose('fly');
      yield* tween(0.7, () => {
        for (let i = 0; i < 12; i++)
          puff(
            p.x + rand(-5, 5),
            rand(5),
            p.z + rand(-5, 5),
            rand(-1, 1),
            rand(-1, 2),
            rand(-1, 1),
            2,
            0.09,
            random() < 0.3 ? PARTICLE.ice : PARTICLE.snow,
            -1,
          );
      });
      sim.slowTo = 1;
      a.pose('idle', 150);
      yield* wait(0.4);
    },
    glacierSword,
    coldMirrors,
  ],

  reset() {
    coffin.r.visible = false;
  },
};
