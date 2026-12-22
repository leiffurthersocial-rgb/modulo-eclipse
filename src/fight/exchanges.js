import { KITS } from '../fighters/kits.js';
import { PARTICLE, burst, puff } from '../fx/particles.js';
import {
  PI,
  cos,
  easeIn,
  floor,
  hypot,
  lerp,
  max,
  noise,
  pick,
  rand,
  random,
  sin,
  vec3,
} from '../core/math.js';
import { POSE } from './poses.js';
import { SCORCH } from '../fx/elements.js';
import { beam, beams, ring, well } from '../fx/decals.js';
import { blast } from '../fx/blast.js';
import { bolt } from '../fx/lightning.js';
import { clampToArena, dash, direction, evade, hit, strike, strikeSpot } from './combat.js';
import { crater, wave } from '../world/floor.js';
import { glow } from '../fx/halos.js';
import { impact, screen, shake, white } from '../render/screen.js';
import { lamp } from '../render/lights.js';
import { offCourse } from '../world/destruction.js';
import { pillars } from '../world/ruins.js';
import { react } from './reactions.js';
import { rubble } from '../fx/debris.js';
import { run, sim, together, tween, wait, waitUntil } from '../core/sim.js';
import { sfx } from '../audio/sfx.js';
import { shot } from './projectiles.js';
import { shots } from '../camera/shots.js';
import { tmp } from '../core/scratch.js';

export const EXCHANGES = {
  *rush(a, d, q) {
    // chain of blows, finisher sends them flying
    yield* dash(a, strikeSpot(a, d), { look: d.pos });
    d.face(a.pos);
    const n = q.block ? 2 : 0,
      list = a.K.combo,
      m = floor(rand(3, 6));
    if (n) {
      d.blocking = true;
      d.pose('block', 600);
    }
    for (let i = 0; i < m; i++) {
      if (i == n && n) {
        d.blocking = false;
        impact(0.05, a.K.color);
      }
      yield* strike(a, d, list[i % list.length], { dmg: 24, pow: i % 3 == 2 ? 1 : 0, rest: 0.03 });
    }
    yield* strike(a, d, random() < 0.5 ? 'kick' : list[4], {
      dmg: 58,
      pow: 2,
      fin: 1,
      vel: [rand(8, 12), rand(4, 6)],
      rest: 0.3,
    });
  },
  *juggle(a, d) {
    // up into the sky, meet them there, spike them down
    yield* dash(a, strikeSpot(a, d), { look: d.pos });
    yield* strike(a, d, 'jab', { dmg: 18, pow: 0 });
    yield* strike(a, d, 'upper', { dmg: 34, pow: 2, rest: 0.02 });
    d.air = d.free = true;
    d.v.set(0, 14.5, 0);
    d.pose('fly', 200);
    d.tgt = POSE.hang;
    wave(d.pos, 0.3);
    rubble(d.pos, 14);
    shots.air(a, d);
    yield* wait(0.42);
    d.free = false;
    d.v.set(0, 0, 0);
    a.air = true;
    const n = 3 + ((random() * 3) | 0);
    for (let i = 0; i < n; i++) {
      const g = (i / n) * PI * 2 * 1.4 + rand(1),
        p = d.pos.clone().add(vec3(cos(g) * 1.4, rand(-0.3, 0.4), sin(g) * 1.4));
      if (a.K.heavy) {
        a.pos.copy(p);
        burst(p.clone().add(vec3(0, 0.6, 0)), 24, PARTICLE[a.c], 5, { size: 0.18 });
      } else {
        a.shed(26, PARTICLE[a.c], 1, 0.2, 0.4);
        if (a.K.boltTrail) bolt(a.chest(), p.clone().add(vec3(0, 1, 0)), { w: 0.08, life: 0.25, j: 0.1 });
        a.pos.copy(p);
      }
      a.face(d.pos);
      a.yaw = a.yawTo;
      yield* strike(a, d, pick(a.K.combo.slice(0, 4)), { dmg: 22, pow: 1, stay: 1, rest: 0.02 });
      d.pose('hang', 300);
      d.pos.y += 0.12;
    }
    a.pos
      .copy(d.pos)
      .add(vec3(0, 0.9, 0))
      .addScaledVector(direction(d.pos, a.pos), 0.9);
    a.face(d.pos);
    a.pose('slamW', 500);
    sim.slowTo = 0.3;
    screen.dof = 0.7;
    yield* wait(0.12);
    sim.slowTo = 1;
    screen.dof = 0;
    yield* strike(a, d, 'slam', { dmg: 56, pow: 3, fin: 1, stay: 1, rest: 0 });
    d.free = true;
    d.v.set(direction(a.pos, d.pos).x * 4, -27, direction(a.pos, d.pos).z * 4);
    impact(0.07, a.K.color);
    yield* waitUntil(() => !d.free, 2);
    blast(d.pos.clone().setY(0.2), a.c, 1.2);
    crater(d.pos.x, d.pos.z, 1.9, 0.32, 1, SCORCH[a.c]);
    rubble(d.pos, 40, 6, 9);
    sfx.boom(1);
    const y = a.pos.y;
    yield* tween(0.35, (t) => (a.pos.y = y * (1 - t)), easeIn);
    a.air = false;
    a.pos.y = 0;
    a.pose('idle', 200);
  },
  *volley(a, d, q) {
    // ranged pressure
    if (a.pos.distanceTo(d.pos) < 5) {
      const n = direction(d.pos, a.pos);
      yield* dash(a, clampToArena(d.pos.clone().addScaledVector(n, 6.5)), { look: d.pos });
    }
    a.face(d.pos);
    const n = a.K.projectile.volley || 6;
    for (let i = 0; i < n; i++) {
      const l = i % 2;
      a.pose(l ? 'jab' : 'cross', 1300);
      yield* wait(0.07);
      const miss = i < n - 1 && (random() < 0.45 || q.block);
      run(shot(a, d, a.at(l ? a.handL : a.handR), { miss, curve: rand(-2, 2), hit: { dmg: 20, pow: 0 } }));
      if (miss && i == 1 && !d.free) run(dash(d, evade(d, a), { look: a.pos }));
      yield* wait(0.12);
    }
    yield* wait(0.3);
    a.pose('castW', 400);
    sfx.charge(0.5);
    yield* tween(0.45, (t) => {
      const p = a.at(a.handR);
      glow(p, 1 + t * 3, a.c, 0.8);
      burst(p, 2, PARTICLE[a.c], 3, { size: 0.08, life: 0.3 });
    });
    a.pose('cast2', 1600);
    const p = a.chest().addScaledVector(a.fwd(), 0.9);
    shake(0.2);
    yield* shot(a, d, p, { s: 2.4, sp: 17, hit: { dmg: 62, pow: 2, fin: 1, vel: [9, 6] } });
    crater(d.pos.x, d.pos.z, 1.5, 0.2, 1, SCORCH[a.c]);
    rubble(d.pos, 18);
    sfx.boom(0.7);
  },
  *clash(a, d) {
    // weapon lock at the centre
    const m = clampToArena(a.pos.clone().lerp(d.pos, 0.5), 4),
      n = direction(a.pos, d.pos),
      pa = m.clone().addScaledVector(n, -0.62 - a.K.reach * 0.32),
      pd = m.clone().addScaledVector(n, 0.62 + d.K.reach * 0.32);
    shots.lock(a, d);
    a.pose('windR');
    d.pose('windR');
    yield* wait(0.25);
    yield* together(dash(a, pa, { look: pd, zig: 1 }), dash(d, pd, { look: pa, zig: 1 }));
    a.face(pd);
    d.face(pa);
    a.pose(a.K.clash || 'cross', 2400);
    d.pose(d.K.clash || 'cross', 2400);
    yield* wait(0.05);
    const c = m.clone().setY(1.35);
    impact(0.09, '#fff4e0');
    sim.stop = 0.22;
    shake(0.8);
    blast(c, a.c, 0.9);
    blast(c, d.c, 0.9);
    wave(m, 0.55, 15);
    crater(m.x, m.z, 2.4, 0.22, 0.6, SCORCH[a.c]);
    rubble(m, 40, 6, 8);
    sfx.boom(1);
    sfx.block();
    yield* tween(1.15, (t, e) => {
      const p = c.clone();
      p.x += rand(-0.05, 0.05);
      burst(p, 3, PARTICLE[a.c], 7, { size: 0.08, life: 0.4 });
      burst(p, 3, PARTICLE[d.c], 7, { size: 0.08, life: 0.4 });
      if (random() < 0.35) {
        bolt(p, p.clone().add(vec3(rand(-3, 3), rand(-1.2, 2), rand(-3, 3))), {
          w: 0.04,
          life: 0.14,
          c: random() < 0.5 ? a.c : d.c,
          hdr: 7,
        });
      }
      glow(p, 2.5 + sin(e * 40) * 0.4, random() < 0.5 ? a.c : d.c, 0.6);
      screen.trauma = max(screen.trauma, 0.28);
      const s = sin(e * 7) * 0.12;
      a.pos.copy(pa).addScaledVector(n, s);
      d.pos.copy(pd).addScaledVector(n, s);
      a.shakeT = d.shakeT = 0.05;
      if (random() < 0.06) rubble(m, 2, 2, 5, 0.15);
    });
    yield* strike(a, d, a.K.clash ? 'sl2' : 'kick', { dmg: 80, pow: 3, fin: 1, vel: [14, 5], rest: 0.3 });
  },
  *beams(a, d) {
    // two torrents meet; the join drifts until one side breaks
    const n = direction(a.pos, d.pos);
    const c = clampToArena(a.pos.clone().lerp(d.pos, 0.5), 2);
    yield* together(
      dash(a, c.clone().addScaledVector(n, -5), { look: c }),
      dash(d, c.clone().addScaledVector(n, 5), { look: c }),
    );
    a.face(d.pos);
    d.face(a.pos);
    a.pose('castW', 300);
    d.pose('castW', 300);
    shots.duel(a, d);
    sfx.charge(1);
    sim.slowTo = 0.8;
    yield* tween(0.8, (t) => {
      for (const f of [a, d]) {
        const p = f.at(f.handR);
        glow(p, 1 + t * 3.5, f.c, 0.9);
        const q = p.clone().add(vec3(rand(-1.5, 1.5), rand(-1.5, 1.5), rand(-1.5, 1.5)));
        puff(q.x, q.y, q.z, (p.x - q.x) * 4, (p.y - q.y) * 4, (p.z - q.z) * 4, 0.3, 0.1, PARTICLE[f.c], 0, 0);
      }
    });
    sim.slowTo = 1;
    a.pose('cast2', 1800);
    d.pose('cast2', 1800);
    const pa = a.chest().addScaledVector(n, 0.95),
      pd = d.chest().addScaledVector(n, -0.95);
    pa.y = pd.y = 1.4;
    const R = [beams[0], beams[1], beams[2], beams[3]];
    sfx.beam(2.4);
    wave(c, 0.4);
    let m = 0.5;
    impact(0.06, '#ffffff');
    yield* tween(2.3, (t, e) => {
      m = t < 0.72 ? 0.5 + sin(e * 3.1) * 0.13 + noise(e * 5, 1) * 0.1 - 0.05 : lerp(m, 1, (t - 0.72) * 0.35);
      const x = pa.clone().lerp(pd, m),
        k = 0.24 + 0.05 * sin(e * 50);
      beam(R[0], pa, x, k, a.c);
      beam(R[1], pd, x, k, d.c);
      beam(R[2], pa, x, k * 1.8, a.c, 0.2);
      beam(R[3], pd, x, k * 1.8, d.c, 0.2);
      glow(x, 3 + rand(1), a.c, 0.5);
      glow(x, 2.6 + rand(1), d.c, 0.5);
      glow(pa, 1.6, a.c, 0.5);
      glow(pd, 1.6, d.c, 0.5);
      if (random() < 0.5) lamp(x, random() < 0.5 ? a.c : d.c, 110, 0.12);
      burst(x, 5, PARTICLE[a.c], 8, { size: 0.12, life: 0.5 });
      burst(x, 5, PARTICLE[d.c], 8, { size: 0.12, life: 0.5 });
      if (random() < 0.3)
        bolt(x, vec3(x.x + rand(-3, 3), 0.05, x.z + rand(-3, 3)), {
          w: 0.05,
          life: 0.15,
          c: random() < 0.5 ? a.c : d.c,
        });
      if (random() < 0.25) {
        crater(x.x, x.z, 1.4, 0.04, 0.9, SCORCH[random() < 0.5 ? a.c : d.c]);
        rubble(vec3(x.x, 0, x.z), 3, 4, 7);
      }
      screen.trauma = max(screen.trauma, 0.33);
      screen.ca = max(screen.ca, 0.4);
    });
    R.forEach((o) => (o.visible = false));
    const p = d.chest();
    impact(0.1, a.K.color);
    white(0.7, a.K.color);
    blast(p, a.c, 2.2);
    crater(d.pos.x, d.pos.z, 2.7, 0.4, 1.4, SCORCH[a.c]);
    rubble(d.pos, 60, 8, 11);
    wave(d.pos, 0.7, 14);
    sfx.boom(1.2);
    react(a.c, d.c, p);
    hit(a, d, { dmg: 120, pow: 3, fin: 1, vel: [10, 9] });
    a.pose('idle', 200);
    yield* wait(0.5);
  },
  *vanish(a, d) {
    // too fast to see: shock bursts all over the arena
    shots.wide(a, d);
    const G = [a, d];
    yield* wait(0.1);
    for (const f of G) {
      f.shed(80, PARTICLE[f.c], 1.5, 0.6, 0.5);
      f.vis(false);
    }
    sfx.whoosh(1);
    let p = a.pos.clone().lerp(d.pos, 0.5).setY(1.5);
    const n = 6;
    for (let i = 0; i < n; i++) {
      const o = p.clone(),
        r = rand(PI * 2);
      p = vec3(cos(r) * rand(1.5, 5.5), rand(1.2, 5), sin(r) * rand(1.5, 4.5));
      for (const f of G) {
        const s = vec3(rand(-1, 1), rand(-0.6, 0.6), rand(-1, 1));
        if (f.K.boltTrail) bolt(o.clone().add(s), p, { w: 0.07, life: 0.25, j: 0.12 });
        else
          for (let k = 0; k < 22; k++) {
            const q = o
              .clone()
              .add(s)
              .lerp(p, k / 22);
            puff(
              q.x,
              q.y,
              q.z,
              0,
              0.3,
              0,
              rand(0.2, 0.5),
              0.16,
              f.K.smoky && k % 2 ? PARTICLE.void : PARTICLE[f.c],
              0,
            );
          }
      }
      yield* wait(0.09);
      a.vis(true);
      d.vis(true);
      const s = vec3(rand(-1, 1), 0, rand(-1, 1)).normalize().multiplyScalar(0.7);
      a.pos.copy(p).add(s).y -= 1.3;
      d.pos.copy(p).sub(s).y -= 1.3;
      a.air = d.air = true;
      a.face(d.pos);
      d.face(a.pos);
      a.yaw = a.yawTo;
      d.yaw = d.yawTo;
      const w = i % 2;
      (w ? a : d).pose(pick(['kick', 'cross', 'sl']), 3000);
      (w ? d : a).pose('block', 3000);
      a.snap();
      d.snap();
      blast(p, w ? a.c : d.c, 0.6);
      sim.stop = 0.055 + 0.01 * i;
      shake(0.3);
      sfx.hit(1.5, w ? a.c : d.c);
      ring(p, 2.6, w ? a.c : d.c, 0.35, false);
      yield* wait(0.05);
      a.vis(false);
      d.vis(false);
      yield* wait(0.07);
    }
    yield* wait(0.12);
    a.air = false;
    const m = clampToArena(vec3(rand(-3, 3), 0, rand(-1, 2)), 4);
    d.pos.copy(m).y = 2.4;
    d.vis(true);
    d.pose('hit', 2000);
    a.vis(true);
    a.pos.copy(m).add(vec3(0.8, 2.7, 0.5));
    a.air = true;
    a.face(d.pos);
    a.yaw = a.yawTo;
    yield* strike(a, d, 'slam', { dmg: 74, pow: 3, fin: 1, stay: 1, rest: 0 });
    d.free = true;
    d.v.set(-7, -15, -4);
    yield* waitUntil(() => !d.free, 2);
    blast(d.pos.clone().setY(0.2), a.c, 1);
    const y = a.pos.y;
    yield* tween(0.3, (t) => (a.pos.y = y * (1 - t)), easeIn);
    a.air = false;
    a.pos.y = 0;
  },
  *counter(a, d) {
    // d lunges, a is already behind them
    yield* dash(d, strikeSpot(d, a), { look: a.pos });
    d.pose('windR', 800);
    yield* wait(0.1);
    const n = direction(d.pos, a.pos);
    run(strike(d, a, d.K.combo[0], { miss: 1, stay: 1 }));
    sim.slowTo = 0.22;
    screen.dof = 0.8;
    a.shed(120, PARTICLE[a.c], 0.8, 0.3, 0.9);
    a.vis(false);
    yield* wait(0.06);
    const back = d.pos.clone().addScaledVector(n, -a.K.reach);
    a.pos.copy(clampToArena(back));
    a.vis(true).face(d.pos);
    a.yaw = a.yawTo;
    a.pose('slW', 900);
    if (a.K.smoky) well(a.pos, 1.4, 0.7);
    glow(a.chest(), 3, a.c, 1, 0.3);
    yield* wait(0.09);
    sim.slowTo = 1;
    screen.dof = 0;
    d.face(a.pos);
    yield* strike(a, d, a.K.bareFists ? 'cross' : 'sl', { dmg: 92, pow: 3, fin: 1, vel: [12, 6], rest: 0.3 });
  },
  *chase(a, d) {
    // hit them, outrun them, hit them again, put them through a pillar
    yield* dash(a, strikeSpot(a, d), { look: d.pos });
    yield* strike(a, d, a.K.combo[0], { dmg: 22, pow: 1 });
    shots.wide(a, d);
    yield* strike(a, d, 'kick', { dmg: 30, pow: 2, vel: [13, 5], rest: 0.02 });
    yield* wait(0.13);
    for (let i = 0; i < 2; i++) {
      const n = vec3(d.v.x, 0, d.v.z).normalize();
      if (!isFinite(n.x) || n.lengthSq() < 0.5) n.copy(direction(a.pos, d.pos));
      d.free = false;
      d.air = true;
      const p = d.pos.clone().addScaledVector(n, 1.4);
      a.shed(40, PARTICLE[a.c], 1, 0.2, 0.45);
      for (let k = 0; k < 16; k++) {
        tmp.copy(a.pos).lerp(p, k / 16);
        puff(tmp.x, tmp.y + 1.1, tmp.z, 0, 0.2, 0, 0.35, 0.13, PARTICLE[a.c], 0);
      }
      if (a.K.boltTrail) bolt(a.chest(), p.clone().add(vec3(0, 1, 0)), { w: 0.08, life: 0.25, j: 0.1 });
      a.pos.copy(p);
      a.air = true;
      a.face(d.pos);
      a.yaw = a.yawTo;
      a.hov = 0;
      yield* strike(a, d, i ? 'kick' : a.K.combo[2], {
        dmg: i ? 64 : 30,
        pow: i ? 3 : 2,
        stay: 1,
        rest: 0,
        fin: i,
        vel: i ? [17, 5] : [13, 6],
      });
      if (i && hypot(d.pos.x, d.pos.z) < 11) {
        const t = pillars.filter((q) => q.up).sort((x, y) => offCourse(d, x) - offCourse(d, y))[0];
        if (t) {
          const m = direction(d.pos, t);
          d.v.set(m.x * 19, 5.5, m.z * 19);
        }
      }
      yield* wait(i ? 0.05 : 0.16);
    }
    const y = a.pos.y;
    yield* tween(0.22, (t) => (a.pos.y = y * (1 - t)), easeIn);
    a.air = false;
    a.pos.y = 0;
    a.pose('idle', 200);
    yield* wait(0.35);
  },
  *special(a, d) {
    yield* pick(KITS[a.c].specials)(a, d);
  },
};
