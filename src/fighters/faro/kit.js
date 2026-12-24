import { build } from './body.js';
import * as THREE from 'three';
import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
  atan2,
  clamp,
  cos,
  floor,
  hash,
  hypot,
  max,
  rand,
  random,
  sin,
  smooth,
  vec3,
} from '../../core/math.js';
import { tmp, tmpQuat } from '../../core/scratch.js';
import { sim, together, tween, wait } from '../../core/sim.js';
import { clampToArena, dash, direction, hit, slash, strike, strikeSpot } from '../../fight/combat.js';
import { cardGeo, projectileMaterial, thing } from '../../fight/projectiles.js';
import { allIn, coin, coinGeo, coinMat, houseOfCards, houseWins } from './house.js';
import { blast } from '../../fx/blast.js';
import { rubble } from '../../fx/debris.js';
import { SHOWS, die, rollDie, throwOf } from '../../fx/dice.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { scene } from '../../render/renderer.js';
import { impact, shake } from '../../render/screen.js';
import { Vox, voxMat } from '../../render/voxels.js';
import { call, tag } from '../../ui/hud.js';
// Nothing he does is decided beforehand. The dice are really thrown, and sometimes they are not on his side.
const deck = (() => {
  const m = new THREE.InstancedMesh(cardGeo, projectileMaterial.luck, 52);
  m.frustumCulled = false;
  m.visible = false;
  m.layers.enable(1);
  scene.add(m);
  return m;
})();
const o3 = new THREE.Object3D();
/** Puts every card where `f(i, o)` says. */
const spread = (f) => {
  for (let i = 0; i < 52; i++) {
    o3.scale.setScalar(1);
    o3.rotation.set(0, 0, 0);
    f(i, o3);
    o3.updateMatrix();
    deck.setMatrixAt(i, o3.matrix);
  }
  deck.instanceMatrix.needsUpdate = true;
};

/** What the head says. It rolls first. */
export const show = (f, n, t = 0.35) => {
  f.shows = n;
  f.rolling = t;
};

const cupGeo = (() => {
  const v = new Vox();
  for (let y = 0; y < 22; y++) {
    const r = 11 - y * 0.18;
    for (let x = -12; x < 12; x++)
      for (let z = -12; z < 12; z++) {
        const q = hypot(x + 0.5, z + 0.5);
        if (q > r || (q < r - 1.6 && y < 20)) continue;
        const band = y == 2 || y == 3 || y == 17;
        v.set(x, y, z, band ? '#4dffa0' : hash(x, y, z) > 0.7 ? '#1c3329' : '#14241d', band ? 1.6 : 0);
      }
  }
  return v.geo(0.1);
})();
const cupMat = voxMat(0.1, { rough: 0.5, rim: '#1f7a4c' });

export const kit = {
  build,
  reset() {
    deck.visible = false;
  },

  aura(f, e) {
    const g = f.turning[0];
    if (g) {
      // it is never quite still, and every few seconds it has changed its mind
      if (!f.shows || (f.poseName == 'idle' && random() < 0.004 * e)) show(f, throwOf(), 0.3);
      if (f.rolling > 0) {
        f.rolling -= sim.dt;
        g.rotation.x += sim.dt * 17;
        g.rotation.y += sim.dt * 11;
      } else {
        const [x, y, z] = SHOWS[f.shows];
        tmpQuat.setFromEuler(o3.rotation.set(x, y, z));
        g.quaternion.slerp(tmpQuat, 0.24);
      }
    }
    if (random() < 0.16 * e) {
      const p = f.at(f.b.hd, tmp);
      puff(
        p.x + rand(-0.6, 0.6),
        p.y + rand(0, 0.9),
        p.z + rand(-0.6, 0.6),
        0,
        0.5,
        0,
        0.8,
        0.05,
        PARTICLE.luck,
        0,
      );
    }
  },

  impact(p, s) {
    burst(p, floor(26 * s), PARTICLE.luck, 7 * s + 3, { size: 0.1, life: 0.6 });
    if (s >= 0.8) burst(p, floor(14 * s), PARTICLE.gold, 6, { size: 0.12, life: 0.9, grav: -14, up: 1 });
  },

  sounds: {
    hit: () => sfx.tick(0.9),
    shot: () => sfx.rustle(0.6),
  },

  *dash(a, from, to) {
    // the pack closes on him here, and opens over there
    sfx.rustle(1);
    a.vis(false);
    deck.visible = true;
    yield* tween(0.2, (t) =>
      spread((i, o) => {
        const u = clamp(t * 1.5 - (i / 52) * 0.5);
        o.position.lerpVectors(from, to, smooth(u));
        o.position.y = 0.3 + ((i * 7) % 20) * 0.09 + sin(u * PI) * 0.4;
        o.rotation.set(t * 9 + i, i, t * 6);
      }),
    );
    deck.visible = false;
    a.pos.copy(to);
    a.vis(true).pose('idle', 700);
    burst(a.chest(), 18, PARTICLE.luck, 4, { size: 0.1, life: 0.4 });
  },

  *enter(f) {
    // a deck, spread in the air, closed again, and somebody behind it
    const c = f.chest(),
      y = f.yaw;
    deck.visible = true;
    sfx.rustle(1);
    yield* tween(0.7, (t) =>
      spread((i, o) => {
        const g = ((i - 25.5) / 26) * 2.4 * smooth(t),
          r = 0.5 + 1.1 * t;
        o.position.set(c.x + cos(y) * sin(g) * r, c.y + cos(g) * r - 0.5, c.z - sin(y) * sin(g) * r);
        o.rotation.set(PI / 2, 0, 0);
        o.rotation.order = 'YXZ';
        o.rotation.set(PI / 2, y, 0);
      }),
    );
    o3.rotation.order = 'XYZ';
    f.vis(true).pose('win').snap();
    show(f, 6, 0.7);
    sfx.chime(700);
    yield* tween(0.45, (t) =>
      spread((i, o) => {
        o.position.set(c.x + cos(i) * t * 4, c.y + sin(i * 3) * t * 2, c.z + sin(i) * t * 4);
        o.rotation.set(i + t * 5, i, t * 4);
        o.scale.setScalar(1 - t);
      }),
    );
    deck.visible = false;
    yield* wait(0.3);
    f.pose('idle', 90);
  },

  victory(f) {
    if (random() < 0.05) coin(f.pos.clone().add(vec3(rand(-2, 2), rand(5, 7), rand(-2, 2))));
  },

  specials: [
    function* cutTheDeck(a, d) {
      call('Cut the Deck', a);
      a.face(d.pos);
      a.pose('castW', 400);
      shots.duel(a, d);
      deck.visible = true;
      const from = a.at(a.handR);
      yield* tween(0.3, (t) =>
        spread((i, o) => {
          o.position.copy(from).y += 0.3 + i * 0.012 + sin(t * PI) * i * 0.02;
          o.rotation.y = t * 3 + i * 0.03;
        }),
      );
      a.pose('cast', 2000);
      sfx.rustle(1.4);
      const c = d.pos.clone().setY(0);
      let turn = 0,
        R = 2.4;
      const ringOf = (i, o, out = 0) => {
        const row = i % 4,
          g = (i / 52) * PI * 2 + turn * (row % 2 ? -1 : 1);
        o.position.set(c.x + cos(g) * (R + out), 0.4 + row * 0.62, c.z + sin(g) * (R + out));
        o.rotation.set(0, -g + PI / 2, row % 2 ? 0.5 : -0.5);
        o.scale.setScalar(1.25);
      };
      const goal = new THREE.Vector3();
      yield* tween(0.55, (t) => {
        turn += sim.dt * 6;
        spread((i, o) => {
          const u = smooth(clamp(t * 1.8 - (i / 52) * 0.8));
          ringOf(i, o);
          goal.copy(o.position);
          o.position.lerpVectors(from, goal, u);
          o.position.y += sin(u * PI) * 0.8;
        });
      });
      shots.flurry(d);
      // in, and out again, and every time a little further in
      for (let k = 0; k < 3; k++) {
        a.pose(k % 2 ? 'cast' : 'castW', 1200);
        sfx.whoosh(0.6);
        yield* tween(0.2, (t) => {
          turn += sim.dt * 14;
          R = 2.4 - sin(t * PI) * (1.5 + k * 0.2);
          spread(ringOf);
        });
        hit(a, d, { dmg: 13, pow: k ? 1 : 0, react: ['hit', 'hit2'] });
        d.pos.copy(c);
        for (let j = 0; j < 3; j++) slash(a, [rand(-1, 1), rand(6)], 1.5, d.chest());
        yield* tween(0.1, () => {
          turn += sim.dt * 9;
          R = 2.4;
          spread(ringOf);
        });
      }
      // squared up, one neat block again. He is inside it
      a.pose('seal', 900);
      yield* tween(0.24, (t) => {
        turn += sim.dt * 20;
        R = 2.4 + sin(t * PI) * 1.2;
        spread(ringOf);
      });
      a.pose('slam', 2600);
      yield* tween(0.07, (t) => {
        R = 2.4 * (1 - t) + 0.3;
        spread(ringOf);
      });
      impact(0.06, a.K.color, 1);
      hit(a, d, { dmg: 62, pow: 3, fin: 1, vel: [5, 10] });
      yield* tween(0.5, (t) =>
        spread((i, o) => {
          const g = i * 2.4;
          o.position.set(c.x + cos(g) * t * 7, 1 + sin(i) * 2 * t + 3 * t - 6 * t * t, c.z + sin(g) * t * 7);
          o.rotation.set(i + t * 12, i, t * 9);
          o.scale.setScalar(1.25 * (1 - t));
        }),
      );
      deck.visible = false;
    },

    function* snakeEyes(a, d) {
      call('Loaded Dice', a);
      if (a.pos.distanceTo(d.pos) < 4)
        yield* dash(a, clampToArena(d.pos.clone().addScaledVector(direction(d.pos, a.pos), 6)), {
          look: d.pos,
        });
      a.face(d.pos);
      a.pose('castW', 420);
      shots.border(a, d, 8);
      const n = direction(a.pos, d.pos),
        z = [die(2), die(2)];
      z.forEach((o) => o.scale.setScalar(0.4));
      yield* tween(0.45, (t) => {
        z.forEach((o, i) => {
          o.position.copy(a.at(a.handR)).y += 0.5 + i * 0.35;
          o.rotation.set(t * 12 + i, t * 9, i);
        });
        glow(a.at(a.handR), 0.8 + t, a.c, 0.6);
      });
      a.pose('cast', 2400);
      sfx.whoosh(1);
      const N = [throwOf(), throwOf()],
        mid = d.pos.clone().lerp(a.pos, 0.42).setY(0);
      yield* together(
        ...z.map((o, i) =>
          rollDie(o, a.at(a.handR), mid.clone().addScaledVector(n, i ? 1.05 : -1.05), {
            time: 0.95 + i * 0.25,
            high: 2.2,
            hops: 4,
            n: N[i],
          }),
        ),
        tween(0.3, (t) =>
          z.forEach((o) => (o.scale.setScalar(0.4 + 1.6 * t), (o.high = 0.7 * (0.2 + 0.8 * t)))),
        ),
      );
      const sum = N[0] + N[1];
      show(a, N[0]);
      // both of them look at it
      tag(a, sum == 2 ? 'Snake eyes' : sum == 12 ? 'Boxcars' : `${sum}`);
      sfx.chime(sum == 2 ? 220 : 400 + sum * 50);
      yield* tween(0.4, () => z.forEach((o, i) => glow(o.position, 1.2 + N[i] * 0.25, a.c, 0.5)));
      if (sum == 2) {
        // the house pays too
        a.pose('open', 600);
        d.pose('taunt', 300);
        yield* wait(0.25);
        const p = z.map((o) => o.position.clone());
        yield* tween(0.18, (t) => z.forEach((o, i) => o.position.lerpVectors(p[i], a.chest(), t)));
        blast(a.chest(), a.c, 1);
        a.hp = max(1, a.hp - 45);
        a.pose('hit2', 900);
        shake(0.5);
        sfx.boom(0.8);
        z.forEach((o) => o.removeFromParent());
        yield* wait(0.25);
        // and then he does it by hand
        yield* dash(a, strikeSpot(a, d), { look: d.pos });
        yield* strike(a, d, 'sl', { dmg: 60, pow: 2, fin: 1, vel: [7, 6] });
        yield* wait(0.3);
        return;
      }
      // everything that came up goes in, one after the other
      const big = sum > 8;
      for (let i = 0; i < 2; i++) {
        const o = z[i],
          p = o.position.clone();
        a.pose(i ? 'slam' : 'cast2', 1800);
        yield* tween(0.2, (t) => {
          o.position.lerpVectors(p, d.chest(), t).y += sin(t * PI) * (1 + N[i] * 0.3);
          o.rotation.x += 0.5;
          o.rotation.z += 0.3;
        });
        o.removeFromParent();
        blast(d.chest(), a.c, 0.4 + N[i] * 0.12);
        burst(d.chest(), 12 * N[i], PARTICLE.luck, 5 + N[i], { size: 0.14, life: 0.6 });
        sfx.boom(0.2 + N[i] * 0.12);
        if (i && big) impact(0.07, a.K.color, 2);
        hit(a, d, {
          dmg: 22 + N[i] * 9 + (sum == 12 ? 14 : 0),
          pow: i ? 3 : 1,
          fin: i,
          vel: i ? [4 + N[i], 5 + N[i]] : undefined,
        });
        yield* wait(0.12);
      }
      yield* wait(0.4);
    },

    function* shellGame(a, d) {
      call('Which One', a);
      const c = d.pos.clone().setY(0),
        n = direction(d.pos, a.pos),
        g0 = atan2(n.x, n.z),
        cups = [0, 1, 2].map(() => thing(cupGeo, cupMat)),
        slot = [0, 1, 2].map((i) => i),
        spot = (k, r = 3.1) =>
          vec3(c.x + sin(g0 + (k * PI * 2) / 3) * r, 0, c.z + cos(g0 + (k * PI * 2) / 3) * r);
      yield* dash(a, clampToArena(spot(0)), { look: d.pos });
      a.pose('bow', 400);
      shots.above(a, d);
      const at = cups.map((_, i) => clampToArena(spot(i), 10));
      yield* tween(0.35, (t) => cups.forEach((o, i) => o.position.copy(at[i]).setY(6 * (1 - t * t))));
      a.vis(false);
      sfx.thud(1);
      shake(0.3);
      cups.forEach((o) => burst(o.position, 14, PARTICLE.dust, 4, { size: 0.2, life: 0.6 }));
      // watch closely
      for (let k = 0; k < 4; k++) {
        const x = floor(rand(3)),
          y = (x + 1) % 3,
          p = cups[x].position.clone(),
          q = cups[y].position.clone();
        sfx.whoosh(0.5);
        yield* tween(0.2, (t) => {
          const s = sin(t * PI) * 1.1,
            u = smooth(t);
          cups[x].position.lerpVectors(p, q, u).addScaledVector(p.clone().sub(c).normalize(), s);
          cups[y].position.lerpVectors(q, p, u).addScaledVector(q.clone().sub(c).normalize(), -s * 0.4);
          d.face(cups[x].position);
        });
        [slot[x], slot[y]] = [slot[y], slot[x]];
      }
      // they pick one. It is a good guess
      const g = 1 + floor(rand(2)),
        o = cups[g];
      d.face(o.position);
      shots.flurry(d);
      const p0 = d.pos.clone(),
        to = o.position.clone().addScaledVector(direction(o.position, p0), 1.7);
      d.pose('windR', 700);
      yield* tween(0.18, (t) => d.pos.lerpVectors(p0, to, t));
      d.pose('cross', 2400);
      sfx.thud(0.7);
      const y0 = o.position.clone();
      yield* tween(0.26, (t) => {
        o.position.copy(y0).y = 3.4 * smooth(t);
        o.rotation.x = -t * 0.5;
      });
      // one card, face down
      burst(y0.setY(0.4), 20, PARTICLE.luck, 3, { size: 0.12, life: 0.7 });
      sfx.chime(330);
      d.pose('open', 300);
      yield* wait(0.3);
      const h = cups[0],
        m = direction(h.position, d.pos);
      a.pos.copy(h.position).setY(0);
      a.vis(true).face(d.pos);
      show(a, 1);
      a.pose('slW', 900).snap();
      rubble(h.position, 24, 7, 7);
      cups.forEach((q) => {
        burst(q.position.clone().add(vec3(0, 1, 0)), 30, PARTICLE.luck, 6, { size: 0.16, life: 0.6 });
        q.removeFromParent();
      });
      sfx.crumble();
      const p1 = a.pos.clone(),
        p2 = d.pos.clone().addScaledVector(m, -a.K.reach);
      yield* tween(0.12, (t) => a.pos.lerpVectors(p1, p2, t));
      yield* strike(a, d, 'sl', { dmg: 34, pow: 1, react: ['open'] });
      yield* strike(a, d, 'upper', { dmg: 66, pow: 3, fin: 1, vel: [4, 11] });
      yield* wait(0.45);
    },
  ],

  *execution(a, d, last) {
    // a coin, a long way up. Everybody has time to think about it
    shots.grim(a, d);
    a.pose('taunt', 260);
    const o = thing(coinGeo, coinMat),
      p = a.at(a.handL);
    o.scale.setScalar(0.5);
    sfx.chime(900);
    yield* tween(1, (t) => {
      o.position.copy(p).y += sin(t * PI) * 2.6;
      o.rotation.set(t * 34, 0, 0);
      glow(o.position, 0.5, a.c, 0.4);
    });
    show(a, 1);
    sfx.tick(1);
    o.rotation.set(0, 0, 0);
    hit(a, d, { dmg: 40, pow: 1, quiet: 1, mercy: 1, react: ['kneel'] });
    yield* tween(0.45, () => o.position.copy(a.at(a.handL)).add(vec3(0, 0.15, 0)));
    // it does not matter what it was
    o.removeFromParent();
    a.pose('slamW', 900);
    yield* wait(0.22);
    a.pose('slam', 3200);
    slash(a, [-PI / 2, 0, 0], 2.4);
    yield* wait(0.05);
    for (let i = 0; i < 16; i++) coin(d.chest(), 5);
    last({ vel: [6, 8] });
  },

  ultimates: [houseWins, houseOfCards, allIn],
};
