import { sfx } from '../../audio/sfx.js';
import { sound } from '../../audio/synth.js';
import { shots } from '../../camera/shots.js';
import {
  PI,
  abs,
  cos,
  easeIn,
  easeOut,
  floor,
  hash,
  hypot,
  max,
  sin,
  smooth,
  vec3,
} from '../../core/math.js';
import { tween, wait } from '../../core/sim.js';
import { hit } from '../../fight/combat.js';
import { launch, ruin, summon } from '../../fight/finale.js';
import { thing } from '../../fight/projectiles.js';
import { candle, lifeline } from './shears.js';
import { rubble } from '../../fx/debris.js';
import { thread } from '../../fx/lightning.js';
import { uniforms } from '../../render/uniforms.js';
import { Vox, voxMat } from '../../render/voxels.js';

const brass = voxMat(0.13, { rough: 0.35, metal: 0.6, bev: 0.5, rim: '#ff7a40' });
const old = (x, y, z) =>
  hash(x, y, z) > 0.85 ? '#d8a85a' : hash(x >> 1, y >> 1, z >> 1) > 0.5 ? '#8a6432' : '#6c4c26';
const postGeo = (() => {
  const v = new Vox();
  v.cb(22, 0, 2, 14, old).cb(14, 3, 5, 10, old).cb(4, 6, 58, 4, old).cb(8, 54, 60, 8, old);
  v.box(-2, 61, -1, 1, 68, 0, '#ff6a34', 2.4);
  return v.geo(0.13);
})();
const armGeo = (() => {
  const v = new Vox();
  for (let x = -40; x < 40; x++) {
    const h = 3 - floor(abs(x + 0.5) / 16);
    v.box(x, -h, -1, x, h - 1, 0, abs(x + 0.5) > 37 ? '#ff6a34' : old(x, 0, 0), abs(x + 0.5) > 37 ? 2 : 0);
  }
  return v.geo(0.13);
})();
const panGeo = (() => {
  const v = new Vox();
  for (let x = -14; x < 14; x++)
    for (let z = -14; z < 14; z++) {
      const r = hypot(x + 0.5, z + 0.5);
      if (r > 14) continue;
      v.set(x, r > 12 ? 1 : 0, z, r > 13 ? '#ffb060' : old(x, 0, z), r > 13 ? 0.9 : 0);
      if (r > 12) v.set(x, 0, z, old(x, 1, z));
    }
  return v.geo(0.13);
})();

/** On one side, everything they have done. On the other, one flame. */
export function* weighed(a, d) {
  yield* summon(a, 'Weighed, and Wanting', { pose: 'seal' });
  const c = vec3(0, 0, -3),
    post = thing(postGeo, brass),
    arm = thing(armGeo, brass),
    pans = [thing(panGeo, brass), thing(panGeo, brass)],
    fire = candle(vec3(), 1.6),
    top = 7.4,
    R = 5,
    // positive tips towards the flame
    tip = (k, rise = 0) => {
      post.position.copy(c).setY(rise);
      arm.position.copy(c).setY(rise + top);
      arm.rotation.z = -k;
      pans.forEach((o, i) => {
        const s = i ? 1 : -1,
          e = vec3(c.x + cos(k) * R * s, rise + top - sin(k) * R * s, c.z);
        o.position.copy(e).y -= 4.4;
        for (const g of [0.6, 2.7, 4.8])
          thread(e, o.position.clone().add(vec3(cos(g) * 1.6, 0.1, sin(g) * 1.6)), 0.045, 0.03, 'death');
      });
      fire.position.copy(pans[1].position).y += 0.2;
      fire.burn(1.6);
    },
    sit = () => {
      d.pos.copy(pans[0].position).y += 0.2;
    };
  a.pos.set(3.6, 0, 1.4);
  a.face(c);
  shots.giant(vec3(0, 1, -2), 5.5, 0.2);
  sfx.crumble();
  sfx.bell(1, 98);
  const p0 = d.pos.clone();
  d.air = true;
  yield* tween(1.1, (t) => {
    tip(0, -9 * (1 - easeOut(t)));
    if (t > 0.55) {
      const u = (t - 0.55) / 0.45;
      d.pos.copy(p0).lerp(pans[0].position, smooth(u)).y += 0.2 + sin(u * PI) * 1.5;
      lifeline(d.chest(), a.at(a.handL));
    }
    d.pose('hang', 200);
  });
  sit();
  d.pose('crouch', 400);
  // it swings for a while. Things are considered
  let k = 0;
  yield* tween(1.9, (t, e) => {
    const s = sin(e * 4.2) * 0.3 * (1 - t);
    tip(s);
    sit();
    if (e > k * 0.75) {
      k++;
      sfx.tick(1);
      sfx.heart(0.7);
    }
    d.pose(s > 0.05 ? 'brace' : 'crouch', 260);
  });
  // each breath he takes off the other side
  a.pose('cast', 400);
  for (let i = 0; i < 3; i++) {
    a.pose(i % 2 ? 'castW' : 'cast', 900);
    const from = -i * 0.13,
      to = from - 0.13;
    sfx.thud(0.9);
    yield* tween(
      0.3,
      (t) => {
        tip(from + (to - from) * t);
        sit();
      },
      easeOut,
    );
    hit(a, d, { dmg: 22, pow: 1, react: ['kneel', 'gut'] });
    lifeline(d.chest(), a.at(a.handL));
    yield* tween(0.14, () => {
      tip(to);
      sit();
    });
  }
  // so
  shots.giant(vec3(0.6, 1.4, -2), 4.6, -0.15);
  uniforms.uDark.value = 0.55;
  sound.music = 0;
  yield* tween(0.7, () => {
    tip(-0.39);
    sit();
    d.pose('kneel', 200);
  });
  a.pose('win', 900);
  fire.out();
  sfx.heart(1);
  yield* tween(0.35, () => {
    tip(-0.39);
    sit();
  });
  sound.music = 1;
  uniforms.uDark.value = 0;
  // the arm lets go, and all of the brass goes with it
  shots.giant(vec3(-3, 0, -3), 4.5, 0.5);
  a.pose('slam', 1800);
  const q = pans[0].position.clone().setY(0),
    y = pans[0].position.y;
  yield* tween(
    0.16,
    (t) => {
      tip(-0.39 - t * 0.45);
      d.pos.copy(q).y = y * (1 - t) + 0.2;
      pans[0].position.y = d.pos.y - 0.2;
    },
    easeIn,
  );
  d.pos.y = 0;
  ruin(a, d, q, 176, { frame: '#ffd0b0', r: 4.4, deep: 0.8 });
  sfx.bell(1.4, 65);
  [post, arm, ...pans, fire].forEach((o) => {
    rubble(o.position.clone().setY(max(0.5, o.position.y)), 18, 6, 7, 0.3);
    o.removeFromParent();
  });
  launch(d, -5, 10, 5);
  yield* wait(0.9);
}
