import { settings } from '../../core/settings.js';
import { camera } from '../../render/renderer.js';
import { sfx } from '../../audio/sfx.js';
import { sound } from '../../audio/synth.js';
import { setShot } from '../../camera/director.js';
import { shots } from '../../camera/shots.js';
import { PI, clamp, cos, max, min, pick, rand, sin, smooth, vec3 } from '../../core/math.js';
import { run, sim, tween, wait } from '../../core/sim.js';
import { clampToArena, direction, hit, strikeSpot } from '../../fight/combat.js';
import { descend, domain, launch, ruin, summon, undomain } from '../../fight/finale.js';
import { borrow, pane, paneMat, reflect, shards, smash, unreflect } from './panes.js';
import { afterimage } from '../../fx/afterimage.js';
import { glow } from '../../fx/halos.js';
import { PARTICLE } from '../../fx/particles.js';
import { setMood } from '../../render/mood.js';
import { impact, screen, shake } from '../../render/screen.js';

// Iris's ultimates. In all three somebody finds out what a reflection is for.

/** A room of mirrors, and in every one of them it is you. */
export function* everyoneIsYou(a, d) {
  yield* domain(a, 'Everyone Here Is You');
  const N = 7,
    c = vec3(),
    spot = (i, r = 6) => {
      const g = (i / N) * PI * 2 + 0.3;
      return vec3(cos(g) * r, 0, sin(g) * r);
    };
  d.pos.copy(c);
  d.pose('guard', 300);
  a.vis(false);
  const room = () =>
    setShot(
      (p, l, t) => {
        l.copy(d.pos).y = 1.4;
        p.set(sin(t * 0.35 - 0.5) * 4.9, 1.9, cos(t * 0.35 - 0.5) * 4.9);
        return 62;
      },
      true,
      8,
    );
  room();
  const P = [...Array(N)].map((_, i) => pane(spot(i), c, 1.25));
  const G = [0, 2, 4, 5].map((i) => {
    const q = reflect(d, spot(i, 5.6), c);
    return q;
  });
  P.forEach((o) => (o.scale.y = 0.02));
  paneMat.u.uGlow.value = 2.4;
  sfx.chime(660);
  yield* tween(0.6, (t) => P.forEach((o, i) => (o.scale.y = 1.25 * max(0.02, min(1, t * 1.6 - i * 0.08)))));
  // they do what you do
  d.pose('open', 260);
  G.forEach((q) => q.pose('open', 260));
  yield* tween(0.7, () => {
    d.yawTo += 2.6 * sim.dt;
    G.forEach((q) => (q.yawTo -= 2.6 * sim.dt));
  });
  // break one, and see whose hand bleeds
  const o = P[1],
    n = direction(c, o.position);
  room();
  d.face(o.position);
  G.forEach((q) => q.face(d.pos));
  const p = d.pos.clone();
  d.pose('dash', 900);
  yield* tween(0.17, (t) => d.pos.copy(p).addScaledVector(n, t * 4.4));
  const st = d.K.combo[0];
  d.pose(st, 2400);
  yield* wait(0.07);
  smash(o, 60);
  impact(0.07, a.K.color);
  hit(a, d, { dmg: 26, pow: 2, react: ['gut'] });
  d.shed(40, PARTICLE.glass, 1, 5);
  yield* wait(0.32);
  // then they stop doing what you do
  sfx.drone();
  shots.above(a, d);
  G.forEach((q) => {
    q.face(d.pos);
    q.pose('taunt', 200);
  });
  d.pose('guard', 300);
  yield* wait(0.4);
  shots.flurry(d);
  for (const [i, q] of G.entries()) {
    const s = q.pos.clone(),
      m = direction(s, d.pos),
      e = d.pos.clone().addScaledVector(m, 2.2),
      w = pick(q.K.combo);
    smash(P[[0, 2, 4, 5][i]], 22);
    d.face(s);
    q.pose('dash', 1400);
    sfx.whoosh(0.7);
    yield* tween(0.13, (t) => q.pos.lerpVectors(s, e, t * 0.78));
    q.pose(w, 3000);
    hit(q, d, { dmg: 19, pow: 1, react: ['hit', 'hit2', 'gut', 'hitUp'] });
    shards(d.chest(), 16);
    yield* tween(0.07, (t) => q.pos.lerpVectors(s, e, 0.78 + t * 0.22));
    yield* wait(0.05);
  }
  // four of them, one of you
  shots.sky(a, d);
  const from = G.map((q) => q.pos.clone()),
    ringed = G.map((_, i) =>
      d.pos.clone().add(vec3(cos(i * 1.571 + 0.7) * 2.6, 0, sin(i * 1.571 + 0.7) * 2.6)),
    );
  G.forEach((q) => q.pose('crouch', 700));
  yield* tween(0.3, (t) =>
    G.forEach((q, i) => q.pos.lerpVectors(from[i], ringed[i], smooth(t)) && q.face(d.pos)),
  );
  d.pose('winded', 300);
  yield* wait(0.18);
  G.forEach((q) => q.pose(pick(q.K.combo), 2600));
  yield* tween(0.1, (t) => G.forEach((q, i) => q.pos.lerpVectors(ringed[i], d.pos, t * 0.5)));
  hit(a, d, { dmg: 34, pow: 2, react: ['open'] });
  G.forEach(unreflect);
  sfx.glass(1.4);
  // and the last mirror has her in it
  const l = P[3];
  a.pos.copy(l.position).setY(0);
  a.face(d.pos);
  a.yaw = a.yawTo;
  a.vis(true).pose('windR', 600).snap();
  smash(l, 60);
  shots.lock(a, d);
  sim.slowTo = 0.4;
  yield* wait(0.12);
  sim.slowTo = 1;
  const u = a.pos.clone(),
    v = strikeSpot(a, d, 1.9);
  a.pose('dash', 1600);
  yield* tween(0.14, (t) => a.pos.lerpVectors(u, v, t));
  a.pose('sl', 2800);
  run(undomain(a));
  P.forEach((q) => smash(q, 20));
  paneMat.u.uGlow.value = 1;
  const m = direction(a.pos, d.pos);
  ruin(a, d, d.pos.clone(), 156, { frame: '#fff0ff', flash: 0.7 });
  shards(d.chest(), 120, 13, m);
  launch(d, m.x * 12, 8, m.z * 12);
  yield* wait(0.5);
  a.pose('idle', 150);
  yield* wait(0.3);
}

/** Whatever they were saving for the end, she has seen it before. In them. */
export function* knowYourself(a, d) {
  // against another mirror there is nothing to borrow
  if (d.c == a.c) return yield* theLastPicture(a, d);
  yield* summon(a, 'You, But Better', {
    pose: 'cast',
    step: () => glow(a.at(a.b.hd), 0.7, 'white', 0.4),
  });
  yield* borrow(a, d, 'ultimates');
  setMood(a.c, 3);
  yield* wait(0.2);
}

/** She has known all along that somebody is watching. */
export function* theLastPicture(a, d) {
  yield* summon(a, 'The Last Picture', { pose: 'taunt', time: 0.8 });
  const n = direction(a.pos, d.pos);
  // towards the glass. Not hers: yours
  a.pos.copy(clampToArena(d.pos.clone().addScaledVector(n, -4.6), 9));
  d.pose('guard', 300);
  d.face(a.pos);
  const q = a.tall / 2.1,
    tall = camera.aspect < 0.9,
    side = vec3(-n.z, 0, n.x),
    eye = a.pos
      .clone()
      .addScaledVector(n, tall ? -3.2 : -2.3)
      .addScaledVector(side, tall ? 0.7 : 1.7)
      .setY(1.5 * q);
  // close enough to touch, with the other one small behind her shoulder
  setShot(
    (p, l, t) => {
      p.copy(eye);
      l.copy(a.pos).addScaledVector(side, tall ? -0.25 : -0.7).y = 1.45 * q;
      return (tall ? 56 : 48) - min(1, t) * 4;
    },
    true,
    9,
    [a],
  );
  a.face(eye);
  a.yaw = a.yawTo;
  a.pose('idle', 160);
  sound.music = 0;
  yield* wait(0.55);
  for (let i = 0; i < 3; i++) {
    a.pose('tapW', 400);
    yield* wait(0.17);
    a.pose('tap', 1800);
    yield* wait(0.09);
    // tap
    screen.shatter = 0.16 + i * 0.17;
    const hand = a.at(a.handL).project(camera);
    screen.crack.set(clamp(hand.x / 2 + 0.5, 0.2, 0.8), clamp(hand.y / 2 + 0.5, 0.2, 0.8));
    sfx.glass(0.5 + i * 0.35);
    shake(0.2 + i * 0.12);
    // and whatever is in the picture feels it
    hit(a, d, { dmg: 13, pow: 1, react: ['hit', 'gut'] });
    yield* wait(0.26);
  }
  sound.music = 1;
  // the whole picture, corner to corner
  a.face(d.pos);
  shots.wide(a, d);
  screen.shatter = 0.5;
  a.pose('slamW', 300);
  d.pose('winded', 260);
  sfx.charge(0.5);
  yield* tween(0.45, (t) => {
    glow(a.at(a.handR), 0.5 + t * 1.6, 'glass', 1);
    screen.shatter = 0.5 + t * 0.12;
  });
  const p = a.pos.clone();
  for (let i = 0; i < 4; i++) {
    const from = d.pos.clone().add(vec3(cos(i * 2.2) * 4, 0, sin(i * 2.2) * 4)),
      to = d.pos.clone().multiplyScalar(2).sub(from);
    a.pos.copy(from);
    a.face(d.pos);
    a.yaw = a.yawTo;
    a.pose(i % 2 ? 'sl' : 'sl2', 3000).snap();
    sfx.whoosh(0.7);
    yield* tween(0.09, (t) => a.pos.lerpVectors(from, to, t));
    afterimage(a, 0.35);
    // every cut goes through the picture as well
    screen.shatter = 0.62 + i * 0.1;
    screen.crack.set(0.5 + rand(-0.12, 0.12), 0.5 + rand(-0.1, 0.1));
    const wide = settings.calm ? 0.2 : 0.6;
    run(tween(0.18, (t) => (screen.split = wide * (1 - t))));
    sfx.slice();
    hit(a, d, { dmg: 17, pow: 1, react: ['hit', 'hit2', 'open'] });
    yield* wait(0.1);
  }
  // hold still
  a.pos.copy(clampToArena(p, 8));
  a.face(d.pos);
  a.pose('seal', 500);
  sim.slowTo = 0.25;
  sfx.heart(1);
  yield* wait(0.14);
  sim.slowTo = 1;
  yield* tween(0.16, (t) => (screen.shatter = 0.95 + t * 0.5));
  screen.shatter = 0;
  sfx.glass(1.8);
  ruin(a, d, d.pos.clone(), 172, { frame: '#ffffff', flash: 0.95, size: 3.4 });
  shards(d.chest(), 140, 15);
  const m = direction(a.pos, d.pos);
  launch(d, m.x * 11, 9, m.z * 11);
  yield* descend(a);
  yield* wait(0.35);
}
