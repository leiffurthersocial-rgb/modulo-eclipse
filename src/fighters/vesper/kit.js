import { fourHarvests } from './harvest.js';
import { gleaning, ownShadow } from './shadow.js';
import { build } from './body.js';
import { Fighter, parts } from '../../fight/Fighter.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import {
  PI,
  atan2,
  cos,
  easeIn,
  easeOut,
  floor,
  max,
  pick,
  rand,
  random,
  sin,
  smooth,
  vec3,
} from '../../core/math.js';
import { SCORCH } from '../../fx/elements.js';
import { arc, well } from '../../fx/decals.js';
import { blast } from '../../fx/blast.js';
import { call, cine } from '../../ui/hud.js';
import { crater, wave } from '../../world/floor.js';
import { dash, direction, evade, hit, strike, strikeSpot } from '../../fight/combat.js';
import { eyes, hands } from './hands.js';
import { ghosts } from '../../fight/bout.js';
import { impact, screen, shake, white } from '../../render/screen.js';
import { noiseBurst, tone } from '../../audio/synth.js';
import { rubble } from '../../fx/debris.js';
import { run, sim, tween, wait } from '../../core/sim.js';
import { setMood } from '../../render/mood.js';
import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import { thing } from '../../fight/projectiles.js';
import { tmp } from '../../core/scratch.js';
import { uniforms } from '../../render/uniforms.js';

export const kit = {
  build,
  aura(f, e) {
    for (let i = 0; i < 1.1 * e; i++) {
      const ch = f.cloth[0],
        p = pick(ch).g;
      f.at(p, tmp);
      puff(
        tmp.x + rand(-0.35, 0.35),
        tmp.y - rand(0.3),
        tmp.z + rand(-0.2, 0.2),
        rand(-0.3, 0.3),
        rand(0.1, 0.7),
        rand(-0.3, 0.3),
        rand(0.5, 1.1),
        rand(0.07, 0.17),
        PARTICLE.void,
        0.3,
      );
    }
  },

  impact(p, s) {
    burst(p, floor(80 * s), PARTICLE.void, 4 + 4 * s, { size: 0.2 + 0.1 * s, life: 1, grav: 0.6, up: 0.3 });
  },

  onHit(at, n, pow) {
    burst(at, 10 + pow * 12, PARTICLE.void, 4, { dir: n, size: 0.2, life: 0.7, grav: 0.5 });
  },

  sounds: {
    hit() {
      tone(420, 70, 0.3, 0.16, { type: 'sawtooth' });
      noiseBurst(5200, 1800, 0.12, 0.16, { q: 6 });
    },
    shot() {
      tone(520, 90, 0.26, 0.22, { type: 'sawtooth' });
      noiseBurst(700, 200, 0.2, 0.2);
    },
  },

  *dash(a, from, to, o) {
    a.pose('hang', 300);
    well(from, 1.4, 0.6);
    sfx.sink();
    yield* tween(0.14, (t) => {
      a.hov = -t * 1.6;
      a.dis(t * 0.7, 'shade');
    });
    a.vis(false);
    burst(from.clone().setY(0.2), 24, PARTICLE.void, 2.5, { size: 0.2, grav: 2, life: 0.7 });
    yield* wait(0.07);
    a.pos.copy(to);
    if (o.look) a.face(o.look);
    a.yaw = a.yawTo;
    well(to, 1.4, 0.7);
    a.vis(true);
    yield* tween(0.13, (t) => {
      a.hov = -(1 - t) * 1.6;
      a.dis((1 - t) * 0.7);
    });
    a.hov = 0;
    a.dis(0);
    burst(to.clone().setY(0.3), 18, PARTICLE.shade, 3, { size: 0.1 });
  },

  *enter(f) {
    well(f.pos, 2.4, 1.5);
    sfx.sink();
    f.vis(true).pose('float');
    yield* tween(
      0.8,
      (t) => {
        f.hov = -(1 - t) * 2.4;
        f.dis((1 - t) * 0.6, 'shade');
        burst(f.pos.clone().setY(0.1), 2, PARTICLE.void, 2, { size: 0.2, grav: 3, life: 1 });
      },
      easeOut,
    );
    f.hov = 0;
    f.dis(0);
    f.pose('idle', 90);
  },

  victory() {
    if (random() < 0.1) well(vec3(rand(-6, 6), 0, rand(-6, 4)), 1.5, 1.2);
  },

  specials: [
    function* reaper(a, d) {
      call('Moonless Orbit', a);
      if (a.pos.distanceTo(d.pos) < 4) yield* dash(a, evade(d, a), { look: d.pos });
      a.face(d.pos);
      a.pose('slW', 400);
      yield* wait(0.3);
      a.pose('sl', 1800);
      a.scy.visible = false;
      const s = thing(parts.shade.wpn, a.m);
      const q = a.chest(),
        n = direction(a.pos, d.pos),
        L = a.pos.distanceTo(d.pos) + 2.5;
      let hitN = 0;
      sfx.whoosh(1);
      yield* tween(1.25, (t, e) => {
        const u = sin(t * PI),
          w = sin(t * PI * 2) * 1.6;
        s.position
          .copy(q)
          .addScaledVector(n, u * L)
          .add(vec3(-n.z * w, 0, n.x * w));
        s.position.y = 1.25;
        s.rotation.set(0, e * 26, PI / 2);
        for (let i = 0; i < 5; i++)
          puff(
            s.position.x + rand(-1, 1),
            1.25 + rand(-0.2, 0.2),
            s.position.z + rand(-1, 1),
            0,
            rand(0.6),
            0,
            0.6,
            0.17,
            i % 2 ? PARTICLE.shade : PARTICLE.void,
            0,
          );
        if (random() < 0.4) crater(s.position.x, s.position.z, 0.9, 0.03, 0.5, SCORCH.shade);
        if (s.position.distanceTo(d.chest()) < 1.5 && e > hitN * 0.16 + 0.15 && hitN < 4) {
          hitN++;
          hit(a, d, { dmg: 22, pow: 1 });
        }
      });
      s.removeFromParent();
      a.scy.visible = true;
      yield* dash(a, strikeSpot(a, d), { look: d.pos });
      yield* strike(a, d, 'sl2', { dmg: 46, pow: 2, fin: 1, vel: [10, 6], rest: 0.3 });
    },
    function* grasp(a, d) {
      call('Hand of the Well', a);
      a.pose('cast', 500);
      sfx.sink();
      well(d.pos, 5, 2.4);
      d.pose('hit2', 300);
      yield* wait(0.3);
      const h = hands[0];
      h.show(d.pos, a.yaw);
      yield* tween(
        0.35,
        (t) => {
          h.y(-3.2 + t * 3.2);
          h.curl(0.1);
        },
        easeOut,
      );
      sfx.boom(0.5);
      shake(0.4);
      yield* tween(0.18, (t) => h.curl(0.1 + t * 0.75));
      hit(a, d, { dmg: 30, pow: 2 });
      d.pose('hang', 300);
      a.pose('up1', 300);
      yield* tween(
        0.45,
        (t) => {
          h.y(t * 2.2);
          d.pos.y = t * 2.2 + 0.9;
        },
        smooth,
      );
      d.shakeT = 0.4;
      yield* wait(0.2);
      a.pose('slam', 900);
      yield* tween(
        0.16,
        (t) => {
          h.y(2.2 - t * 3.2);
          d.pos.y = max(0, 3.1 * (1 - t));
        },
        easeIn,
      );
      h.curl(0);
      blast(d.pos.clone().setY(0.3), 'shade', 1.5);
      crater(d.pos.x, d.pos.z, 2.2, 0.36, 1.2, SCORCH.shade);
      rubble(d.pos, 46, 6, 9);
      impact(0.07, a.K.color);
      sfx.boom(1);
      hit(a, d, { dmg: 84, pow: 3, fin: 1, vel: [3, 9] });
      yield* tween(0.4, (t) => {
        h.y(-1 - t * 3);
        h.fade(t);
      });
      h.hide();
      yield* wait(0.2);
    },
    gleaning,
  ],

  // The floor takes them to the waist. The scythe goes round once, low
  *execution(a, d, last) {
    shots.grim(a, d);
    a.pose('castW', 260);
    well(d.pos, 2.6, 3);
    sfx.sink();
    yield* tween(0.7, (t) => {
      d.hov = -0.95 * smooth(t);
      d.pose('open', 200);
      burst(d.pos.clone().setY(0.1), 2, PARTICLE.void, 2, { size: 0.2, life: 0.8, grav: 2 });
      uniforms.uDark.value = t * 0.6;
    });
    hit(a, d, { dmg: 40, pow: 1, quiet: 1, mercy: 1, react: ['open'] });
    const c = d.pos.clone(),
      p = a.pos.clone().sub(c),
      g0 = atan2(p.z, p.x),
      r = p.length();
    a.pose('slW', 300);
    yield* wait(0.3);
    a.pose('sl', 1400);
    sfx.whoosh(1);
    // all the way round, dragging it
    yield* tween(0.42, (t) => {
      const g = g0 + smooth(t) * PI * 2;
      a.pos.set(c.x + cos(g) * r, 0, c.z + sin(g) * r);
      a.face(c);
      a.yaw = a.yawTo;
      if (random() < 0.6) arc(c.clone().setY(0.9), 2.2, 'shade', [-PI / 2, 0, g], 0.22);
    });
    sfx.heart(1);
    yield* wait(0.3);
    uniforms.uDark.value = 0;
    d.hov = 0;
    last({ vel: [4, 13] });
  },

  ultimates: [
    function* (a, d) {
      cine(true);
      d.pose('idle');
      a.face(d.pos);
      shots.hero(a);
      a.pose('float', 150);
      a.air = true;
      sfx.sink();
      yield* wait(0.7);
      call('The Long Night', a, 1);
      setMood('shade', 5);
      well(a.pos, 4, 1.6);
      yield* tween(0.8, (t) => {
        a.hov = -easeIn(t) * 2.3;
        uniforms.uDark.value = t;
        a.dis(t * 0.6, 'shade');
      });
      a.vis(false);
      sfx.drone();
      d.pose('block', 90);
      shots.alone(d);
      yield* tween(1.5, (t, e) => {
        for (let i = 0; i < 9; i++) {
          const g = i * 0.7 + 0.35;
          if (t * 10 > i && sin(e * 3 + i * 2) > -0.7)
            eyes(
              d.pos
                .clone()
                .add(vec3(cos(g) * (3.6 + (i % 3)), 1 + ((i * 0.77) % 1) * 2.2, sin(g) * (3.6 + (i % 3)))),
              0.13,
            );
        }
        d.yawTo += 0.03 * sin(e * 4);
      });
      well(d.pos, 5.5, 4);
      const H = hands.slice(0, 2);
      H.forEach((h, i) => {
        const g = i ? PI - 0.25 : 0.25;
        h.show(d.pos.clone().add(vec3(cos(g) * 2.9, 0, sin(g) * 2.9)), atan2(-cos(g), -sin(g)), 1.1);
      });
      sfx.boom(0.6);
      shake(0.5);
      shots.grip(d);
      yield* tween(
        0.45,
        (t) =>
          H.forEach((h) => {
            h.y(-4.5 + t * 4);
            h.curl(0.05);
          }),
        easeOut,
      );
      yield* tween(0.15, (t) => H.forEach((h) => h.curl(0.05 + t * 0.4)));
      hit(a, d, { dmg: 40, pow: 2 });
      d.air = true;
      yield* tween(
        0.5,
        (t) => {
          H.forEach((h) => h.y(-0.5 + t * 1));
          d.pos.y = 0.7 + t * 1.9;
          d.pose('hang', 300);
        },
        smooth,
      );
      const gs = [...Array(3)].map(() => new Fighter('shade', { ghost: 1 }));
      gs.forEach((g) => {
        g.air = true;
        g.vis(false);
        ghosts.push(g);
      });
      run(
        tween(
          0.45,
          (t) =>
            H.forEach((h) => {
              h.y(0.5 - t * 2.6);
              h.curl(0.45 - t * 0.3);
            }),
          smooth,
        ),
      );
      shots.flurry(d);
      const c = d.chest();
      for (let i = 0; i < 11; i++) {
        const g = gs[i % 3],
          q = i * 2.39,
          p = vec3(c.x + cos(q) * 2.7, c.y - 1.2 + rand(-0.5, 0.6), c.z + sin(q) * 2.7);
        g.pos.copy(p);
        g.vis(true).face(c);
        g.yaw = g.yawTo;
        g.pose('slW');
        g.snap();
        g.pose('sl', 3000);
        arc(c.clone(), 2.6, 'shade', [rand(-0.9, 0.9) + (PI / 2) * (i % 2), rand(6), rand(6)], 0.22);
        hit(a, d, { dmg: 9, pow: 0 });
        d.pose('hang');
        sim.stop = 0.03;
        if (i % 4 == 3) impact(0.045, a.K.color);
        well(p.clone().setY(0), 1, 0.4);
        yield* wait(0.085 - i * 0.003);
      }
      gs.forEach((g) => {
        g.shed(40, PARTICLE.void, 1.4, 0.4, 0.8);
        g.vis(false);
      });
      // one cut
      H.forEach((h) => h.fade(0.2));
      a.vis(true).dis(0);
      a.hov = 0;
      a.pos.copy(d.pos).add(vec3(-2.6, 0.4, 1.2));
      a.face(d.pos);
      a.yaw = a.yawTo;
      a.pose('slW', 300);
      sim.slowTo = 0.25;
      shots.close(a, 0.5, 3.3);
      sfx.charge(0.4);
      yield* wait(0.16);
      a.pose('sl', 2400);
      a.pos.copy(d.pos).add(vec3(3, 0.2, -1.2));
      sfx.slice();
      screen.split = 1;
      impact(0.06, '#e9d6ff');
      shots.wide(a, d);
      yield* wait(0.17);
      sim.slowTo = 1;
      setMood('home', 4);
      run(tween(0.6, (t) => (uniforms.uDark.value = 1 - t)));
      white(0.8, '#d9b0ff');
      hit(a, d, { dmg: 215, pow: 3, fin: 1, quiet: 1 });
      blast(d.chest(), 'shade', 3);
      crater(d.pos.x, d.pos.z, 3.4, 0.5, 1.6, SCORCH.shade);
      rubble(d.pos, 90, 9, 12);
      wave(d.pos, 0.95, 16);
      sfx.boom(1.4);
      run(tween(0.35, (t) => (screen.split = 1 - t)));
      d.free = true;
      d.v.set(-8, 7, 2);
      d.pose('fly');
      yield* tween(0.5, (t) => H.forEach((h) => h.fade(0.2 + t * 0.8)));
      H.forEach((h) => h.hide());
      const y = a.pos.y;
      yield* tween(0.3, (t) => (a.pos.y = y * (1 - t)));
      a.air = false;
      a.pose('idle', 150);
      gs.forEach((g) => {
        g.free_();
        ghosts.splice(ghosts.indexOf(g), 1);
      });
    },
    ownShadow,
    fourHarvests,
  ],

  reset() {
    hands.forEach((h) => h.hide());
  },
};
