import { uniforms } from '../../render/uniforms.js';
import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
  atan2,
  cos,
  easeIn,
  easeOut,
  hash,
  hypot,
  max,
  min,
  rand,
  random,
  sin,
  smooth,
  vec3,
} from '../../core/math.js';
import { sim, tween, wait } from '../../core/sim.js';
import { Fighter } from '../../fight/Fighter.js';
import { ghosts } from '../../fight/bout.js';
import { clampToArena, direction, hit, parried, strike } from '../../fight/combat.js';
import { descend, domain, launch, ruin, summon, undomain } from '../../fight/finale.js';
import { thing } from '../../fight/projectiles.js';
import { ROSTER } from '../roster.js';
import { blast } from '../../fx/blast.js';
import { ring } from '../../fx/decals.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { impact, screen, shake } from '../../render/screen.js';
import { Vox, voxMat } from '../../render/voxels.js';

const SOUL = '#38ffd8';

/** A small flame that knows where it is going. */
export const wisp = (p, s = 1) => {
  glow(p, 1.3 * s, 'ghost', 0.8);
  for (let i = 0; i < 2; i++)
    puff(
      p.x + rand(-0.1, 0.1) * s,
      p.y + rand(-0.1, 0.1) * s,
      p.z + rand(-0.1, 0.1) * s,
      rand(-0.3, 0.3),
      rand(0.6, 1.8),
      rand(-0.3, 0.3),
      rand(0.25, 0.55),
      rand(0.1, 0.2) * s,
      PARTICLE.ghost,
      0.5,
    );
};

/** Somebody's likeness, see-through. It is on the bout's list until `gone`. */
export const shade = (kind) => {
  const g = new Fighter(kind, { ghost: 1, tint: ['#0c2a28', '#30ffd8'] });
  ghosts.push(g);
  g.vis(false);
  return g;
};
export const gone = (g) => {
  g.shed(50, PARTICLE.ghost, 2, 1.5, 1);
  g.free_();
  ghosts.splice(ghosts.indexOf(g), 1);
};

/** One in a long line: a hood, a gap where the face goes, a light held in front. */
const mournerGeo = (() => {
  const v = new Vox();
  for (let y = 0; y < 34; y++) {
    const r = y > 27 ? 4.4 - (y - 27) * 0.5 : y > 20 ? 4.6 : 4 + (20 - y) * 0.13;
    for (let x = -8; x < 8; x++)
      for (let z = -8; z < 8; z++) {
        const q = hypot(x + 0.5, z + 0.5);
        if (q > r || (q < r - 2 && y < 33)) continue;
        if (y < 4 && hash(x, 2, z) > y / 4) continue;
        const face = y > 21 && y < 29 && z > 0 && Math.abs(x + 0.5) < 3;
        v.set(x, y, face ? z - 2 : z, face ? '#050a0a' : hash(x, y, z) > 0.8 ? '#4c6462' : '#6e8885');
      }
  }
  v.box(-2, 25, 1, -2, 25, 1, SOUL, 6).box(1, 25, 1, 1, 25, 1, SOUL, 6);
  v.box(-4, 15, 4, 3, 17, 7, '#4c6462')
    .box(-2, 9, 8, 1, 15, 11, SOUL, 2.4)
    .box(-3, 16, 7, 2, 16, 12, '#20292a');
  return v.geo(0.062);
})();
const mournerMat = voxMat(0.062, { rough: 0.9, bev: 0.4 });

/** The road is narrow, and they have been walking it for a long time. */
export function* procession(a, d) {
  yield* domain(a, 'Night Procession');
  const c = vec3(0, 0, 0);
  d.pos.copy(c);
  a.pos.set(0, 0, -6);
  a.face(d.pos);
  d.face(a.pos);
  d.pose('guard', 300);
  a.pose('up1', 200);
  const N = 14,
    M = [...Array(N)].map((_, i) => {
      const o = thing(mournerGeo, mournerMat);
      o.g = (i / N) * PI * 2;
      o.up = 0;
      return o;
    });
  // from the side of the road, so that they go by between here and there
  uniforms.uDark.value = 0.55;
  shots.border(a, d, 7.6);
  sfx.drone();
  sfx.bell(0.7, 90);
  let turn = 0,
    look = 0,
    e = 0;
  const walk = (r) => {
    e += sim.dt;
    turn += sim.dt * 0.35 * (1 - look);
    M.forEach((o, i) => {
      if (o.went) return;
      const g = o.g + turn,
        // along the road, then all of them at once towards the middle
        along = atan2(-sin(g), cos(g)),
        inward = atan2(-cos(g), -sin(g)),
        q = atan2(sin(inward - along), cos(inward - along));
      o.position.set(c.x + cos(g) * r, 0.15 + sin(e * 2 + i) * 0.07 - 2.4 * (1 - o.up), c.z + sin(g) * r);
      o.rotation.y = along + q * look;
      if (o.up > 0 && random() < 0.4) wisp(o.position.clone().add(vec3(0, 0.9 + o.up * 0.2, 0)), 0.35);
      if (o.up > 0) glow(o.position.clone().add(vec3(0, 0.85, 0)), 1.1 * o.up, 'ghost', 0.5);
    });
  };
  // a bell, and one more of them every time it is heard
  yield* tween(2, (t) => {
    M.forEach((o, i) => (o.up = smooth(max(0, min(1, t * 6 - i * 0.36)))));
    walk(5.4);
    if (random() < 0.12)
      burst(vec3(rand(-6, 6), 0.1, rand(-6, 6)), 6, PARTICLE.ghost, 1, { size: 0.1, life: 1.2, grav: 1 });
  });
  uniforms.uDark.value = 0.25;
  sfx.bell(1, 70);
  shots.close(d, 0.4, 3);
  yield* tween(0.45, (t) => {
    look = smooth(t);
    walk(5.4);
  });
  yield* tween(0.35, () => walk(5.4));
  shots.wide(a, d);
  // they do not stop for anybody
  let n = 0;
  const order = M.map((_, i) => (i * 5) % N),
    fly = [];
  yield* tween(2.2, (t, s) => {
    walk(5.4);
    if (n < N && s > n * 0.13) {
      const o = M[order[n++]];
      o.went = true;
      o.t = 0;
      o.from = o.position.clone();
      o.to = o.from.clone().multiplyScalar(-1.5).setY(0.4);
      fly.push(o);
      sfx.whoosh(0.35);
    }
    for (const o of fly) {
      if (!o.visible) continue;
      const u = o.t;
      o.t += sim.dt / 0.5;
      o.position.lerpVectors(o.from, o.to, o.t);
      o.rotation.x = 0.5;
      wisp(o.position.clone().setY(1.2), 0.7);
      if (u < 0.4 && o.t >= 0.4) {
        hit(a, d, { dmg: 7.5, pow: 0, quiet: fly.length % 2, react: ['open', 'hitUp', 'hit2', 'gut'] });
        ring(d.chest(), 1.6, 'ghost', 0.3, false);
      }
      if (o.t >= 1) {
        o.visible = false;
        burst(o.position, 18, PARTICLE.ghost, 4, { size: 0.14, life: 0.8 });
      }
    }
  });
  M.forEach((o) => o.removeFromParent());
  uniforms.uDark.value = 0;
  // the last in the line carries no light
  d.pose('kneel', 220);
  a.dis(0.75, 'ghost');
  a.pose('open', 300);
  a.face(d.pos);
  shots.beyond(a, d);
  sfx.heart(1);
  sim.slowTo = 0.4;
  const p = a.pos.clone();
  yield* tween(0.3, (t) => a.pos.lerpVectors(p, vec3(0, 0.3, -2.6), t));
  sim.slowTo = 1;
  a.pose('dash', 1200);
  yield* tween(0.1, (t) => a.pos.lerpVectors(vec3(0, 0.3, -2.6), vec3(0, 0.3, 2.8), t), easeIn);
  a.dis(0);
  ruin(a, d, c, 188, { frame: '#c8fff0', r: 4, deep: 0.4 });
  burst(c.clone().setY(1), 160, PARTICLE.ghost, 11, { size: 0.2, life: 1.4, grav: 2 });
  launch(d, rand(-4, 4), 11, 7);
  yield* undomain(a);
  yield* descend(a, 0.2);
}

/** Everybody who stood here before, one blow each. */
export function* before(a, d) {
  const kinds = Object.keys(ROSTER).filter((k) => k !== a.kind && k !== d.kind),
    G = [];
  for (let i = kinds.length; i--;) {
    const j = Math.floor(random() * (i + 1));
    [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
  }
  let made = 0;
  yield* summon(a, 'The Ones Before You', {
    pose: 'up1',
    time: 1.2,
    step(t) {
      wisp(a.at(a.handR), 1 + t);
      // one per beat: building five bodies in a single frame would be felt
      if (made < 5 && t > 0.1 + made * 0.17) G.push(shade(kinds[made++]));
    },
  });
  const c = d.pos.clone().setY(0);
  if (hypot(c.x, c.z) > 5) c.multiplyScalar(5 / hypot(c.x, c.z));
  d.pose('guard', 200);
  shots.giant(c, 3.6, 0.5);
  sfx.drone();
  const seat = (i, r = 4) => {
    const g = (i / G.length) * PI * 2 + 0.4;
    return clampToArena(vec3(c.x + cos(g) * r, 0, c.z + sin(g) * r), 10.5);
  };
  G.forEach((g, i) => {
    g.pos.copy(seat(i));
    g.face(c);
    g.pose('idle').snap();
    g.vis(true);
    g.dis(0.95, 'ghost');
  });
  const p0 = d.pos.clone();
  yield* tween(0.9, (t) => {
    d.pos.lerpVectors(p0, c, t);
    G.forEach((g, i) => {
      const u = max(0, min(1, t * 1.8 - i * 0.16));
      g.dis(0.95 - 0.83 * u, 'ghost');
      g.hov = -1.2 * (1 - u);
      wisp(g.pos.clone().setY(0.2), 1);
    });
  });
  shots.flurry(d);
  for (let i = 0; i < G.length; i++) {
    const g = G[i],
      n = direction(d.pos, g.pos),
      from = g.pos.clone(),
      to = d.pos.clone().addScaledVector(n, g.K.reach);
    d.face(g.pos);
    g.pose('dash', 900);
    sfx.whoosh(0.6);
    yield* tween(
      0.13,
      (t) => {
        g.pos.lerpVectors(from, to, t);
        wisp(g.chest(), 0.8);
      },
      easeIn,
    );
    if (i == 1 || i == 3) {
      // they remember some of these
      d.pose('cross', 2600);
      yield* wait(0.05);
      parried(g, d, 0);
    }
    yield* strike(g, d, g.K.combo[i % 5], { dmg: 17, pow: 1, stay: 1, c: 'ghost', rest: 0.02 });
    impact(0.03, a.K.color);
    gone(g);
    yield* wait(0.05);
  }
  // and whoever let them in
  d.pose('winded', 220);
  a.vis(false);
  a.shed(80, PARTICLE.ghost, 1, 1, 1);
  shots.alone(d);
  sfx.heart(1);
  yield* wait(0.4);
  const f = d.fwd();
  a.pos.copy(d.pos).addScaledVector(f, -0.85);
  a.face(d.pos);
  a.yaw = a.yawTo;
  a.pose('grab').snap();
  a.vis(true);
  a.dis(0.8, 'ghost');
  yield* tween(0.4, (t) => {
    a.dis(0.8 - t * 0.6, 'ghost');
    d.shakeT = 0.04;
    screen.trauma = max(screen.trauma, 0.15);
  });
  // up, holding on, and through the floor of the sky
  a.air = d.air = true;
  shots.giant(c, 4, -0.5);
  d.pose('hang', 300);
  const b0 = d.pos.clone();
  yield* tween(
    0.6,
    (t) => {
      d.pos.copy(b0).y = t * 8;
      a.pos.copy(d.pos).addScaledVector(f, -0.75);
      for (let i = 0; i < 4; i++) {
        const g = t * 14 + i * 1.57;
        wisp(d.pos.clone().add(vec3(cos(g) * 1.3, 0.8, sin(g) * 1.3)), 0.8);
      }
    },
    easeOut,
  );
  sim.slowTo = 0.35;
  d.flip = PI;
  yield* wait(0.12);
  sim.slowTo = 1;
  yield* tween(
    0.28,
    (t) => {
      d.pos.y = 8 * (1 - t);
      a.pos.y = d.pos.y + 1.6 * (1 - t);
      for (let i = 0; i < 3; i++)
        wisp(d.pos.clone().add(vec3(rand(-0.5, 0.5), rand(1.5), rand(-0.5, 0.5))), 1.2);
    },
    easeIn,
  );
  d.flip = 0;
  a.dis(0);
  a.pos.y = 0;
  blast(b0.clone().setY(0.4), 'ghost', 1.6);
  shake(0.6);
  ruin(a, d, b0, 186, { frame: '#c8fff0', r: 4.2, deep: 0.7 });
  launch(d, f.x * 7, 9, f.z * 7);
  yield* descend(a, 0.2);
  yield* wait(0.5);
}
