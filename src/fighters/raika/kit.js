import { whereIHaveBeen } from './web.js';
import { cage, thunderHound } from './wolf.js';
import { build } from './body.js';
import { PARTICLE, puff } from '../../fx/particles.js';
import { SCORCH } from '../../fx/elements.js';
import { arc, beam, beams } from '../../fx/decals.js';
import { blast } from '../../fx/blast.js';
import { bolt, strikeBolt } from '../../fx/lightning.js';
import { call, cine } from '../../ui/hud.js';
import { clampToArena, conduct, direction, hit } from '../../fight/combat.js';
import { cos, easeIn, easeOut, max, pick, rand, random, sin, smooth, vec3 } from '../../core/math.js';
import { crater, wave } from '../../world/floor.js';
import { flash, impact, screen, shake, white } from '../../render/screen.js';
import { glow } from '../../fx/halos.js';
import { javelinGeo, projectileMaterial, thing } from '../../fight/projectiles.js';
import { lamp } from '../../render/lights.js';
import { rubble } from '../../fx/debris.js';
import { run, sim, tween, wait } from '../../core/sim.js';
import { setMood } from '../../render/mood.js';
import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import { tmp } from '../../core/scratch.js';
import { uniforms } from '../../render/uniforms.js';

export const kit = {
  build,
  aura(f, e) {
    if (random() < 0.085 * e) {
      const a = pick(f.bones),
        b = pick(f.bones);
      if (a != b) bolt(f.at(a), f.at(b), { w: 0.016, life: 0.16, j: 0.35, fork: 0.03, hdr: 6 });
    }
    if (random() < 0.12 * e) {
      const d = pick(f.drums.filter((q) => q.visible).concat(f.dr));
      f.at(d, tmp);
      puff(tmp.x, tmp.y, tmp.z, rand(-1, 1), rand(-1, 1), rand(-1, 1), 0.35, 0.05, PARTICLE.volt);
    }
  },

  impact(p, s) {
    for (let i = 0; i < 3 + 3 * s; i++) {
      const a = random() * 6.3;
      bolt(
        p.clone(),
        vec3(p.x + cos(a) * 2.2 * s, max(0.05, p.y + rand(-1, 1.6) * s), p.z + sin(a) * 2.2 * s),
        { w: 0.035, life: 0.3, fork: 0.12 },
      );
    }
  },

  onHit(at, n, pow) {
    for (let i = 0; i < 1 + pow; i++)
      bolt(at, at.clone().add(vec3(rand(-1.4, 1.4), rand(-1, 1.4), rand(-1.4, 1.4))), { w: 0.03, life: 0.2 });
  },

  sounds: {
    hit() {
      sfx.zap(0.5);
    },
    shot() {
      sfx.zap(0.7);
    },
  },

  *dash(a, from, to, o) {
    a.pose('dash', 900);
    yield* wait(0.07);
    a.shed(60, PARTICLE.volt, 1, 0.2, 0.4);
    const p = from.clone().add(vec3(0, 1, 0)),
      q = to.clone().add(vec3(0, 1, 0));
    a.vis(false);
    sfx.zap(0.8);
    const m = [p];
    const n = o.zig ?? (p.distanceTo(q) > 4 ? 2 : 1);
    for (let i = 1; i < n + 1; i++) {
      const c = p.clone().lerp(q, i / (n + 1));
      const s = direction(p, q);
      c.addScaledVector(vec3(-s.z, 0, s.x), (i % 2 ? 1 : -1) * rand(0.8, 1.8));
      c.y = rand(0.4, 1.8);
      m.push(c);
    }
    m.push(q);
    for (let i = 1; i < m.length; i++) {
      bolt(m[i - 1], m[i], { w: 0.1, life: 0.34, j: 0.1, fork: 0.1 });
      a.pos.copy(m[i]).setY(to.y);
      glow(m[i], 2.2, 'volt', 0.9, 0.15);
      yield* wait(0.035);
    }
    a.pos.copy(to);
    a.vis(true).dis(0.7, 'volt');
    lamp(q, 'volt', 60, 0.3);
    crater(to.x, to.z, 0.5, 0.03, 0.7, SCORCH.volt);
    run(tween(0.12, (t) => a.dis(0.7 * (1 - t))));
  },

  *enter(f) {
    strikeBolt(f.pos, 0.2);
    shake(0.6);
    f.vis(true).pose('kneel').snap();
    f.dis(0.9, 'volt');
    yield* tween(0.4, (t) => f.dis(0.9 * (1 - t)));
    f.dis(0);
    yield* wait(0.2);
    f.pose('idle', 120);
  },

  victory() {
    if (random() < 0.05) strikeBolt(vec3(rand(-9, 9), 0, rand(-9, -3)), 0.14);
  },

  specials: [
    function* stormwalk(a, d) {
      call('Stormwalk', a);
      a.pose('up1', 500);
      sfx.charge(0.4);
      yield* tween(0.45, () => {
        if (random() < 0.5)
          bolt(a.at(a.handR), a.at(a.handR).add(vec3(rand(-1, 1), rand(1, 3), rand(-1, 1))), {
            w: 0.03,
            life: 0.12,
          });
      });
      shots.wide(a, d);
      let p = a.pos.clone();
      for (let i = 0; i < 6; i++) {
        p = clampToArena(
          p.lerp(d.pos, i < 4 ? 0.38 : 1).add(vec3(rand(-1, 1) * (i < 5), 0, rand(-1, 1) * (i < 5))),
          10,
        );
        strikeBolt(p);
        // called down one by one, on the way there
        a.face(d.pos);
        a.pose(i % 2 ? 'up1' : 'slam', 1300);
        run(conduct(a, 0.14, [i % 2 ? 'up1' : 'slam'], 0.14, a.pos.distanceTo(d.pos) > 3 ? 0.8 : 0));
        shake(0.3);
        if (i == 5) hit(a, d, { dmg: 112, pow: 3, fin: 1, vel: [4, 11] });
        yield* wait(0.15);
      }
      yield* wait(0.3);
    },
    function* piercer(a, d) {
      call('Six Cuts of Rain', a);
      d.pose('block', 400);
      for (let i = 0; i < 6; i++) {
        const g = i * 2.5 + rand(0.5),
          r = 3.4,
          p = clampToArena(d.pos.clone().add(vec3(cos(g) * r, 0, sin(g) * r)), 10),
          q = a.pos.clone();
        a.vis(false);
        bolt(q.setY(1), d.chest(), { w: 0.09, life: 0.3, j: 0.08 });
        bolt(d.chest(), p.clone().setY(1), { w: 0.09, life: 0.3, j: 0.08 });
        a.pos.copy(p);
        sfx.zap(1);
        hit(a, d, { dmg: 17, pow: 0, quiet: i % 2 });
        arc(d.chest(), 1.7, 'volt', [rand(-1, 1), rand(6), rand(6)]);
        yield* wait(0.09);
      }
      a.vis(true).face(d.pos);
      a.yaw = a.yawTo;
      a.pose('sl', 2000);
      sim.slowTo = 0.25;
      yield* wait(0.12);
      sim.slowTo = 1;
      impact(0.07, a.K.color);
      hit(a, d, { dmg: 50, pow: 3, fin: 1, vel: [7, 9] });
      yield* wait(0.35);
    },
    cage,
  ],

  // A fist up, and every drum answers
  *execution(a, d, last) {
    shots.grim(a, d);
    a.pose('up1', 260);
    sfx.charge(0.7);
    for (let i = 0; i < 4; i++) {
      if (i % 3 == 0) strikeBolt(a.pos, 0.1 + i * 0.04);
      let n = 0;
      yield* tween(0.2 - i * 0.03, () =>
        n++ % 3
          ? 0
          : bolt(a.at(a.handR), d.chest().add(vec3(rand(-0.4, 0.4), rand(-0.6, 0.6), 0)), {
              w: 0.05,
              life: 0.06,
            }),
      );
      d.pose(i % 2 ? 'hang' : 'open', 900);
      d.shakeT = 0.1;
      if (i == 1) hit(a, d, { dmg: 40, pow: 1, quiet: 1, mercy: 1, react: ['open'] });
    }
    a.pose('windR', 260);
    sim.slowTo = 0.4;
    yield* tween(0.2, (t) => glow(a.at(a.handR), 1 + t * 2, 'volt', 1));
    sim.slowTo = 1;
    a.pose('cross', 4200);
    yield* wait(0.05);
    const n = direction(a.pos, d.pos),
      p = d.chest();
    for (let i = 0; i < 5; i++)
      bolt(
        p,
        p
          .clone()
          .addScaledVector(n, rand(5, 9))
          .add(vec3(rand(-2, 2), rand(-1, 3), rand(-2, 2))),
        { w: 0.12, life: 0.4 },
      );
    sfx.thunder(1);
    last({ vel: [17, 6] });
  },

  ultimates: [
    function* (a, d) {
      cine(true);
      d.pose('hit2', 200);
      a.face(d.pos);
      a.yaw = a.yawTo;
      setMood('volt', 3);
      sim.slowTo = 0.9;
      shots.hero(a);
      a.sway = 9;
      a.pose('up', 160);
      sfx.charge(1.4);
      yield* tween(1.5, (t) => {
        a.hov = t * 0.5;
        a.air = true;
        for (const q of a.drums)
          if (random() < 0.16)
            bolt(a.at(q), a.at(q).add(vec3(rand(-1.4, 1.4), rand(0.4, 2.6), rand(-1.4, 1.4))), {
              w: 0.025,
              life: 0.12,
            });
        glow(a.chest(), 3 + t * 3, 'volt', 0.5);
        if (random() < 0.4) a.shed(3, PARTICLE.volt, 1, 3, 0.6);
        uniforms.uVor.value = t;
      });
      a.hov = 0;
      call('Eight Drums Break Heaven', a, 1);
      const y0 = a.pos.clone(),
        up = vec3(a.pos.x * 0.5, 6.4, a.pos.z * 0.5 - 1);
      for (let i = 0; i < 6; i++)
        bolt(a.chest(), vec3(rand(-9, 9), 20, rand(-9, 9)), { w: 0.08, life: 0.5, j: 0.12 });
      flash('volt', 1);
      sfx.thunder(1);
      impact(0.09, a.K.color);
      shake(0.7);
      shots.storm(a, d);
      yield* tween(0.5, (t) => a.pos.lerpVectors(y0, up, t), easeOut);
      for (let i = 0; i < 5; i++) {
        const p =
          i < 4
            ? clampToArena(d.pos.clone().add(vec3(rand(-2.4, 2.4), 0, rand(-2.4, 2.4))), 10)
            : d.pos.clone();
        strikeBolt(p, 0.2);
        sfx.drum();
        shake(0.4);
        if (i > 0) hit(a, d, { dmg: 16, pow: 1, quiet: 1 });
        yield* wait(0.24 - i * 0.02);
      }
      // the spear
      d.pose('kneel', 200);
      shots.close(a, 0.6, 2.6);
      a.face(d.pos);
      a.pose('up1', 300);
      const s = thing(javelinGeo, projectileMaterial.volt);
      s.scale.setScalar(0.1);
      sim.slowTo = 0.5;
      yield* tween(
        0.6,
        (t) => {
          s.position.copy(a.at(a.handR)).add(vec3(0, 0.3, 0));
          s.lookAt(d.chest());
          s.scale.setScalar(0.2 + t * 1.05);
          glow(s.position, 2 + t * 2, 'volt', 0.5);
          if (random() < 0.7)
            bolt(s.position, s.position.clone().add(vec3(rand(-2, 2), rand(-1, 2), rand(-2, 2))), {
              w: 0.035,
              life: 0.1,
            });
        },
        easeOut,
      );
      sim.slowTo = 1;
      shots.fall(a, d);
      a.pose('cast', 1500);
      sfx.thunder(1);
      const f = s.position.clone();
      yield* tween(
        0.2,
        (t) => {
          s.position.lerpVectors(f, d.chest(), t);
          glow(s.position, 5, 'volt', 1);
          bolt(f, s.position, { w: 0.12, life: 0.2, j: 0.05 });
        },
        easeIn,
      );
      s.removeFromParent();
      const p = d.pos.clone(),
        b = beams[4];
      impact(0.12, '#dff6ff');
      white(1, '#d8f2ff');
      sim.stop = 0.3;
      sim.slowTo = 0.35;
      hit(a, d, { dmg: 265, pow: 3, fin: 1, quiet: 1 });
      d.pose('hang', 600);
      d.air = true;
      blast(p.clone().setY(0.5), 'volt', 3);
      crater(p.x, p.z, 3.8, 0.62, 1.7, SCORCH.volt);
      rubble(p, 110, 10, 14);
      wave(p, 1, 16);
      sfx.boom(1.5);
      sfx.thunder(1.2);
      flash('volt', 1.4);
      yield* tween(0.75, (t) => {
        beam(b, vec3(p.x, -0.4, p.z), vec3(p.x, 40, p.z), 1.7 * (1 - t) ** 0.5 + 0.05, 'volt', 1);
        glow(vec3(p.x, 1.5, p.z), 9, 'volt', 1 - t);
        lamp(vec3(p.x, 2.5, p.z), 'volt', 260 * (1 - t), 0.1);
        for (let i = 0; i < 8; i++)
          puff(
            p.x + rand(-1.6, 1.6),
            rand(6),
            p.z + rand(-1.6, 1.6),
            0,
            rand(6, 16),
            0,
            0.6,
            0.12,
            PARTICLE.volt,
            0,
          );
        if (random() < 0.5)
          bolt(vec3(p.x, 0.2, p.z), vec3(p.x + rand(-6, 6), 0.1, p.z + rand(-6, 6)), { w: 0.06, life: 0.2 });
        screen.trauma = max(screen.trauma, 0.5);
        d.pos.y = 0.5 + t * 0.8;
      });
      b.visible = false;
      sim.slowTo = 1;
      d.free = true;
      d.v.set(rand(-4, 4), 6, rand(-3, 3));
      d.pose('fly');
      a.sway = 0;
      yield* tween(0.7, (t) => (a.pos.y = up.y * (1 - t)), smooth);
      a.air = false;
      a.pos.y = 0;
      a.pose('idle', 150);
      uniforms.uVor.value = 0;
    },
    thunderHound,
    whereIHaveBeen,
  ],
};
