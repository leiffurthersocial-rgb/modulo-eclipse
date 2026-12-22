import { sfx } from '../audio/sfx.js';
import { shots } from '../camera/shots.js';
import {
  PI,
  abs,
  clamp,
  cos,
  easeIn,
  easeOut,
  hash,
  hypot,
  lerp,
  max,
  min,
  rand,
  random,
  sin,
  smooth,
  vec3,
} from '../core/math.js';
import { run, sim, together, tween, wait } from '../core/sim.js';
import { afterimage } from '../fx/afterimage.js';
import { blast } from '../fx/blast.js';
import { rubble } from '../fx/debris.js';
import { beam, beams, ring } from '../fx/decals.js';
import { SCORCH } from '../fx/elements.js';
import { glow } from '../fx/halos.js';
import { PARTICLE, burst, puff } from '../fx/particles.js';
import { impact, screen, shake } from '../render/screen.js';
import { Vox, voxMat } from '../render/voxels.js';
import { call, cine, tag } from '../ui/hud.js';
import { ARENAS, arena, braziers, pillars } from '../world/arenas.js';
import { REST, colossus, hideColossus } from '../world/colossus.js';
import { topple } from '../world/destruction.js';
import { crater, wave } from '../world/floor.js';
import { other } from './bout.js';
import { charge, clampToArena, dash, direction, evade, hit, slip, strike, strikeSpot } from './combat.js';
import { deal } from './deck.js';
import { sprint } from './executions.js';
import { launch } from './finale.js';
import { thing } from './projectiles.js';
// Things that happen to both of them: a chest with a relic in it, something huge that wants them gone,
// and what can be torn out of the arena or thrown and called back.

const wood = voxMat(0.07, { rough: 0.7 });
const chestBox = new Vox()
  .box(-9, 0, -6, 8, 8, 5, (x, y, z) =>
    abs(x + 0.5) > 7 || y == 8 || y == 0 ? '#d8a24a' : (x + 9) % 4 ? '#6a4230' : '#54342a',
  )
  .box(-7, 8, -4, 6, 8, 3, ['#ffe6a0', 3])
  .box(-2, 4, 6, 1, 7, 6, ['#ffe6a0', 1.6])
  .geo(0.07);
const chestLid = new Vox()
  .box(-9, 0, 0, 8, 4, 11, (x, y, z) =>
    y == 4 && (z == 0 || z == 11)
      ? undefined
      : abs(x + 0.5) > 7 || y == 0
        ? '#d8a24a'
        : (x + 9) % 4
          ? '#7a4c36'
          : '#5e3a2c',
  )
  .geo(0.07);
const keg = new Vox();
for (let y = 0; y < 12; y++)
  for (let x = -6; x < 6; x++)
    for (let z = -6; z < 6; z++)
      if (hypot(x + 0.5, z + 0.5) < (y > 1 && y < 10 ? 5.9 : 5.1))
        keg.set(x, y, z, y == 2 || y == 9 ? '#3a3034' : hash(x + 9, 1, z) > 0.5 ? '#a8362b' : '#8e2d26');
keg.box(-1, 12, -1, 0, 13, 0, ['#ffe08a', 4]);
const kegGeo = keg.geo(0.07);
const totem = new Vox().cb(12, 0, 1, 12, '#5a4a3c');
for (let k = 0; k < 3; k++)
  totem
    .cb(8 - k, 2 + k * 8, 8 + k * 8, 8 - k, k % 2 ? '#4a7a5c' : '#7a6a4c')
    .box(-3, 5 + k * 8, 3, -2, 6 + k * 8, 4, ['#b8ffc8', 3])
    .box(1, 5 + k * 8, 3, 2, 6 + k * 8, 4, ['#b8ffc8', 3]);
totem.box(-8, 20, -1, 7, 21, 0, '#d8a24a').cb(4, 26, 28, 4, ['#b8ffc8', 3]);
const totemGeo = totem.geo(0.07);
const lamp = new Vox()
  .cb(8, 0, 1, 8, '#3a3444')
  .cb(6, 2, 8, 6, (x, y, z) => (abs(x + 0.5) > 2 && abs(z + 0.5) > 2 ? '#4a4458' : ['#a8e8ff', 3]))
  .cb(8, 9, 10, 8, '#3a3444')
  .cb(2, 11, 13, 2, '#d8a24a')
  .geo(0.06);
const beast = new Vox()
  .box(-6, 5, -4, 5, 15, 3, (x, y, z) => (hash(x, y, z) > 0.8 ? '#8a9080' : '#6a6f68'))
  .box(-5, 13, 3, 4, 19, 8, (x, y, z) => (hash(x, y, z) > 0.75 ? '#9aa090' : '#7a7d74'))
  .box(-4, 16, 9, -2, 17, 9, ['#ffb25e', 4])
  .box(1, 16, 9, 3, 17, 9, ['#ffb25e', 4])
  .box(-10, 2, -2, -7, 13, 3, '#5a5e58')
  .box(6, 2, -2, 9, 13, 3, '#5a5e58')
  .box(-5, 0, -3, -2, 4, 2, '#4a4438')
  .box(1, 0, -3, 4, 4, 2, '#4a4438')
  .geo(0.09);

// Each one: (a, d, p) for the one who opened the chest, the other one, and where it stood
const RELICS = [
  // Powder: thrown, and sometimes thrown back
  function* powder(a, d, p) {
    call('Powder Keg', a);
    const o = thing(kegGeo, wood);
    a.pose('up', 400);
    yield* tween(0.35, (t) => o.position.copy(a.pos).setY(t * a.tall));
    const toss = function* (f, t, T) {
      f.face(t.pos);
      f.pose('slam', 1400);
      sfx.whoosh(0.8);
      const s = o.position.clone(),
        e = t.pos.clone().setY(0.9);
      yield* tween(T, (u) => {
        o.position.lerpVectors(s, e, u).y += sin(u * PI) * 2.2;
        o.rotation.x += 14 * sim.dt;
        puff(o.position.x, o.position.y + 0.9, o.position.z, 0, 2, 0, 0.4, 0.09, PARTICLE.fire, 1);
      });
    };
    shots.wide(a, d);
    yield* toss(a, d, 0.55);
    let w = a,
      l = d;
    if (random() < 0.4) {
      // caught, looked at, returned
      d.pose('grab', 1200);
      tag(d, 'No, thank you');
      yield* tween(0.22, () => o.position.copy(d.pos).setY(d.tall));
      yield* toss(d, a, 0.42);
      w = d;
      l = a;
    }
    const q = l.pos.clone().setY(0.6);
    o.removeFromParent();
    impact(0.08, '#ffd090');
    blast(q, 'fire', 2);
    burst(q, 120, PARTICLE.fire, 11, { size: 0.24, life: 0.9 });
    burst(q, 60, PARTICLE.dust, 7, { size: 0.4, life: 1.6, grav: -1 });
    crater(q.x, q.z, 2.6, 0.5, 1.7, SCORCH.fire);
    rubble(q, 60, 8, 10);
    wave(q, 0.8, 15);
    sfx.boom(1.4);
    shake(0.8);
    hit(w, l, { dmg: 86, pow: 3, fin: 1, c: 'fire', vel: [9, 11] });
    yield* wait(0.5);
  },
  // A totem that mends whoever set it, for as long as nobody knocks it over
  function* mending(a, d, p) {
    call('Totem of Mending', a);
    const o = thing(totemGeo, wood);
    o.position.copy(p);
    a.pose('up', 400);
    yield* tween(0.3, (t) => o.scale.setScalar(max(0.01, easeOut(t))));
    a.pose('guard', 200);
    sfx.chime(520);
    let up = true,
      n = 0;
    run(
      (function* () {
        let t = 0;
        while (up) {
          const dt = yield;
          t += dt;
          if (a.hp > 0 && a.pos.distanceTo(p) < 4.5) {
            a.hp = min(1000, a.hp + 34 * dt);
            if (random() < 0.5) a.shed(1, PARTICLE.wind, 0.3, 1.6, 0.8);
          }
          if (t > n) {
            n += 0.7;
            ring(p, 4.4, 'wind', 0.7);
          }
          glow(p.clone().setY(1.9), 1.5, 'wind', 0.5);
        }
      })(),
    );
    d.face(a.pos);
    d.pose('guard', 300);
    shots.lock(a, d);
    yield* wait(0.5);
    // d wants it gone; a stands in the way twice
    for (let i = 0; i < 2; i++) {
      yield* dash(d, strikeSpot(d, a), { look: a.pos });
      a.face(d.pos);
      yield* strike(d, a, d.K.combo[i], { dmg: 16, pow: 1, rest: 0.05 });
      yield* strike(a, d, a.K.combo[i + 1], { dmg: 24, pow: 1, rest: 0.1 });
    }
    yield* dash(d, clampToArena(p.clone().addScaledVector(direction(p, d.pos), 1.2)), { look: p });
    d.face(p);
    d.pose('kickW', 900);
    yield* wait(0.14);
    d.pose('kick', 3000);
    yield* wait(0.05);
    up = false;
    o.removeFromParent();
    rubble(p.clone().setY(0.8), 30, 7, 7);
    burst(p.clone().setY(1), 60, PARTICLE.wind, 7, { size: 0.12, life: 0.8 });
    sfx.crumble();
    shake(0.4);
    // busy with that, they do not see this
    yield* dash(a, strikeSpot(a, d), { look: d.pos });
    yield* strike(a, d, a.K.combo[4], { dmg: 62, pow: 2, fin: 1, vel: [10, 5], rest: 0.35 });
  },
  // Everything that has been knocked loose in this fight goes into the lamp, and then into whoever holds it
  function* lantern(a, d, p) {
    call('Lantern of the Lost', a);
    const o = thing(lamp, wood),
      c = p.clone().setY(2.2);
    a.pose('up1', 300);
    shots.wide(a, d);
    sfx.drone();
    yield* tween(1.3, (t) => {
      o.position.copy(p).y = 1 + smooth(min(1, t * 2)) * 1;
      o.rotation.y = t * 6;
      for (let i = 0; i < 8; i++) {
        const g = rand(PI * 2),
          r = rand(3, 9);
        puff(
          c.x + cos(g) * r,
          rand(0.1, 0.6),
          c.z + sin(g) * r,
          -cos(g) * r * 1.1,
          1.4,
          -sin(g) * r * 1.1,
          0.9,
          0.09,
          PARTICLE[random() < 0.5 ? a.c : 'snow'],
          0,
          0,
        );
      }
      if (random() < 0.4) d.shed(2, PARTICLE.snow, 0.4, 1, 0.8);
      glow(c, 1.5 + t * 4, 'ice', 0.8);
      charge(a, 40 * sim.dt);
      d.pose('winded', 120);
    });
    o.removeFromParent();
    burst(c, 80, PARTICLE.snow, 8, { size: 0.12, life: 0.8 });
    sfx.glass(1);
    a.shed(60, PARTICLE[a.c], 1, 2, 0.8);
    // three souls with somewhere to be
    a.pose('cast2', 1500);
    for (let i = 0; i < 3; i++)
      run(
        (function* () {
          const s = c.clone();
          yield* tween(0.4 + i * 0.14, (t) => {
            const e = d.chest(),
              x = lerp(s.x, e.x, t) + sin(t * PI) * (i - 1) * 3,
              y = lerp(s.y, e.y, t) + sin(t * PI) * 1.5,
              z = lerp(s.z, e.z, t);
            glow(vec3(x, y, z), 1.5, 'ice', 1);
            for (let j = 0; j < 4; j++)
              puff(x, y, z, rand(-1, 1), rand(-1, 1), rand(-1, 1), 0.4, 0.14, PARTICLE.snow, 0);
          });
          if (d.hp > 0)
            hit(a, d, {
              dmg: i < 2 ? 20 : 34,
              pow: i < 2 ? 1 : 2,
              fin: i == 2,
              c: 'ice',
              vel: i == 2 ? [9, 6] : undefined,
            });
        })(),
      );
    yield* wait(1.05);
  },
  // A small stone animal with one idea
  function* ram(a, d, p) {
    call('The Little Mountain', a);
    const o = thing(beast, wood);
    o.position.copy(p);
    a.pose('taunt', 200);
    sfx.crumble();
    yield* tween(0.35, (t) => o.scale.set(1, max(0.01, easeOut(t)), 1));
    shots.lock(a, d);
    const go = function* (to, T, hop = 0.35) {
      const s = o.position.clone();
      o.lookAt(to.x, o.position.y, to.z);
      let k = 0;
      yield* tween(T, (t, e) => {
        o.position.lerpVectors(s, to, t).y = abs(sin(e * 16)) * hop;
        o.rotation.z = sin(e * 16) * 0.12;
        if (e * 16 > (k + 1) * PI) {
          k++;
          shake(0.16);
          sfx.thud(0.4);
          burst(o.position.clone().setY(0.1), 8, PARTICLE.dust, 3, { size: 0.24, life: 0.7, grav: -1 });
        }
      });
    };
    d.face(o.position);
    d.pose('guard', 300);
    yield* wait(0.15);
    // the first charge misses
    const n = direction(o.position, d.pos),
      past = clampToArena(d.pos.clone().addScaledVector(n, 4), 10).setY(0);
    run(
      (function* () {
        yield* wait(0.32);
        slip(d, a, 0);
      })(),
    );
    yield* go(past, 0.75);
    tag(d, 'Too slow');
    d.face(a.pos);
    yield* dash(a, strikeSpot(a, d), { look: d.pos });
    yield* strike(a, d, a.K.combo[0], { dmg: 22, pow: 1 });
    yield* strike(a, d, a.K.combo[1], { dmg: 22, pow: 1 });
    // the second comes from behind
    yield* go(d.pos.clone().addScaledVector(direction(d.pos, o.position), 0.7).setY(0), 0.45, 0.2);
    rubble(o.position.clone().setY(0.8), 34, 7, 8);
    o.removeFromParent();
    sfx.boom(0.9);
    const m = direction(o.position, d.pos);
    hit(a, d, { dmg: 60, pow: 2, fin: 1, c: 'grav', vel: [4, 10] });
    launch(d, m.x * 7, 10, m.z * 7);
    yield* wait(0.5);
  },
];

/** A chest comes down in the middle. Whoever gets there first has what is in it. */
export function* relic(a, d) {
  const p = clampToArena(
      a.pos
        .clone()
        .lerp(d.pos, 0.5)
        .add(vec3(rand(-1, 1), 0, rand(-1, 1))),
      3,
    ).setY(0),
    n = direction(a.pos, d.pos);
  for (const [f, s] of [
    [a, -1],
    [d, 1],
  ])
    run(dash(f, clampToArena(p.clone().addScaledVector(n, 5.2 * s)), { look: p }));
  yield* wait(0.45);
  const box = thing(chestBox, wood),
    lid = thing(chestLid, wood);
  const set = (y, open = 0) => {
    box.position.copy(p).setY(y);
    lid.position.set(p.x, y + 0.63, p.z - 0.42);
    lid.rotation.x = -open * 1.9;
  };
  shots.wide(a, d);
  a.pose('guard', 200);
  d.pose('guard', 200);
  sfx.chime(880);
  yield* tween(
    0.55,
    (t) => {
      set(9 * (1 - t));
      glow(box.position, 2.5, 'sun', 0.7);
      puff(
        p.x + rand(-0.4, 0.4),
        9 * (1 - t) + 1,
        p.z + rand(-0.4, 0.4),
        0,
        3,
        0,
        0.6,
        0.08,
        PARTICLE.gold,
        0,
      );
    },
    easeIn,
  );
  set(0);
  rubble(p, 24, 5, 7);
  crater(p.x, p.z, 1.3, 0.14, 0.6);
  wave(p, 0.4);
  sfx.thud(1);
  shake(0.4);
  ring(p, 3, 'sun', 0.5);
  yield* wait(0.16);
  // both run for it
  shots.lock(a, d);
  yield* together(
    sprint(a, p.clone().addScaledVector(n, -1.05), 10),
    sprint(d, p.clone().addScaledVector(n, 1.7), 8.2),
  );
  a.face(d.pos);
  d.face(a.pos);
  yield* strike(a, d, 'kick', { dmg: 12, pow: 1, stay: 1, rest: 0 });
  const b = d.pos.clone(),
    e = clampToArena(p.clone().addScaledVector(n, 4.6));
  d.pose('gut', 700);
  yield* tween(0.2, (t) => d.pos.lerpVectors(b, e, easeOut(t)));
  a.pose('grab', 500);
  sfx.crumble();
  yield* tween(0.3, (t) => {
    set(0, easeOut(t));
    glow(p.clone().setY(0.9), 2 + t * 4, 'sun', 1);
    burst(p.clone().setY(0.7), 5, PARTICLE.gold, 5, { size: 0.07, life: 0.9, up: 3, grav: -6 });
  });
  run(
    (function* () {
      yield* wait(0.8);
      yield* tween(0.3, (t) => [box, lid].forEach((o) => o.scale.setScalar(max(0.01, 1 - t))));
      box.removeFromParent();
      lid.removeFromParent();
      box.scale.setScalar(1);
      lid.scale.setScalar(1);
    })(),
  );
  yield* RELICS[deal('relic', RELICS.length)](a, d, clampToArena(p.clone().addScaledVector(n, -0.2)).setY(0));
}

/** The arena's own giant. For half a minute they are on the same side. */
export function* awaken(a, d) {
  cine(true);
  const G = colossus(),
    { head, body, hands } = G,
    H = vec3(0, 7.2, -15.5),
    parts = [head, body, ...hands],
    arm = vec3(),
    UP = vec3(0, 1, 0),
    at = hands.map((_, i) => REST[i].clone());
  let sink = 1,
    e = 0,
    roll = 0;
  const place = () => {
    e += sim.dt;
    const y = -17 * sink;
    head.position.set(H.x + sin(e * 0.9) * 0.4, H.y + y + sin(e * 1.3) * 0.25, H.z);
    head.rotation.set(0.12 + roll, sin(e * 0.7) * 0.12, roll * 0.5);
    body.position.set(0, H.y - 3.2 + y, H.z - 1);
    hands.forEach((o, i) => {
      o.position.copy(at[i]).setY(at[i].y + y);
      // The arm always leads back to its own shoulder
      arm
        .set(i ? 9 : -9, H.y - 3 + y, H.z - 2)
        .sub(o.position)
        .normalize();
      o.quaternion.setFromUnitVectors(UP, arm);
    });
  };
  place();
  parts.forEach((o) => {
    o.visible = true;
    o.castShadow = true;
  });
  a.face(head.position);
  d.face(head.position);
  a.pose('guard', 200);
  d.pose('guard', 200);
  shots.giant(vec3(0, 0, -2), 4.4, 0.25);
  sfx.drone();
  sfx.crumble();
  yield* tween(
    1.5,
    (t) => {
      sink = 1 - t;
      place();
      screen.trauma = max(screen.trauma, 0.4);
      for (let i = 0; i < 5; i++)
        puff(
          rand(-9, 9),
          rand(-1, 1),
          -12.5,
          rand(-1, 1),
          rand(2, 6),
          rand(0, 2),
          1.2,
          rand(0.2, 0.5),
          PARTICLE.dust,
          -4,
        );
    },
    easeOut,
  );
  sink = 0;
  call(ARENAS[arena].giant, null);
  sfx.roar();
  shake(0.6);
  // Where each of them will be when the first hand comes down
  const spots = [a, d].map((f, i) => clampToArena(vec3(i ? 3.2 : -3.2, 0, -2.4), 9));
  yield* together(
    tween(0.7, place),
    dash(a, spots[0], { look: H }),
    (function* () {
      yield* wait(0.15);
      yield* dash(d, spots[1], { look: H });
    })(),
  );
  const slam = function* (i, f) {
    const s = at[i].clone(),
      t = f.pos.clone(),
      top = t.clone().setY(8.5);
    yield* tween(
      0.5,
      (u) => {
        at[i].lerpVectors(s, top, u);
        ring0(t, u);
        place();
      },
      smooth,
    );
    yield* tween(0.12, place);
    run(slipAway(f, i));
    yield* tween(
      0.14,
      (u) => {
        at[i].lerpVectors(top, t, u).y = lerp(8.5, 1.7, u);
        place();
      },
      easeIn,
    );
    blast(t.clone().setY(0.3), 'white', 1.3);
    crater(t.x, t.z, 2.8, 0.5, 0.7);
    rubble(t, 60, 8, 9);
    wave(t, 0.9, 14);
    burst(t.clone().setY(0.2), 60, PARTICLE.dust, 8, { size: 0.4, life: 1.4, grav: -1 });
    sfx.boom(1.3);
    shake(0.8);
    sim.stop = 0.1;
  };
  const ring0 = (p, u) => random() < 0.25 && ring(p, 2.8 - u, 'fire', 0.3);
  function* slipAway(f, i) {
    slip(f, { pos: H }, i);
    const p = f.pos.clone(),
      q = clampToArena(p.clone().add(vec3(i ? -2.6 : 2.6, 0, 1.4)), 9);
    yield* tween(0.18, (t) => (f.pos.lerpVectors(p, q, easeOut(t)).y = 0));
    f.pose('crouch', 900);
  }
  yield* slam(0, a);
  // the hand is stuck for a moment, and both of them have the same thought
  const wound = (p, f, s = 1) => {
    burst(p, 26, PARTICLE[f.c], 8, { size: 0.12, life: 0.5 });
    burst(p, 14, PARTICLE.gold, 9, { size: 0.06, life: 0.4, grav: -12 });
    rubble(p, 8, 5, 6);
    glow(p, 2.6 * s, f.c, 1, 0.18);
    sfx.hit(1, f.c);
    G.mat.u.uFlash.value.setRGB(...f.K.light).multiplyScalar(0.2);
    sim.stop = 0.06;
    shake(0.25);
    charge(f, 4);
  };
  shots.giant(vec3(0, 0, -1), 3.4, -0.3);
  const cut = function* (f, i, k) {
    const c = at[i].clone().setY(0);
    for (let j = 0; j < k; j++) {
      const g = PI * 0.5 + (f === a ? -1 : 1) * (0.5 + j * 0.45);
      afterimage(f, 0.3);
      f.pos.set(c.x + cos(g) * 2.7, 0, c.z + sin(g) * 2.7);
      f.face(c);
      f.pose(f.K.bareFists ? 'windR' : 'slW', 1200);
      yield* tween(0.07, () => place());
      f.pose(f.K.bareFists ? 'cross' : j % 2 ? 'sl2' : 'sl', 3000);
      sfx.swing(f.c);
      yield* wait(0.05);
      wound(f.chest().lerp(c.clone().setY(1.5), 0.55), f);
    }
  };
  yield* together(cut(a, 0, 4), cut(d, 0, 4), tween(0.75, place));
  yield* together(
    slam(1, d),
    (function* () {
      const s = at[0].clone();
      yield* tween(0.5, (t) => at[0].lerpVectors(s, REST[0], smooth(t)));
    })(),
  );
  // up its arm, one on each side, and into the face
  tag(a, 'Together');
  tag(d, 'Together');
  shots.giant(vec3(0, 0, -4), 6, 0.2);
  const leap = function* (f, x) {
    const p = f.pos.clone(),
      q = vec3(x, 6.6, -10.6);
    f.air = true;
    f.pose('duck', 900);
    yield* wait(0.12);
    wave(p, 0.3);
    f.pose('slamW', 500);
    f.face(H);
    yield* tween(
      0.42,
      (t) => (f.pos.lerpVectors(p, q, easeOut(t)).y = lerp(0, 6.6, easeOut(t)) + sin(t * PI) * 1.4),
    );
    yield* wait(0.1);
    f.pose('cast2', 2200);
  };
  yield* together(leap(a, -2.2), leap(d, 2.2), tween(0.65, place));
  const face = () => head.position.clone().add(vec3(0, 0.2, 3));
  sfx.beam(0.8);
  impact(0.06, '#ffffff');
  yield* tween(0.75, (t, s) => {
    place();
    roll = -0.25 * t + sin(s * 50) * 0.03;
    [a, d].forEach((f, i) => {
      beam(beams[i], f.at(f.handR), face(), 0.24 + 0.05 * sin(s * 44), f.c);
      burst(face(), 5, PARTICLE[f.c], 10, { size: 0.14, life: 0.5 });
      f.shakeT = 0.04;
    });
    G.mat.u.uFlash.value.setRGB(1, 0.9, 0.8).multiplyScalar(t * 0.25);
    screen.trauma = max(screen.trauma, 0.4);
  });
  beams.forEach((b) => (b.visible = false));
  impact(0.1, '#ffe6d0');
  blast(face(), a.c, 2.4);
  blast(face(), d.c, 2);
  sfx.boom(1.4);
  sfx.roar();
  sim.stop = 0.2;
  charge(a, 14);
  charge(d, 14);
  // it goes back down. One of them is already thinking of something else
  let turned = false;
  const back = [a, d].map((f, i) => [f, f.pos.clone(), clampToArena(vec3(i ? 1.4 : -1.4, 0, -1.5))]);
  shots.wide(a, d);
  yield* tween(1.15, (t) => {
    sink = t * t;
    roll = -0.25 - t * 0.5;
    G.mat.u.uDis.value = clamp(t * 1.5 - 0.6);
    place();
    for (const [f, p, q] of back) {
      const u = min(1, t * 2.4);
      f.pos.lerpVectors(p, q, u).y = lerp(p.y, 0, u * u);
      if (u == 1 && f.air) {
        f.air = false;
        f.pose('crouch', 900);
        burst(f.pos.clone().setY(0.1), 14, PARTICLE.dust, 4, { size: 0.24, life: 0.8, grav: -1 });
      }
    }
    if (random() < 0.4) rubble(vec3(rand(-6, 6), 2, -11), 3, 4, 6, 0.3);
    if (t > 0.72 && !turned) {
      turned = true;
      d.pose('idle', 160);
      a.face(d.pos);
      a.pose('windR', 500);
    }
  });
  hideColossus();
  G.mat.u.uDis.value = 0;
  cine(false);
  shots.shoulder(a, d);
  yield* wait(0.1);
  tag(a, 'Nothing personal');
  yield* strike(a, d, a.K.combo[4], { dmg: 74, pow: 3, fin: 1, vel: [12, 6], rest: 0.35 });
}

/** Thrown, dodged, forgotten about, and called back. For those who carry something. */
export function* recall(a, d) {
  if (!a.scy) return yield* wreck(a, d);
  const n = direction(d.pos, a.pos);
  yield* dash(a, clampToArena(d.pos.clone().addScaledVector(n, 5.5)), { look: d.pos });
  a.face(d.pos);
  d.face(a.pos);
  a.pose('slamW', 420);
  sfx.charge(0.4);
  yield* tween(0.35, (t) => glow(a.at(a.handR), 0.6 + t * 2, a.c, 0.8));
  a.pose('slam', 2800);
  yield* wait(0.05);
  const o = thing(a.scy.geometry, a.m),
    s = a.at(a.handR),
    m = direction(a.pos, d.pos);
  a.scy.visible = false;
  a.follow('slamW', 0.3);
  // on past them, into the nearest thing that stands
  const t0 = pillars
      .filter((q) => q.up)
      .map((q) => [direction(a.pos, q).dot(m), q])
      .sort((x, y) => y[0] - x[0])[0],
    end =
      t0 && t0[0] > 0.93
        ? vec3(t0[1].x, 1.6, t0[1].z)
        : clampToArena(d.pos.clone().addScaledVector(m, 6), 11.6).setY(0.5);
  end.addScaledVector(direction(end, d.pos), 0.5);
  shots.lock(a, d);
  sfx.whoosh(1.2);
  const spin = (p, q, T, bend, near) => {
    let past = false;
    return tween(T, (t) => {
      o.position.lerpVectors(p, q, t);
      o.position.x += -m.z * sin(t * PI) * bend;
      o.position.z += m.x * sin(t * PI) * bend;
      o.rotation.set(0, Math.atan2(m.x, m.z), 0);
      o.rotateX(t * T * 34);
      glow(o.position, 1.6, a.c, 0.6);
      burst(o.position, 3, PARTICLE[a.c], 1.5, { size: 0.1, life: 0.4 });
      if (!past && hypot(o.position.x - d.pos.x, o.position.z - d.pos.z) < 1.5) {
        past = true;
        near();
      }
    });
  };
  yield* spin(s, end, 0.42, 0, () => slip(d, a, 2));
  shake(0.4);
  sfx.thud(0.9);
  sfx.crumble();
  rubble(end, 16, 5, 5);
  burst(end, 20, PARTICLE.dust, 4, { size: 0.26, life: 1, grav: -1 });
  tag(d, 'Missed');
  // so: hands
  yield* dash(a, strikeSpot(a, d, 1.3), { look: d.pos });
  d.face(a.pos);
  d.pose('guard', 500);
  shots.shoulder(a, d);
  yield* strike(a, d, 'jab', { dmg: 14, pow: 0 });
  yield* strike(a, d, 'cross', { dmg: 18, pow: 1 });
  d.pose('parryL', 2800);
  sfx.parry(0);
  yield* strike(a, d, 'kick', { dmg: 20, pow: 1, rest: 0.05 });
  const k0 = d.pos.clone(),
    k1 = clampToArena(d.pos.clone().addScaledVector(direction(a.pos, d.pos), 2.2));
  d.pose('gut', 600);
  yield* tween(0.18, (t) => d.pos.lerpVectors(k0, k1, easeOut(t)));
  // an open hand
  a.pose('grab', 260);
  sfx.hum(0.4, 90, 700);
  yield* tween(0.38, (t) => {
    o.position.copy(end).add(vec3(rand(-0.05, 0.05), rand(-0.05, 0.05), 0));
    glow(end, 1 + t * 3, a.c, 0.8);
    glow(a.at(a.handR), 1 + t * 1.5, a.c, 0.8);
  });
  shots.beyond(a, d);
  rubble(end, 12, 5, 5);
  if (t0 && t0[0] > 0.93) topple(t0[1], a.pos, 0.7);
  yield* spin(end.clone(), a.at(a.handR), 0.36, 0.5, () => {
    hit(a, d, { dmg: 34, pow: 2, react: ['open'] });
    d.pos.addScaledVector(direction(d.pos, a.pos), 0.7);
  });
  // caught, and the catch becomes the swing
  o.removeFromParent();
  a.scy.visible = true;
  a.pose('slamW', 1800);
  sfx.parry(1);
  burst(a.at(a.handR), 24, PARTICLE.gold, 7, { size: 0.06, life: 0.35 });
  sim.stop = 0.12;
  shake(0.35);
  yield* strike(a, d, 'slam', { dmg: 58, pow: 2, fin: 1, vel: [9, 7], rest: 0.35 });
}

/** The arena is full of things that can be picked up, if one is strong enough or cross enough. */
export function* wreck(a, d) {
  const near = (L) =>
      L.sort((x, y) => hypot(x.x - a.pos.x, x.z - a.pos.z) - hypot(y.x - a.pos.x, y.z - a.pos.z))[0],
    col = a.mass > 1.2 || random() < 0.35 ? near(pillars.filter((q) => q.up)) : null,
    pan = near(braziers.filter((b) => !b.dead));
  if (!col && !pan)
    return yield* strike(a, d, a.K.combo[4], { dmg: 70, pow: 2, fin: 1, vel: [10, 5], rest: 0.3 });
  const src = col || pan,
    foot = vec3(src.x, 0, src.z);
  shots.auto(a, d, 1);
  yield* sprint(a, clampToArena(foot.clone(), 10), 11);
  a.face(foot);
  a.pose('grab', 700);
  sfx.crumble();
  yield* wait(0.22);
  let o;
  if (col) {
    col.up = false;
    col.o.visible = false;
    o = thing(col.V.g, col.o.material);
    rubble(foot, 26, 5, 7, 0.24);
  } else {
    pan.dead = true;
    o = pan.o;
  }
  shake(0.4);
  a.pose('up', 260);
  const h = a.tall * 0.95,
    s = vec3(src.x, col ? -0.75 : 0, src.z);
  yield* tween(
    0.42,
    (t) => {
      o.position.lerpVectors(s, a.pos.clone().setY(h), t);
      if (col) o.rotation.x = -t * PI * 0.5;
    },
    smooth,
  );
  a.face(d.pos);
  d.face(a.pos);
  shots.beyond(a, d);
  yield* wait(0.12);
  a.pose('slam', 1800);
  sfx.whoosh(1.3);
  const p = o.position.clone(),
    dodge = random() < 0.3,
    q = d.pos.clone().setY(0.9);
  if (dodge) run(dash(d, evade(d, a), { look: a.pos }));
  yield* tween(p.distanceTo(q) / 19, (t) => {
    o.position.lerpVectors(p, q, t).y += sin(t * PI) * 0.8;
    o.rotation.x += 9 * sim.dt;
    if (!col) burst(o.position, 4, PARTICLE[ARENAS[arena].flame], 2, { size: 0.18, life: 0.6 });
  });
  const g = q.clone().setY(0.4);
  blast(g, col ? 'white' : ARENAS[arena].flame, 1.4);
  crater(g.x, g.z, 2, 0.35, col ? 0.3 : 1.7, SCORCH[ARENAS[arena].flame]);
  rubble(g, col ? 70 : 24, 8, 8, col ? 0.3 : 0.18);
  burst(g, 60, PARTICLE.dust, 7, { size: 0.36, life: 1.4, grav: -1 });
  if (!col) burst(g, 90, PARTICLE[ARENAS[arena].flame], 8, { size: 0.2, life: 1.1 });
  sfx.boom(1);
  sfx.crumble();
  shake(0.6);
  if (col) o.removeFromParent();
  else o.position.y = -40;
  if (!dodge) {
    hit(a, d, { dmg: 84, pow: 3, fin: 1, c: col ? 'grav' : ARENAS[arena].flame, vel: [12, 6] });
    return yield* wait(0.4);
  }
  // under it and through the dust
  tag(d, 'Missed');
  yield* wait(0.1);
  yield* dash(d, strikeSpot(d, a), { look: a.pos });
  yield* strike(d, a, d.K.combo[0], { dmg: 22, pow: 1 });
  yield* strike(d, a, d.K.combo[4], { dmg: 60, pow: 2, fin: 1, vel: [10, 5], rest: 0.35 });
  other(a).pose('idle', 160);
}
