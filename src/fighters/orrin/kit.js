import { hourOfSand } from './glass.js';
import * as THREE from 'three';
import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import { PI, atan2, cos, floor, max, min, rand, random, sin, vec3 } from '../../core/math.js';
import { tmp } from '../../core/scratch.js';
import { run, sim, tween, wait } from '../../core/sim.js';
import { clampToArena, dash, direction, hit, slip } from '../../fight/combat.js';
import { orbGeo, projectileMaterial, props, thing } from '../../fight/projectiles.js';
import { hold, onceMore, sweepGeo, sweepMat, twelfthHour } from './clock.js';
import { afterimage } from '../../fx/afterimage.js';
import { rubble } from '../../fx/debris.js';
import { arc, ring } from '../../fx/decals.js';
import { SCORCH } from '../../fx/elements.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { spike } from '../../fx/spikes.js';
import { scene } from '../../render/renderer.js';
import { impact, screen } from '../../render/screen.js';
import { mesh } from '../../render/voxels.js';
import { call } from '../../ui/hud.js';
import { crater } from '../../world/floor.js';
import { build } from './body.js';

export const kit = {
  reset: () => (sweepMat.u.uDis.value = 0),

  build,
  aura(f, e) {
    // once a second something about him clicks forward
    const s = floor(sim.time);
    if (f.lastTick !== s) {
      f.lastTick = s;
      if (f.dr && !f.sway) f.dr.rotation.z -= PI / 6;
      glow(f.at(f.b.tor), 1.8, 'time', 0.35, 0.2);
    }
    if (random() < 0.22 * e) {
      const g = rand(PI * 2);
      f.at(f.b.tor, tmp);
      puff(
        tmp.x + cos(g) * 0.9,
        tmp.y + rand(-0.6, 1),
        tmp.z + sin(g) * 0.9,
        0,
        0.2,
        0,
        rand(0.8, 1.6),
        rand(0.03, 0.06),
        PARTICLE.time,
        0,
      );
    }
  },

  impact(p, s) {
    burst(p, floor(26 * s), PARTICLE.time, 7 * s + 3, { size: 0.08, life: 0.7 });
    if (s >= 0.8) {
      ring(p, 2.2 * s, 'time', 0.45, p.y < 1);
      if (p.y < 1.6)
        for (let i = 0; i < 6; i++)
          spike('brass', vec3(p.x + cos(i * 1.05) * s, 0, p.z + sin(i * 1.05) * s), 0.7 * s, {
            a: i * 1.05,
            tilt: 0.5,
            life: 1,
          });
    }
  },

  sounds: {
    hit: () => sfx.tick(0.7),
    shot: () => sfx.tick(1.3),
  },

  *dash(a, from, to) {
    // he was always going to be there
    sfx.tick(1.1);
    const n = min(6, max(2, floor(from.distanceTo(to) / 1.3)));
    a.pose('dash', 2000).snap();
    for (let i = 0; i < n; i++) {
      a.pos.lerpVectors(from, to, i / n);
      a.update(0);
      afterimage(a, 0.16 + 0.26 * (i / n));
      a.vis(false);
      yield* wait(0.028);
      a.vis(true);
    }
    a.pos.copy(to);
    a.pose('idle', 700);
    ring(to, 1.6, 'time', 0.35);
    sfx.tick(1.5);
  },

  *enter(f) {
    // twelve pictures of him, then him
    f.vis(true).pose('win').snap();
    f.vis(false);
    const p = f.pos.clone();
    for (let i = 0; i < 9; i++) {
      const g = (i / 9) * PI * 2;
      f.vis(true);
      f.pos.set(p.x + cos(g) * 1.6, 0, p.z + sin(g) * 1.6);
      f.update(0);
      afterimage(f, 0.6);
      f.vis(false);
      sfx.tick(0.8 + i * 0.06);
      yield* wait(0.075);
    }
    f.pos.copy(p);
    f.vis(true);
    f.dis(0.7, 'time');
    sfx.chime(620);
    ring(p, 4, 'time', 0.6);
    yield* tween(0.3, (t) => f.dis(0.7 * (1 - t)));
    f.dis(0);
    yield* wait(0.25);
    f.pose('idle', 90);
  },

  specials: [
    function* secondHand(a, d) {
      call('Sweep of the Second Hand', a);
      if (a.pos.distanceTo(d.pos) > 4.6)
        yield* dash(a, clampToArena(d.pos.clone().addScaledVector(direction(d.pos, a.pos), 4)), {
          look: d.pos,
        });
      a.pose('slam', 900);
      const o = thing(sweepGeo, sweepMat);
      o.rotation.order = 'YXZ';
      sfx.tick(0.6);
      sfx.charge(0.3);
      shots.sky(a, d);
      const g = atan2(d.pos.x - a.pos.x, d.pos.z - a.pos.z) - PI * 0.9;
      let q = 0,
        k = 0,
        w = 0;
      const swing = (dt) => {
        o.position.set(a.pos.x, 0.45, a.pos.z);
        o.rotation.set(PI / 2, g + q, 0);
        // he turns with it, blade out
        a.yawTo = g + q;
        if (a.poseName != 'cast') a.pose('cast', 300);
        const X = sin(g + q),
          Z = cos(g + q);
        for (let i = 0; i < 5; i++) {
          const r = rand(1, 6.3);
          puff(a.pos.x + X * r, 0.4, a.pos.z + Z * r, Z * 4, rand(1), -X * 4, 0.4, 0.13, PARTICLE.time, 0);
        }
        if (floor(q * 6) != w) {
          w = floor(q * 6);
          crater(a.pos.x + X * 5.6, a.pos.z + Z * 5.6, 0.6, 0.08, 1, SCORCH.time);
          sfx.tick(1.2);
        }
        return dt;
      };
      // twice round: the first is jumped, the second is ducked, the third is not
      while (k < 3) {
        q += swing(yield) * (7.5 + k * 2.4);
        if (k < 2 && q > PI * (0.62 + k * 2)) {
          k++;
          if (k == 1) {
            run(
              (function* () {
                d.pose('tuck', 900);
                d.air = true;
                yield* tween(0.42, (t) => (d.pos.y = sin(t * PI) * 1.7));
                d.pos.y = 0;
                d.air = false;
                d.pose('crouch', 500);
              })(),
            );
            afterimage(d, 0.35);
          } else hit(a, d, { dmg: 26, pow: 1 });
        }
        if (q > PI * 4.9) k = 3;
      }
      o.removeFromParent();
      d.pos.y = 0;
      sfx.chime(500);
      impact(0.06, a.K.color);
      rubble(d.pos, 24, 7, 7);
      hit(a, d, { dmg: 88, pow: 3, fin: 1, vel: [12, 8] });
      yield* wait(0.45);
    },
    function* borrowedMinute(a, d) {
      call('A Borrowed Minute', a);
      a.pose('up1', 700);
      sfx.tick(0.6);
      yield* wait(0.28);
      burst(d.chest(), 60, PARTICLE.time, 5, { size: 0.09, life: 2 });
      rubble(d.pos, 20, 4, 7);
      yield* wait(0.1);
      hold(d);
      sim.world = 0.06;
      shots.bullet(a, d);
      sfx.gong();
      const L = [];
      // nothing lands yet
      for (let i = 0; i < 5; i++) {
        const g = i * 2.5,
          p = clampToArena(d.pos.clone().add(vec3(cos(g) * 1.9, 0, sin(g) * 1.9)), 11);
        afterimage(a, 0.5);
        a.pos.copy(p);
        a.face(d.pos);
        a.yaw = a.yawTo;
        screen.sat = 0.35;
        a.pose(i % 2 ? 'sl2W' : 'slW').snap();
        a.pose(i % 2 ? 'sl2' : 'sl', 1400);
        sfx.tick(1 + i * 0.1);
        L.push(d.chest().add(vec3(rand(-0.2, 0.2), rand(-0.5, 0.5), rand(-0.2, 0.2))));
        yield* tween(0.17, () => L.forEach((q) => glow(q, 0.9, 'time', 0.9)));
      }
      a.pos.copy(clampToArena(d.pos.clone().addScaledVector(direction(d.pos, a.pos), 2.6), 11));
      a.pose('win', 300);
      yield* tween(0.3, () => L.forEach((q) => glow(q, 1.1, 'time', 1)));
      // now it all does
      sim.world = 1;
      screen.sat = 1;
      d.rp = null;
      for (const q of L) {
        hit(a, d, { dmg: 9, pow: 0, at: q });
        arc(q, 2, 'time', [rand(6), rand(6), rand(6)], 0.3);
      }
      yield* wait(0.05);
      impact(0.06, a.K.color);
      hit(a, d, { dmg: 74, pow: 3, fin: 1, vel: [12, 7] });
      yield* wait(0.45);
    },
    function* pendulum(a, d) {
      call('Pendulum', a);
      a.pose('up', 400);
      const o = new THREE.Group(),
        rod = mesh(sweepGeo, sweepMat),
        bob = mesh(orbGeo, projectileMaterial.time),
        c = clampToArena(d.pos.clone(), 7),
        n = direction(a.pos, c),
        yaw = atan2(n.x, n.z);
      rod.rotation.z = PI;
      bob.position.y = -6.6;
      bob.scale.setScalar(2.4);
      o.add(rod, bob);
      o.rotation.order = 'YXZ';
      scene.add(o);
      props.push(o);
      o.position.set(c.x, 7.8, c.z);
      d.pose('guard', 400);
      shots.wide(a, d);
      sfx.whoosh(0.6);
      let done = 0;
      // swings through the foe three times, wider each time
      yield* tween(2.2, (t) => {
        const w = 0.9 + t * 0.35,
          s = -cos(t * PI * 3) * w,
          x = sin(s) * 6.6;
        o.rotation.set(-s, yaw, 0);
        const q = vec3(c.x + n.x * x, 7.8 - cos(s) * 6.6, c.z + n.z * x);
        glow(q, 2.6, 'time', 0.6);
        for (let i = 0; i < 4; i++)
          puff(
            q.x + rand(-0.4, 0.4),
            q.y + rand(-0.4, 0.4),
            q.z + rand(-0.4, 0.4),
            0,
            0,
            0,
            0.45,
            0.16,
            PARTICLE.time,
            0,
          );
        // he has the other end of it
        const beat = cos(t * PI * 3) > 0 ? 'castW' : 'cast2';
        if (a.poseName != beat) a.pose(beat, 90);
        const i = floor(t * 3 + 0.5) - 1;
        if (i >= done && done < 2) {
          done++;
          sfx.tick(0.7);
          if (done == 1) slip(d, a, 2);
          else hit(a, d, { dmg: 34, pow: 2 });
        }
        if (t < 0.8 || done > 2) return;
        // the last pass is the one that counts
        if (done == 2 && t > 0.82) {
          done = 3;
          impact(0.06, a.K.color);
          sfx.gong();
          hit(a, d, { dmg: 82, pow: 3, fin: 1, vel: [13, 7] });
        }
      });
      o.removeFromParent();
      burst(o.position.clone().setY(4), 60, PARTICLE.time, 6, { size: 0.12, life: 0.8, r: 1.5 });
      yield* wait(0.35);
    },
  ],

  // Six blows in no time at all. Then the time for them
  *execution(a, d, last) {
    shots.grim(a, d);
    a.pose('seal', 400);
    sfx.gong();
    ring(d.pos, 5, 'time', 0.6);
    hit(a, d, { dmg: 40, pow: 1, quiet: 1, mercy: 1, react: ['open'] });
    yield* wait(0.12);
    hold(d);
    const c = d.pos.clone(),
      p = a.pos.clone().sub(c),
      g0 = atan2(p.z, p.x),
      r = p.length(),
      cuts = [];
    yield* tween(0.2, (t) => (screen.sat = 1 - t));
    for (let i = 0; i < 6; i++) {
      const g = g0 + i * 1.047;
      afterimage(a, 0.7);
      a.pos.set(c.x + cos(g) * r, 0, c.z + sin(g) * r);
      a.face(c);
      a.yaw = a.yawTo;
      a.pose(['sl', 'cross', 'sl2'][i % 3], 3600);
      sfx.tick(1);
      cuts.push([rand(-1, 1), rand(6), rand(6)]);
      yield* wait(0.12);
    }
    a.pos.set(c.x + cos(g0) * r, 0, c.z + sin(g0) * r);
    a.face(c.clone().addScaledVector(p, 4));
    a.pose('idle', 160);
    yield* wait(0.45);
    sfx.tick(1);
    screen.sat = 1;
    d.rp = null;
    for (const q of cuts) {
      arc(d.chest(), 2.4, 'time', q, 0.3);
      d.pose(random() < 0.5 ? 'hit' : 'gut', 2600);
      burst(d.chest(), 18, PARTICLE.time, 8, { size: 0.12, life: 0.6 });
      sfx.slice();
      yield* wait(0.03);
    }
    last({ vel: [9, 9] });
  },

  ultimates: [twelfthHour, onceMore, hourOfSand],
};
