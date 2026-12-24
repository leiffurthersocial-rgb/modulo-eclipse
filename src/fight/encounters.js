import { ROSTER } from '../fighters/roster.js';
import * as THREE from 'three';
import { sfx } from '../audio/sfx.js';
import { music } from '../audio/synth.js';
import { shots } from '../camera/shots.js';
import {
  PI,
  cos,
  easeIn,
  easeOut,
  floor,
  hash,
  hypot,
  max,
  min,
  rand,
  random,
  sin,
  smooth,
  sqrt,
  vec3,
} from '../core/math.js';
import { sim, together, tween, wait } from '../core/sim.js';
import { clampToArena, dash, direction, heal, hit, parried, slash } from './combat.js';
import { encounterOf } from './meetings.js';
import { reactionName } from './pairs.js';
import { PROJECTILE_SHAPE, orbGeo, projectileMaterial, thing } from './projectiles.js';
import { afterimage } from '../fx/afterimage.js';
import { blast } from '../fx/blast.js';
import { chain } from '../fx/chain.js';
import { rubble } from '../fx/debris.js';
import { arc, beam, beams, ring } from '../fx/decals.js';
import { SCORCH } from '../fx/elements.js';
import { glow } from '../fx/halos.js';
import { bolt, thread } from '../fx/lightning.js';
import { many } from '../fx/many.js';
import { PARTICLE, burst, puff } from '../fx/particles.js';
import { spike } from '../fx/spikes.js';
import { twister } from '../fx/twister.js';
import { dropWard, raiseWard, strikeWard } from '../fx/ward.js';
import { camera, scene } from '../render/renderer.js';
import { impact, screen, shake, white } from '../render/screen.js';
import { uniforms } from '../render/uniforms.js';
import { Vox, voxMat } from '../render/voxels.js';
import { call, tag } from '../ui/hud.js';
import { gate } from '../fx/gate.js';
import { crater, wave } from '../world/floor.js';
// What happens when two certain powers meet, once in a bout. Each scene is for a first and a second kind of
// element; `f` always has the first and `o` the second, and `a` is whichever of them comes out on top. So every
// scene has two endings. The name on the screen is that of the pair (pairs.js).
const piles = {},
  // what it looks like in bulk
  BODY = {
    ice: '#8fd8e6',
    tide: '#1c4fae',
    blood: '#7d1220',
    venom: '#7a1f78',
    ink: '#17141c',
    earth: '#4a4f3c',
    metal: '#5b5f68',
    bone: '#b9b196',
    glass: '#9d86b5',
  };
/** A heap of loose cubes in the colour of an element. */
const pile = (c) =>
  (piles[c] ??= many(
    new Vox().box(-1, -1, -1, 0, 0, 0, BODY[c] ?? '#888', c == 'ice' ? 0.25 : 0.12).geo(0.25),
    voxMat(0.6, { rough: c == 'ink' ? 0.35 : 0.14, metal: 0.1, rim: ROSTER[c].color }),
    260,
    false,
  ));
export const clearEncounters = () => {
  for (const k in piles) piles[k].hide();
};

const P = vec3();
const beside = (n, s) => vec3(-n.z * s, 0, n.x * s);
const middle = (f, o) => f.pos.clone().lerp(o.pos, 0.5).setY(0);
const palm = (f) => f.at(f.handR);

/** The two of them, `gap` apart, with the middle of it not too far from the middle of the arena. */
function* square(f, o, gap) {
  const n = direction(f.pos, o.pos),
    m = clampToArena(middle(f, o), 10 - gap / 2 - 1.5);
  yield* together(
    ...[
      [f, -1],
      [o, 1],
    ].map(function* ([q, s]) {
      const to = m.clone().addScaledVector(n, (s * gap) / 2);
      if (q.pos.distanceTo(to) > 0.8) yield* dash(q, to);
    }),
  );
  f.face(o.pos);
  o.face(f.pos);
  return n;
}

/** The blow that settles it. */
function finish(a, d, { dmg = 62, vel = [7, 9], at } = {}) {
  glow(at || d.chest(), 3, a.c, 0.9, 0.25);
  blast(at || d.chest(), a.c, 1.3);
  ring(d.pos, 5, a.c, 0.5);
  crater(d.pos.x, d.pos.z, 1.9, 0.2, 1.2, SCORCH[a.c]);
  rubble(d.pos, 26, 7, 8);
  wave(d.pos, 0.6);
  shake(0.5);
  sfx.boom(0.9);
  hit(a, d, { dmg, pow: 3, fin: 1, vel });
  if (!sim.over) sim.stop = max(sim.stop, 0.12);
  shots.fall(a, d);
}

/** In, one great blow, and done. */
function* settle(a, d, o) {
  const n = direction(a.pos, d.pos),
    p = a.pos.clone(),
    to = d.pos
      .clone()
      .addScaledVector(n, -a.K.reach * 0.85)
      .setY(0);
  shots.lock(a, d);
  a.face(d.pos);
  a.pose('slW', 900);
  sfx.whoosh(1.2);
  yield* tween(0.2, (t) => {
    a.pos.lerpVectors(p, to, t);
    if (random() < 0.4) afterimage(a, 0.2);
  });
  a.pose('sl', 3200);
  slash(a, [0.4, 0], 2.6, d.chest());
  finish(a, d, o);
  yield* wait(0.7);
}

const scenes = {
  /** Something wet comes in, and stops being wet half way. */
  *freeze(f, o, a) {
    const n = yield* square(f, o, 7),
      s = beside(n, 1),
      m = middle(f, o);
    shots.tableau([f.pos, o.pos], n, 9.5, 2.2);
    o.pose('up1', 500);
    sfx.splash(1);
    yield* wait(0.25);
    o.pose('cast', 1500);
    const N = 220,
      // a wall with a curl at the top, `at` metres along the way
      crest = (P0, i, at, h) => {
        const u = (i % 11) / 10,
          y = floor(i / 11) / 19;
        return P0.copy(m)
          .addScaledVector(n, at - sin(y * 2.4) * 1.5 * y * h)
          .addScaledVector(s, (u - 0.5) * 4)
          .setY(y * 3.1 * h * (0.85 + 0.15 * sin(u * 7 + at * 2)));
      },
      water = pile(o.c),
      still = pile(f.c);
    let at = 3;
    yield* tween(
      0.75,
      (t) => {
        at = 3 - 2.5 * t;
        for (let i = 0; i < N; i++) water.put(i, crest(P, i, at, min(1, t * 1.8)), 0, 0, 0, 0.62);
        water.count = N;
        for (let i = 0; i < 6; i++) {
          crest(P, floor(rand(N)), at, 1);
          puff(P.x, P.y, P.z, -n.x * 4, 2, -n.z * 4, 0.5, 0.2, PARTICLE[o.c], -9);
        }
        shake(0.05);
      },
      easeIn,
    );
    // one hand is enough
    f.pose('parryR', 2200);
    sfx.glass(1);
    impact(0.06, f.K.color, 2);
    yield* tween(0.24, (t) => {
      const k = floor(t * N);
      for (let i = 0; i < N; i++) {
        crest(P, i, at, 1);
        // it creeps up from the floor
        water.put(i, P, 0, 0, 0, i < k ? 0 : 0.62);
        still.put(i, P, 0, 0, 0, i < k ? 0.66 : 0);
      }
      still.count = N;
    });
    water.hide();
    o.pose('open', 300);
    yield* wait(0.4);
    const pieces = (dir, sp) => {
      still.hide();
      for (let i = 0; i < N; i += 5) {
        crest(P, i, at, 1);
        burst(P.clone(), 5, PARTICLE[f.c], sp, { size: 0.2, life: 0.8, dir });
      }
      rubble(m, 30, 8, 7);
      sfx.glass(1.4);
      shake(0.4);
    };
    if (a === f) {
      // stairs, if anybody were to run up them
      const p = f.pos.clone(),
        top = crest(vec3(), 214, at, 1).clone(),
        to = o.pos.clone().addScaledVector(n, -1.2);
      f.air = true;
      f.pose('dash', 800);
      yield* tween(0.3, (t) => (f.pos.lerpVectors(p, top, t).y = top.y * t * t));
      f.pose('slamW', 900);
      yield* tween(0.34, (t) => (f.pos.lerpVectors(top, to, t).y = top.y * (1 - t) + sin(t * PI) * 2.2));
      f.air = false;
      f.pos.y = 0;
      f.pose('slam', 3200);
      pieces(n, 9);
      finish(f, o);
      yield* wait(0.4);
    } else {
      // a wave does not mind having been ice for a moment
      const p = o.pos.clone(),
        to = m.clone().addScaledVector(n, at + 0.7);
      o.pose('dash', 700);
      yield* tween(0.22, (t) => o.pos.lerpVectors(p, to, t));
      o.pose('gut', 3000);
      pieces(n.clone().negate(), 15);
      yield* wait(0.1);
      finish(o, f);
      yield* wait(0.4);
    }
  },

  /** It is standing in something that carries it. */
  *conduct(f, o, a) {
    const n = yield* square(f, o, 6.4),
      m = middle(f, o);
    shots.tableau([f.pos, o.pos], n, 9.5, 2.6, 1.3);
    // whatever they have a lot of, all over the floor
    o.pose('slam', 1600);
    const soft = o.c == 'tide',
      T = [...Array(16)].map((_, i) => {
        const g = i * 2.4,
          r = 1 + Math.sqrt(i) * 1.25;
        return vec3(m.x + cos(g) * r, 0.12, m.z + sin(g) * r);
      });
    soft ? sfx.splash(1.2) : sfx.crumble();
    wave(o.pos, 0.6, 9);
    T.forEach((p, i) => {
      burst(p.clone(), 16, PARTICLE[o.c], 5, { size: 0.2, life: 0.9 });
      if (!soft) spike(i % 2 ? 'iron' : 'sword', p, rand(0.5, 1), { tilt: 0.4, life: 2.6 });
    });
    yield* wait(0.35);
    f.pose('crouch', 500);
    sfx.charge(0.4);
    yield* tween(0.4, (t) => glow(palm(f), 1 + t * 3, f.c, 0.8));
    // one finger
    f.pose('slam', 2400);
    sfx.thunder(0.8);
    const both = a === o,
      order = [...T].sort((x, y) => x.distanceTo(f.pos) - y.distanceTo(f.pos));
    let last = palm(f).clone();
    for (const [i, p] of order.entries()) {
      bolt(last, p, { c: f.c, w: 0.08, life: 0.5 });
      if (i % 3 == 0) {
        bolt(p, p.clone().setY(rand(1.5, 3.4)), { c: f.c, w: 0.06, life: 0.4 });
        hit(f, o, { dmg: 5, pow: 0, react: ['open', 'hit'], stop: 0.02, quiet: i });
        if (both) hit(o, f, { dmg: 5, pow: 0, c: f.c, react: ['open', 'hit2'], stop: 0.02, quiet: 1 });
      }
      last = p;
      yield* wait(0.035);
    }
    if (both) {
      // which includes the one who started it
      tag(f, 'Standing in it too');
      yield* wait(0.25);
      yield* settle(o, f);
    } else {
      for (let i = 0; i < 5; i++) bolt(T[i], o.at(o.b.hd), { c: f.c, w: 0.1, life: 0.45 });
      finish(f, o, { vel: [4, 12] });
      yield* wait(0.7);
    }
    return n;
  },

  /** Hot and cold: nobody can see anything any more. */
  *steam(f, o, a) {
    const n = yield* square(f, o, 6),
      m = middle(f, o).setY(1.3),
      d = a === f ? o : f;
    shots.lock(f, o);
    f.pose('cast', 1500);
    o.pose('cast', 1500);
    sfx.beam(0.8);
    // a low bank that rises, and never right in front of the lens
    const fog = (k, r) => {
      for (let i = 0; i < 9 * k; i++) {
        const g = rand(PI * 2),
          q = r * sqrt(random()),
          x = m.x + cos(g) * q,
          z = m.z + sin(g) * q;
        if (hypot(x - camera.position.x, z - camera.position.z) < 3.4) continue;
        puff(
          x,
          rand(0.05, 1),
          z,
          cos(g) * 0.5,
          rand(0.3, 1),
          sin(g) * 0.5,
          rand(0.7, 1.2),
          rand(0.06, 0.15),
          PARTICLE.dust,
          0,
        );
      }
    };
    const eyes = (q) => glow(q.at(q.b.hd), 1.1, q.c, 1);
    yield* tween(0.8, (t) => {
      beam(beams[0], palm(f), m, 0.12 + t * 0.1, f.c);
      beam(beams[1], palm(o), m, 0.12 + t * 0.1, o.c);
      glow(m, 1.5 + t * 2, random() < 0.5 ? f.c : o.c, 0.8);
      fog(1, 0.6 + t * 2.5);
      shake(0.05);
    });
    beams[0].visible = beams[1].visible = false;
    sfx.dissolve();
    // in there, two pairs of eyes, and then one
    yield* tween(0.5, (t) => {
      uniforms.uDark.value = t * 0.78;
      fog(2, 5);
      eyes(f);
      eyes(o);
    });
    shots.alone(d);
    a.vis(false);
    d.pose('guard', 260);
    sfx.heart(1);
    yield* tween(0.75, (t) => {
      fog(1.4, 5);
      eyes(d);
      d.yawTo += 5 * sim.dt * (t < 0.5 ? 1 : -1.4);
    });
    const back = d.pos.clone().addScaledVector(beside(n, random() < 0.5 ? 1 : -1), 3);
    a.pos.copy(clampToArena(back));
    a.face(d.pos);
    a.yaw = a.yawTo;
    a.vis(true).pose('slW').snap();
    glow(a.at(a.b.hd), 1.6, a.c, 1, 0.4);
    tag(d, 'Where?');
    fog(2, 4);
    yield* tween(0.14, (t) => {
      eyes(a);
      uniforms.uDark.value = 0.78 * (1 - t);
    });
    uniforms.uDark.value = 0;
    yield* settle(a, d);
  },

  /** Fire likes wind. Wind does not mind. */
  *firestorm(f, o, a) {
    const n = yield* square(f, o, 7),
      d = a === f ? o : f,
      p = middle(f, o),
      // great lumps of it, going round
      flames = (c, h, r) => {
        for (let i = 0; i < 9; i++) {
          const y = random(),
            g = sim.time * 9 + y * 7 + (i % 3) * 2.1,
            R = r * (0.25 + 0.75 * y);
          puff(
            c.x + cos(g) * R,
            y * h,
            c.z + sin(g) * R,
            -sin(g) * 6,
            2,
            cos(g) * 6,
            0.4,
            rand(0.22, 0.45),
            PARTICLE[f.c],
            0,
          );
        }
      },
      kinds = [PARTICLE.wind, PARTICLE[f.c], PARTICLE[f.c], PARTICLE[o.c]];
    shots.tableau([f.pos, o.pos], n, 11, 1.2, 2.9);
    o.pose('spin', 700);
    sfx.whoosh(1.3);
    yield* tween(0.5, (t) => twister(p, 1 + t * 3, 0.7 + t, floor(8 + t * 14)));
    // a spark, that is all it takes
    f.pose('cast', 1800);
    burst(palm(f), 40, PARTICLE[f.c], 12, { dir: direction(f.pos, p), size: 0.18, life: 0.6 });
    sfx.roar();
    yield* tween(0.7, (t) => {
      twister(p, 4 + t * 3.5, 1.7 + t * 0.9, 34, kinds, 12);
      flames(p, 4 + t * 3.5, 1.7 + t * 0.9);
      glow(P.copy(p).setY(1.5), 4 + t * 4, f.c, 0.6);
      shake(0.06 + t * 0.06);
    });
    // now it belongs to whoever is stronger, and it leans
    const to = d.pos.clone().setY(0),
      from = p.clone();
    a.pose('cast', 1600);
    d.pose('guard', 500);
    tag(a, 'Mine');
    yield* tween(
      0.55,
      (t) => {
        p.lerpVectors(from, to, t);
        twister(p, 7.5, 2.4, 34, kinds, 13);
        flames(p, 7.5, 2.4);
        glow(P.copy(p).setY(1.5), 7, f.c, 0.6);
      },
      easeIn,
    );
    d.air = true;
    let k = 0;
    yield* tween(0.7, (t) => {
      twister(p, 7.5, 2.2, 30, kinds, 14);
      flames(p, 7.5, 2.2);
      d.pos.set(to.x + cos(t * 16) * 1.1, t * 4.2, to.z + sin(t * 16) * 1.1);
      d.pose('fly', 300);
      d.spin = t * 14;
      if (t * 5 > k + 1) {
        k++;
        hit(a, d, { dmg: 7, pow: 0, c: f.c, react: ['fly'], stop: 0.02 });
      }
    });
    d.spin = 0;
    finish(a, d, { vel: [8, 5] });
    yield* wait(0.7);
  },

  /** A line has two ends, and it burns towards both of them. */
  *fuse(f, o, a) {
    const n = yield* square(f, o, 6.4),
      s = beside(n, 1),
      L = [...Array(6)].map((_, i) => vec3(rand(-0.4, 0.4), 0.4 + i * 0.32, rand(-0.4, 0.4)));
    shots.lock(f, o);
    o.pose('cast', 2000);
    sfx.whoosh(0.8);
    const from = (i, v) =>
        v
          .copy(o.pos)
          .addScaledVector(s, (i - 2.5) * 0.12)
          .setY(1.1 + (i % 3) * 0.3),
      to = (i, v) => v.copy(f.pos).add(L[i]),
      A = vec3(),
      B = vec3(),
      lines = (k) => {
        for (let i = 0; i < L.length; i++) {
          from(i, A);
          to(i, B);
          thread(A.clone(), A.clone().lerp(B, k), 0.05, 0.045, o.c);
        }
      };
    yield* tween(0.16, (t) => lines(t));
    hit(o, f, { dmg: 10, pow: 1, react: ['bear'] });
    f.pose('hang', 400);
    o.pose('grab', 900);
    yield* tween(0.45, () => {
      lines(1);
      f.pos.addScaledVector(n, 0.5 * sim.dt);
    });
    // he only has to get angry
    f.pose('open', 2200);
    f.shed(60, PARTICLE[f.c], 2, 3, 0.8);
    glow(f.chest(), 5, f.c, 1, 0.3);
    sfx.roar();
    yield* tween(0.55, (t) => {
      for (let i = 0; i < L.length; i++) {
        from(i, A);
        to(i, B);
        const q = B.clone().lerp(A, min(1, t * (1 + i * 0.07)));
        thread(A.clone(), q, 0.05, 0.045, o.c);
        glow(q, 1.1, f.c, 0.9);
        puff(q.x, q.y, q.z, rand(-1, 1), rand(1, 3), rand(-1, 1), 0.5, 0.16, PARTICLE[f.c], 0);
      }
    });
    if (a === f) {
      finish(f, o);
      burst(o.chest(), 70, PARTICLE[f.c], 9, { size: 0.2, life: 0.9 });
      yield* wait(0.45);
    } else {
      // lets go, turns round, and has something to swing
      tag(o, 'Thank you');
      o.pose('spin', 1200);
      const w = o.pos.clone(),
        g0 = Math.atan2(-n.z, -n.x);
      yield* tween(0.45, (t) => {
        const g = g0 - PI * 2 * (1 - t);
        for (let i = 0; i < 9; i++) {
          P.set(w.x + cos(g - i * 0.05) * i * 0.75, 1 + i * 0.05, w.z + sin(g - i * 0.05) * i * 0.75);
          glow(P, 0.9, f.c, 0.7);
          puff(P.x, P.y, P.z, 0, 1, 0, 0.35, 0.2, PARTICLE[f.c], 0);
        }
        thread(w.clone().setY(1.1), P.clone(), 0.05, 0.06, o.c);
      });
      finish(o, f);
      yield* wait(0.7);
    }
  },

  /** Wherever there is light, there is a shadow, and somebody can stand in it. */
  *shadow(f, o, a) {
    const n = yield* square(f, o, 6.5);
    shots.tableau([f.pos, o.pos], n, 8.5, 1.8);
    f.pose('up', 500);
    sfx.chime(700);
    const lit = (k) => glow(P.copy(f.pos).setY(3.4), 6 * k, f.c, 0.8);
    o.pose('bear', 400);
    yield* tween(0.5, (t) => lit(t));
    white(0.25, f.K.color);
    // it pushes everything dark away, and there is always one place it cannot reach
    const p = o.pos.clone(),
      dark = f.pos.clone().addScaledVector(n, -1.7);
    yield* tween(0.55, (t) => {
      lit(1);
      o.pos.lerpVectors(p, clampToArena(p.clone().addScaledVector(n, 1.2)), t);
      o.shed(3, PARTICLE[o.c], 3, 0.5, 0.6);
      for (let i = 0; i < 5; i++)
        puff(
          f.pos.x - n.x * rand(0.5, 3 * t + 0.6),
          0.06,
          f.pos.z - n.z * rand(0.5, 3 * t + 0.6),
          -n.x,
          0,
          -n.z,
          0.5,
          0.3,
          PARTICLE.shade,
          0,
        );
    });
    sfx.sink();
    o.shed(70, PARTICLE[o.c], 2, 1, 0.8);
    o.vis(false);
    yield* tween(0.3, () => lit(1));
    o.pos.copy(clampToArena(dark));
    o.face(f.pos);
    o.yaw = o.yawTo;
    o.vis(true).pose('slW').snap();
    tag(o, 'Your own shadow');
    burst(o.pos.clone(), 40, PARTICLE.shade, 5, { size: 0.24, life: 0.7 });
    if (a === o) {
      yield* wait(0.16);
      yield* settle(o, f);
    } else {
      yield* tween(0.12, () => lit(1));
      // so the light moves
      f.face(o.pos);
      f.pose('cast', 3000);
      sfx.beam(1);
      const to = o.pos.clone().addScaledVector(n, -7).setY(1.2);
      finish(f, o);
      yield* tween(0.35, (t) => beam(beams[0], palm(f), to, 0.4 * (1 - t), f.c));
      beams[0].visible = false;
      yield* wait(0.2);
    }
  },

  /** Light goes into a pane of glass, and comes out as a good deal more of it. */
  *prism(f, o, a) {
    const n = yield* square(f, o, 7),
      s = beside(n, 1),
      p = f.pos.clone().addScaledVector(n, 1).setY(1.35),
      C = ['fire', 'grav', 'wind', 'ice', 'tide', 'rift', 'venom'];
    shots.tableau([f.pos, o.pos], n, 8.5, 2);
    f.pose('block', 900);
    const G = raiseWard(f, 1.4);
    o.pose('cast', 1600);
    sfx.beam(1);
    // they come out backwards, one of each colour
    const E = C.map((_, i) => {
        const g = (i - 3) * 0.3;
        return p
          .clone()
          .addScaledVector(n, 3 * cos(g))
          .addScaledVector(s, 3.4 * sin(g))
          .setY(2.4 + cos(i) * 1.2);
      }),
      into = a === f ? 1 : 0.5;
    yield* tween(1.05, (t) => {
      beam(beams[0], palm(o), p, 0.13 + 0.03 * sin(t * 60), o.c);
      glow(p, 2, o.c, 0.8);
      C.forEach((c, i) => {
        const u = max(0, min(1, t * 2.2 - i * 0.12));
        if (!u) return;
        thread(p.clone(), P.copy(p).lerp(E[i], u).clone(), 0.04, 0.06, c);
        // and find another pane out there that sends them on
        const v = max(0, min(1, t * 2.6 - 1.4 - i * 0.06)) * into;
        if (v) thread(E[i].clone(), E[i].clone().lerp(o.chest(), v), 0.04, 0.05, c);
        if (u >= 1) glow(E[i], 0.7, c, 0.7);
      });
    });
    beams[0].visible = false;
    if (a === f) {
      dropWard(G);
      for (const c of C) burst(o.chest(), 12, PARTICLE[c], 9, { size: 0.13, life: 0.7 });
      finish(f, o);
      yield* wait(0.7);
    } else {
      // every pane has a limit
      strikeWard(G, n, 1);
      sfx.glass(1.4);
      dropWard(G);
      burst(p, 80, PARTICLE[f.c], 9, { size: 0.16, life: 0.9 });
      yield* wait(0.08);
      finish(o, f);
      yield* tween(0.2, (t) => beam(beams[0], palm(o), f.chest(), 0.5 * (1 - t), o.c));
      beams[0].visible = false;
      yield* wait(0.25);
    }
  },

  /** One of them weighs a great deal. The other one is not there. */
  *through(f, o, a) {
    yield* square(f, o, 2.6);
    shots.lock(f, o);
    for (let i = 0; i < 3; i++) {
      o.pose(i % 2 ? 'sl2W' : 'slW', 800);
      yield* wait(0.16);
      o.pose(i % 2 ? 'sl2' : 'sl', 2600);
      slash(o, [i % 2 ? 2.6 : 0.5, 0], 2.4, f.chest());
      sfx.whoosh(1);
      f.pose('taunt', 300);
      f.shed(36, PARTICLE[f.c], 4, 0.4, 0.7);
      afterimage(f, 0.4);
      yield* wait(0.16);
    }
    tag(f, 'Nobody there');
    // straight through the middle of all that weight
    const n = direction(f.pos, o.pos),
      p = f.pos.clone(),
      to = clampToArena(o.pos.clone().addScaledVector(n, 1.5));
    f.pose('glide', 300);
    sfx.drone();
    yield* tween(0.7, (t) => {
      f.pos.lerpVectors(p, to, smooth(t));
      if (random() < 0.4) afterimage(f, 0.35);
      if (t > 0.4 && t < 0.7) o.shed(4, PARTICLE[f.c], 1, 1, 0.6);
    });
    f.face(o.pos);
    f.yaw = f.yawTo;
    f.pose('grab', 1200);
    hit(f, o, { dmg: 16, pow: 1, react: ['open'] });
    if (a === f) {
      glow(o.chest(), 3, f.c, 1, 0.5);
      yield* wait(0.3);
      yield* settle(f, o);
    } else {
      // to take hold of something, one has to have a hand
      yield* wait(0.18);
      tag(o, 'There you are');
      o.face(f.pos);
      o.pose('grab', 2600);
      sfx.block();
      f.pose('hang', 700);
      shots.under(f, 1.8, 4.6, o);
      yield* wait(0.36);
      o.pose('slam', 2800);
      yield* wait(0.05);
      finish(o, f, { vel: [5, 11] });
      yield* wait(0.7);
    }
  },

  /** Throwing a bone is a mistake, with some people. */
  *fetch(f, o, a) {
    const n = yield* square(f, o, 7),
      b = thing(PROJECTILE_SHAPE.bone, projectileMaterial.bone),
      A = palm(o).clone(),
      mouth = () => f.at(f.b.hd).addScaledVector(f.fwd(), 0.3);
    shots.tableau([f.pos, o.pos], n, 8.5, 1.7);
    o.pose('castW', 700);
    yield* wait(0.22);
    o.pose('cast', 2600);
    sfx.whoosh(1);
    yield* tween(0.34, (t) => {
      b.position.lerpVectors(A, mouth(), t).y += sin(t * PI) * 0.8;
      b.rotation.set(t * 18, 0, t * 5);
    });
    f.pose('crouch', 1500);
    sfx.block();
    tag(f, 'Caught it');
    shots.alone(f);
    yield* tween(0.55, (t) => {
      b.position.copy(mouth());
      b.rotation.set(0, f.yaw + PI / 2 + sin(t * 40) * 0.12, 0);
      f.pos.y = 0;
    });
    if (a === f) {
      f.pose('open', 2400);
      sfx.crumble();
      burst(b.position, 50, PARTICLE.bone, 8, { size: 0.14, life: 0.8 });
      b.removeFromParent();
      yield* settle(f, o);
    } else {
      // it is still part of somebody
      o.pose('grab', 1600);
      sfx.crumble();
      const c = b.position.clone();
      f.pose('open', 900);
      for (let i = 0; i < 9; i++)
        spike('bone', vec3(f.pos.x + rand(-0.9, 0.9), 0, f.pos.z + rand(-0.9, 0.9)), rand(0.8, 1.5), {
          tilt: 0.6,
          life: 1,
        });
      b.removeFromParent();
      finish(o, f, { at: c, vel: [8, 9] });
      yield* wait(0.7);
    }
  },

  /** Everything they do hangs by a thread. That is the wrong evening for it. */
  *severed(f, o, a) {
    const n = yield* square(f, o, 5.6),
      s = beside(n, 1);
    shots.lock(f, o);
    o.pose('up', 700);
    const H = [...Array(9)].map((_, i) => vec3((i - 4) * 0.42, 5 + (i % 3), rand(-0.4, 0.4))),
      up = (i, v) => v.copy(o.pos).addScaledVector(s, H[i].x).setY(H[i].y),
      strings = (k) => {
        for (let i = 0; i < 9; i++)
          thread(up(i, vec3()), o.chest().lerp(f.chest(), i % 2 ? k : 0), 0.05, 0.035, o.c);
      };
    sfx.rustle();
    yield* tween(0.55, (t) => strings(smooth(t)));
    hit(o, f, { dmg: 8, pow: 0, react: ['bear'] });
    yield* tween(0.25, () => strings(1));
    // two fingers. That is how it is done
    f.pose('cast', 2600);
    sfx.slice();
    sfx.bell(1, 90);
    impact(0.09, f.K.color, 4);
    screen.sat = 0.2;
    for (let i = 0; i < 9; i++)
      burst(up(i, vec3()).lerp(f.chest(), 0.5), 8, PARTICLE[o.c], 3, { size: 0.09, life: 0.8 });
    o.pose('kneel', 260);
    yield* wait(0.4);
    screen.sat = 1;
    if (a === f) yield* settle(f, o);
    else {
      tag(o, 'Tied it again');
      o.pose('up1', 1200);
      sfx.rustle();
      const c = f.pos.clone();
      yield* tween(0.36, (t) => {
        for (let i = 0; i < 7; i++) {
          const g = (i / 7) * PI * 2 + t * 6;
          thread(
            vec3(c.x + cos(g) * 1.6 * (1.3 - t), 0.4 + i * 0.25, c.z + sin(g) * 1.6 * (1.3 - t)),
            f.chest(),
            0.05,
            0.05,
            o.c,
          );
        }
        f.pose('bear', 500);
      });
      f.air = true;
      yield* tween(0.2, (t) => (f.pos.y = 2.6 * t));
      yield* tween(0.1, (t) => (f.pos.y = 2.6 * (1 - t)));
      f.air = false;
      finish(o, f, { vel: [4, 9] });
      yield* wait(0.7);
    }
  },

  /** Each of them has an end of it. */
  *tug(f, o, a) {
    const n = yield* square(f, o, 5.4),
      d = a === f ? o : f,
      p = f.pos.clone(),
      q = o.pos.clone();
    shots.tableau([p, q], n, 7.6, 1.6);
    f.pose('cast', 2000);
    o.pose('cast', 2000);
    sfx.whoosh(1);
    const line = (sag) => {
      const m = palm(f).clone().lerp(palm(o), 0.5);
      if (f.c == 'chain') chain(palm(f), m, { sag });
      else thread(palm(f), m, 0.05, 0.07, f.c);
      for (let i = 0; i < 3; i++)
        thread(m.clone().add(vec3(0, (i - 1) * 0.07, 0)), palm(o), 0.05, 0.035, o.c);
      return m;
    };
    yield* tween(0.2, () => line(0.4));
    let x = 0;
    f.pose('brace', 500);
    o.pose('brace', 500);
    for (const [i, to] of [0.9, -1.1, 0.6].entries()) {
      const x0 = x;
      sfx.thud(0.5);
      (to > 0 ? o : f).pose('grab', 900);
      (to > 0 ? f : o).pose('brace', 500);
      yield* tween(
        0.32,
        (t) => {
          x = x0 + (to - x0) * t;
          f.pos.copy(p).addScaledVector(n, x);
          o.pos.copy(q).addScaledVector(n, x);
          const m = line(0);
          glow(m, 1 + i, i % 2 ? f.c : o.c, 0.6);
          for (const r of [f, o])
            puff(r.pos.x, 0.05, r.pos.z, rand(-1, 1), rand(1, 2), rand(-1, 1), 0.5, 0.16, PARTICLE.dust, 0);
          shake(0.05);
        },
        smooth,
      );
      yield* tween(0.1, () => line(0));
    }
    // and one of them has had enough of games
    a.pose('up1', 2400);
    d.air = true;
    d.pose('fly', 900);
    sfx.whoosh(1.4);
    const e = d.pos.clone(),
      to = a.pos.clone().addScaledVector(direction(a.pos, d.pos), 1.2);
    yield* tween(0.26, (t) => {
      d.pos.lerpVectors(e, to, t).y = sin(t * PI) * 1.1;
      line(0);
    });
    d.air = false;
    d.pos.y = 0;
    a.pose('upper', 3200);
    finish(a, d, { vel: [6, 12] });
    yield* wait(0.7);
  },

  /** Things that are thrown at gravity do not always arrive. */
  *orbit(f, o, a) {
    const n = yield* square(f, o, 7),
      N = 9,
      L = [...Array(N)].map(() =>
        thing(PROJECTILE_SHAPE[o.K.projectile.shape] ?? orbGeo, projectileMaterial[o.c]),
      );
    shots.tableau([f.pos, o.pos], n, 8.6, 2);
    f.pose('open', 300);
    let turn = 0;
    const from = palm(o).clone(),
      ring_ = (i, r, h) => {
        const g = (i / N) * PI * 2 + turn;
        return P.set(f.pos.x + cos(g) * r, h + sin(g * 2) * 0.25, f.pos.z + sin(g) * r);
      },
      place = (i, v) => {
        L[i].lookAt(v);
        L[i].position.copy(v);
        glow(v, 0.8, o.c, 0.6);
      };
    o.pose('cast', 1600);
    yield* tween(0.95, (t) => {
      turn += 6 * sim.dt;
      for (let i = 0; i < N; i++) {
        const u = max(0, min(1, t * 1.9 - i * 0.09));
        L[i].visible = u > 0;
        if (u) place(i, ring_(i, 2.1, 1.4).lerp(from, 1 - smooth(u)));
        if (u > 0 && !L[i].out) {
          L[i].out = true;
          sfx.shot(o.c);
          o.pose(i % 2 ? 'cast' : 'cast2', 1800);
        }
      }
    });
    tag(f, 'Caught');
    f.pose('up1', 500);
    yield* tween(0.5, (t) => {
      turn += (6 + t * 12) * sim.dt;
      for (let i = 0; i < N; i++) place(i, ring_(i, 2.1 - 0.4 * t, 1.4));
    });
    const S = L.map((q) => q.position.clone());
    if (a === f) {
      f.pose('cast', 2600);
      sfx.whoosh(1.4);
      yield* tween(0.26, (t) =>
        L.forEach((q, i) => place(i, P.lerpVectors(S[i], o.chest(), min(1, t * (1 + i * 0.02))))),
      );
      L.forEach((q) => q.removeFromParent());
      finish(f, o);
    } else {
      // they are not his. They never were
      o.pose('grab', 2600);
      sfx.charge(0.2);
      f.pose('open', 1200);
      yield* tween(0.2, (t) => L.forEach((q, i) => place(i, P.lerpVectors(S[i], f.chest(), t))), easeIn);
      L.forEach((q) => q.removeFromParent());
      finish(o, f);
    }
    yield* wait(0.45);
  },

  /** It was very fast, up to a certain moment. */
  *held(f, o, a) {
    const n = yield* square(f, o, 7),
      s = beside(n, 1),
      N = 8,
      L = [...Array(N)].map((_, i) => {
        const q = thing(PROJECTILE_SHAPE[o.K.projectile.shape] ?? orbGeo, projectileMaterial[o.c]);
        q.visible = false;
        q.to = f
          .chest()
          .addScaledVector(n, 1 + i * 0.32)
          .addScaledVector(s, rand(-0.7, 0.7))
          .add(vec3(0, rand(-0.5, 0.7), 0));
        return q;
      }),
      from = palm(o).clone();
    shots.lock(f, o);
    f.pose('guard', 500);
    for (let i = 0; i < N; i++) {
      const q = L[i];
      q.visible = true;
      o.pose(i % 2 ? 'cast' : 'cast2', 2200);
      sfx.shot(o.c);
      yield* tween(0.07, (t) => {
        q.position.lerpVectors(from, q.to, t);
        q.lookAt(f.chest());
      });
    }
    // not one of them gets there
    f.pose('cast', 1600);
    sfx.gong();
    sim.world = 0.03;
    impact(0.05, f.K.color, 4);
    yield* tween(0.25, (t) => (screen.sat = 1 - 0.8 * t));
    tag(f, 'Not yet');
    f.pose('idle', 200);
    const p = f.pos.clone(),
      side = clampToArena(p.clone().addScaledVector(s, 1.9).addScaledVector(n, 2.6));
    yield* tween(
      0.8,
      (t) => {
        f.pos.lerpVectors(p, side, t);
        L.forEach((q) => glow(q.position, 0.7, o.c, 0.6));
      },
      smooth,
    );
    sim.world = 1;
    screen.sat = 1;
    sfx.tick(0.6);
    if (a === f) {
      // past where he was. He is somewhere else now
      yield* tween(0.14, (t) => L.forEach((q) => q.position.copy(q.to).addScaledVector(n, -6 * t)));
      L.forEach((q) => {
        burst(q.position, 8, PARTICLE[o.c], 4, { size: 0.1, life: 0.5 });
        q.removeFromParent();
      });
      yield* settle(f, o);
    } else {
      // one of them had been under way for longer than he thought
      L.forEach((q) => q.removeFromParent());
      const q = L[0],
        A = f.pos.clone().addScaledVector(s, 5).setY(5);
      scene.add(q);
      q.scale.setScalar(2.2);
      yield* tween(0.2, (t) => {
        q.position.lerpVectors(A, f.chest(), t);
        q.lookAt(f.chest());
        glow(q.position, 2.4, o.c, 0.9);
      });
      q.removeFromParent();
      tag(o, 'That one was older');
      finish(o, f);
      yield* wait(0.7);
    }
  },

  /** Two of them and rather too many doors. */
  *doors(f, o, a) {
    const n = yield* square(f, o, 5),
      m = middle(f, o),
      d = a === f ? o : f;
    shots.tableau([f.pos, o.pos], n, 8, 1.6, 1.4);
    let g = Math.atan2(n.x, n.z);
    for (let i = 0; i < 5; i++) {
      // in here, out there, and always somebody just leaving
      const who = i % 2 ? o : f,
        foe = i % 2 ? f : o;
      g += 2.1;
      const out = clampToArena(foe.pos.clone().add(vec3(sin(g) * 2.2, 0, cos(g) * 2.2)), 9.5),
        q = who.pos.clone(),
        dir = direction(q, m);
      gate(q.clone().addScaledVector(dir, 0.5).setY(1.3), dir, { s: 1.1, life: 0.4 });
      sfx.whoosh(0.9);
      who.pose('dash', 1400);
      yield* tween(0.09, (t) => who.pos.lerpVectors(q, P.copy(q).addScaledVector(dir, 0.5), t));
      who.vis(false);
      who.pos.copy(out);
      gate(out.clone().setY(1.3), direction(out, foe.pos), { s: 1.1, life: 0.5 });
      yield* wait(0.07);
      who.face(foe.pos);
      who.yaw = who.yawTo;
      who.vis(true).pose('slW').snap();
      who.pose(i % 3 ? 'sl' : 'cross', 3000);
      if (i < 4) {
        foe.face(who.pos);
        foe.pose('parryR', 2400);
        parried(foe, who);
      }
      yield* wait(0.13);
    }
    // the next door opens in the wrong place, for one of them
    const c = d.pos.clone();
    gate(c.clone().setY(0.06), n, { s: 1.5, life: 0.5, flat: true });
    tag(d, 'Wrong door');
    d.pose('hang', 700);
    d.air = true;
    yield* tween(0.16, (t) => (d.pos.y = -2 * t));
    d.vis(false);
    const e = clampToArena(a.pos.clone().addScaledVector(direction(a.pos, m), 1.4));
    gate(e.clone().setY(4.2), n, { s: 1.5, life: 0.6, flat: true });
    a.pose('upW', 700);
    a.face(e);
    yield* wait(0.16);
    d.vis(true).pose('fly', 600);
    shots.lock(a, d);
    yield* tween(0.22, (t) => d.pos.copy(e).setY(4.2 - 3 * t), easeIn);
    a.pose('upper', 3200);
    finish(a, d, { vel: [8, 11] });
    yield* wait(0.7);
  },

  /** They settle it up there. */
  *flocks(f, o, a) {
    const n = yield* square(f, o, 5.5),
      m = middle(f, o),
      d = a === f ? o : f,
      N = 26,
      B = [...Array(N)].map((_, i) => {
        const b = thing(PROJECTILE_SHAPE.crow, projectileMaterial[i % 2 ? o.c : f.c]);
        b.g = rand(PI * 2);
        b.r = rand(1.2, 3);
        b.h = rand(2.5, 4.2);
        b.scale.setScalar(1.3);
        b.castShadow = false;
        return b;
      });
    shots.tableau([f.pos, o.pos], n, 9.5, 1.1, 2.3);
    f.pose('up', 700);
    o.pose('up', 700);
    sfx.rustle();
    yield* tween(1.5, (t) => {
      for (const [i, b] of B.entries()) {
        const s = i % 2 ? -1 : 1,
          w = b.g + s * t * 11,
          k = easeOut(min(1, t * 2.4)),
          r = b.r * (1 - 0.6 * max(0, t - 0.5));
        P.copy(i % 2 ? o.pos : f.pos).setY(1.5);
        P.lerp(vec3(m.x + cos(w) * r, b.h + sin(t * 20 + i) * 0.4, m.z + sin(w) * r), k);
        b.lookAt(P);
        b.rotateZ(sin(t * 60 + i) * 0.7);
        b.position.copy(P);
        if (t > 0.45 && random() < 0.05)
          burst(P, 5, PARTICLE[i % 2 ? o.c : f.c], 4, { size: 0.1, life: 0.9, grav: -2 });
      }
      if (t > 0.45 && random() < 0.2) sfx.slice();
    });
    // half of them come back
    tag(a, 'Mine are left');
    for (const [i, b] of B.entries())
      if ((i % 2 ? o : f) === d) {
        burst(b.position, 7, PARTICLE[d.c], 3, { size: 0.12, life: 1.1, grav: -5 });
        b.removeFromParent();
        b.off = true;
      }
    const S = B.map((b) => b.position.clone());
    a.pose('cast', 2000);
    d.pose('guard', 500);
    yield* tween(
      0.42,
      (t) =>
        B.forEach((b, i) => {
          if (b.off) return;
          P.lerpVectors(S[i], d.chest(), min(1, t * (0.8 + i * 0.02)));
          b.lookAt(P);
          b.position.copy(P);
        }),
      easeIn,
    );
    B.forEach((b) => b.removeFromParent());
    finish(a, d);
    yield* wait(0.7);
    return n;
  },

  /** Paint, and a great deal of water. */
  *washed(f, o, a) {
    const n = yield* square(f, o, 7),
      s = beside(n, 1),
      wall = pile(o.c),
      sea = pile(f.c),
      base = o.pos.clone().addScaledVector(n, -1.6),
      N = 120;
    shots.tableau([f.pos, o.pos], n, 9, 2);
    o.pose('slam', 1500);
    sfx.crumble();
    let fall = 0;
    const put = (k) => {
      for (let i = 0; i < N; i++) {
        const x = (i % 12) - 5.5,
          y = floor(i / 12);
        P.copy(base)
          .addScaledVector(s, x * 0.42)
          .setY(y * 0.4 - 4 * (1 - k) - fall * (y * 0.4));
        P.addScaledVector(n, fall * (1 + hash(i) * 2.4));
        wall.put(i, P, 0, 0, 0, 0.8 * (1 - fall * 0.6));
      }
      wall.count = N;
    };
    yield* tween(0.4, put, easeOut);
    f.pose('up1', 600);
    yield* wait(0.15);
    f.pose('cast', 1800);
    sfx.splash(1.3);
    const flood = (t) => {
      for (let i = 0; i < 200; i++) {
        const x = (i % 20) - 9.5,
          z = floor(i / 20),
          along = t * 7.5 - z * 0.42;
        P.copy(f.pos)
          .addScaledVector(n, max(0.6, along))
          .addScaledVector(s, x * 0.3);
        P.y = along > 0.6 ? 0.2 + max(0, 1.6 - z * 0.24) * (0.8 + 0.2 * sin(x + t * 12)) : -1;
        const tall = max(0.02, P.y);
        P.y = tall / 2;
        sea.put(i, P, 0, 0, 0, along > 0.6 ? 0.62 : 0, tall * 2, 0.85);
      }
      sea.count = 200;
    };
    yield* tween(0.5, (t) => {
      flood(t);
      put(1);
    });
    sfx.dissolve();
    yield* tween(0.35, (t) => {
      fall = t;
      put(1);
      flood(0.55 + t * 0.35);
      for (let i = 0; i < 5; i++) {
        P.copy(base).addScaledVector(s, rand(-2.4, 2.4)).setY(rand(2.4));
        puff(P.x, P.y, P.z, n.x * 3, 1, n.z * 3, 0.7, 0.24, PARTICLE[o.c], -8);
      }
    });
    wall.hide();
    if (a === f) {
      sea.hide();
      finish(f, o, { vel: [12, 6] });
      yield* wait(0.7);
    } else {
      // now all of the water is a little bit theirs
      tag(o, 'Now it is mine');
      o.pose('grab', 1500);
      const dyed = pile(o.c);
      yield* tween(0.4, (t) => {
        flood(0.9);
        for (let i = 0; i < 200; i++) {
          if (hash(i, 5) > t) continue;
          sea.getMatrixAt(i, M);
          dyed.setMatrixAt(i, M);
          sea.setMatrixAt(i, ZERO);
        }
        dyed.count = 200;
        dyed.instanceMatrix.needsUpdate = true;
      });
      sea.hide();
      dyed.hide();
      for (let i = 0; i < 12; i++) {
        P.copy(f.pos).addScaledVector(s, rand(-1.4, 1.4)).addScaledVector(n, rand(0.4, 1.6)).setY(0.1);
        burst(P.clone(), 16, PARTICLE[o.c], 8, { size: 0.22, life: 0.8, dir: n.clone().negate() });
      }
      finish(o, f, { vel: [10, 8] });
      yield* wait(0.7);
    }
  },

  /** One of them drinks, and the other one is not something to drink. */
  *drunk(f, o, a) {
    const n = yield* square(f, o, 4.4);
    shots.lock(f, o);
    f.pose('grab', 900);
    hit(f, o, { dmg: 10, pow: 1, react: ['open'] });
    sfx.heart(1);
    yield* tween(0.8, (t) => {
      for (let i = 0; i < 4; i++)
        thread(o.chest().add(vec3(0, (i - 1.5) * 0.2, 0)), palm(f), 0.05, 0.05, i / 4 < t * 1.2 ? o.c : f.c);
      P.lerpVectors(o.chest(), palm(f), (t * 5) % 1);
      glow(P, 0.9, o.c, 0.9);
    });
    // that did not taste right
    f.pose('gut', 1200);
    tag(f, 'Tastes wrong');
    f.shed(50, PARTICLE[o.c], 1, 2, 0.8);
    glow(f.chest(), 3, o.c, 0.9, 0.5);
    hit(o, f, { dmg: 12, pow: 1, react: ['gut', 'kneel'], c: o.c });
    yield* wait(0.45);
    if (a === o) yield* settle(o, f);
    else {
      // but there is a way to get rid of it
      f.pose('windR', 900);
      sfx.charge(0.3);
      yield* tween(0.3, (t) => glow(palm(f), 1 + t * 3, t % 0.1 < 0.05 ? o.c : f.c, 0.9));
      f.pose('cast', 3000);
      sfx.whoosh(1.3);
      for (let i = 0; i < 9; i++)
        thread(
          palm(f),
          o.chest().add(vec3(rand(-0.4, 0.4), rand(-0.6, 0.6), 0)),
          0.3,
          0.07,
          i % 2 ? o.c : f.c,
        );
      burst(palm(f), 60, PARTICLE[o.c], 14, { dir: n, size: 0.16, life: 0.5 });
      finish(f, o);
      yield* wait(0.7);
    }
  },

  /** It went in without any trouble. */
  *stuck(f, o, a) {
    const n = yield* square(f, o, 3.6),
      s = beside(n, 1),
      m = f.pos.clone().addScaledVector(n, 1.05);
    shots.lock(f, o);
    o.pose('slW', 700);
    f.pose('slam', 1800);
    sfx.crumble();
    for (let i = -2; i <= 2; i++)
      spike(
        'stone',
        m
          .clone()
          .addScaledVector(s, i * 0.5)
          .setY(0),
        1.9 - Math.abs(i) * 0.2,
        { tilt: 0.05, w: 1.3, life: 2 },
      );
    shake(0.25);
    yield* wait(0.24);
    const p = o.pos.clone();
    o.pose('sl', 2800);
    yield* tween(0.08, (t) => o.pos.lerpVectors(p, m.clone().addScaledVector(n, 1.3), t));
    slash(o, [0.5, 0], 2.2, m.clone().setY(1.3));
    parried(f, o, 1);
    rubble(m, 14, 5, 6);
    tag(o, 'Stuck');
    for (let i = 0; i < 3; i++) {
      o.pose(i % 2 ? 'brace' : 'grab', 700);
      o.shakeT = 0.12;
      sfx.thud(0.3);
      yield* wait(0.16);
    }
    if (a === f) {
      // he has the other end of the stone
      f.pose('gut', 2600);
      sfx.crumble();
      rubble(m, 50, 11, 6);
      burst(m.clone().setY(1.2), 60, PARTICLE.dust, 10, { dir: n, size: 0.26, life: 0.8 });
      finish(f, o, { vel: [13, 7] });
      yield* wait(0.7);
    } else {
      o.pose('bear', 900);
      sfx.charge(0.3);
      yield* tween(0.34, (t) => {
        for (let i = 0; i < 3; i++)
          glow(P.copy(m).addScaledVector(s, rand(-1, 1)).setY(rand(0.3, 2)), 0.8 + t, o.c, 1);
        shake(0.05 + t * 0.1);
      });
      o.pose('sl2', 3200);
      rubble(m, 60, 12, 8);
      burst(m.clone().setY(1.2), 60, PARTICLE[o.c], 12, { dir: n.clone().negate(), size: 0.18, life: 0.7 });
      finish(o, f, { vel: [12, 8] });
      yield* wait(0.7);
    }
  },

  /** They have met before. Professionally. */
  *colleagues(f, o, a) {
    yield* square(f, o, 5);
    const m = middle(f, o).setY(1.1),
      d = a === f ? o : f;
    shots.tableau([f.pos, o.pos], direction(f.pos, o.pos), 7, 1.5);
    music(0.3);
    f.pose('idle', 120);
    o.pose('idle', 120);
    yield* wait(0.3);
    f.pose('bow', 160);
    yield* wait(0.22);
    o.pose('bow', 160);
    tag(f, 'You again');
    // one light between them. It would be rude to start before it is out
    let out = 1;
    yield* tween(0.95, (t) => {
      out = 1 - max(0, t - 0.75) * 4;
      glow(m, 1.6 * out, f.c, 0.9);
      if (out > 0) puff(m.x, m.y, m.z, 0, 0.8, 0, 0.5, 0.12 * out, PARTICLE[random() < 0.5 ? f.c : o.c], 0);
      uniforms.uDark.value = 0.4 * min(1, t * 2);
    });
    sfx.tick(0.6);
    f.pose('slW', 1200);
    o.pose('slW', 1200);
    yield* wait(0.16);
    uniforms.uDark.value = 0;
    const p = f.pos.clone(),
      q = o.pos.clone();
    afterimage(f, 0.5);
    afterimage(o, 0.5);
    f.pose('sl', 3400);
    o.pose('sl', 3400);
    sfx.slice();
    impact(0.08, a.K.color, 4);
    yield* tween(0.1, (t) => {
      f.pos.lerpVectors(p, q, t * 0.92 + 0.04);
      o.pos.lerpVectors(q, p, t * 0.92 + 0.04);
    });
    music(1);
    arc(m, 3.4, a.c, [rand(6), rand(6), 0], 0.4);
    // backs to each other. One of them is only standing
    yield* wait(0.5);
    d.pose('kneel', 400);
    sfx.bell(1, 120);
    yield* wait(0.12);
    finish(a, d, { vel: [5, 8] });
    yield* wait(0.7);
  },

  /** The wrong side of the wind. */
  *downwind(f, o, a) {
    const n = yield* square(f, o, 6.6),
      d = a === f ? o : f,
      C = o.pos.clone().lerp(f.pos, 0.35);
    shots.tableau([f.pos, o.pos], n, 8.6, 1.9);
    o.pose('open', 900);
    sfx.dissolve();
    const cloud = (c, r, vx = 0, k = 14) => {
      for (let i = 0; i < k; i++) {
        const g = rand(PI * 2),
          q = Math.sqrt(random()) * r;
        puff(
          c.x + cos(g) * q,
          rand(0.2, 2.2),
          c.z + sin(g) * q,
          n.x * vx,
          rand(0.1, 0.6),
          n.z * vx,
          rand(0.5, 0.9),
          rand(0.1, 0.26),
          PARTICLE[o.c],
          0,
        );
      }
    };
    const from = o.pos.clone(),
      near = f.pos.clone().addScaledVector(n, 1.4);
    yield* tween(0.75, (t) => cloud(C.lerpVectors(from, near, t), 1 + t, -3));
    f.pose('guard', 500);
    yield* tween(0.2, () => cloud(C, 2));
    // it is only air
    f.pose('spin', 900);
    sfx.whoosh(1.5);
    for (let i = 0; i < 3; i++)
      arc(f.chest().addScaledVector(n, 0.8 + i * 0.6), 2.6 + i, f.c, [0, rand(6), 0], 0.4);
    yield* tween(0.35, (t) => cloud(C.lerpVectors(near, from, smooth(t)), 2, 9, 20));
    hit(f, o, { dmg: 14, pow: 1, c: o.c, react: ['gut'] });
    if (a === f) yield* settle(f, o);
    else {
      // as if that would hurt the one who made it
      tag(o, 'Breathes in');
      o.pose('up', 500);
      heal(o, 20);
      yield* tween(0.4, () => {
        for (let i = 0; i < 9; i++) {
          const g = rand(PI * 2);
          P.set(cos(g) * 2.4, rand(-0.6, 1.4), sin(g) * 2.4);
          const q = o.chest();
          puff(q.x + P.x, q.y + P.y, q.z + P.z, -P.x * 3, -P.y * 3, -P.z * 3, 0.32, 0.2, PARTICLE[o.c], 0);
        }
        glow(o.chest(), 2, o.c, 0.8);
      });
      yield* settle(o, f);
    }
    return d;
  },
};
const M = new THREE.Matrix4();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

export function* encounter(a, d) {
  const e = encounterOf(a.c, d.c);
  call(reactionName(a.c, d.c), null);
  yield* scenes[e.k](e.first ? a : d, e.first ? d : a, a);
  a.pose('idle', 160);
}
