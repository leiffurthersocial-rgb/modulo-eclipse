import { worlds } from './worlds.js';
import { COMBOS } from './combos.js';
import { encounter } from './encounters.js';
import { encounterOf } from './meetings.js';
import { SIGNATURES } from './signatures.js';
import { terrain } from './terrain.js';
import { recall, wreck } from './events.js';
import { execute, reverse } from './executions.js';
import { deal } from './deck.js';
import { descend, launch } from './finale.js';
import { afterimage } from '../fx/afterimage.js';
import { dropWard, raiseWard, strikeWard } from '../fx/ward.js';
import { setMood } from '../render/mood.js';
import { uniforms } from '../render/uniforms.js';
import { call, cine, tag } from '../ui/hud.js';
import { KITS } from '../fighters/kits.js';
import { PARTICLE, burst, puff } from '../fx/particles.js';
import {
  PI,
  atan2,
  cos,
  easeIn,
  easeOut,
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
import { clampToArena, dash, direction, hit, parried, slip, strike, strikeSpot } from './combat.js';
import { crater, wave } from '../world/floor.js';
import { glow } from '../fx/halos.js';
import { impact, screen, shake, white } from '../render/screen.js';
import { lamp } from '../render/lights.js';
import { offCourse } from '../world/destruction.js';
import { pillars } from '../world/arenas.js';
import { react } from './reactions.js';
import { rubble } from '../fx/debris.js';
import { run, sim, together, tween, wait, waitUntil } from '../core/sim.js';
import { sfx } from '../audio/sfx.js';
import { shot } from './projectiles.js';
import { shots } from '../camera/shots.js';
import { tmp } from '../core/scratch.js';

// Now and then the one who was winning is not
const turned = (d) => d.hp > 0 && random() < 0.2;

export const EXCHANGES = {
  worlds,
  ...COMBOS,
  ...SIGNATURES,

  /** What only these two powers can do to each other. The rest simply lock blades. */
  *encounter(a, d) {
    yield* (encounterOf(a.c, d.c) ? encounter : EXCHANGES.clash)(a, d);
  },
  terrain,
  recall,
  wreck,
  execute,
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
        parried(a, d, 1);
        tag(a, 'Guard break');
        d.pose('open', 1200);
      } else if (!n && i && random() < 0.28) {
        run(strike(a, d, list[i % list.length], { miss: 1 }));
        yield* wait(0.05);
        slip(d, a, i);
        yield* wait(0.1);
        continue;
      }
      yield* strike(a, d, list[i % list.length], { dmg: 24, pow: i % 3 == 2 ? 1 : 0, rest: 0.03 });
    }
    if (!n && turned(d)) return yield* reverse(d, a);
    yield* strike(a, d, random() < 0.5 ? 'kick' : list[4], {
      dmg: 58,
      pow: 2,
      fin: 1,
      vel: [rand(8, 12), rand(4, 6)],
      rest: 0.3,
    });
  },
  *juggle(a, d, { up } = {}) {
    // up into the sky, meet them there, spike them down
    if (!up) {
      yield* dash(a, strikeSpot(a, d), { look: d.pos });
      yield* strike(a, d, 'jab', { dmg: 18, pow: 0 });
      yield* strike(a, d, 'upper', { dmg: 34, pow: 2, rest: 0.02 });
    }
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
      const miss = i < n - 1 && (random() < 0.2 || q.block);
      run(
        shot(a, d, a.at(l ? a.handL : a.handR), {
          miss,
          curve: rand(-2, 2),
          dodge: 0.5,
          hit: { dmg: 20, pow: 0 },
        }),
      );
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
    // The big one can be avoided too, by whoever has the nerve
    if (yield* shot(a, d, p, { s: 2.4, sp: 17, dodge: 0.45, hit: { dmg: 62, pow: 2, fin: 1, vel: [9, 6] } }))
      return;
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
    if (random() < 0.5) react(a.c, d.c, c);
    if (turned(d)) yield* reverse(d, a);
    else
      yield* strike(a, d, a.K.clash ? 'sl2' : 'kick', { dmg: 80, pow: 3, fin: 1, vel: [14, 5], rest: 0.3 });
    // A reaction may still be holding the world still
    while (sim.world < 1) yield;
  },
  *beams(a, d, q) {
    // two torrents meet; the join drifts until one side breaks
    const over = q?.over ? 1 : 0;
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
    if (over) {
      cine(true);
      call('Eclipse Break', null);
      setMood(a.c, 2);
    }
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
    yield* tween(2.3 + over * 0.9, (t, e) => {
      uniforms.uVor.value = over * t;
      // Whoever is losing it is pushed back and has to hold on with their whole body
      for (const [f, s, v] of [
        [a, 1 - m, -1],
        [d, m, 1],
      ]) {
        const hard = s > 0.53;
        if (hard != (f.poseName == 'brace')) f.pose(hard ? 'brace' : 'cast2', 160);
        f.shakeT = 0.05;
        if (!hard) continue;
        f.pos.addScaledVector(n, v * (s - 0.5) * 2.4 * sim.dt);
        if (random() < 0.6)
          puff(f.pos.x, 0.1, f.pos.z, rand(-1, 1), rand(1, 2), rand(-1, 1), 0.6, 0.2, PARTICLE.dust, -2);
      }
      m = t < 0.72 ? 0.5 + sin(e * 3.1) * 0.13 + noise(e * 5, 1) * 0.1 - 0.05 : lerp(m, 1, (t - 0.72) * 0.35);
      const x = pa.clone().lerp(pd, m),
        k = (0.24 + 0.05 * sin(e * 50)) * (1 + over * (0.6 + t));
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
    blast(p, a.c, 2.2 + over);
    uniforms.uVor.value = 0;
    crater(d.pos.x, d.pos.z, 2.7, 0.4, 1.4, SCORCH[a.c]);
    rubble(d.pos, 60, 8, 11);
    wave(d.pos, 0.7, 14);
    sfx.boom(1.2);
    react(a.c, d.c, p);
    hit(a, d, { dmg: over ? 280 : 120, pow: 3, fin: 1, vel: [10, 9] });
    a.pose('idle', 200);
    yield* wait(0.5);
    while (sim.world < 1) yield;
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
  *chase(a, d, { up } = {}) {
    // hit them, outrun them, hit them again, put them through a pillar
    if (!up) {
      yield* dash(a, strikeSpot(a, d), { look: d.pos });
      yield* strike(a, d, a.K.combo[0], { dmg: 22, pow: 1 });
    }
    shots.wide(a, d);
    if (!up) yield* strike(a, d, 'kick', { dmg: 30, pow: 2, vel: [13, 5], rest: 0.02 });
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
  *parry(a, d) {
    // d presses, a turns every blow aside, then opens them up
    yield* dash(d, strikeSpot(d, a), { look: a.pos });
    a.face(d.pos);
    a.pose('guard', 500);
    const n = 2 + floor(rand(3));
    for (let i = 0; i < n; i++) {
      yield* strike(d, a, d.K.combo[i % 5], { miss: 1 });
      a.pose(i % 2 ? 'parryL' : 'parryR', 2800);
      parried(a, d, i == n - 1 ? 1 : 0);
      yield* wait(0.07);
    }
    tag(a, 'Parry');
    d.pose('open', 900);
    impact(0.05, a.K.color);
    shots.bullet(a, d);
    sim.slowTo = 0.18;
    yield* wait(0.13);
    sim.slowTo = 1;
    yield* strike(a, d, a.K.combo[0], { dmg: 26, pow: 1 });
    yield* strike(a, d, a.K.combo[2], { dmg: 26, pow: 1 });
    yield* strike(a, d, a.K.combo[4], { dmg: 72, pow: 3, fin: 1, vel: [rand(10, 14), 6], rest: 0.3 });
  },
  *weave(a, d) {
    // nothing lands; one answer does
    yield* dash(d, strikeSpot(d, a), { look: a.pos });
    a.face(d.pos);
    for (let i = 0; i < 5; i++) {
      if (i == 4) {
        shots.bullet(a, d);
        sim.slowTo = 0.25;
      }
      run(strike(d, a, d.K.combo[i % 5], { miss: 1 }));
      yield* wait(0.07 / d.K.speed);
      slip(a, d, i);
      yield* wait(i == 4 ? 0.12 : 0.13);
    }
    const n = direction(d.pos, a.pos);
    afterimage(a, 0.5);
    a.pos.copy(clampToArena(d.pos.clone().addScaledVector(n, -a.K.reach)));
    a.face(d.pos);
    a.yaw = a.yawTo;
    a.pose('upW', 1200);
    tag(a, 'Untouched');
    yield* wait(0.05);
    sim.slowTo = 1;
    d.face(a.pos);
    yield* strike(a, d, 'upper', { dmg: 44, pow: 2, rest: 0.08 });
    yield* strike(a, d, 'kick', { dmg: 70, pow: 3, fin: 1, vel: [13, 6], rest: 0.3 });
  },
  *deflect(a, d) {
    // d fires, a bats it all away and sends the big one home
    if (a.pos.distanceTo(d.pos) < 6.5)
      yield* dash(d, clampToArena(a.pos.clone().addScaledVector(direction(a.pos, d.pos), 7.5)), {
        look: a.pos,
      });
    d.face(a.pos);
    a.face(d.pos);
    a.pose('guard', 500);
    const back = (p, i, big) => {
      a.pose(big ? 'sl' : i % 2 ? 'parryL' : 'parryR', 2800);
      parried(a, d, big);
      const o = big
        ? { s: 2.2, sp: 36, hit: { dmg: 104, pow: 3, fin: 1, vel: [11, 7] } }
        : { miss: random() < 0.6, curve: rand(-3, 3), hit: { dmg: 14, pow: 0 } };
      return shot(a, d, p.clone(), { skin: d, ...o });
    };
    const front = () => a.chest().addScaledVector(direction(a.pos, d.pos), 0.7);
    for (let i = 0; i < 5; i++) {
      d.pose(i % 2 ? 'jab' : 'cross', 1300);
      yield* wait(0.07);
      run(shot(d, a, d.at(i % 2 ? d.handL : d.handR), { to: front(), then: (p) => run(back(p, i, 0)) }));
      yield* wait(0.14);
    }
    d.pose('castW', 400);
    sfx.charge(0.5);
    yield* tween(0.5, (t) => glow(d.at(d.handR), 1 + t * 3, d.c, 0.8));
    d.pose('cast2', 1600);
    a.pose('slW', 300);
    shots.lock(a, d);
    let at = null;
    yield* shot(d, a, d.chest().addScaledVector(d.fwd(), 0.9), {
      s: 2.2,
      sp: 15,
      to: front(),
      then: (p) => (at = p.clone()),
    });
    tag(a, 'Returned');
    sim.slowTo = 0.4;
    const home = back(at, 0, 1);
    yield* wait(0.02);
    sim.slowTo = 1;
    yield* home;
    crater(d.pos.x, d.pos.z, 1.5, 0.2, 1, SCORCH[d.c]);
    sfx.boom(0.8);
    yield* wait(0.2);
  },
  *ward(a, d) {
    // a full blast against a full shield, and the shield gives it back
    const n = direction(d.pos, a.pos),
      c = clampToArena(a.pos.clone().lerp(d.pos, 0.5), 2);
    yield* together(
      dash(a, c.clone().addScaledVector(n, 4.4), { look: c }),
      dash(d, c.clone().addScaledVector(n, -4.4), { look: c }),
    );
    a.face(d.pos);
    d.face(a.pos);
    shots.duel(d, a);
    d.pose('castW', 300);
    a.pose('brace', 300);
    sfx.charge(0.8);
    const w = raiseWard(a, 1.7);
    yield* tween(0.7, (t) => glow(d.at(d.handR), 1 + t * 3.5, d.c, 0.9));
    d.pose('cast2', 1800);
    const from = d.chest().addScaledVector(n, 0.95);
    impact(0.05, d.K.color);
    sfx.beam(1.6);
    const p0 = a.pos.clone();
    let next = 0;
    yield* tween(1.6, (t, e) => {
      a.pos.copy(p0).addScaledVector(n, t * 1.3);
      const at = a.chest().addScaledVector(n, -1.6),
        k = 0.26 + 0.05 * sin(e * 50);
      beam(beams[0], from, at, k, d.c);
      beam(beams[1], from, at, k * 1.8, d.c, 0.2);
      glow(at, 3 + rand(1), d.c, 0.6);
      glow(from, 1.6, d.c, 0.5);
      burst(at, 7, PARTICLE[d.c], 9, { size: 0.12, life: 0.45 });
      if (e > next) {
        next = e + 0.11;
        strikeWard(w, vec3(-n.x + rand(-0.3, 0.3), rand(-0.3, 0.3), -n.z + rand(-0.3, 0.3)), t * 0.8);
        crater(a.pos.x, a.pos.z, 0.9, 0.04, 0.8, SCORCH[a.c]);
        rubble(a.pos, 2, 3, 5, 0.16);
        sfx.block();
      }
      screen.trauma = max(screen.trauma, 0.3);
      if (random() < 0.4) lamp(at, d.c, 100, 0.12);
    });
    beams[0].visible = beams[1].visible = false;
    d.pose('winded', 200);
    tag(a, 'Held');
    // everything it took in goes back out
    sim.slowTo = 0.3;
    a.pose('up', 500);
    for (let i = 0; i < 40; i++) a.shed(1, PARTICLE[a.c], 1, 0.5, 0.6);
    yield* wait(0.14);
    sim.slowTo = 1;
    dropWard(w, 0.12);
    const o = a.chest(),
      L = a.pos.distanceTo(d.pos);
    impact(0.07, a.K.color);
    blast(o, a.c, 1.3);
    ring(a.pos, L + 2, a.c, 0.5);
    wave(a.pos, 0.6, 20);
    sfx.boom(1.1);
    shots.wide(a, d);
    yield* tween(L / 26, (t) => {
      for (let i = 0; i < 18; i++) {
        const g = rand(PI * 2),
          r = t * L;
        puff(
          a.pos.x + cos(g) * r,
          rand(1.6),
          a.pos.z + sin(g) * r,
          cos(g) * 7,
          rand(3),
          sin(g) * 7,
          0.5,
          0.17,
          PARTICLE[a.c],
          0,
        );
      }
    });
    react(a.c, d.c, d.chest());
    hit(a, d, { dmg: 118, pow: 3, fin: 1, vel: [11, 8] });
    yield* wait(0.45);
    while (sim.world < 1) yield;
  },
  *grapple(a, d) {
    // hands on: over the shoulder, round and round, or up and straight down
    yield* dash(a, strikeSpot(a, d, 1.1), { look: d.pos });
    a.pose('grab', 1500);
    d.face(a.pos);
    d.pose('hang', 500);
    sfx.thud(0.6);
    hit(a, d, { dmg: 16, pow: 0, react: ['hang'] });
    yield* wait(0.12);
    d.air = true;
    const kind = floor(random() * 3),
      f = direction(a.pos, d.pos),
      c = a.pos.clone();
    if (kind == 0) {
      shots.lock(a, d);
      for (let i = 0; i < 3; i++) {
        const s = i % 2 ? -1 : 1;
        a.pose('slamW', 700);
        d.pose('fly', 500);
        yield* tween(0.24 - i * 0.03, (t) => {
          const g = PI * t;
          d.pos.set(c.x + f.x * cos(g) * 1.5 * s, sin(g) * 2.5, c.z + f.z * cos(g) * 1.5 * s);
          if (t > 0.5) a.pose('slam', 1800);
        });
        a.face(d.pos);
        const p = d.pos.clone().setY(0.2);
        blast(p, a.c, 0.6);
        crater(p.x, p.z, 1.2 + i * 0.3, 0.2, 0.7, SCORCH[a.c]);
        rubble(p, 14 + i * 10, 4, 7);
        sfx.boom(0.6 + i * 0.2);
        shake(0.3);
        if (i < 2) hit(a, d, { dmg: 24, pow: 1, react: ['fly'] });
        else hit(a, d, { dmg: 58, pow: 3, fin: 1, vel: [4, 10] });
        yield* wait(0.05);
      }
    } else if (kind == 1) {
      shots.wide(a, d);
      const g0 = atan2(f.z, f.x);
      sfx.whoosh(1);
      yield* tween(0.95, (t) => {
        const g = g0 + t * t * 15;
        d.pos.set(c.x + cos(g) * 1.7, 0.7 + t * 0.5, c.z + sin(g) * 1.7);
        d.pose('fly', 400);
        a.face(d.pos);
        a.yaw = a.yawTo;
        d.face(a.pos);
        d.yaw = d.yawTo;
        puff(d.pos.x, 0.1, d.pos.z, 0, 1.5, 0, 0.7, 0.25, PARTICLE.dust, -1);
        puff(d.pos.x, d.pos.y + 0.8, d.pos.z, 0, 0, 0, 0.4, 0.16, PARTICLE[a.c], 0);
      });
      a.pose('cast2', 1500);
      hit(a, d, { dmg: 84, pow: 3, fin: 1, vel: [16, 5] });
      const t = pillars.filter((q) => q.up).sort((x, y) => offCourse(d, x) - offCourse(d, y))[0];
      if (t) {
        const m = direction(d.pos, t);
        d.v.set(m.x * 19, 5.5, m.z * 19);
      }
    } else {
      shots.air(a, d);
      a.air = true;
      a.pose('grab', 900);
      wave(c, 0.35);
      rubble(c, 16);
      burst(c.clone().setY(0.2), 40, PARTICLE[a.c], 6, { size: 0.15 });
      sfx.whoosh(1);
      const at = (y, g) => {
        a.pos.set(c.x, y, c.z);
        d.pos.set(c.x + sin(a.yaw) * 0.7, y + 0.15, c.z + cos(a.yaw) * 0.7);
        a.spin = g;
      };
      yield* tween(0.5, (t) => at(6.2 * t, 0), easeOut);
      a.pose('tuck', 500);
      d.pose('fly', 700);
      yield* tween(
        0.42,
        (t) => {
          at(6.2 * (1 - t), t * 12);
          for (let i = 0; i < 5; i++)
            puff(
              c.x + rand(-0.6, 0.6),
              a.pos.y + rand(2),
              c.z + rand(-0.6, 0.6),
              0,
              4,
              0,
              0.5,
              0.16,
              PARTICLE[a.c],
              0,
            );
        },
        easeIn,
      );
      a.spin = 0;
      impact(0.06, a.K.color);
      blast(c.clone().setY(0.2), a.c, 1.5);
      crater(c.x, c.z, 2.4, 0.4, 1, SCORCH[a.c]);
      rubble(c, 50, 7, 10);
      sfx.boom(1.1);
      a.pos.y = 0;
      hit(a, d, { dmg: 92, pow: 3, fin: 1, vel: [5, 9] });
    }
    a.air = false;
    a.pos.y = 0;
    a.pose('idle', 200);
    yield* wait(0.35);
  },
  *barrage(a, d) {
    // faster than the eye, then one that is not
    yield* dash(a, strikeSpot(a, d, 1.35), { look: d.pos });
    d.face(a.pos);
    shots.lock(a, d);
    const N = 16,
      list = a.K.bareFists ? ['jab', 'cross'] : ['sl', 'sl2'];
    for (let i = 0; i < N; i++) {
      a.pose(list[i % 2], 5200);
      if (i % 4 == 0) afterimage(a, 0.22);
      yield* wait(0.052 - i * 0.0012);
      hit(a, d, {
        dmg: 6,
        pow: 0,
        quiet: i % 2,
        stop: 0.02,
        at: d.chest().add(vec3(rand(-0.3, 0.3), rand(-0.6, 0.6), rand(-0.3, 0.3))),
      });
      d.pos.addScaledVector(direction(a.pos, d.pos), -0.1);
      a.pos.addScaledVector(direction(a.pos, d.pos), 0.03);
      if (i % 3 == 0) sfx.swing(a.c);
    }
    d.pose('winded', 500);
    a.pose('windR', 300);
    sim.slowTo = 0.3;
    screen.dof = 0.6;
    yield* wait(0.12);
    sim.slowTo = 1;
    screen.dof = 0;
    if (turned(d)) return yield* reverse(d, a);
    yield* strike(a, d, a.K.combo[4], { dmg: 62, pow: 3, fin: 1, vel: [15, 5], rest: 0.35 });
  },
  *cross(a, d) {
    // both leap, pass, turn and leap again
    let pa = a.pos.clone(),
      pd = d.pos.clone();
    shots.wide(a, d);
    for (let i = 0; i < 3; i++) {
      a.face(pd);
      d.face(pa);
      a.pose('duck', 700);
      d.pose('duck', 700);
      yield* wait(0.13);
      const h = 2.2 + i * 1.1,
        last = i == 2,
        qa = clampToArena(pd.clone().add(vec3(rand(-1, 1), 0, rand(-1, 1)))),
        qd = clampToArena(pa.clone().add(vec3(rand(-1, 1), 0, rand(-1, 1))));
      a.air = d.air = true;
      a.pose('slW', 500);
      d.pose('slW', 500);
      wave(pa, 0.2);
      wave(pd, 0.2);
      sfx.whoosh(0.8);
      let met = false;
      yield* tween(last ? 0.24 : 0.46, (t) => {
        const u = last ? t * 0.5 : t;
        a.pos.lerpVectors(pa, qa, u).y = sin(u * PI) * h;
        d.pos.lerpVectors(pd, qd, u).y = sin(u * PI) * h;
        for (const f of [a, d])
          puff(f.pos.x, f.pos.y + 1, f.pos.z, rand(-1, 1), 0, rand(-1, 1), 0.45, 0.16, PARTICLE[f.c], 0);
        if (u > 0.42 && !met && !last) {
          met = true;
          a.pose('sl', 2800);
          d.pose('sl', 2800);
          parried(a, d, i);
          parried(d, a, 0);
        }
      });
      if (last) break;
      for (const f of [a, d]) {
        f.air = false;
        f.pos.y = 0;
        f.pose('crouch', 900);
        burst(f.pos.clone().setY(0.1), 16, PARTICLE.dust, 4, { size: 0.24, life: 0.8, grav: -1 });
      }
      pa = a.pos.clone();
      pd = d.pos.clone();
      yield* wait(0.12);
    }
    a.face(d.pos);
    a.yaw = a.yawTo;
    sim.slowTo = 0.25;
    shots.bullet(a, d);
    slip(a, d, 0);
    yield* wait(0.12);
    sim.slowTo = 1;
    yield* strike(a, d, 'slam', { dmg: 112, pow: 3, fin: 1, stay: 1, rest: 0 });
    launch(d, direction(a.pos, d.pos).x * 5, -20, direction(a.pos, d.pos).z * 5);
    yield* waitUntil(() => !d.free, 2);
    blast(d.pos.clone().setY(0.2), a.c, 1.1);
    crater(d.pos.x, d.pos.z, 1.8, 0.3, 1, SCORCH[a.c]);
    rubble(d.pos, 34, 6, 9);
    yield* descend(a, 0.3);
  },
  *special(a, d) {
    const list = KITS[a.c].specials;
    yield* list[deal(a.c + ' special', list.length)](a, d);
  },
};
