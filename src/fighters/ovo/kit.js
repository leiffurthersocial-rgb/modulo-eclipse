import { whichWayDown } from './down.js';
import { moonfall, satellites } from './moon.js';
import { build } from './body.js';
import { PARTICLE, attractor, burst, puff } from '../../fx/particles.js';
import {
  PI,
  atan2,
  clamp,
  cos,
  easeIn,
  floor,
  hypot,
  lerp,
  max,
  min,
  rand,
  random,
  sin,
  smooth,
  vec3,
} from '../../core/math.js';
import { SCORCH } from '../../fx/elements.js';
import { blast } from '../../fx/blast.js';
import { call, cine } from '../../ui/hud.js';
import { crater, floorUniforms, wave } from '../../world/floor.js';
import { debrisMesh, rubble } from '../../fx/debris.js';
import { conduct, direction, hit } from '../../fight/combat.js';
import { hole } from '../../fx/blackHole.js';
import { impact, screen, shake, warp, white } from '../../render/screen.js';
import { orbGeo, thing } from '../../fight/projectiles.js';
import { pillars } from '../../world/arenas.js';
import { ring } from '../../fx/decals.js';
import { setMood } from '../../render/mood.js';
import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import { run, sim, tween, wait, waitUntil } from '../../core/sim.js';
import { sound, tone } from '../../audio/synth.js';
import { topple } from '../../world/destruction.js';
import { uniforms } from '../../render/uniforms.js';

export const kit = {
  build,
  aura(f, e) {
    const p = f.root.position;
    if (random() < 0.9 * e) {
      const g = rand(6.3),
        r = rand(0.9, 1.6);
      puff(
        p.x + cos(g) * r,
        0.05,
        p.z + sin(g) * r,
        -cos(g) * 0.8 - sin(g),
        rand(0.8, 1.6),
        -sin(g) * 0.8 + cos(g),
        rand(0.8, 1.6),
        rand(0.05, 0.11),
        random() < 0.35 ? PARTICLE.grav : PARTICLE.dust,
        1.2,
      );
    }
  },

  impact(p, s) {
    warp(p, 1.6 + s * 0.6, 1.6);
    ring(p, 3 * s + 1.4, 'grav', 0.8);
    burst(p, floor(34 * s), PARTICLE.void, 5 + 3 * s, { size: 0.2, life: 1, grav: 3 });
    if (p.y < 1.6) rubble(p, floor(10 * s), 3, 10, 0.24);
  },

  sounds: {
    hit() {
      tone(120, 20, 0.5, 0.6);
    },
    shot() {
      sfx.drop();
    },
  },

  *dash(a, from, to) {
    const w = (p) => {
      warp(p, 1.8, 0.8);
      ring(p, 2.4, 'grav', 0.4, false);
      burst(p, 20, PARTICLE.grav, 5, { size: 0.09, life: 0.5 });
    };
    sfx.drop();
    a.pose('float', 500);
    yield* tween(
      0.11,
      (t) => {
        a.root.scale.set(1 - t, 1 + t * 1.6, 1 - t);
      },
      easeIn,
    );
    w(from.clone().setY(1.2));
    a.vis(false);
    rubble(from, 8, 2, 7, 0.2);
    yield* wait(0.08);
    a.pos.copy(to);
    w(to.clone().setY(1.2 + to.y));
    a.vis(true);
    yield* tween(0.12, (t) => {
      a.root.scale.set(t, 2.6 - 1.6 * t, t);
    });
    a.root.scale.setScalar(1);
    wave(to, 0.22);
  },

  *enter(f) {
    sfx.drone();
    const p = f.pos.clone().setY(1.5);
    yield* tween(0.8, (t) => {
      hole(p, 0.15 + t * 0.6);
      floorUniforms.uPull.value.set(p.x, p.z, 2.6, t * 0.7);
    });
    hole(p, 0);
    floorUniforms.uPull.value.w = 0;
    f.vis(true).pose('win').snap();
    blast(p, 'grav', 1);
    wave(f.pos, 0.6);
    sfx.drop();
    shake(0.6);
    yield* wait(0.4);
    f.pose('idle', 90);
  },

  specials: [
    function* (a, d) {
      call('Heavier Than Stone', a);
      a.pose('up1', 400);
      d.pose('hit2', 200);
      yield* wait(0.35);
      shots.lock(a, d);
      for (let i = 0; i < 3; i++) {
        a.pose('slam', 1500);
        const p = d.pos;
        sfx.drop();
        sim.stop = 0.06;
        warp(p.clone().setY(0.6), 2, 0.9);
        crater(p.x, p.z, 1.5 + i * 0.6, 0.2, 1.2, SCORCH.grav);
        wave(p, 0.4 + i * 0.15);
        rubble(p, 14 + i * 8, 5, 6);
        shake(0.45);
        for (let k = 0; k < 50; k++) {
          const g = rand(6.3),
            r = rand(2);
          puff(p.x + cos(g) * r, rand(4, 7), p.z + sin(g) * r, 0, -22, 0, 0.3, 0.07, PARTICLE.grav, 0, 0);
        }
        hit(a, d, {
          dmg: 24 + i * 14,
          pow: i == 2 ? 3 : 1,
          fin: i == 2,
          ...(i == 2 ? { vel: [5, 10] } : {}),
        });
        if (i < 2) d.pose('kneel', 500);
        yield* wait(0.16);
        a.pose('up1', 700);
        yield* wait(0.2);
      }
      a.pose('idle');
    },
    function* (a, d) {
      call('Orbit', a);
      a.pose('cast2', 400);
      d.air = true;
      const c = a.pos.clone(),
        r0 = max(2.2, hypot(d.pos.x - c.x, d.pos.z - c.z)),
        g0 = atan2(d.pos.z - c.z, d.pos.x - c.x);
      const R = [...Array(7)].map(() => {
        const o = thing(orbGeo, debrisMesh.material);
        o.scale.setScalar(rand(0.5, 1.2));
        return o;
      });
      shots.wide(a, d);
      sfx.drone();
      run(conduct(a, 1.45, ['cast2', 'castW', 'up'], 0.36));
      let q = 0;
      yield* tween(1.5, (t, e) => {
        const g = g0 + t * t * 13,
          r = lerp(r0, 3.4, t);
        d.pos.copy(vec3(c.x + cos(g) * r, 1.4 * min(1, t * 3), c.z + sin(g) * r));
        d.pose('fly', 300);
        d.yawTo = -g;
        R.forEach((o, i) => {
          const h = g + (i + 1) * 0.8;
          o.position.set(c.x + cos(h) * (r + 0.4), 1 + sin(h * 2 + i) * 0.8, c.z + sin(h) * (r + 0.4));
          o.rotation.x = g + i;
        });
        a.face(d.pos);
        floorUniforms.uPull.value.set(c.x, c.z, 3.4, 0.35 * sin(t * PI));
        if (e > q * 0.3 + 0.3 && q < 3) {
          q++;
          hit(a, d, { dmg: 14, pow: 0 });
          burst(d.chest(), 16, PARTICLE.dust, 5, { size: 0.2 });
        }
      });
      floorUniforms.uPull.value.w = 0;
      R.forEach((o) => {
        rubble(o.position, 3, 4, 4, 0.2);
        o.removeFromParent();
      });
      d.free = false;
      const t = pillars
        .filter((p) => p.up)
        .sort((x, y) => hypot(x.x - d.pos.x, x.z - d.pos.z) - hypot(y.x - d.pos.x, y.z - d.pos.z))[0];
      hit(a, d, { dmg: 60, pow: 3, fin: 1, vel: [14, 5] });
      if (t) {
        const m = direction(d.pos, t);
        d.v.set(m.x * 20, 5, m.z * 20);
      }
      yield* wait(0.6);
    },
    satellites,
  ],

  // Two fingers down. The rest of the world does as it is told
  *execution(a, d, last) {
    shots.grim(a, d);
    const c = d.pos.clone();
    for (let i = 0; i < 3; i++) {
      a.pose('up1', 500);
      yield* wait(0.2);
      a.pose('cast', 1600);
      d.pose(i ? 'down' : 'kneel', 900);
      crater(c.x, c.z, 1.6 + i * 0.6, 0.35, 0.7, SCORCH.grav);
      wave(c, 0.4 + i * 0.15);
      ring(c, 3 - i * 0.5, 'grav', 0.35);
      rubble(c, 12 + i * 8, 4, 6);
      sfx.thud(1 + i * 0.2);
      shake(0.4 + i * 0.1);
      if (!i) hit(a, d, { dmg: 40, pow: 1, quiet: 1, mercy: 1, react: ['kneel'] });
    }
    yield* wait(0.2);
    // and up, into something the size of a coin
    d.air = true;
    a.pose('up', 200);
    const q = c.clone().setY(2.9);
    yield* tween(0.75, (t) => {
      d.pos.y = smooth(t) * 1.6;
      d.pose('hang', 200);
      d.spin = t * 5;
      hole(q, 0.15 + t * 0.5);
      burst(q, 3, PARTICLE.grav, 5, { size: 0.1, life: 0.4 });
      if (random() < 0.3) rubble(c, 1, 1, 9);
    });
    hole(q, 0);
    d.spin = 0;
    a.pose('cross', 3600);
    yield* wait(0.08);
    last({ vel: [18, 3] });
  },

  ultimates: [
    function* (a, d) {
      cine(true);
      a.face(d.pos);
      a.yaw = a.yawTo;
      setMood('grav', 2.6);
      shots.hero(a);
      a.pose('up', 130);
      sfx.drone();
      yield* tween(1.1, (t) => {
        a.sway = 1 + t * 9;
        floorUniforms.uPull.value.set(a.pos.x, a.pos.z, 3.4, t * 0.9);
        if (random() < 0.4) rubble(a.pos.clone().add(vec3(rand(-2, 2), 0, rand(-2, 2))), 2, 1, 8, 0.2);
        screen.trauma = max(screen.trauma, 0.2);
      });
      call('Collapse', a, 1);
      impact(0.08, a.K.color);
      sfx.drop();
      floorUniforms.uPull.value.w = 0;
      wave(a.pos, 0.8);
      const c = vec3(0, 5.4, -1);
      shots.singular(c);
      for (const p of pillars.filter((p) => p.up).slice(0, 4)) topple(p, vec3(), 0.4);
      const p0 = d.pos.clone();
      d.air = true;
      attractor.p.copy(c);
      let h = 0;
      yield* tween(2.6, (t, e) => {
        const r = 0.35 + smooth(t) * 1.5;
        hole(c, r);
        attractor.on = 0.35 + t * 1.1;
        uniforms.uDark.value = t * 0.32;
        floorUniforms.uPull.value.set(0, -1, 8, t * t * 2.6);
        d.pose('fly', 160);
        const k = smooth(clamp(t * 1.15)),
          g = atan2(p0.z + 1, p0.x) + k * k * 9,
          R = hypot(p0.x, p0.z + 1) * (1 - k * 0.72);
        d.pos.set(cos(g) * R, k * 4, -1 + sin(g) * R);
        d.yawTo = -g;
        if (random() < 0.6) {
          const q = rand(6.3),
            w = rand(4, 11);
          rubble(vec3(cos(q) * w, 0, sin(q) * w), 2, 0.5, 3, 0.24);
        }
        if (e > h * 0.42 + 0.5 && h < 5) {
          h++;
          hit(a, d, { dmg: 15, pow: 0 });
        }
        screen.trauma = max(screen.trauma, 0.18 + t * 0.3);
        screen.ca = max(screen.ca, t * 0.6);
      });
      // crossing the horizon
      sim.slowTo = 0.45;
      sfx.charge(0.5);
      const q = d.pos.clone();
      yield* tween(
        0.42,
        (t) => {
          hole(c, 1.85 - t * 1.7);
          d.pos.lerpVectors(q, c.clone().add(vec3(0, -1, 0)), t);
          d.root.scale.set(1 - t * 0.75, 1 + t * 1.4, 1 - t * 0.75);
        },
        easeIn,
      );
      d.vis(false);
      hole(c, 0);
      floorUniforms.uPull.value.w = 0;
      sim.slowTo = 1;
      sound.music = 0;
      uniforms.uDark.value = 0.9;
      yield* wait(0.42);
      sound.music = 1;
      uniforms.uDark.value = 0;
      setMood('home', 3);
      d.root.scale.setScalar(1);
      d.vis(true);
      d.pos.set(c.x, c.y - 1, c.z);
      shots.fall(a, d);
      impact(0.13, '#fff4d8');
      white(1, '#fff0c8');
      sim.stop = 0.3;
      hit(a, d, { dmg: 200, pow: 3, fin: 1, quiet: 1 });
      blast(c, 'grav', 3.2);
      for (let i = 0; i < 3; i++) {
        warp(c, 3 - i * 0.6, 1.5 + i * 0.5);
        ring(c, 9 - i * 2, 'grav', 0.8, i % 2);
      }
      burst(c, 300, PARTICLE.gold, 17, { size: 0.12, life: 1.3, grav: -3 });
      d.free = true;
      d.v.set(1, -28, 2);
      yield* waitUntil(() => !d.free, 1.5);
      const p = d.pos.clone();
      blast(p.clone().setY(0.4), 'grav', 1.6);
      crater(p.x, p.z, 4, 0.7, 1.6, SCORCH.grav);
      wave(p, 1.2, 15);
      rubble(p, 110, 11, 13);
      sfx.boom(1.6);
      a.sway = 0;
      a.pose('idle', 150);
      yield* wait(0.7);
    },
    moonfall,
    whichWayDown,
  ],
};
