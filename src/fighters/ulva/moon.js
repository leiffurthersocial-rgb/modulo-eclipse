import { cam, portrait, setShot } from '../../camera/director.js';
import { sfx } from '../../audio/sfx.js';
import { sound } from '../../audio/synth.js';
import { shots } from '../../camera/shots.js';
import { PI, atan2, cos, lerp, max, min, rand, sin, smooth, vec3 } from '../../core/math.js';
import { run, sim, tween, wait } from '../../core/sim.js';
import { clampToArena, direction, hit, strikeSpot } from '../../fight/combat.js';
import { descend, launch, ruin, summon } from '../../fight/finale.js';
import { howl, lope, pack, pounce } from './wolf.js';
import { afterimage } from '../../fx/afterimage.js';
import { arc, beam, beams } from '../../fx/decals.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE, burst } from '../../fx/particles.js';
import { setMood } from '../../render/mood.js';
import { impact, screen, shake } from '../../render/screen.js';
import { SUN, uniforms } from '../../render/uniforms.js';
import { wave } from '../../world/floor.js';
// Ulva's ultimates: a hunt, a meal and a change of shape.

const claw = (p, s, tilt = 0) => {
  for (let i = -1; i < 2; i++)
    arc(
      p.clone().add(vec3(0, i * 0.34 * s, 0)),
      2.1 * s,
      'beast',
      [-PI / 2 + tilt, rand(-0.2, 0.2), tilt],
      0.28,
    );
};

/** Nobody wins a race against five of them. That is why they let you start. */
export function* longHunt(a, d) {
  yield* summon(a, 'The Long Hunt', { pose: 'win', step: (t) => t > 0.4 && t < 0.43 && howl(1) });
  const c = clampToArena(d.pos.clone().setY(0), 4),
    G = pack.map((_, i) => (i / 5) * PI * 2);
  d.pos.copy(c);
  d.pose('guard', 400);
  a.pose('dash', 500);
  shots.wide(a, d);
  const R = (g, r) => vec3(c.x + cos(g) * r, 0, c.z + sin(g) * r);
  pack.forEach((w, i) => w.show(R(G[i], 7.5), c).fade(1));
  let turn = 0;
  // round, and round, and each time a little closer
  const circle = (r, dt, v = 1) => {
    turn += dt * 2.5 * v;
    pack.forEach((w, i) => {
      if (w.out) return;
      const g = G[i] + turn;
      w.at(R(g, r), R(g + 0.2, r)).run(dt, v);
    });
  };
  yield* tween(1.1, (t) => {
    circle(7.5 - t * 2.9, sim.dt, 1.2);
    pack.forEach((w) => w.fade(max(0, 1 - t * 2.4)));
    d.yawTo += 4 * sim.dt;
    a.pos.lerp(R(turn + 0.6, 6.4), 0.1);
    a.face(c);
  });
  shots.flurry(d);
  for (let i = 0; i < 4; i++) {
    const w = pack[i];
    w.out = true;
    let on = true;
    run(
      (function* () {
        while (on) {
          circle(4.6, sim.dt, 1.1);
          yield;
        }
      })(),
    );
    d.face(w.o.position);
    yield* pounce(w, d, { time: 0.22 });
    hit(a, d, { dmg: 13, pow: 1, react: ['gut', 'hit', 'hit2'] });
    claw(d.chest(), 0.7, rand(-0.6, 0.6));
    // past them, and back into the ring
    const p = w.o.position.clone().setY(0.4),
      q = R(G[i] + turn + PI, 4.6);
    yield* tween(0.16, (t) =>
      w
        .at(p.clone().lerp(q, t), q)
        .leap(0.5 + t / 2)
        .bite(0),
    );
    on = false;
    w.out = false;
  }
  // one for each hand, one for each foot
  shots.lock(a, d);
  const hold = [d.handR, d.handL, d.b.rk, d.b.lk];
  const from = pack.map((w) => w.o.position.clone().setY(0));
  const grip = (t) =>
    hold.forEach((n, i) => {
      const q = d.at(n),
        o = direction(d.pos, q.distanceTo(d.pos) > 0.1 ? q : from[i]),
        g = atan2(o.z, o.x) + (i > 1 ? (i == 2 ? -0.7 : 0.7) : 0),
        to = vec3(d.pos.x + cos(g) * 1.75, 0, d.pos.z + sin(g) * 1.75);
      pack[i]
        .at(from[i].clone().lerp(to, t), d.pos)
        .stand(sim.time)
        .bite(0.25 * (1 - t));
      pack[i].body.rotation.x = 0.16 * t;
    });
  yield* tween(0.28, (t) => {
    grip(t);
  });
  d.pose('open', 700);
  hit(a, d, { dmg: 16, pow: 1, react: ['open'] });
  pack[4].at(R(turn, 5), c).howl(1);
  howl(1.2);
  d.shakeT = 0.6;
  yield* tween(0.35, () => {
    grip(1);
    d.pose('open', 500);
  });
  // and the fifth place at the table was hers
  a.pos.copy(R(turn + 1, 5));
  a.face(d.pos);
  a.pose('tuck', 600);
  a.air = true;
  const p = a.pos.clone();
  shots.sky(a, d);
  yield* tween(0.42, (t) => {
    grip(1);
    a.pos.lerpVectors(p, d.pos, t * 0.8).y = sin(t * PI * 0.62) * 4.4;
  });
  a.pose('slamW', 700);
  sim.slowTo = 0.3;
  yield* wait(0.1);
  sim.slowTo = 1;
  a.pose('slam', 2600);
  const h = a.pos.y;
  yield* tween(0.1, (t) => (a.pos.y = h * (1 - t)));
  claw(d.chest(), 1.7);
  const at = d.pos.clone();
  pack.forEach((w) => {
    w.shed(30, 4);
    w.hide();
  });
  ruin(a, d, at, 190, { frame: a.K.color });
  const n = direction(a.pos, d.pos);
  launch(d, n.x * 12, 8, n.z * 12);
  yield* descend(a);
  yield* wait(0.3);
}

/** There is one story about what a wolf does to the sun. It is not a long story. */
export function* evenTheSun(a, d) {
  yield* summon(a, 'Even the Sun', { pose: 'win', step: (t) => t > 0.5 && t < 0.53 && howl(1.3) });
  const w = pack[0],
    far = SUN.clone()
      .multiplyScalar(62)
      .add(vec3(0, 3, -15)),
    size = 34;
  shots.heaven();
  d.pose('guard', 200);
  d.face(far);
  w.show(far, null, size).fade(0);
  sfx.drone();
  // up out of the clouds, mouth first
  yield* tween(1.5, (t) => {
    const k = smooth(t);
    // seen from the side, black against the light, with its mouth where the sun is
    w.o.rotation.set(0, PI / 2 + 0.25, 0);
    w.leap(0.25 + k * 0.3).bite(smooth(min(1, t * 1.5)) * 1.15);
    w.o.position.add(
      far
        .clone()
        .add(vec3(-34 * (1 - k) - 2, -40 * (1 - k), 6))
        .sub(w.mouth()),
    );
    uniforms.uDark.value = t * 0.35;
    screen.trauma = max(screen.trauma, 0.1 + t * 0.25);
  });
  yield* tween(0.09, (t) => w.bite(1.15 * (1 - t)));
  sfx.thud(1.6);
  impact(0.1, a.K.color);
  setMood('beast domain', 60);
  shake(0.8);
  sound.music = 0;
  const p = w.o.position.clone();
  yield* tween(0.55, (t) => {
    w.o.position.set(p.x, p.y - t * t * 34, p.z);
    uniforms.uDark.value = 0.35 + t * 0.45;
  });
  w.hide();
  // it is very quiet, and there are eyes
  shots.alone(d);
  a.vis(false);
  d.pose('guard', 260);
  sfx.heart(1);
  yield* tween(0.95, (t, e) => {
    for (let i = 0; i < 7; i++) {
      if (t * 9 < i || sin(e * 5 + i * 2.2) < -0.75) continue;
      const g = i * 0.5 - 0.8 + e * 0.1 + atan2(d.pos.z - cam.p.z, d.pos.x - cam.p.x),
        q = vec3(
          d.pos.x + cos(g) * (3.4 + (i % 3)),
          0.8 + ((i * 0.6) % 1) * 1.3,
          d.pos.z + sin(g) * (3.4 + (i % 3)),
        ),
        s = direction(q, d.pos);
      for (const k of [-0.13, 0.13]) glow(q.clone().add(vec3(-s.z * k, 0, s.x * k)), 0.3, 'beast', 1.2);
    }
    d.yawTo += 1.6 * sim.dt * sin(e * 3);
  });
  shots.flurry(d);
  a.vis(true);
  for (let i = 0; i < 7; i++) {
    const g = i * 2.4 + rand(0.4),
      from = vec3(d.pos.x + cos(g) * 4.4, 0.2, d.pos.z + sin(g) * 4.4),
      to = vec3(d.pos.x - cos(g) * 3.4, 0.2, d.pos.z - sin(g) * 3.4);
    a.pos.copy(from);
    a.face(d.pos);
    a.yaw = a.yawTo;
    a.pose(i % 2 ? 'sl' : 'sl2', 2600);
    sfx.whoosh(0.5);
    yield* tween(0.085, (t) => a.pos.lerpVectors(from, to, t));
    afterimage(a, 0.3);
    claw(d.chest(), 0.9, i % 2 ? 0.6 : -0.6);
    hit(a, d, { dmg: 10, pow: i % 3 == 2 ? 1 : 0, react: ['hit', 'gut', 'hit2', 'open'] });
    yield* wait(0.05);
  }
  // it does not agree with her
  a.pos.copy(strikeSpot(a, d, 3).setY(0));
  a.face(d.pos);
  a.pose('gut', 500);
  shots.duel(a, d);
  sfx.charge(0.6);
  yield* tween(0.55, (t) => {
    glow(a.chest(), 0.6 + t * 5, 'beast', 0.9);
    glow(a.chest(), 0.4 + t * 2.4, 'white', 0.9);
    a.shakeT = 0.04;
    d.pose('winded', 260);
  });
  a.pose('dash', 2600);
  sfx.beam(0.7);
  const m = a.at(a.b.hd),
    q = d.chest();
  yield* tween(0.32, (t) => {
    beam(beams[0], m, m.clone().lerp(q, min(1, t * 2.2)), 0.6 + t * 0.7, 'beast');
    beam(beams[1], m, m.clone().lerp(q, min(1, t * 2.2)), 0.3 + t * 0.3, 'white');
    screen.trauma = max(screen.trauma, 0.4);
  });
  beams.forEach((b) => (b.visible = false));
  uniforms.uDark.value = 0;
  sound.music = 1;
  setMood('beast', 30);
  uniforms.uFlare.value = 1;
  const n = direction(a.pos, d.pos);
  ruin(a, d, d.pos.clone(), 180, { frame: '#fff8c0', flash: 0.9, size: 3.4 });
  launch(d, n.x * 13, 9, n.z * 13);
  yield* descend(a);
  yield* wait(0.35);
}

/** The skin was never a costume. */
export function* underTheSkin(a, d) {
  yield* summon(a, 'What Was Under the Skin', { pose: 'bear', time: 0.9 });
  const w = pack[0],
    n = direction(a.pos, d.pos);
  a.pose('gut', 300);
  shots.hero(a);
  sfx.heart(1.4);
  yield* tween(0.5, (t) => {
    a.dis(t, 'beast');
    a.shakeT = 0.06;
    a.shed(4, PARTICLE.void, 1.4, 1, 0.7);
  });
  a.vis(false);
  const home = a.pos.clone();
  w.show(home, d.pos, 3.3).fade(1);
  a.air = true;
  shots.giant(home.clone().lerp(d.pos, 0.4), 3, 0.5);
  yield* tween(0.3, (t) => w.stand().fade(1 - t));
  wave(home, 0.9, 14);
  howl(1.8, w);
  shake(0.7);
  yield* tween(0.7, (t) => {
    w.howl(t);
    screen.trauma = max(screen.trauma, 0.4 * sin(t * PI));
    d.pose('brace', 300);
    d.pos.addScaledVector(n, 1.2 * sim.dt);
  });
  // a paw as wide as they are tall
  yield* lope(w, () => d.pos.clone().addScaledVector(n, -2.7), 0.42);
  w.stand();
  w.legs[0].rotation.x = -1.7;
  yield* wait(0.1);
  w.legs[0].rotation.x = 0.5;
  claw(d.chest(), 1.9, 0.3);
  hit(a, d, { dmg: 30, pow: 2, react: ['hitUp'] });
  d.air = true;
  d.pose('fly', 300);
  // the wolf and what it has caught, from the front and a little to the side
  const g1 = atan2(n.x, n.z) + (a.home > 0 ? 1 : -1) * 0.95;
  setShot(
    (p, l, t) => {
      const m = w.o.position,
        r = 10.5 * portrait() ** 0.8;
      l.set(lerp(m.x, d.pos.x, 0.6), max(1.9, lerp(m.y, d.pos.y + 1, 0.55)), lerp(m.z, d.pos.z, 0.6));
      p.set(l.x + sin(g1) * r, 1.3 + t * 0.15, l.z + cos(g1) * r);
      return 48;
    },
    true,
    8,
  );
  const p = d.pos.clone();
  yield* tween(0.42, (t) => {
    d.pos.copy(p).addScaledVector(n, t * 1.4).y = sin(t * PI * 0.55) * 4.2;
    d.flip = t * PI * 2;
  });
  d.flip = 0;
  // caught on the way down
  const f = w.o.position.clone();
  f.y -= 0.74 * 3.3;
  yield* tween(0.2, (t) => {
    w.at(
      f
        .clone()
        .addScaledVector(n, t * 0.9)
        .setY(t * 1.5),
      d.pos,
    )
      .leap(t)
      .bite(sin(t * PI * 0.5));
    d.pos.y -= 5 * sim.dt;
  });
  const hold = () => {
    const m = w.mouth();
    d.pos.set(m.x, max(0, m.y - 1.2), m.z);
    d.pose('hang', 500);
  };
  w.bite(0.45);
  hold();
  hit(a, d, { dmg: 24, pow: 2, react: ['hang'] });
  sfx.slice();
  const g0 = w.o.position.clone().setY(0).addScaledVector(n, 0.3);
  yield* tween(0.14, (t) => {
    w.at(g0.clone().setY(1.5 * (1 - t))).bite(0.45);
    hold();
  });
  shake(0.5);
  // shaken, the way they do with something small
  const y0 = w.o.rotation.y;
  for (let i = 0; i < 3; i++) {
    yield* tween(0.24, (t) => {
      w.stand().bite(0.45);
      w.head.rotation.y = sin(t * PI * 2) * 0.95;
      w.body.rotation.z = -sin(t * PI * 2) * 0.12;
      w.o.rotation.y = y0 + sin(t * PI * 2) * 0.25;
      hold();
      d.spin = sin(t * PI * 2) * 0.8;
    });
    hit(a, d, { dmg: 9, pow: 0, react: ['hang'] });
    burst(d.chest(), 14, PARTICLE.dust, 6, { size: 0.12 });
  }
  d.spin = 0;
  // up on its hind legs, and down with everything
  yield* tween(0.35, (t) => {
    w.stand().bite(0.45);
    w.body.rotation.x = -0.75 * smooth(t);
    w.body.position.y = 0.35 * t;
    hold();
  });
  yield* tween(0.09, (t) => {
    w.body.rotation.x = -0.75 + t * 1.05;
    w.body.position.y = 0.35 * (1 - t);
    hold();
  });
  w.bite(0.9);
  d.pos.y = 0;
  ruin(a, d, d.pos.clone(), 172, { frame: a.K.color, size: 3.2, r: 4 });
  launch(d, n.x * 7, 11, n.z * 7);
  // and it is only her again
  a.pos.copy(w.o.position).setY(0);
  a.face(d.pos);
  a.yaw = a.yawTo;
  w.shed(120, 5);
  w.hide();
  a.vis(true).pose('crouch', 400).snap();
  yield* tween(0.4, (t) => a.dis(1 - t));
  a.dis(0);
  yield* descend(a, 0.1);
  yield* wait(0.3);
}
