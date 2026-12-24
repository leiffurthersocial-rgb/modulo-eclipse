import { sfx } from '../../audio/sfx.js';
import { shots } from '../../camera/shots.js';
import { cos, easeIn, max, rand, random, sin, vec3 } from '../../core/math.js';
import { sim, tween, wait } from '../../core/sim.js';
import { clampToArena, hit } from '../../fight/combat.js';
import { launch, ruin, summon } from '../../fight/finale.js';
import { afterimage } from '../../fx/afterimage.js';
import { bolt, strikeBolt, thread } from '../../fx/lightning.js';
import { screen } from '../../render/screen.js';

/** Every place he has been in the last three seconds, all at once. */
export function* whereIHaveBeen(a, d) {
  yield* summon(a, 'Everywhere I Have Been', {
    pose: 'charge',
    step: () => random() < 0.4 && strikeBolt(clampToArena(vec3(rand(-8, 8), 0, rand(-8, 8))), 0.06),
  });
  const c = clampToArena(d.pos.clone().setY(0), 4),
    P = [],
    // lines that stay where they were drawn
    draw = (w = 0.05) => {
      for (let i = 1; i < P.length; i++)
        i > P.length - 3 || random() < 0.22
          ? bolt(P[i - 1], P[i], { w: i > P.length - 3 ? w * 1.4 : w * 0.7, life: 0.09, j: 0.04, fork: 0 })
          : thread(P[i - 1], P[i], 0.03, 0.035, 'volt');
    };
  d.pos.copy(c);
  d.pose('guard', 300);
  shots.giant(c, 4.5, 0.4);
  P.push(a.chest());
  for (let i = 0; i < 15; i++) {
    const g = i * 2.51,
      p = vec3(c.x + cos(g) * 5.4, 0.5 + (i % 4) * 1.1, c.z + sin(g) * 5.4),
      through = i % 3 == 2;
    if (i == 5) shots.above(a, d);
    a.vis(false);
    P.push(p);
    sfx.zap(0.5 + i * 0.03);
    yield* tween(max(0.05, 0.15 - i * 0.008), () => draw());
    a.pos.copy(p).y -= 0.4;
    a.air = true;
    a.face(c);
    a.yaw = a.yawTo;
    a.vis(true).pose(i % 2 ? 'dash' : 'kick', 3000);
    afterimage(a, 0.6);
    if (through) hit(a, d, { dmg: 11, pow: 1, react: ['hit', 'hit2', 'gut'] });
  }
  // the last corner of the net
  shots.giant(c, 5, -0.4);
  const top = c.clone().setY(8);
  P.push(top);
  a.pos.copy(top);
  a.pose('up1', 500);
  sfx.charge(0.8);
  yield* tween(0.7, (t) => {
    draw(0.05 + t * 0.07);
    d.pose('open', 200);
    d.shakeT = 0.05;
    screen.trauma = max(screen.trauma, t * 0.4);
  });
  sim.slowTo = 0.3;
  yield* wait(0.1);
  sim.slowTo = 1;
  // every line, pulled tight
  const from = P.map((p) => p.clone());
  yield* tween(
    0.16,
    (t) => {
      P.forEach((p, i) => p.lerpVectors(from[i], c, t * 0.94).setY(max(0.6, p.y)));
      draw(0.12);
      a.pos.lerpVectors(top, c, t);
    },
    easeIn,
  );
  a.pose('slam', 2600);
  a.pos.y = 0;
  a.air = false;
  for (let i = 0; i < 2; i++) strikeBolt(vec3(c.x + rand(-2, 2), 0, c.z + rand(-2, 2)), 0.2);
  ruin(a, d, c, 176, { frame: '#e0f8ff', size: 3.2, r: 4.2 });
  sfx.thunder(1.2);
  launch(d, rand(-6, 6), 11, rand(-6, 2));
  yield* wait(0.8);
}
