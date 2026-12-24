import { chain } from '../fx/chain.js';
import { sfx } from '../audio/sfx.js';
import { PI, cos, floor, hypot, max, min, pick, rand, random, sin, smooth, vec3 } from '../core/math.js';
import { sim, tween, wait } from '../core/sim.js';
import { afterimage } from '../fx/afterimage.js';
import { blast } from '../fx/blast.js';
import { rubble } from '../fx/debris.js';
import { beam, beams, ring } from '../fx/decals.js';
import { SCORCH } from '../fx/elements.js';
import { gate } from '../fx/gate.js';
import { glow } from '../fx/halos.js';
import { bolt, thread } from '../fx/lightning.js';
import { PARTICLE, burst, puff } from '../fx/particles.js';
import { spike } from '../fx/spikes.js';
import { ROSTER } from '../fighters/roster.js';
import { scene } from '../render/renderer.js';
import { shake } from '../render/screen.js';
import { crater, wave } from '../world/floor.js';
import { clampToArena, direction, slash } from './combat.js';
import { PROJECTILE_SHAPE, orbGeo, projectileMaterial, shot, thing } from './projectiles.js';
// Quick moves: small, frequent, and part of the live fight. Everything here can be blocked, dodged or stopped.
//
// Each shape is one way to attack. `arts` in a fighter's data.js picks two and says what is different about theirs.
// `q` comes from duel.js: a and d, c (whose element it looks like), hit(p, r, M, o), pass(on), live(), throw(gen).
// What leaves the body runs through `throw`, because the one who threw it may be stopped at any moment.

const blow = (o, dmg, pow = 1, stun = 0.5, guard = 16) => ({
  dmg: o.dmg ?? dmg,
  pow,
  stun,
  guard,
  touch: true,
});

const ahead = (p, n, l) => p.clone().addScaledVector(n, l);

/** Something of the element comes out of the floor. */
function erupt(p, c, h, material, a) {
  if (material) spike(material, p, h, { a, tilt: 0.5, life: rand(0.7, 1.1) });
  else {
    for (let i = 0; i < 7; i++)
      puff(
        p.x + rand(-0.3, 0.3),
        0.1,
        p.z + rand(-0.3, 0.3),
        rand(-0.6, 0.6),
        rand(2, 7) * h,
        rand(-0.6, 0.6),
        rand(0.35, 0.8),
        0.16,
        PARTICLE[c],
        -5,
      );
    glow(p.clone().setY(0.5 * h), 1.6 * h, c, 0.7, 0.2);
  }
  crater(p.x, p.z, 0.75, 0.1, 0.9, SCORCH[c]);
}

export const SHAPES = {
  /** Straight through the other one, and out the far side. */
  through: {
    as: 'heavy',
    wind: 0.36,
    min: 1.6,
    max: 7.5,
    *go(q, o) {
      const { a, d, c } = q;
      a.pose(o.wind || 'sl2W', 620);
      yield* tween(0.28, (t) => {
        a.face(d.pos);
        glow(a.at(a.handR), 0.6 + t * 1.8, c, 0.7);
      });
      const n = direction(a.pos, d.pos),
        go = function* (to, time) {
          const p = a.pos.clone();
          let i = 0;
          yield* tween(time, (t) => {
            a.pos.lerpVectors(p, to, t);
            burst(a.chest(), 3, PARTICLE[c], 2, { size: 0.12, life: 0.4 });
            if (i++ % 3 == 0) afterimage(a, 0.3, c);
          });
        };
      sfx.whoosh(0.8);
      a.pose('dash', 1600);
      q.pass(true);
      yield* go(ahead(d.pos, n, -1).setY(0), 0.09);
      q.pass(false);
      a.pose(o.swing || 'sl2', 3400);
      slash(a, [PI - 0.2, 0], 2.4);
      const r = q.hit(a.pos, 2, blow(o, 32, 1, 0.55), { react: ['gut', 'hit2'] });
      if (r == 'parry') return;
      q.pass(true);
      yield* go(clampToArena(ahead(d.pos, n, 2.3)).setY(0), 0.1);
      q.pass(false);
      const line = [ahead(a.pos, n, -4.6).setY(0.9), a.chest()];
      bolt(...line, { c, w: 0.035, j: o.jag ?? 0.01, fork: o.jag ? 0.1 : 0, life: 0.28 });
      a.face(d.pos);
      yield* wait(0.16);
    },
  },

  /** A row of something runs along the floor. */
  crest: {
    as: 'shoot',
    wind: 0.4,
    min: 2.4,
    max: 8.5,
    flight: 15,
    *go(q, o) {
      const { a, d, c } = q;
      a.pose(o.wind || 'slamW', 420);
      sfx.charge(0.3);
      yield* tween(0.36, (t) => {
        a.face(d.pos);
        glow(a.at(a.handR), 0.6 + t * 2, c, 0.7);
      });
      a.pose(o.swing || 'slam', 3200);
      const n = direction(a.pos, d.pos),
        from = ahead(a.pos, n, 1.1).setY(0),
        side = vec3(-n.z, 0, n.x);
      shake(0.2);
      wave(from, 0.25);
      q.throw(
        (function* () {
          let l = 0,
            last = -1,
            hit = false;
          while (l < 9 && q.live()) {
            l += 15 * (yield);
            const p = ahead(from, n, l);
            if (hypot(p.x, p.z) > 11) return;
            const k = floor(l / 0.6);
            if (k > last) {
              last = k;
              const h = (o.h ?? 0.9) * (0.75 + 0.5 * random());
              for (const s of o.wide ? [-1, 0, 1] : [0])
                erupt(
                  ahead(p, side, s * 0.6 + rand(-0.15, 0.15)),
                  c,
                  h * (s ? 0.7 : 1),
                  o.material,
                  Math.atan2(n.z, n.x),
                );
              if (k % 2) sfx.crumble?.(0.2);
            }
            if (!hit && hypot(p.x - d.pos.x, p.z - d.pos.z) < 1) {
              hit = true;
              q.hit(p, o.wide ? 1.5 : 1.15, blow(o, 30, 1, 0.6), {
                react: ['hitUp'],
                vel: o.lift ? [2, 8] : undefined,
              });
              if (!o.wide) return;
            }
          }
        })(),
      );
      yield* wait(0.22);
    },
  },

  /** Several at once, spread out: stepping aside is not enough by itself. */
  fan: {
    as: 'shoot',
    wind: 0.3,
    min: 2.6,
    max: 9,
    flight: 19,
    *go(q, o) {
      const { a, d, c } = q,
        n = o.n || 5;
      a.pose(o.wind || 'castW', 520);
      yield* tween(0.27, (t) => {
        a.face(d.pos);
        glow(a.at(a.handR), 0.5 + t * 1.6, c, 0.7);
      });
      a.pose(o.swing || 'sl', 2800);
      sfx.swing(c);
      const m = direction(a.pos, d.pos),
        g = q.gap(),
        at = Math.atan2(m.x, m.z);
      for (let i = 0; i < n; i++) {
        const w = at + (i - (n - 1) / 2) * (o.spread ?? 0.13),
          to = vec3(a.pos.x + sin(w) * g, d.chest().y, a.pos.z + cos(w) * g);
        q.throw(
          (function* () {
            yield* wait(i * (o.beat ?? 0));
            yield* shot(a, d, a.chest().addScaledVector(m, 0.7), {
              to,
              sp: 19,
              s: o.size ?? 0.5,
              curve: o.curve ? (i % 2 ? 1 : -1) * o.curve : 0,
              skin: { K: ROSTER[c] },
              then(p) {
                burst(p, 12, PARTICLE[c], 5, { size: 0.1, life: 0.4 });
                q.hit(p, 0.75, blow(o, 13, 0, 0.34, 7));
              },
            });
          })(),
        );
      }
      yield* wait(0.24);
    },
  },

  /** Left on the floor for whoever comes by. */
  snare: {
    as: 'move',
    wind: 0.3,
    min: 2,
    max: 7,
    *go(q, o) {
      const { a, d, c } = q;
      a.pose('seal', 500);
      yield* wait(0.2);
      a.pose('cast', 1800);
      const n = direction(a.pos, d.pos),
        // Where they are likely to be next, not where they are
        p = clampToArena(ahead(a.pos, n, q.gap() * rand(0.55, 0.85)), 8.5).setY(0);
      p.x += rand(-0.6, 0.6);
      p.z += rand(-0.6, 0.6);
      sfx.shot(c);
      bolt(a.at(a.handR), p.clone().setY(0.1), { c, w: 0.03, j: 0.05, fork: 0, life: 0.2 });
      q.throw(
        (function* () {
          let t = 0,
            beat = 0;
          q.traps.push(p);
          crater(p.x, p.z, 1.1, 0.06, 1.2, SCORCH[c]);
          while (t < 7 && q.live()) {
            t += yield;
            const u = t * 2.4,
              r = 1.15 * min(1, t * 3);
            for (let i = 0; i < 2; i++) {
              const w = u + i * PI;
              puff(p.x + cos(w) * r, 0.12, p.z + sin(w) * r, 0, 0.6, 0, 0.5, 0.1, PARTICLE[c], 0);
            }
            if (t > beat) {
              beat = t + 0.7;
              ring(p, 1.25, c, 0.6);
              glow(p.clone().setY(0.2), 1.6, c, 0.5, 0.4);
            }
            if (t < 0.45 || hypot(d.pos.x - p.x, d.pos.z - p.z) > 1.25 || d.pos.y > 0.7) continue;
            for (let i = 0; i < 6; i++)
              erupt(
                vec3(p.x + cos(i * 1.05) * 0.9, 0, p.z + sin(i * 1.05) * 0.9),
                c,
                0.9,
                o.material,
                i * 1.05,
              );
            sfx.boom(0.4);
            // The floor does not care about a raised guard
            q.hit(p, 1.8, blow(o, 24, 1, o.hold ?? 0.85), { react: ['winded'], sure: true });
            break;
          }
          q.traps.splice(q.traps.indexOf(p), 1);
        })(),
      );
      yield* wait(0.16);
      a.pose('idle', 260);
    },
  },

  /** Come here. */
  hook: {
    as: 'shoot',
    wind: 0.32,
    min: 2.8,
    max: 8,
    flight: 26,
    *go(q, o) {
      const { a, d, c } = q;
      a.pose('castW', 520);
      yield* tween(0.29, (t) => {
        a.face(d.pos);
        glow(a.at(a.handR), 0.5 + t * 1.8, c, 0.8);
      });
      a.pose('cast', 3000);
      sfx.whoosh(0.7);
      const n = direction(a.pos, d.pos),
        tip = a.at(a.handR),
        look = { c, w: o.w ?? 0.06, j: o.jag ?? 0.02, fork: 0, hdr: 7 },
        // some throw light, some throw iron
        line = (p, life) =>
          o.line == 'chain'
            ? chain(a.at(a.handR), p, { size: 0.3 })
            : bolt(a.at(a.handR), p, { ...look, life });
      let l = 0;
      while (l < 9) {
        const s = 26 * (yield);
        l += s;
        tip.addScaledVector(n, s);
        line(tip.clone(), 0.07);
        glow(tip, 1.1, c, 0.9);
        burst(tip, 2, PARTICLE[c], 1.5, { size: 0.1, life: 0.35 });
        if (hypot(tip.x - d.pos.x, tip.z - d.pos.z) > 0.8) continue;
        const r = q.hit(tip, 1.1, blow(o, 16, 1, 0.95), { react: ['bow', 'gut'] });
        if (r == 'parry' || r == 'miss') break;
        if (r != 'hit' && r != 'counter') break;
        a.pose('taunt', 1400);
        const p = d.pos.clone(),
          to = ahead(a.pos, n, a.K.reach * 0.95).setY(0);
        sfx.whoosh(1);
        yield* tween(
          0.24,
          (t) => {
            if (!q.live()) return;
            d.pos.lerpVectors(p, to, t);
            line(d.chest(), 0.05);
            puff(d.pos.x, 0.1, d.pos.z, 0, 1, 0, 0.6, 0.2, PARTICLE.dust, -2);
          },
          smooth,
        );
        q.next();
        return;
      }
      yield* wait(0.26);
    },
  },

  /** Too close. Everything around them has to go. */
  nova: {
    as: 'heavy',
    wind: 0.42,
    min: 0,
    max: 2.7,
    *go(q, o) {
      const { a, c } = q,
        R = o.r || 3;
      a.pose(o.wind || 'bear', 420);
      sfx.charge(0.35);
      yield* tween(0.38, (t) => {
        const r = R * (1 - t);
        for (let i = 0; i < 3; i++) {
          const w = rand(6.3);
          puff(
            a.pos.x + cos(w) * r,
            rand(0.2, 1.8),
            a.pos.z + sin(w) * r,
            -cos(w) * 4,
            0.4,
            -sin(w) * 4,
            0.25,
            0.13,
            PARTICLE[c],
            0,
          );
        }
        glow(a.chest(), 0.8 + t * 3, c, 0.6);
      });
      a.pose(o.swing || 'win', 2600);
      const p = a.pos.clone().setY(0.3);
      blast(p, c, 0.85);
      ring(p, R, c, 0.4);
      ring(p, R * 0.6, c, 0.3);
      for (let i = 0; i < 9; i++) {
        const w = (i / 9) * PI * 2;
        erupt(vec3(p.x + cos(w) * R * 0.62, 0, p.z + sin(w) * R * 0.62), c, 0.7, o.material, w);
      }
      sfx.boom(0.6);
      shake(0.35);
      q.hit(p, R, blow(o, 28, 2, 0.6, 26), { vel: o.stay ? undefined : [8, 6], react: ['winded'] });
      yield* wait(0.28);
    },
  },

  /** Up, and down on top of them. */
  pounce: {
    as: 'heavy',
    wind: 0.68,
    min: 2.4,
    max: 8,
    *go(q, o) {
      const { a, d, c } = q;
      a.pose('crouch', 700);
      yield* wait(0.18);
      const p = a.pos.clone(),
        n = direction(a.pos, d.pos),
        to = clampToArena(ahead(d.pos, n, -0.7)).setY(0),
        h = o.high ?? 2.7;
      burst(p.clone().setY(0.1), 16, PARTICLE.dust, 4, { size: 0.24, life: 0.8, grav: -2 });
      sfx.whoosh(0.8);
      q.pass(true);
      a.air = true;
      a.pose('slamW', 700);
      let i = 0;
      yield* tween(0.48, (t) => {
        a.pos.lerpVectors(p, to, t);
        a.pos.y = sin(t * PI) * h;
        if (t > 0.72 && a.poseName != 'slam') a.pose('slam', 2600);
        if (i++ % 4 == 0) afterimage(a, 0.28, c);
        burst(a.at(a.handR), 2, PARTICLE[c], 1.5, { size: 0.13, life: 0.5 });
      });
      a.air = false;
      a.pos.y = 0;
      q.pass(false);
      crater(to.x, to.z, 1.9, 0.26, 1.2, SCORCH[c]);
      blast(to.clone().setY(0.3), c, 0.8);
      rubble(to, 22, 6, 7);
      wave(to, 0.5);
      shake(0.45);
      sfx.thud(1);
      if (o.material)
        for (let k = 0; k < 7; k++)
          erupt(vec3(to.x + cos(k * 0.9) * 1.4, 0, to.z + sin(k * 0.9) * 1.4), c, 0.8, o.material, k * 0.9);
      q.hit(to, 1.9, blow(o, 38, 2, 0.7, 30), { react: ['hit2'], vel: o.lift ? [4, 8] : undefined });
      yield* wait(0.34);
    },
  },

  /** Something heavy on something long, once all the way round. */
  swing: {
    as: 'heavy',
    wind: 0.46,
    min: 1.2,
    max: 4.8,
    *go(q, o) {
      const { a, d, c } = q,
        z = thing(PROJECTILE_SHAPE[a.K.projectile.shape], projectileMaterial[c]),
        g0 = Math.atan2(d.pos.x - a.pos.x, d.pos.z - a.pos.z) - PI * 1.25;
      let hit = false;
      const at = (g, r, y) => {
        z.position.set(a.pos.x + sin(g) * r, y, a.pos.z + cos(g) * r);
        z.rotation.x += 0.2;
        z.scale.setScalar(1.7);
        chain(a.at(a.handR), z.position, { size: 0.26, sag: 0.15 });
      };
      try {
        a.pose('slW', 460);
        sfx.charge(0.3);
        yield* tween(0.34, (t) => {
          at(g0 - 0.5 * (1 - t), 1 + t * 1.6, 1.8 - t * 0.4);
          a.face(d.pos);
        });
        a.pose('spin', 1200);
        sfx.whoosh(1.1);
        let p = 0;
        yield* tween(0.42, (t) => {
          const g = g0 + t * PI * 2.1,
            r = 2.6 + sin(t * PI) * 1.5;
          at(g, r, 1.1);
          a.yawTo = g;
          if (p++ % 2) burst(z.position, 3, PARTICLE[c], 2, { size: 0.15, life: 0.4 });
          // it comes round to where they are, and does not care much how far away that is
          const near = Math.atan2(d.pos.x - a.pos.x, d.pos.z - a.pos.z),
            off = Math.atan2(sin(g - near), cos(g - near));
          if (!hit && t > 0.35 && off > -0.25 && off < 0.6) {
            hit = true;
            q.hit(a.pos, 4.6, blow(o, 36, 2, 0.6, 30), { react: ['gut'], vel: [9, 5] });
          }
        });
        shake(0.2);
        a.face(d.pos);
      } finally {
        z.removeFromParent();
      }
      a.pose('idle', 260);
      yield* wait(0.22);
    },
  },

  /** Up on a line, and down again somewhere else, upside down. */
  descend: {
    as: 'heavy',
    wind: 0.95,
    min: 1.2,
    max: 8,
    *go(q, o) {
      const { a, d, c } = q,
        up = a.pos.clone(),
        line = () => thread(a.at(a.b.pel), a.at(a.b.pel).setY(13), 0.05, 0.02, c);
      a.pose('up1', 900);
      sfx.whoosh(0.5);
      yield* wait(0.1);
      q.pass(true);
      a.air = true;
      try {
        yield* tween(0.26, (t) => {
          a.pos.y = t * t * 6.5;
          line();
        });
        a.vis(false);
        yield* wait(0.18);
        // whoever looks up in time sees her coming
        const n = direction(up, d.pos),
          p = clampToArena(ahead(d.pos, n, 0.75)).setY(6.5);
        a.pos.copy(p);
        a.vis(true).pose('hang', 900);
        a.face(d.pos);
        a.yaw = a.yawTo;
        a.flip = PI;
        yield* tween(0.24, (t) => {
          a.pos.y = 6.5 - 3.9 * smooth(t);
          line();
        });
        a.pose(o.swing || 'sl', 3000);
        slash(a, [0.25, 0], 2, a.pos.clone().setY(1.5));
        sfx.swing(c);
        const r = q.hit(d.pos, 1.4, blow(o, 34, 1, 0.6), { react: ['hitUp', 'open'] });
        yield* tween(0.2, () => line());
        a.pos.y = 2.4;
        yield* tween(0.2, (t) => {
          a.flip = PI * (1 + t);
          a.pos.y = 2.4 * (1 - t);
        });
        if (r == 'parry') return;
      } finally {
        a.flip = 0;
        a.air = false;
        a.pos.y = 0;
        a.vis(true);
        q.pass(false);
      }
      a.pose('idle', 300);
      yield* wait(0.12);
    },
  },

  /** Gone, and then behind them. */
  behind: {
    as: 'light',
    wind: 0.5,
    min: 0,
    max: 7,
    *go(q, o) {
      const { a, d, c } = q;
      a.pose(o.wind || 'crouch', 700);
      sfx.sink?.();
      yield* tween(0.16, () => a.shed(4, PARTICLE[c], 0.8, 1.5, 0.5));
      const from = a.chest();
      q.pass(true);
      if (o.sinks) {
        // slowly, with the light still standing where they were
        yield* tween(0.2, (t) => (a.pos.y = -t * 1.9));
        q.throw(tween(0.7, (t) => glow(from.setY(1.3 + t * 0.9), 1.5 * (1 - t), c, 1)));
      } else {
        burst(from, 34, PARTICLE[c], 4, { size: 0.15, life: 0.6 });
        afterimage(a, 0.5, c);
      }
      a.vis(false);
      yield* wait(0.15);
      const n = direction(a.pos, d.pos),
        p = clampToArena(ahead(d.pos, n, 1.45)).setY(0);
      a.pos.copy(p);
      a.face(d.pos);
      a.yaw = a.yawTo;
      a.vis(true)
        .pose(o.sinks ? 'castW' : 'slW', 900)
        .snap();
      if (o.sinks) yield* tween(0.16, (t) => (a.pos.y = -1.9 * (1 - t)));
      burst(a.chest(), 26, PARTICLE[c], 3, { size: 0.14, life: 0.5 });
      ring(p, 1.4, c, 0.35);
      q.pass(false);
      yield* wait(0.1);
      a.pose(o.swing || 'sl', 3400);
      if (o.sinks) blast(a.at(a.handR), c, 0.35);
      else slash(a, [0.25, 0], 2);
      sfx.swing(c);
      yield* wait(0.04);
      const r = q.hit(a.pos, a.K.reach + 0.6, blow(o, 28, 1, 0.55), { react: ['open', 'hit'] });
      if (r != 'parry') yield* wait(0.18);
    },
  },

  /** Round and round, and forwards. */
  whirl: {
    as: 'heavy',
    wind: 0.34,
    min: 0,
    max: 4.5,
    *go(q, o) {
      const { a, d, c } = q;
      a.pose(o.wind || 'slW', 560);
      yield* tween(0.24, (t) => {
        a.face(d.pos);
        a.spin = -0.7 * smooth(t);
      });
      a.pose(o.swing || 'spin', 1500);
      const T = o.time || 0.84;
      let t = 0,
        k = 0;
      while (t < T) {
        const dt = yield;
        t += dt;
        a.spin = -0.7 + (t / T) * PI * 6;
        const n = direction(a.pos, d.pos);
        if (q.gap() > a.K.reach * 0.8) a.pos.addScaledVector(n, 5.2 * dt);
        for (let i = 0; i < 3; i++) {
          const w = -t * 15 + i * 2.1,
            r = rand(0.7, 1.7);
          puff(
            a.pos.x + cos(w) * r,
            rand(0.2, 1.9),
            a.pos.z + sin(w) * r,
            sin(w) * 5,
            rand(0.5, 2),
            -cos(w) * 5,
            0.35,
            0.13,
            PARTICLE[c],
            0,
          );
        }
        if (t > ((k + 0.45) * T) / 3) {
          k++;
          slash(a, [k % 2 ? 0.1 : PI - 0.1, 0], 2.3);
          sfx.swing(c);
          const last = k == 3,
            r = q.hit(a.pos, a.K.reach + 0.55, blow(o, last ? 18 : 10, last ? 1 : 0, 0.42, 9), {
              vel: last && o.lift ? [4, 8] : undefined,
            });
          if (r == 'parry') {
            a.spin = 0;
            return;
          }
        }
      }
      a.spin = 0;
      a.pose('idle', 300);
      yield* wait(0.2);
    },
  },

  /** They leave on their own, one after the other, and find their way. */
  seekers: {
    as: 'shoot',
    wind: 0.3,
    min: 1.5,
    max: 9,
    flight: 9,
    *go(q, o) {
      const { a, d, c } = q,
        n = o.n || 4;
      a.pose('up1', 420);
      sfx.hum?.(0.4);
      yield* tween(0.28, (t) => glow(a.at(a.handR), 0.5 + t * 1.5, c, 0.8));
      for (let i = 0; i < n; i++)
        q.throw(
          (function* () {
            const m = thing(o.look ? PROJECTILE_SHAPE[o.look] : orbGeo, projectileMaterial[c]),
              start = (i / n) * PI * 2,
              p = m.position,
              v = vec3();
            m.castShadow = false;
            m.scale.setScalar(o.size ?? 0.42);
            let t = 0;
            // Round the one who called them first
            const wait = 0.35 + i * 0.24;
            while (t < wait && q.live()) {
              t += yield;
              const w = start + t * 5;
              p.copy(a.pos).add(vec3(cos(w) * 1.2, a.tall * 0.75 + sin(t * 6 + i) * 0.2, sin(w) * 1.2));
              if (o.look) m.lookAt(p.x - sin(w), p.y, p.z + cos(w));
              puff(p.x, p.y, p.z, 0, 0, 0, 0.3, 0.09, PARTICLE[c], 0);
              glow(p, 0.8, c, 0.6);
            }
            v.copy(d.chest())
              .sub(p)
              .normalize()
              .multiplyScalar(6)
              .add(vec3(rand(-4, 4), rand(1, 4), rand(-4, 4)));
            if (q.live()) sfx.shot(c);
            t = 0;
            while (t < 1.7 && q.live()) {
              const dt = yield;
              t += dt;
              const want = d.chest().sub(p).normalize().multiplyScalar(12.5);
              // It turns well at first, and worse the longer it flies
              v.lerp(want, 1 - Math.exp(-(6 - t * 2.6) * dt));
              p.addScaledVector(v, dt);
              glow(p, 0.75, c, 0.5);
              if (o.look) {
                m.lookAt(p.x + v.x, p.y + v.y, p.z + v.z);
                m.rotateZ(sin(t * 22) * 0.5);
              } else {
                m.rotation.x += dt * 9;
                m.rotation.y += dt * 7;
              }
              for (let j = 0; j < 2; j++)
                puff(
                  p.x,
                  p.y,
                  p.z,
                  rand(-0.4, 0.4),
                  rand(-0.3, 0.5),
                  rand(-0.4, 0.4),
                  0.45,
                  0.1,
                  PARTICLE[c],
                  0,
                );
              glow(p, 1.1, c, 0.7);
              if (p.distanceTo(d.chest()) < 0.75) {
                q.hit(p, 1.2, blow(o, 11, 0, 0.26, 6));
                break;
              }
              if (p.y < 0.05) break;
            }
            burst(p, 14, PARTICLE[c], 4, { size: 0.1, life: 0.4 });
            scene.remove(m);
          })(),
        );
      a.pose('cast', 1500);
      yield* wait(0.18);
      a.pose('idle', 300);
    },
  },

  /** A thin line first. Then not so thin. */
  lance: {
    as: 'shoot',
    wind: 0.52,
    min: 2.4,
    max: 10,
    *go(q, o) {
      const { a, d, c } = q;
      a.pose(o.wind || 'castW', 420);
      sfx.charge(0.45);
      let n = direction(a.pos, d.pos);
      yield* tween(0.46, (t) => {
        // The aim is fixed a moment before it goes off, and that is the moment to move
        if (t < 0.62) n = direction(a.pos, d.pos);
        a.face(ahead(a.pos, n, 3));
        const h = a.at(a.handR);
        bolt(h, ahead(h, n, 13), { c, w: 0.012, j: 0, fork: 0, life: 0.05, hdr: 4 });
        glow(h, 0.5 + t * 2.2, c, 0.8);
      });
      a.pose(o.swing || 'cast2', 3000);
      const h = a.chest().addScaledVector(n, 0.8),
        end = ahead(h, n, 14),
        b = beams.find((x) => !x.visible);
      sfx.beam(0.35);
      shake(0.3);
      q.throw(
        (function* () {
          yield* tween(0.3, (t) => {
            if (b) beam(b, h, end, 0.34 * sin(min(1, t * 1.3 + 0.15) * PI) + 0.02, c, 1 - t * 0.4);
            for (let i = 0; i < 3; i++) {
              const p = ahead(h, n, rand(12));
              puff(p.x, p.y, p.z, rand(-1, 1), rand(1.5), rand(-1, 1), 0.5, 0.11, PARTICLE[c], 0);
            }
          });
          if (b) b.visible = false;
        })(),
      );
      const to = d.pos.clone().sub(a.pos),
        along = to.x * n.x + to.z * n.z,
        off = Math.abs(to.x * n.z - to.z * n.x);
      if (along > 0 && off < 0.95) q.hit(d.pos, 1, blow(o, 36, 1, 0.55, 22), { react: ['gut'] });
      for (let i = 0; i < 6; i++) {
        const p = ahead(a.pos, n, 2 + i * 1.6);
        if (hypot(p.x, p.z) < 11) crater(p.x, p.z, 0.6, 0.06, 1.2, SCORCH[c]);
      }
      yield* wait(0.3);
    },
  },

  /** From above, where they stand and where they might run to. */
  rain: {
    as: 'shoot',
    wind: 0.3,
    min: 2.5,
    max: 9,
    flight: 12,
    *go(q, o) {
      const { a, d, c } = q,
        n = o.n || 5;
      a.pose('up1', 460);
      sfx.charge(0.25);
      yield* tween(0.3, (t) => glow(a.at(a.handR), 0.5 + t * 2, c, 0.8));
      for (let i = 0; i < n; i++)
        q.throw(
          (function* () {
            yield* wait(i * 0.17);
            if (!q.live()) return;
            const p = clampToArena(d.pos.clone(), 10).setY(0.05),
              w = rand(6.3),
              r = i % 2 ? rand(0.9, 1.9) : rand(0.25);
            p.x += cos(w) * r;
            p.z += sin(w) * r;
            ring(p, 1.05, c, 0.5);
            glow(p.clone().setY(0.15), 1.3, c, 0.5, 0.35);
            yield* shot(a, d, p.clone().add(vec3(rand(-1.4, 1.4), 9.5, rand(-1.4, 1.4))), {
              to: p,
              sp: 23,
              s: o.size ?? 0.65,
              skin: { K: ROSTER[c] },
              then() {
                blast(p.clone().setY(0.2), c, 0.45);
                crater(p.x, p.z, 0.8, 0.12, 1, SCORCH[c]);
                if (o.material) erupt(p, c, 0.8, o.material);
                q.hit(p, 1.05, blow(o, 15, 0, 0.36, 8));
              },
            });
          })(),
        );
      a.pose('cast', 1300);
      yield* wait(0.2);
      a.pose('idle', 300);
    },
  },

  /** Out, round behind them, and back to the hand. Whoever steps aside has only dodged half of it. */
  boomerang: {
    as: 'shoot',
    wind: 0.36,
    min: 2.2,
    max: 8,
    flight: 17,
    *go(q, o) {
      const { a, d, c } = q;
      a.pose('slW', 460);
      yield* tween(0.32, (t) => {
        a.face(d.pos);
        glow(a.at(a.handR), 0.5 + t * 1.4, c, 0.7);
      });
      a.pose('sl', 3000);
      sfx.whoosh(0.9);
      const n = direction(a.pos, d.pos),
        s = vec3(-n.z, 0, n.x).multiplyScalar(random() < 0.5 ? 1 : -1),
        from = a.at(a.handR),
        L = min(9, q.gap() + 2.2),
        arm = o.arm ? a.b.re : null;
      q.throw(
        (function* () {
          const m = thing(PROJECTILE_SHAPE[ROSTER[c].projectile.shape], projectileMaterial[c]),
            p = m.position,
            T = (L * 2) / 15;
          let t = 0,
            hits = 0,
            next = 0;
          m.scale.setScalar(o.size ?? 1.3);
          // it was his a moment ago
          if (arm) arm.visible = false;
          while (t < T && q.live()) {
            t += yield;
            const u = min(1, t / T),
              home = a.chest();
            p.copy(from)
              .lerp(home, smooth(u))
              .addScaledVector(n, sin(u * PI) * L)
              .addScaledVector(s, sin(u * PI * 2) * 1.5);
            p.y += (1.15 - p.y) * 0.6 * sin(u * PI);
            m.rotation.set(0.3, t * 24, 0);
            if (floor(t * 40) % 2) puff(p.x, p.y, p.z, 0, 0.3, 0, 0.45, 0.13, PARTICLE[c], 0);
            glow(p, 0.9, c, 0.45);
            if (t > next && hits < 2 && hypot(p.x - d.pos.x, p.z - d.pos.z) < 1) {
              hits++;
              next = t + T * 0.32;
              q.hit(p, 1.2, blow(o, 17, 1, 0.42, 12), { react: [u < 0.5 ? 'hit2' : 'open'] });
            }
          }
          if (arm) arm.visible = true;
          burst(p, 12, PARTICLE[c], 3, { size: 0.1, life: 0.4 });
          scene.remove(m);
          if (q.live() && a.poseName == 'idle') a.pose('taunt', 900);
        })(),
      );
      yield* wait(0.26);
      a.pose('idle', 260);
    },
  },

  /** A few of them stay. Coming close is no longer free. */
  orbit: {
    as: 'move',
    wind: 0.34,
    min: 0,
    max: 9,
    *go(q, o) {
      const { a, d, c } = q,
        n = o.n || 4;
      a.pose('seal', 420);
      sfx.charge(0.3);
      yield* tween(0.3, (t) => glow(a.chest(), 0.6 + t * 2, c, 0.7));
      a.pose('open', 1500);
      sfx.chime(520);
      q.throw(
        (function* () {
          const S = [...Array(n)].map(() => {
            const m = thing(PROJECTILE_SHAPE[ROSTER[c].projectile.shape], projectileMaterial[c]);
            m.castShadow = false;
            return m;
          });
          let t = 0;
          while (t < 5 && q.live() && S.some((m) => m.visible)) {
            t += yield;
            const r = 1.75 * min(1, t * 4) + max(0, t - 4.5) * 5,
              was = vec3();
            S.forEach((m, i) => {
              if (!m.visible) return;
              const w = t * 3.6 + (i / n) * PI * 2;
              was.copy(m.position);
              m.position.set(a.pos.x + cos(w) * r, a.pos.y + 1.15 + sin(w * 2) * 0.25, a.pos.z + sin(w) * r);
              m.scale.setScalar((o.size ?? 0.8) * min(1, t * 5));
              m.rotation.y = -w;
              m.rotation.z += 0.05;
              glow(m.position, 0.8, c, 0.5);
              // a line from each to the next, so that everybody can see where it is not safe
              if (o.lines && floor(t * 30) % 2) {
                const k = S[(i + 1) % n];
                if (k.visible && t > 0.1) thread(m.position.clone(), k.position.clone(), 0.05, 0.012, c);
              }
              if (t < 0.3 || m.position.distanceTo(d.chest()) > 1) return;
              m.visible = false;
              burst(m.position, 18, PARTICLE[c], 5, { size: 0.11, life: 0.5 });
              ring(m.position, 1.2, c, 0.25, false);
              q.hit(m.position, 1.1, blow(o, 12, 0, 0.36, 8), { react: ['hit', 'open'] });
            });
          }
          S.forEach((m) => {
            if (m.visible) burst(m.position, 6, PARTICLE[c], 2, { size: 0.09, life: 0.4 });
            scene.remove(m);
          });
        })(),
      );
      yield* wait(0.16);
      a.pose('idle', 300);
    },
  },

  /** In at a door here, out of a door over there. */
  gate: {
    as: 'shoot',
    wind: 0.56,
    min: 2.2,
    max: 10,
    *go(q, o) {
      const { a, d, c } = q,
        n = direction(a.pos, d.pos);
      a.pose('castW', 520);
      sfx.whoosh(0.4);
      gate(a.chest().addScaledVector(n, 1.15), n, { s: 0.5, life: 0.85 });
      yield* tween(0.26, () => a.face(d.pos));
      // It opens at their side a moment before anything comes out of it
      const w = Math.atan2(n.x, n.z) + (random() < 0.5 ? 1 : -1) * rand(1.1, 2.6),
        out = vec3(sin(w), 0, cos(w)),
        at = d.chest().addScaledVector(out, 1.7);
      gate(at, out, { s: 0.62, life: 0.6 });
      glow(at, 2, c, 0.8, 0.3);
      sfx.slice();
      yield* wait(0.24);
      a.pose('cast', 3400);
      sfx.swing(c);
      q.throw(
        (function* () {
          const m = thing(PROJECTILE_SHAPE.blade, projectileMaterial[c]),
            to = at.clone().addScaledVector(out, -9);
          m.scale.setScalar(1.5);
          m.lookAt(to);
          yield* tween(0.24, (t) => {
            m.position.copy(at).addScaledVector(out, 0.9 - 2.5 * sin(t * PI));
            glow(m.position, 1, c, 0.4);
          });
          scene.remove(m);
        })(),
      );
      yield* wait(0.05);
      q.hit(at.clone().addScaledVector(out, -1.7), 0.95, blow(o, 30, 1, 0.55, 18), {
        react: ['gut', 'hit2'],
      });
      yield* wait(0.24);
    },
  },

  /** You were standing better than I was. */
  swap: {
    as: 'light',
    wind: 0.36,
    min: 1.4,
    max: 7,
    *go(q, o) {
      const { a, d, c } = q;
      a.pose('seal', 700);
      sfx.whoosh(0.5);
      yield* tween(0.3, (t) => {
        a.face(d.pos);
        glow(a.pos.clone().setY(0.1), 0.6 + t * 2, c, 0.8);
        glow(d.pos.clone().setY(0.1), 0.6 + t * 2, c, 0.8);
      });
      const r = q.hit(d.pos, 1, blow(o, 9, 0, 0.95, 5), { react: ['crouch'] });
      if (r != 'hit' && r != 'counter') return void (yield* wait(0.2));
      const p = a.pos.clone().setY(0),
        to = d.pos.clone().setY(0);
      for (const at of [p, to]) gate(at.clone().setY(0.06), at, { s: 0.85, life: 0.4, flat: true });
      sfx.sink();
      q.pass(true);
      yield* tween(0.12, (t) => (a.pos.y = d.pos.y = -2.4 * t));
      if (d.hp > 0) d.pos.copy(p);
      a.pos.copy(to);
      // and facing the wrong way
      a.face(d.pos);
      a.yaw = a.yawTo;
      d.yaw = d.yawTo = a.yaw;
      a.pose('sl2W', 900);
      yield* tween(0.12, (t) => (a.pos.y = d.pos.y = -2.4 * (1 - t)));
      a.pos.y = d.pos.y = 0;
      q.pass(false);
      ring(to, 1.6, c, 0.3);
      ring(p, 1.6, c, 0.3);
      q.next();
    },
  },

  /** Nothing happens to anybody yet. */
  stance: {
    as: 'move',
    wind: 0.4,
    min: 2.4,
    max: 12,
    *go(q, o) {
      const { a, c } = q;
      a.pose(o.wind || 'bear', 300);
      sfx.charge(0.35);
      yield* tween(0.4, (t) => {
        glow(a.chest(), 0.8 + t * 2.4, c, 0.6);
        a.shed(2, PARTICLE[c], 0.5, 1.6, 0.6);
      });
      a.pose(o.swing || 'win', 1600);
      if (o.pay) a.hp = max(1, a.hp - o.pay);
      if (o.plates) a.plates = o.plates;
      if (o.boost) a.charged = { n: o.blows || 3, k: o.boost };
      ring(a.pos, 2, c, 0.4);
      ring(a.chest(), 1.8, c, 0.3, false);
      burst(a.chest(), 40, PARTICLE[c], 5, { size: 0.12, life: 0.6 });
      sfx.gong?.();
      yield* wait(0.14);
      a.pose('idle', 300);
    },
  },

  /** Back to where they stood, and to some of the health they had there. */
  rewind: {
    as: 'dodge',
    wind: 0.1,
    min: 0,
    max: 12,
    /** Only worth it after something has gone wrong. */
    when: (q) => q.was() && q.was().hp - q.a.hp > 28,
    *go(q) {
      const { a, d, c } = q,
        w = q.was();
      sfx.tick(1);
      sfx.chime?.(300);
      burst(a.chest(), 30, PARTICLE[c], 4, { size: 0.12, life: 0.7 });
      q.pass(true);
      const p = a.pos.clone();
      let i = 0;
      a.pose('open', 900);
      yield* tween(
        0.3,
        (t) => {
          a.pos.lerpVectors(p, w.p, t).setY(0);
          if (i++ % 3 == 0) afterimage(a, 0.45, c);
        },
        smooth,
      );
      q.pass(false);
      a.hp = min(1000, a.hp + min(55, (w.hp - a.hp) * 0.5));
      a.face(d.pos);
      ring(a.pos, 2.2, c, 0.4);
      ring(a.pos, 1.4, c, 0.5);
      a.pose('idle', 400);
      q.next();
    },
  },

  /** Whatever the other one did last. */
  copy: {
    as: 'heavy',
    wind: 0.5,
    min: 0,
    max: 9,
    when: (q) => pickCopy(q),
    *go(q) {
      const o = pickCopy(q),
        { a, d } = q;
      if (!o) return;
      burst(a.chest(), 30, PARTICLE[a.c], 4, { size: 0.13, life: 0.5 });
      sfx.glass(0.4);
      yield* SHAPES[o.shape].go({ ...q, c: d.c }, o);
    },
  },
};

/** Something of theirs that would work from here. */
function pickCopy(q) {
  const g = q.gap(),
    list = q.d.K.arts.filter((o) => {
      const S = SHAPES[o.shape];
      return !S.when && o.shape != 'stance' && g >= S.min && g <= S.max;
    });
  return list.includes(q.d.lastArt) ? q.d.lastArt : list.length ? pick(list) : null;
}

/** How long until a quick move arrives, seen from outside. */
export const arrival = (S, g) => S.wind + (S.flight ? g / S.flight : 0);

/** What an element leaves on somebody: see `touch` in data.js. Runs down in duel.js. */
export function touch(d, c, mix) {
  let T = ROSTER[c].touch;
  if (!T || mix?.none) return null;
  if (mix?.with) T = { ...T, ...mix.with };
  if (T.tire) d.breath = max(0, d.breath - T.tire);
  d.touched = { T, c, t: T.time };
  return T;
}

/** The slower somebody is, the longer everything takes them. */
export const pace = (f) => (f.touched?.T.slow ?? 1) * (f.loose?.pace ?? 1);

export function stepTouch(f, dt) {
  const q = f.touched;
  if (!q) return;
  q.t -= dt;
  if (q.T.burn && f.hp > 1) f.hp = max(1, f.hp - (q.T.burn * dt) / f.tough);
  if (random() < dt * 34 * (sim.world || 1)) f.shed(1, PARTICLE[q.c], 0.4, 0.8, 0.7);
  if (q.t <= 0) f.touched = null;
}
