import { portrait, setShot } from '../../camera/director.js';
import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import { PI, atan2, cos, easeIn, easeOut, min, rand, random, sin, smooth, vec3 } from '../../core/math.js';
import { sim, tween, wait } from '../../core/sim.js';
import { clampToArena, direction, hit, slash } from '../../fight/combat.js';
import { launch, ruin, summon } from '../../fight/finale.js';
import { thing } from '../../fight/projectiles.js';
import { afterimage } from '../../fx/afterimage.js';
import { rubble } from '../../fx/debris.js';
import { ring } from '../../fx/decals.js';
import { SCORCH } from '../../fx/elements.js';
import { gate } from '../../fx/gate.js';
import { glow } from '../../fx/halos.js';
import { strikeBolt } from '../../fx/lightning.js';
import { PARTICLE, burst, puff } from '../../fx/particles.js';
import { spike } from '../../fx/spikes.js';
import { setMood } from '../../render/mood.js';
import { impact, shake, white } from '../../render/screen.js';
import { uniforms } from '../../render/uniforms.js';
import { Vox, voxMat } from '../../render/voxels.js';
import { crater, wave } from '../../world/floor.js';
// Doors large enough for more than a sword.

/** The same sword as in his hand, for somebody a hundred times his size. Point along +Z. */
const greatGeo = (() => {
  const v = new Vox();
  for (let z = 0; z < 64; z++) {
    const bend = Math.floor((z / 22) ** 2),
      w = z > 58 ? 64 - z : 6;
    v.box(-1, -w + bend, z, 0, bend, z, (z + 40) % 11 ? '#241a30' : '#3a2a4a');
    v.box(-1, -w - 1 + bend, z, 0, -w + bend, z, z > 58 ? '#ffd8ff' : '#e25cff', z > 58 ? 3.4 : 2.4);
  }
  return v.geo(0.17);
})();
const greatMat = voxMat(0.17, { rough: 0.35, metal: 0.4, rim: '#e25cff' });
const FAR = 64 * 0.17;

/** There is no floor. There is only the next time round. */
export function* bottomless(a, d) {
  yield* summon(a, 'Bottomless', { pose: 'castW' });
  const c = clampToArena(d.pos.clone().setY(0), 6),
    top = 7,
    n = direction(c, a.pos);
  a.pos.copy(clampToArena(c.clone().addScaledVector(n, 2.1)));
  a.face(c);
  a.pose('slam', 1800);
  sfx.slice();
  const eye = n.clone().applyAxisAngle(vec3(0, 1, 0), 1.25),
    /** From the side, both doors and him; now and then straight down through the upper one. */
    side = () =>
      setShot(
        (p, l) => {
          l.copy(c).y = 3.3;
          p.copy(c).addScaledVector(eye, 7.6 * portrait()).y = 3.4;
          return 62;
        },
        true,
        6,
        [d],
      );
  side();
  const long = { s: 1.35, life: 30, flat: true },
    G = [gate(c.clone().setY(0.07), n, long), gate(c.clone().setY(top), n, long)];
  d.pose('open', 600);
  d.air = true;
  d.pos.copy(c);
  sfx.sink();
  let y = 0,
    v = 0,
    pass = 0;
  // the first time it is only surprising
  yield* tween(2.75, (t) => {
    const dt = sim.dt;
    v = min(46, v + dt * (13 + t * 14));
    y -= v * dt;
    if (y < -1.6) {
      y += top + 1.6;
      pass++;
      sfx.whoosh(min(1.2, 0.3 + v * 0.02));
      if (pass == 3)
        setShot(
          (p, l) => {
            l.copy(c).y = 0;
            p.copy(c).addScaledVector(eye, 1.2).y = top + 3.2;
            return 58;
          },
          true,
          7,
          [d],
        );
      if (pass == 5) side();
      burst(vec3(c.x, top - 0.2, c.z), 8, PARTICLE.rift, 4, { size: 0.12, life: 0.4 });
      // he stands beside it and is in no hurry
      if (pass > 1) {
        a.pose(pass % 2 ? 'sl' : 'sl2', 3200);
        slash(a, [pass % 2 ? 0.2 : PI - 0.2, 0], 2.4, c.clone().setY(1.5));
        hit(a, d, { dmg: 11, pow: pass % 3 == 0 ? 1 : 0, react: ['fly'], stop: 0.025, still: false });
        d.pos.x = c.x;
        d.pos.z = c.z;
      }
      d.pose(['fly', 'open', 'hang'][pass % 3], 300);
    }
    d.pos.y = y;
    d.spin = t * 9;
    d.flip = sin(t * 9) * 0.5;
    if (v > 14) {
      if (random() < 0.6) afterimage(d, 0.2);
      for (let i = 0; i < 3; i++)
        puff(
          c.x + rand(-0.5, 0.5),
          rand(0.3, top),
          c.z + rand(-0.5, 0.5),
          0,
          -v * 0.4,
          0,
          0.3,
          0.07,
          PARTICLE.rift,
          0,
          0,
        );
    }
    glow(c.clone().setY(0.3), 2, 'rift', 0.5);
    uniforms.uDark.value = min(0.4, t * 3);
  });
  // then somebody closes the lower one
  a.pose('up1', 700);
  sfx.charge(0.3);
  yield* tween(0.42, () => {
    y -= v * sim.dt;
    if (y < -1.6) y += top + 1.6;
    d.pos.y = y;
    if (random() < 0.8) afterimage(d, 0.16);
  });
  G[0]?.shut();
  sfx.tick(2);
  a.pose('slam', 2800);
  yield* tween(0.16, (t) => (d.pos.y = top * (1 - t)), easeIn);
  G[1]?.shut();
  uniforms.uDark.value = 0;
  d.spin = d.flip = d.pos.y = 0;
  ruin(a, d, c, 190, { frame: a.K.color, size: 3.4, r: 4.4, deep: 0.85 });
  launch(d, -n.x * 3, 10, -n.z * 3);
  shots.fall(a, d);
  yield* wait(0.9);
}

/** It is the same door. It only depends on which side you stand. */
export function* largeDoor(a, d) {
  yield* summon(a, 'Small Door, Large Door', { pose: 'seal' });
  const c = clampToArena(d.pos.clone().setY(0), 5),
    n = direction(a.pos, c),
    s = vec3(-n.z, 0, n.x),
    small = a.chest().addScaledVector(n, 0.95),
    B = thing(greatGeo, greatMat),
    aim = vec3();
  B.visible = false;
  shots.close(a, 0.7, 3.6);
  a.face(c);
  a.pose('castW', 400);
  gate(small, n, { s: 0.28, life: 9 });
  sfx.chime(900);
  yield* wait(0.5);
  // past the small one, at what comes out of the large one
  const look = vec3(),
    big = c.clone().setY(4.6),
    behind = small.clone().addScaledVector(n, -3).addScaledVector(s, 1.7);
  setShot(
    (p, l) => {
      look.lerp(big, 0.12);
      l.copy(small).lerp(look, 0.55);
      p.copy(behind).y = 1.7;
      return 64;
    },
    true,
    9,
    [a, d],
  );
  look.copy(big);
  /** Three times: where the large one opens, and where the point comes down. */
  const cuts = [
    [s.clone().multiplyScalar(5.6).addScaledVector(n, 1.4).setY(5.2), 0.9],
    [s.clone().multiplyScalar(-5).addScaledVector(n, 1.4).setY(5.2), 0.9],
    [n.clone().multiplyScalar(2).setY(7.4), 1],
  ];
  for (let i = 0; i < 3; i++) {
    const last = i == 2,
      hole = c.clone().add(cuts[i][0]),
      at = d.pos.clone().setY(0),
      dir = at.clone().sub(hole).normalize();
    big.copy(hole).lerp(at, 0.35);
    gate(hole, dir, { s: 2.7 + i * 0.4, life: last ? 1.7 : 0.95 });
    sfx.whoosh(1);
    ring(hole, 4, 'rift', 0.4, false);
    d.pose(i ? 'winded' : 'guard', 400);
    d.face(hole);
    B.scale.setScalar(1);
    // it takes a moment to understand what that is
    a.pose('castW', 500);
    B.visible = true;
    const reach = hole.distanceTo(at),
      put = (k) => {
        aim.copy(hole).addScaledVector(dir, -FAR + k);
        B.position.copy(aim);
        B.lookAt(hole.clone().addScaledVector(dir, 40));
      };
    yield* tween(last ? 0.62 : 0.3, (t) => {
      put(0.3 + t * 1.9);
      glow(hole, 4, 'rift', 0.4);
      if (last) uniforms.uDark.value = t * 0.5;
      shake(0.02);
    });
    a.pose('cast', 3000);
    sfx.thunder(last ? 1 : 0.5);
    yield* tween(0.11, (t) => put(2.2 + (reach - 2) * t), easeIn);
    if (last) {
      uniforms.uDark.value = 0;
      a.face(at);
      crater(at.x, at.z, 2.4, 0.4, 1.3, SCORCH.rift);
      shake(0.6);
      sfx.boom(0.9);
      yield* wait(0.3);
      ruin(a, d, at, 176, { frame: a.K.color, size: 2.4, r: 4.4, deep: 0.8 });
      launch(d, n.x * 6, 9, n.z * 6);
      shots.fall(a, d);
      yield* wait(0.35);
      yield* tween(0.4, (t) => put(reach * (1 - t)), easeIn);
    } else {
      impact(0.05, a.K.color, 4);
      crater(at.x, at.z, 2, 0.35, 1.3, SCORCH.rift);
      rubble(at, 30, 8, 9);
      wave(at, 0.6);
      sfx.boom(0.8);
      hit(a, d, { dmg: 36, pow: 2, react: ['open', 'hit2'] });
      // thrown out of the way of it, which is not the same as getting out of the way
      const p = d.pos.clone(),
        to = clampToArena(p.clone().addScaledVector(s, i ? 1.8 : -1.8), 8);
      yield* tween(0.26, (t) => {
        d.pos.lerpVectors(p, to, easeOut(t)).y = sin(t * PI) * 0.9;
      });
      d.pos.y = 0;
      yield* tween(0.16, (t) => put(reach * (1 - t) + 0.01), easeIn);
    }
    B.visible = false;
  }
  B.removeFromParent();
  yield* wait(0.3);
}

/** Rooms that were not it. The sky, how long, and what lives there. */
const ROOMS = [
  [
    'fire',
    (c) => {
      for (let i = 0; i < 9; i++) {
        const g = i * 0.7;
        spike('stone', vec3(c.x + cos(g) * 1.7, 0, c.z + sin(g) * 1.7), rand(0.7, 1.3), {
          a: g,
          tilt: 0.4,
          life: 0.5,
        });
      }
      burst(c.clone().setY(0.3), 90, PARTICLE.fire, 12, { size: 0.2, life: 0.9 });
      sfx.boom(0.8);
    },
  ],
  [
    'tide',
    (c) => {
      burst(c.clone().setY(0.4), 120, PARTICLE.tide, 11, { size: 0.16, life: 0.9, up: 1.4 });
      wave(c, 1.2, 15);
      sfx.splash(1.2);
    },
  ],
  [
    'volt',
    (c) => {
      strikeBolt(c, 0.2);
      strikeBolt(c.clone().add(vec3(1.6, 0, 0.8)), 0.12);
    },
  ],
  [
    'ice',
    (c) => {
      for (let i = 0; i < 12; i++) {
        const g = i * 0.52;
        spike('ice', vec3(c.x + cos(g) * 1.5, 0, c.z + sin(g) * 1.5), rand(0.8, 1.6), {
          a: g + PI,
          tilt: 0.7,
          life: 0.5,
        });
      }
      sfx.glass(1);
    },
  ],
];

/** He has been looking for one particular door for a very long time. */
export function* wrongRoom(a, d) {
  yield* summon(a, 'Not This Room Either', { pose: 'taunt' });
  let n = direction(a.pos, d.pos);
  const c = clampToArena(d.pos.clone().setY(0), 4);
  a.pos.copy(c).addScaledVector(n, -1.6);
  a.pose('grab', 900);
  sfx.whoosh(0.8);
  hit(a, d, { dmg: 14, pow: 1, react: ['open'] });
  const rooms = ROOMS.filter(([k]) => k != d.c).slice(0, 3);
  let g = atan2(n.x, n.z);
  for (const [sky, live] of rooms) {
    // open it, throw them in, follow
    const from = c.clone().addScaledVector(n, -0.8),
      to = c.clone().addScaledVector(n, 3.4),
      door = to.clone().setY(1.35);
    shots.lock(a, d);
    d.air = true;
    d.pos.copy(from).addScaledVector(n, 1.5);
    a.pos.copy(from);
    a.face(to);
    gate(door, n.clone().negate(), { s: 1.35, life: 0.62 });
    a.pose('kickW', 800);
    yield* wait(0.17);
    a.pose('kick', 3000);
    hit(a, d, { dmg: 13, pow: 1, react: ['fly', 'gut'] });
    const p = d.pos.clone(),
      p2 = a.pos.clone();
    yield* tween(
      0.17,
      (t) => {
        d.pos.lerpVectors(p, to, t).y = 0.3 + sin(t * PI) * 0.3;
        d.flip = -t * 1.4;
      },
      easeIn,
    );
    d.vis(false);
    a.pose('dash', 1600);
    yield* tween(0.13, (t) => a.pos.lerpVectors(p2, to, t));
    a.vis(false);
    // through it, and somewhere else entirely
    setShot(
      (p, l, t) => {
        l.copy(door).addScaledVector(n, 3);
        p.copy(door).addScaledVector(n, -2.2 + t * 17);
        return 74;
      },
      true,
      9,
    );
    yield* wait(0.12);
    white(0.5, a.K.color);
    setMood(sky, 60);
    sfx.sink();
    g += 1.9;
    n = vec3(sin(g), 0, cos(g));
    const out = c.clone().addScaledVector(n, -3.2);
    gate(out.clone().setY(2.1), n, { s: 1.35, life: 0.7 });
    shots.lock(a, d);
    yield* wait(0.12);
    d.vis(true).pose('fly', 900);
    a.vis(true);
    a.face(c);
    yield* tween(0.24, (t) => {
      d.pos.lerpVectors(out, c, t).y = 1.4 * (1 - t) + sin(t * PI) * 0.6;
      d.flip = -1.4 - t * 4.9;
      a.pos.lerpVectors(out, c.clone().addScaledVector(n, -1.9), smooth(t));
      a.pose('glide', 900);
    });
    d.flip = d.pos.y = 0;
    d.air = false;
    live(c);
    shake(0.5);
    hit(a, d, { dmg: 17, pow: 1, react: ['bear', 'crouch'], c: sky });
    a.pose('taunt', 500);
    // looks round. No
    yield* wait(0.3);
  }
  // this one is empty. They can keep it
  gate(c.clone().addScaledVector(n, 2.4).setY(1.35), n.clone().negate(), { s: 1.35, life: 0.6 });
  a.pose('kick', 2600);
  sfx.thud(0.8);
  hit(a, d, { dmg: 10, pow: 1, react: ['open'] });
  white(0.3, '#12001a');
  setMood('rift', 60);
  uniforms.uDark.value = 0.85;
  d.pos.copy(c);
  shots.alone(d);
  sfx.drone();
  d.pose('guard', 200);
  a.vis(false);
  const eyes = [...Array(11)].map((_, i) => {
    const w = i * 2.4;
    return vec3(
      c.x + sin(w) * (2.6 + (i % 3) * 0.7),
      1 + (i % 4) * 0.95,
      c.z + cos(w) * (2.6 + (i % 3) * 0.7),
    );
  });
  yield* wait(0.35);
  for (const [i, p] of eyes.entries()) {
    // every door he ever opened
    gate(p, c.clone().setY(p.y).sub(p), { s: 0.7, life: 1.75 - i * 0.09 });
    d.face(p);
    sfx.tick(1);
    yield* wait(0.08);
  }
  d.pose('bear', 200);
  sfx.charge(0.5);
  yield* wait(0.45);
  uniforms.uDark.value = 0.4;
  let struck = 0;
  yield* tween(0.42, (t) => {
    const k = Math.floor(t * 6);
    if (k <= struck) return;
    struck = k;
    const p = eyes[(k * 5) % 11],
      q = eyes[(k * 5 + 6) % 11];
    a.vis(true).pose('sl', 3400);
    a.pos.copy(clampToArena(p.clone().setY(0)));
    a.face(c);
    a.yaw = a.yawTo;
    afterimage(a, 0.3);
    slash(a, [k % 2 ? 0.4 : PI - 0.4, 0], 2.6, d.chest());
    hit(a, d, { dmg: 8, pow: 0, react: ['hit', 'open', 'hit2'], stop: 0.03 });
    d.pos.copy(c);
    glow(q, 2, 'rift', 0.7, 0.2);
  });
  uniforms.uDark.value = 0;
  a.pos.copy(clampToArena(c.clone().addScaledVector(n, -2)));
  a.face(c);
  a.yaw = a.yawTo;
  a.pose('slam', 2800);
  d.air = false;
  gate(c.clone().setY(0.08), n, { s: 2, life: 0.7, flat: true });
  ruin(a, d, c, 105, { frame: a.K.color, size: 3.3, r: 4 });
  launch(d, n.x * 6, 9, n.z * 6);
  shots.fall(a, d);
  yield* wait(0.8);
}
