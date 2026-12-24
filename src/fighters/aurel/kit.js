import { longWayRound } from './morning.js';
import { sfx } from '../../audio/sfx.js';
import { sound } from '../../audio/synth.js';
import { shots } from '../../camera/shots.js';
import { PI, clamp, cos, floor, min, pick, rand, random, sin, smooth, vec3 } from '../../core/math.js';
import { tmp } from '../../core/scratch.js';
import { sim, tween, wait } from '../../core/sim.js';
import { clampToArena, dash, direction, hit, slip, strike } from '../../fight/combat.js';
import { orbGeo, projectileMaterial, thing } from '../../fight/projectiles.js';
import { endlessNoon, star, sunComesDown } from './star.js';
import { afterimage } from '../../fx/afterimage.js';
import { blast } from '../../fx/blast.js';
import { arc, beam, beams, ring } from '../../fx/decals.js';
import { glow } from '../../fx/halos.js';
import { bolt, thread } from '../../fx/lightning.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { impact, white } from '../../render/screen.js';
import { uniforms } from '../../render/uniforms.js';
import { call } from '../../ui/hud.js';
import { build } from './body.js';
export const kit = {
  build,
  aura(f, e) {
    if (random() < 0.45 * e) {
      f.at(pick([f.b.hd, f.handR, f.b.pel]), tmp);
      puff(
        tmp.x + rand(-0.3, 0.3),
        tmp.y + rand(-0.2, 0.3),
        tmp.z + rand(-0.3, 0.3),
        rand(-0.2, 0.2),
        rand(0.5, 1.4),
        rand(-0.2, 0.2),
        rand(0.5, 1.1),
        rand(0.03, 0.07),
        PARTICLE.sun,
        0.3,
      );
    }
  },

  impact(p, s) {
    burst(p, floor(30 * s), PARTICLE.sun, 9 * s + 3, { size: 0.08, life: 0.6 });
    if (s >= 0.8)
      for (let i = 0; i < 8; i++)
        thread(
          p,
          p.clone().add(vec3(cos(i * 0.785) * 1.6 * s, rand(0.2, 1.4) * s, sin(i * 0.785) * 1.6 * s)),
          0.12,
          0.04,
          'sun',
        );
  },

  sounds: {
    hit: () => sfx.chime(880),
    shot: () => sfx.slice(),
  },

  *dash(a, from, to) {
    // light does not travel, it is just there
    a.pose('dash', 2400).snap();
    a.update(0);
    afterimage(a, 0.3);
    a.vis(false);
    sfx.slice();
    const b = beams[3],
      p = from.clone().setY(from.y + 1),
      q = to.clone().setY(to.y + 1);
    yield* tween(0.1, (t) =>
      beam(
        b,
        p.clone().lerp(q, t * 0.8),
        p.clone().lerp(q, min(1, t * 1.6 + 0.05)),
        0.12 * (1 - t) + 0.02,
        'sun',
      ),
    );
    b.visible = false;
    a.pos.copy(to);
    a.vis(true);
    ring(to, 1.6, 'sun', 0.3);
  },

  *enter(f) {
    // one ray comes down and somebody is standing in it
    const p = f.pos.clone(),
      top = p.clone().setY(24),
      b = beams[3];
    sfx.chime(520);
    yield* tween(0.5, (t) => beam(b, p, top, 0.05 + t * 0.9, 'sun'));
    f.vis(true).pose('float').snap();
    f.dis(0.9, 'sun');
    white(0.35, f.K.color);
    f.air = true;
    yield* tween(0.75, (t) => {
      f.pos.y = p.y + 2.6 * (1 - smooth(t));
      f.dis(0.9 * (1 - t));
      beam(b, p, top, 0.95 * (1 - t) + 0.02, 'sun');
    });
    b.visible = false;
    f.dis(0);
    f.air = false;
    f.pos.y = p.y;
    ring(p, 3, 'sun', 0.6);
    f.pose('idle', 90);
  },

  victory(f) {
    if (random() < 0.05) glow(f.at(f.b.hd), 3, 'sun', 0.5, 0.3);
  },

  specials: [
    function* firstLight(a, d) {
      call('First Light', a);
      yield* dash(a, clampToArena(d.pos.clone().addScaledVector(direction(d.pos, a.pos), 5.4)), {
        look: d.pos,
      });
      a.face(d.pos);
      a.pose('crouch', 400);
      d.pose('guard', 300);
      shots.lock(a, d);
      sfx.charge(0.55);
      // the night before
      yield* tween(0.6, (t) => {
        uniforms.uDark.value = smooth(t) * 0.85;
        glow(a.at(a.handR), 0.3 + t * 0.7, 'sun', 1);
      });
      const n = direction(a.pos, d.pos),
        p = a.pos.clone(),
        to = clampToArena(d.pos.clone().addScaledVector(n, 3.4), 11);
      a.pose('sl', 4000);
      sfx.slice();
      uniforms.uDark.value = 0;
      white(0.5, a.K.color);
      for (let i = 1; i <= 5; i++) {
        a.pos.lerpVectors(p, to, i / 5);
        a.update(0);
        afterimage(a, 0.4);
        yield* wait(0.012);
      }
      const b = beams[3],
        A = p.setY(1.1),
        Z = to.clone().setY(1.1);
      // a line, and nothing else, for as long as it takes to put the sword away
      a.face(to.clone().add(n));
      a.pose('win', 160);
      d.pose('open', 120);
      sim.slowTo = 0.4;
      yield* tween(0.24, (t) => beam(b, A, Z, 0.03 * (1 - t) + 0.006, 'sun'));
      sim.slowTo = 1;
      b.visible = false;
      sfx.tick(1.2);
      for (let i = 0; i < 5; i++) {
        arc(
          d.chest().addScaledVector(n, (i - 2) * 0.5),
          i < 4 ? 1.5 : 2.2,
          'sun',
          [rand(6), rand(6), rand(6)],
          0.3,
        );
        if (i < 4) hit(a, d, { dmg: 9, pow: 0 });
        yield* wait(0.03);
      }
      impact(0.08, a.K.color);
      hit(a, d, { dmg: 74, pow: 3, fin: 1, vel: [9, 8] });
      yield* wait(0.45);
    },
    function* eightMirrors(a, d) {
      call('Eight Mirrors', a);
      a.pose('up1', 500);
      const c = d.pos.clone(),
        M = [...Array(8)].map((_, i) => {
          const g = (i / 8) * PI * 2,
            o = thing(orbGeo, projectileMaterial.sun);
          o.position.set(c.x + cos(g) * 4, 0.7 + (i % 3) * 1.1, c.z + sin(g) * 4);
          o.lookAt(c.x, 1.2, c.z);
          o.scale.set(0, 0, 0);
          return o;
        });
      shots.above(a, d);
      sfx.chime(700);
      yield* tween(0.45, (t) => M.forEach((o, i) => o.scale.set(clamp(t * 8 - i), clamp(t * 8 - i), 0.12)));
      a.pose('cast', 1600);
      sfx.beam(1);
      // every bounce crosses the middle, and the middle is occupied
      let p = a.at(a.handR);
      for (let i = 0; i < 9; i++) {
        const q = M[(i * 3) % 8].position,
          b = beams[i % 4];
        if (i % 3 == 0) a.pose(['cast', 'castW', 'cast2'][i / 3], 1300);
        yield* tween(0.075, (t) => beam(b, p, p.clone().lerp(q, min(1, t * 1.4)), 0.07, 'sun'));
        glow(q, 2, 'sun', 1, 0.2);
        sfx.chime(700 + i * 90);
        if (i == 1 || i == 3) slip(d, a, i);
        else if (i > 1) hit(a, d, { dmg: 8, pow: 0 });
        p = q.clone();
        if (i > 2) beams[(i + 1) % 4].visible = false;
      }
      const at = d.chest();
      yield* tween(0.22, () =>
        M.forEach((o) => bolt(o.position, at, { w: 0.03, life: 0.06, c: 'sun', j: 0.02 })),
      );
      beams.forEach((b) => (b.visible = false));
      M.forEach((o) => {
        burst(o.position, 8, PARTICLE.sun, 3, { size: 0.08 });
        o.removeFromParent();
      });
      blast(at, 'sun', 1.3);
      impact(0.06, a.K.color);
      hit(a, d, { dmg: 74, pow: 3, fin: 1, vel: [9, 10] });
      yield* wait(0.45);
    },
    function* dontLook(a, d) {
      call("Don't Look", a);
      shots.hero(a);
      a.pose('parryR', 200);
      sound.music = 0;
      yield* tween(0.6, (t) => {
        // two fingers under the cloth
        glow(
          a
            .at(a.b.hd)
            .add(a.fwd().multiplyScalar(0.4))
            .add(vec3(0, 0.28, 0)),
          0.4 + t * t * 5,
          'sun',
          1,
        );
        uniforms.uDark.value = t * 0.6;
      });
      uniforms.uDark.value = 0;
      white(0.75, a.K.color);
      sfx.chime(1200);
      sound.music = 1;
      d.pose('block', 900);
      shots.flurry(d);
      yield* wait(0.25);
      // they swing at what is burnt into their eyes
      for (let i = 0; i < 3; i++) {
        const g = rand(PI * 2);
        a.pos.copy(clampToArena(d.pos.clone().add(vec3(cos(g) * 1.8, 0, sin(g) * 1.8)), 10));
        a.face(d.pos);
        a.pose(['taunt', 'win', 'idle'][i]).snap();
        a.update(0);
        afterimage(a, 0.7);
        a.vis(false);
        if (i < 2) yield* strike(d, a, d.K.combo[i], { miss: true, stay: true });
        a.pos.copy(clampToArena(d.pos.clone().add(vec3(-cos(g) * 1.7, 0, -sin(g) * 1.7)), 10));
        a.face(d.pos);
        a.yaw = a.yawTo;
        a.vis(true);
        a.pose(i % 2 ? 'sl2' : 'sl', 2800);
        sfx.slice();
        arc(d.chest(), 2.4, 'sun', [rand(-1, 1), rand(6), 0], 0.25);
        yield* wait(0.05);
        if (i == 2) {
          impact(0.06, a.K.color);
          hit(a, d, { dmg: 70, pow: 3, fin: 1, vel: [12, 7] });
        } else hit(a, d, { dmg: 20, pow: 1 });
        yield* wait(0.14);
      }
      yield* wait(0.35);
    },
  ],

  // The sword goes up, and morning comes down it
  *execution(a, d, last) {
    shots.grim(a, d);
    a.pose('up1', 200);
    sfx.chime(660);
    const c = d.pos.clone();
    hit(a, d, { dmg: 40, pow: 1, quiet: 1, mercy: 1, react: ['kneel'] });
    yield* tween(0.95, (t) => {
      const r = 0.05 + t * t * 0.3;
      beam(beams[0], vec3(c.x, 22, c.z), vec3(c.x, 0, c.z), r, 'sun');
      beam(beams[1], vec3(c.x, 22, c.z), vec3(c.x, 0, c.z), r * 2.2, 'sun', 0.2);
      glow(a.at(a.handR), 1 + t * 2, 'sun', 0.8);
      d.pose('kneel', 200);
      d.shakeT = 0.03;
      burst(c.clone().setY(0.2), 2, PARTICLE.sun, 4, { size: 0.1, life: 0.6 });
    });
    a.pose('slam', 3400);
    yield* wait(0.05);
    beams[0].visible = beams[1].visible = false;
    arc(d.chest(), 3.6, 'sun', [-PI / 2, 0, 0], 0.35);
    sfx.slice();
    // a line of light where the blade went, and then the rest of it
    d.pose('open', 200);
    const n = direction(a.pos, d.pos),
      p = d.chest();
    yield* tween(0.4, (t) => {
      bolt(p.clone().add(vec3(0, 1.4, 0)), p.clone().add(vec3(0, -1.2, 0)), {
        w: 0.03 + t * 0.05,
        j: 0.01,
        fork: 0,
        life: 0.05,
        c: 'sun',
      });
      glow(p, 1 + t * 3, 'sun', 0.6);
    });
    ring(p.addScaledVector(n, 0.2), 3.4, 'sun', 0.4, false);
    last({ vel: [10, 9] });
  },

  ultimates: [endlessNoon, sunComesDown, longWayRound],

  reset: () => (star.visible = false),
};
