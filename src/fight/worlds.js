import { sfx } from '../audio/sfx.js';
import { sound } from '../audio/synth.js';
import { shots } from '../camera/shots.js';
import { max, min, pick, rand, random, vec3 } from '../core/math.js';
import { run, sim, together, tween, wait } from '../core/sim.js';
import { clampToArena, dash, direction, hit, parried, recover, strike, strikeSpot } from './combat.js';
import { descend, launch, ruin } from './finale.js';
import { react } from './reactions.js';
import { setFront } from '../fx/front.js';
import { glow } from '../fx/halos.js';
import { PARTICLE, burst } from '../fx/particles.js';
import { setMood, splitSky } from '../render/mood.js';
import { impact, screen, white } from '../render/screen.js';
import { uniforms } from '../render/uniforms.js';
import { call, cine } from '../ui/hud.js';
import { wave } from '../world/floor.js';
// Both of them ready, and neither willing to wait. Each calls up a world of their own, there is only one arena,
// and the line between the two is wherever the last blow left it.

const LINE = 7;

/** `a` is the one whose world is left at the end. */
export function* worlds(a, d) {
  cine(true);
  const n = direction(a.pos, d.pos),
    c = vec3(),
    // from -1, all of it is a's opponent's, to 1, all of it is a's
    line = { at: 0, to: 0, k: 0 },
    seat = (f, s) => clampToArena(c.clone().addScaledVector(n, s * 4.6), 9);
  yield* together(dash(a, seat(a, -1), { look: c }), dash(d, seat(d, 1), { look: c }));
  a.face(d.pos);
  d.face(a.pos);
  sound.music = 0;
  // one sign, then the other
  for (const f of [a, d]) {
    shots.close(f, f == a ? 0.35 : -0.35, 2.9);
    f.pose('seal', 300);
    sfx.drone();
    yield* tween(0.62, (t) => {
      glow(f.at(f.handR), 0.4 + t * 1.8, f.c, 0.9);
      if (random() < 0.7) f.shed(2, PARTICLE[f.c], 0.7, 1.8, 0.8);
      uniforms.uDark.value = max(uniforms.uDark.value, t * 0.7);
    });
    impact(0.05, f.K.color);
    sfx.bell(1, f == a ? 130 : 98);
  }
  call('Two Skies, One Floor', null, 0, `${a.K.name} and ${d.K.name}`);
  // Where the line is right now, for everything that shows it
  const p = vec3(),
    show = () => {
      line.at += (line.to - line.at) * (1 - Math.exp(-9 * sim.dt));
      p.copy(c).addScaledVector(n, line.at * LINE);
      splitSky(d.c, n, line.at * LINE);
      setFront(p, vec3(-n.x, 0, -n.z), a.c, d.c, line.k);
      screen.trauma = max(screen.trauma, 0.14);
      if (random() < 0.5)
        burst(
          p.clone().add(vec3(-n.z * rand(-6, 6), rand(0.2, 4), n.x * rand(-6, 6))),
          3,
          PARTICLE[random() < 0.5 ? a.c : d.c],
          5,
          {
            size: 0.13,
            life: 0.6,
            grav: 1,
          },
        );
    };
  let on = true;
  run(
    (function* () {
      while (on) {
        show();
        yield;
      }
    })(),
  );
  setMood(a.c, 60);
  shots.border(a, d);
  sfx.boom(1.3);
  sfx.beam(0.8);
  white(0.8, a.K.color);
  wave(c, 1, 16);
  for (const f of [a, d]) f.pose('up', 700);
  yield* tween(0.7, (t) => {
    line.k = t;
    uniforms.uDark.value = 0.7 * (1 - t);
  });
  sound.music = 1;
  // What the two powers do where they touch
  react(a.c, d.c, p.clone().setY(1.4), true);
  yield* wait(0.35);
  // Each of them pushes once. The line goes with whoever has the better of it
  const rounds = [a, d];
  for (const [i, f] of rounds.entries()) {
    const g = f == a ? d : a,
      s = f == a ? 1 : -1;
    shots.border(a, d, 8 - i);
    // through the curtain, into a sky that is not theirs
    f.pose('charge', 700);
    yield* dash(f, strikeSpot(f, g), { look: g.pos });
    for (let k = 0; k < 3; k++) {
      const st = pick(f.K.combo),
        w = k % 2 ? g : f;
      g.pose('guard', 900);
      yield* strike(f, g, st, { miss: true, rest: 0 });
      g.pose(k % 2 ? 'parryR' : 'parryL', 2600);
      parried(w, w == f ? g : f, k == 2 ? 1 : 0);
      line.to = max(-0.8, min(0.8, line.to + s * 0.12));
      yield* wait(0.09);
    }
    hit(f, g, { dmg: 26, pow: 2, vel: [8, 4] });
    line.to = max(-0.85, min(0.85, line.to + s * 0.22));
    wave(p, 0.6, 12);
    sfx.thunder(0.6);
    yield* recover(g);
    if (!i) yield* together(dash(a, seat(a, -1), { look: d.pos }), dash(d, seat(d, 1), { look: a.pos }));
  }
  // Nearly lost. That is when it turns
  line.to = -0.9;
  shots.shoulder(d, a);
  a.pose('winded', 300);
  sfx.heart(1);
  sim.slowTo = 0.5;
  yield* wait(0.45);
  sim.slowTo = 1;
  a.pose('up', 900);
  a.shed(90, PARTICLE[a.c], 1.4, 7, 0.8);
  sfx.charge(0.5);
  yield* tween(0.4, (t) => glow(a.chest(), 1 + t * 6, a.c, 0.6));
  impact(0.08, a.K.color);
  shots.border(a, d, 10);
  d.pose('brace', 500);
  // all of it, at once
  yield* tween(0.75, (t) => {
    line.to = -0.9 + t * t * 3.2;
    d.shakeT = 0.05;
    d.pos.addScaledVector(n, 2 * sim.dt);
  });
  on = false;
  splitSky(null);
  setFront(null);
  sfx.glass(1.4);
  shots.lock(a, d);
  yield* dash(a, strikeSpot(a, d), { look: d.pos });
  yield* strike(a, d, 'cross', { dmg: 24, pow: 1, stay: 1 });
  yield* strike(a, d, 'upper', { dmg: 24, pow: 1, stay: 1 });
  sim.slowTo = 0.35;
  a.pose('slamW', 500);
  yield* wait(0.13);
  sim.slowTo = 1;
  a.pose('slam', 2600);
  const at = d.pos.clone();
  ruin(a, d, at, 205, { frame: a.K.color });
  launch(d, n.x * 11, 9, n.z * 11);
  yield* descend(a);
  yield* wait(0.3);
}
