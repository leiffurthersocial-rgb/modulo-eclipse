import { scene } from '../render/renderer.js';
import { Vox } from '../render/voxels.js';
import { sfx } from '../audio/sfx.js';
import { sound } from '../audio/synth.js';
import { shots } from '../camera/shots.js';
import { PI, cos, easeOut, floor, max, min, pick, rand, random, sin, smooth, vec3 } from '../core/math.js';
import { settings } from '../core/settings.js';
import { run, sim, tween, wait } from '../core/sim.js';
import { clampToArena, dash, direction, heal, hit, parried, strike, strikeSpot } from './combat.js';
import { STRIKES } from './poses.js';
import { projectileMaterial, shot, thing } from './projectiles.js';
import { afterimage } from '../fx/afterimage.js';
import { blast } from '../fx/blast.js';
import { rubble } from '../fx/debris.js';
import { ring } from '../fx/decals.js';
import { SCORCH } from '../fx/elements.js';
import { glow } from '../fx/halos.js';
import { bolt, thread } from '../fx/lightning.js';
import { PARTICLE, burst, puff } from '../fx/particles.js';
import { plate } from '../fx/ward.js';
import { impact, screen, shake, white } from '../render/screen.js';
import { uniforms } from '../render/uniforms.js';
import { call, tag } from '../ui/hud.js';
import { crater, wave } from '../world/floor.js';
// One set piece for each class (classes.js), in the element of whoever performs it.
// Each of them goes differently against one other class: that is the `twist`.

const role = (f) => f.K.role;
const beside = (n, s) => vec3(-n.z * s, 0, n.x * s);

/** Two of them, `gap` apart, facing each other. */
function* square(a, d, gap) {
  const n = direction(d.pos, a.pos),
    to = clampToArena(d.pos.clone().addScaledVector(n, gap), 9).setY(0);
  if (a.pos.distanceTo(to) > 0.7) yield* dash(a, to, { look: d.pos });
  a.face(d.pos);
  d.face(a.pos);
}

// A square in a square, open at the corners, and a cross in the middle of it
const signVox = new Vox();
for (let x = -9; x < 9; x++)
  for (let y = -9; y < 9; y++) {
    const X = Math.abs(x + 0.5),
      Y = Math.abs(y + 0.5),
      q = max(X, Y),
      o = min(X, Y);
    if ((q > 8 && o < 6) || (q > 6 && q < 8 && o > 5) || (X + Y > 5 && X + Y < 6.5) || (q < 3 && o < 1))
      signVox.set(x, y, 0, '#fff', 0.5);
  }
const signGeo = signVox.geo(0.1);

export const SIGNATURES = {
  /** Titan: walks into it, and through it. */
  *bulwark(a, d) {
    yield* square(a, d, 4.4);
    call('Through All of It', a);
    shots.lock(a, d);
    a.pose('brace', 260);
    sfx.gong();
    yield* wait(0.35);
    const list = d.K.combo;
    for (let i = 0; i < 4; i++) {
      // everything they have, against somebody who keeps walking
      const n = direction(a.pos, d.pos);
      d.face(a.pos);
      d.pose(STRIKES[list[i]][0], 1500);
      const p = a.pos.clone(),
        to = d.pos.clone().addScaledVector(n, -max(1.35, 3.1 - i * 0.6));
      a.run = 0.01;
      yield* tween(0.15, (t) => {
        a.pos.lerpVectors(p, to, t);
        a.run += sim.dt * 9;
      });
      a.run = 0;
      d.pose(STRIKES[list[i]][1], 3400);
      sfx.swing(d.c);
      yield* wait(0.04);
      a.pose('brace', 900);
      plate(a, n);
      parried(a, d, i == 3 ? 1 : 0);
      shake(0.2 + i * 0.08);
      crater(a.pos.x, a.pos.z, 1, 0.08, 0.6, SCORCH[a.c]);
      yield* wait(0.1);
    }
    let n = direction(a.pos, d.pos);
    // the last one is caught
    shots.lock(a, d);
    a.pose('grab', 2600);
    sfx.thud(0.8);
    if (role(d) == 'assassin') {
      // or it would have been, if anybody had still been there
      afterimage(d, 0.6);
      d.vis(false);
      burst(d.chest(), 50, PARTICLE[d.c], 5, { size: 0.14, life: 0.6 });
      yield* wait(0.2);
      d.pos.copy(clampToArena(a.pos.clone().addScaledVector(n, -1.6))).setY(0);
      d.face(a.pos);
      d.yaw = d.yawTo;
      d.vis(true).pose('slW', 900).snap();
      tag(d, 'Not there');
      yield* wait(0.14);
      yield* strike(d, a, 'sl', { dmg: 30, pow: 1, stay: 1, react: ['brace'] });
      yield* wait(0.12);
      // which is also where the elbow goes
      sfx.block();
      a.face(d.pos);
      a.pose('windR', 900);
      yield* wait(0.14);
      n = direction(a.pos, d.pos);
    } else {
      d.pose('open', 900);
      yield* wait(0.22);
      a.pose('gut', 2400);
      yield* wait(0.07);
      hit(a, d, { dmg: 34, pow: 2, react: ['open'] });
      yield* wait(0.24);
    }
    a.pose('grab', 1500);
    yield* wait(0.1);
    // up over the head, held there for a moment, and down
    a.pose('up', 420);
    d.pose('hang', 500);
    d.air = true;
    const p = d.pos.clone(),
      top = a.pos.clone().setY(a.tall * 0.95);
    shots.under(a, a.tall * 0.8, 5.4);
    yield* tween(0.34, (t) => d.pos.lerpVectors(p, top, t), easeOut);
    a.shed(30, PARTICLE[a.c], 0.8, 2, 0.8);
    yield* wait(0.18);
    a.pose('slam', 2600);
    const down = clampToArena(a.pos.clone().addScaledVector(n, 1.7)).setY(0.1);
    yield* tween(0.11, (t) => d.pos.lerpVectors(top, down, t));
    d.air = false;
    d.pos.y = 0;
    crater(down.x, down.z, 2.6, 0.4, 1.3, SCORCH[a.c]);
    rubble(down, 50, 8, 9);
    blast(down.clone().setY(0.4), a.c, 0.75);
    wave(down, 0.8);
    shake(0.7);
    hit(a, d, { dmg: 74, pow: 3, fin: 1, vel: [3, 7] });
    yield* wait(0.45);
  },

  /** Berserker: no defence at all, on either side. */
  *frenzy(a, d) {
    yield* dash(a, strikeSpot(a, d), { look: d.pos });
    d.face(a.pos);
    call('Hit Me Again', a);
    shots.lock(a, d);
    sfx.roar();
    const heads = role(d) == 'titan';
    for (let i = 0; i < 3; i++) {
      // one for you
      yield* strike(a, d, a.K.combo[i], {
        dmg: 16 + i * 6,
        pow: 1,
        rest: 0.05,
        react: [pick(['hit', 'hit2', 'gut'])],
      });
      // and one for me, please
      d.pose(STRIKES[d.K.combo[i]][0], 1500);
      yield* wait(0.1);
      d.pose(STRIKES[d.K.combo[i]][1], 3200);
      yield* wait(0.05);
      hit(d, a, { dmg: 11 + i * 3, pow: 1, react: [pick(['hit', 'hitUp'])] });
      a.shed(12 + i * 10, PARTICLE[a.c], 0.8, 2.4, 0.8);
      glow(a.chest(), 2 + i, a.c, 0.8, 0.25);
      screen.sat = 1 + i * 0.12;
      yield* wait(0.12);
    }
    screen.sat = 1;
    if (heads) {
      // two heads as hard as each other
      shots.duel(a, d);
      for (let i = 0; i < 2; i++) {
        for (const f of [a, d]) f.pose('hitUp', 700);
        yield* wait(0.2);
        for (const f of [a, d]) f.pose('gut', 3200);
        yield* wait(0.06);
        const m = a.chest().lerp(d.chest(), 0.5);
        m.y += 0.4;
        parried(a, d, 1);
        ring(m, 3.4, i ? a.c : d.c, 0.4, false);
        wave(m, 0.7);
        rubble(a.pos, 20, 6, 7);
        crater((a.pos.x + d.pos.x) / 2, (a.pos.z + d.pos.z) / 2, 2, 0.2, 1, SCORCH[a.c]);
        yield* wait(0.24);
      }
      tag(a, 'Harder');
    } else {
      // the next one lands on a forehead, and that hurts the hand more
      d.pose('windR', 900);
      yield* wait(0.16);
      d.pose('cross', 3000);
      a.pose('gut', 2600);
      yield* wait(0.05);
      parried(a, d, 1);
      tag(a, 'Again');
      d.pose('open', 1200);
      sim.slowTo = 0.35;
      yield* wait(0.12);
      sim.slowTo = 1;
    }
    a.pose('win', 1200);
    a.shed(60, PARTICLE[a.c], 1.2, 5, 0.9);
    blast(a.chest(), a.c, 0.35);
    yield* wait(0.2);
    shots.bullet(a, d, 0.6);
    for (let i = 0; i < 7; i++) {
      const s = a.K.combo[i % 4];
      a.pose(STRIKES[s][1] == a.poseName ? 'jab' : STRIKES[s][1], 4200);
      sfx.swing(a.c);
      yield* wait(0.055);
      hit(a, d, { dmg: 9, pow: i % 3 == 2 ? 1 : 0 });
      a.pos.lerp(strikeSpot(a, d).setY(0), 0.6);
      afterimage(a, 0.18);
      yield* wait(0.025);
    }
    yield* strike(a, d, 'slam', { dmg: 62, pow: 3, fin: 1, vel: [12, 7], rest: 0.35 });
  },

  /** Assassin: the light goes out, and somebody is standing in it. */
  *ambush(a, d) {
    a.face(d.pos);
    d.face(a.pos);
    call('Count to Four', a);
    shots.wide(a, d);
    a.pose('seal', 400);
    sfx.sink();
    const night = settings.calm ? 0.45 : 0.78;
    yield* tween(0.4, (t) => {
      uniforms.uDark.value = t * night;
      a.shed(5, PARTICLE[a.c], 0.7, 1.4, 0.7);
    });
    afterimage(a, 0.6);
    a.vis(false);
    d.pose('guard', 300);
    sound.music = 0.15;
    yield* wait(0.3);
    shots.alone(d);
    const start = rand(6.3),
      caught = role(d) == 'duelist';
    const appear = (w, r, pose) => {
      a.pos.copy(clampToArena(d.pos.clone().add(vec3(cos(w) * r, 0, sin(w) * r)))).setY(0);
      a.face(d.pos);
      a.yaw = a.yawTo;
      a.vis(true).pose(pose, 900).snap();
    };
    for (let i = 0; i < 3; i++) {
      const w = start + i * 2.25;
      // eyes, first
      const e = d.chest().add(vec3(cos(w) * 3.4, 0.2, sin(w) * 3.4));
      glow(e, 0.9, a.c, 1, 0.22);
      sfx.heart(1 + i * 0.15);
      d.face(vec3(d.pos.x - cos(w), 0, d.pos.z - sin(w)));
      yield* wait(0.2);
      appear(w, 3.2, 'dash');
      const p = a.pos.clone(),
        q = clampToArena(d.pos.clone().add(vec3(-cos(w) * 2.8, 0, -sin(w) * 2.8))).setY(0);
      sfx.slice();
      let hurt = false;
      if (caught && i == 2) {
        // this one counted along
        yield* tween(0.07, (t) => a.pos.lerpVectors(p, q, t * 0.32));
        d.face(a.pos);
        d.pose('parryR', 3000);
        a.pose('sl', 3000);
        yield* wait(0.03);
        parried(d, a, 1);
        tag(d, 'Three');
        sim.slowTo = 0.3;
        yield* wait(0.14);
        sim.slowTo = 1;
        // and forgot that three is not four
        afterimage(a, 0.7);
        a.vis(false);
        burst(a.chest(), 50, PARTICLE[a.c], 5, { size: 0.14, life: 0.6 });
        break;
      }
      yield* tween(0.13, (t) => {
        a.pos.lerpVectors(p, q, t);
        afterimage(a, 0.24);
        if (t > 0.45 && !hurt) {
          hurt = true;
          a.pose('sl2', 3600);
          bolt(p.clone().setY(1.1), q.clone().setY(1.1), { c: a.c, w: 0.04, j: 0.005, fork: 0, life: 0.3 });
          hit(a, d, { dmg: 20, pow: 1, react: [pick(['hit', 'hit2', 'open'])] });
        }
      });
      a.vis(false);
      burst(a.chest(), 24, PARTICLE[a.c], 3, { size: 0.12, life: 0.5 });
      yield* wait(0.12);
    }
    yield* wait(0.32);
    // four comes from above
    shots.under(d, 2.6);
    appear(start + 1, 0.35, 'slamW');
    a.air = true;
    a.pos.y = 6.4;
    const y = a.pos.y;
    tag(a, 'Four');
    d.pose('bow', 500);
    yield* tween(0.2, (t) => {
      a.pos.y = y * (1 - t) ** 0.8 + 0.4;
      afterimage(a, 0.2);
    });
    a.pose('slam', 3600);
    a.air = false;
    a.pos.y = 0;
    uniforms.uDark.value = 0;
    sound.music = 1;
    impact(0.07, a.K.color);
    a.pos.copy(strikeSpot(a, d, 1.3)).setY(0);
    crater(d.pos.x, d.pos.z, 2.2, 0.3, 1.2, SCORCH[a.c]);
    blast(d.chest(), a.c, 0.7);
    hit(a, d, { dmg: 74, pow: 3, fin: 1, vel: [8, 7] });
    yield* wait(0.45);
  },

  /** Duelist: one breath, one cut. It arrives when they have already put the weapon away. */
  *iaido(a, d) {
    yield* square(a, d, 6);
    call('Only One Cut', a);
    shots.wide(a, d);
    a.pose('crouch', 200);
    d.pose('guard', 200);
    sound.music = 0;
    sfx.bell(0.6, 200);
    yield* tween(0.75, (t) => {
      screen.sat = 1 - 0.75 * t;
      sim.world = 1 - 0.7 * t;
      if (random() < 0.3) a.shed(1, PARTICLE[a.c], 0.2, 0.5, 1.2);
    });
    const twice = role(d) == 'duelist';
    for (let k = 0; k < (twice ? 2 : 1); k++) {
      const n = direction(a.pos, d.pos),
        s = beside(n, 0.45),
        p = a.pos.clone(),
        q = clampToArena(d.pos.clone().addScaledVector(n, 3)).setY(0),
        p2 = d.pos.clone(),
        q2 = clampToArena(p.clone().addScaledVector(n, 0.4)).setY(0),
        both = twice && k == 0;
      shots.lock(a, d);
      a.pose('slW', 700);
      if (both) d.pose('slW', 700);
      yield* wait(0.2);
      sfx.slice();
      a.pose('sl', 4200);
      if (both) d.pose('sl', 4200);
      let met = false;
      yield* tween(0.12, (t) => {
        a.pos.lerpVectors(p, q, t).add(s);
        if (both) d.pos.lerpVectors(p2, q2, t).sub(s);
        afterimage(a, 0.35);
        if (both) afterimage(d, 0.35);
        if (both && t > 0.45 && !met) {
          met = true;
          parried(a, d, 1);
        }
      });
      white(settings.calm ? 0.1 : 0.45, a.K.color);
      if (both) {
        // blades met in the middle: turn round, and once more
        tag(d, 'Matched');
        yield* wait(0.3);
        a.face(d.pos);
        d.face(a.pos);
        a.pose('guard', 300);
        d.pose('guard', 300);
        yield* wait(0.35);
        continue;
      }
      const cut = d.chest(),
        w = beside(n, 1).multiplyScalar(1.5);
      // nobody moves
      a.face(a.pos.clone().add(n));
      shots.beyond(d, a);
      a.pose('taunt', 160);
      yield* wait(0.42);
      sfx.tick(0.5);
      a.pose('idle', 200);
      yield* wait(0.26);
      sim.world = 1;
      screen.sat = 1;
      sound.music = 1;
      bolt(cut.clone().sub(w).setY(0.5), cut.clone().add(w).setY(2), {
        c: a.c,
        w: 0.09,
        j: 0.004,
        fork: 0,
        life: 0.4,
      });
      sfx.slice();
      yield* wait(0.12);
      impact(0.05, a.K.color);
      for (const k of [-1, 1])
        burst(cut, 18, PARTICLE[a.c], 8, {
          dir: w.clone().setY(0.6).multiplyScalar(k),
          size: 0.09,
          life: 0.7,
        });
      hit(a, d, { dmg: 128, pow: 3, fin: 1, vel: [7, 6], at: cut });
    }
    sim.world = 1;
    screen.sat = 1;
    sound.music = 1;
    yield* wait(0.5);
  },

  /** Sorcerer: signs in the air all round, and every one of them is loaded. */
  *sigils(a, d) {
    yield* square(a, d, 6.4);
    call('Every One of Them Loaded', a);
    a.pose('up', 300);
    a.hov = 0.01;
    shots.shoulder(a, d);
    d.pose('guard', 300);
    const n = direction(a.pos, d.pos),
      at = Math.atan2(n.x, n.z),
      N = 6,
      P = [...Array(N)].map((_, i) => {
        const w = at + PI + (i / (N - 1) - 0.5) * 3.6;
        return d.pos.clone().add(vec3(sin(w) * 4.3, 1.6 + (i % 2) * 0.9, cos(w) * 4.3));
      });
    let open = N;
    const S = P.map((p) => {
      const m = thing(signGeo, projectileMaterial[a.c]);
      m.position.copy(p);
      m.scale.setScalar(0.001);
      return m;
    });
    // they turn until they are used up
    run(
      (function* () {
        let t = 0;
        while (open > 0 && t < 6) {
          t += yield;
          S.forEach((m, i) => {
            const k = min(1, max(0, t * 5 - i * 0.55));
            m.visible = i >= N - open;
            m.lookAt(d.pos.x, m.position.y * 0.6 + 0.5, d.pos.z);
            // in steps, like the hand of a clock
            m.rotateZ((floor(t * 9) / 9) * (i % 2 ? 1.6 : -1.6));
            m.scale.setScalar(max(0.001, k));
          });
        }
        for (const m of S) scene.remove(m);
      })(),
    );
    for (let i = 0; i < N; i++) {
      sfx.chime(420 + i * 90);
      ring(P[i], 1, a.c, 0.4, false);
      yield* wait(0.11);
    }
    yield* wait(0.18);
    a.pose('cast', 1800);
    shots.wide(a, d);
    const breaks = role(d) == 'assassin';
    for (let i = 0; i < N; i++) {
      open--;
      run(
        shot(a, d, P[i], {
          sp: 21,
          s: 0.8,
          dodge: i == 1 || i == 3 ? 1 : 0,
          hit: { dmg: 17, pow: i % 2 ? 1 : 0 },
        }),
      );
      a.pose(i % 2 ? 'cast' : 'castW', 2200);
      yield* wait(0.2);
      if (breaks && i == 3) {
        // enough of this. Between them, and straight for the hands
        open = 0;
        for (const p of P) burst(p, 14, PARTICLE[a.c], 4, { size: 0.12, life: 0.5 });
        d.pose('dash', 1500);
        const p = d.pos.clone(),
          q = strikeSpot(d, a, 1.6).setY(0);
        sfx.whoosh(1);
        yield* tween(0.18, (t) => {
          d.pos.lerpVectors(p, q, t);
          afterimage(d, 0.25);
        });
        yield* strike(d, a, 'sl', { dmg: 26, pow: 1, stay: 1 });
        tag(d, 'Too slow');
        yield* wait(0.1);
        break;
      }
    }
    open = 0;
    a.hov = 0;
    a.face(d.pos);
    a.pose('charge', 420);
    sfx.charge(0.4);
    shots.lock(a, d);
    yield* tween(0.42, (t) => {
      glow(a.at(a.handR), 0.6 + t * 3.4, a.c, 1);
      d.face(a.pos);
    });
    a.pose('cast2', 3200);
    yield* shot(a, d, a.chest().addScaledVector(a.fwd(), 0.9), {
      sp: 30,
      s: 2.1,
      then(p) {
        blast(p, a.c, 1.5);
        impact(0.07, a.K.color);
        hit(a, d, { dmg: 66, pow: 3, fin: 1, vel: [12, 6] });
      },
    });
    yield* wait(0.4);
  },

  /** Reaper: something is tied to them, and it is being wound in. */
  *harvest(a, d) {
    yield* square(a, d, 5.6);
    call('What You Owe', a);
    shots.duel(a, d);
    a.pose('cast', 700);
    sfx.bell(0.8, 120);
    let tied = true;
    const ends = [0, 1, 2, 3, 4].map(() => vec3(rand(-0.35, 0.35), rand(-0.8, 0.8), rand(-0.3, 0.3)));
    run(
      (function* () {
        let t = 0;
        while (tied && t < 6) {
          t += yield;
          for (const e of ends) thread(a.at(a.handR), d.chest().add(e), 0.05, 0.022, a.c);
        }
      })(),
    );
    d.pose('open', 500);
    yield* wait(0.35);
    for (let i = 0; i < 3; i++) {
      // a pull, a step, and a light that used to be theirs
      a.pose('windR', 1200);
      sfx.heart(1.2 - i * 0.2);
      hit(a, d, { dmg: 15, pow: 1, react: ['bow'] });
      heal(a, 12);
      const n = direction(d.pos, a.pos),
        p = d.pos.clone(),
        q = p.clone().addScaledVector(n, 0.75),
        soul = d.chest();
      d.shed(26, PARTICLE[a.c], 0.7, 1.6, 0.9);
      yield* tween(0.34, (t) => {
        d.pos.lerpVectors(p, q, smooth(t));
        const s = soul.clone().lerp(a.chest(), smooth(t));
        s.y += sin(t * PI) * 1.1;
        glow(s, 1.3, a.c, 1);
        puff(s.x, s.y, s.z, 0, 0.6, 0, 0.6, 0.12, PARTICLE[a.c], 0);
      });
      a.pose('cast', 1400);
      yield* wait(0.08);
    }
    if (role(d) == 'berserker') {
      // two can pull
      sfx.roar();
      d.pose('win', 1500);
      d.shed(40, PARTICLE[d.c], 1, 4, 0.8);
      yield* wait(0.25);
      tag(d, 'Mine');
      const p = a.pos.clone(),
        q = strikeSpot(a, d, 1.5).setY(0);
      a.pose('dash', 900);
      d.pose('windR', 900);
      yield* tween(0.16, (t) => a.pos.lerpVectors(p, q, t));
      d.pose('cross', 3400);
      yield* wait(0.05);
      hit(d, a, { dmg: 34, pow: 2, react: ['hit2'] });
      yield* wait(0.25);
    }
    shots.lock(a, d);
    a.pose('sl2W', 420);
    sim.slowTo = 0.4;
    yield* tween(0.16, (t) => glow(a.at(a.handR), 1 + t * 3, a.c, 1));
    sim.slowTo = 1;
    a.pos.copy(strikeSpot(a, d)).setY(0);
    a.pose('sl2', 4000);
    sfx.slice();
    yield* wait(0.04);
    // cut, all of them
    tied = false;
    for (const e of ends)
      burst(d.chest().add(e), 14, PARTICLE[a.c], 6, { dir: a.fwd(), size: 0.1, life: 0.6 });
    impact(0.07, a.K.color);
    hit(a, d, { dmg: 76, pow: 3, fin: 1, vel: [11, 6] });
    heal(a, 24);
    yield* wait(0.45);
  },
};
