import { shake } from '../render/screen.js';
import { sfx } from '../audio/sfx.js';
import { cam } from '../camera/director.js';
import { shots } from '../camera/shots.js';
import { PI, abs, clamp, hypot, max, min, pick, rand, random, sin, smooth, vec3 } from '../core/math.js';
import { settings } from '../core/settings.js';
import { run, sim, tween, wait } from '../core/sim.js';
import { COST, PLANS } from './brain.js';
import {
  clampToArena,
  dash,
  direction,
  hit,
  force,
  heal,
  parried,
  stagger,
  recover,
  slash,
  strikeSpot,
} from './combat.js';
import { Ties } from './ties.js';
import { react } from './reactions.js';
import { SHAPES, arrival, pace, stepTouch, touch } from './arts.js';
import { classOf } from './classes.js';
import { REACT, STRIKES } from './poses.js';
import { shot } from './projectiles.js';
import { afterimage } from '../fx/afterimage.js';
import { blast } from '../fx/blast.js';
import { ring } from '../fx/decals.js';
import { encounterOf } from './meetings.js';
import { CROSSFIRE } from './crossfire.js';
import { instinctOf } from './instincts.js';
import { mixOf } from './mix.js';
import { night, stepNight } from './totality.js';
import { deal } from './deck.js';
import { glow } from '../fx/halos.js';
import { thread } from '../fx/lightning.js';
import { dropWard, plate, raiseWard, strikeWard } from '../fx/ward.js';
import { PARTICLE, burst, puff } from '../fx/particles.js';
import { tag } from '../ui/hud.js';
import { wave } from '../world/floor.js';
// The fight itself. Two minds (brain.js) act at the same time, on their own clocks, and nothing here knows who will
// win. Blows take time to arrive, so they can be blocked, parried, stepped around or beaten to it. Whoever earns a
// real opening may spend breath on a set piece: `duel` then ends and returns { a, d, play }, and bout.js plays it.

/** start: until it lands. rest: after it. stun: how long the other one is out. guard: what blocking it costs. */
const MOVES = {
  light: { start: 0.18, rest: 0.17, reach: 0.4, dmg: 17, pow: 0, stun: 0.36, guard: 10 },
  heavy: { start: 0.44, rest: 0.36, reach: 0.8, dmg: 46, pow: 2, stun: 0.6, guard: 38 },
  launch: { start: 0.27, rest: 0.4, reach: 0.4, dmg: 30, pow: 2, stun: 0.7, guard: 14 },
  grab: { start: 0.24, rest: 0.45, reach: 0.15, dmg: 34, pow: 1, stun: 0.6, guard: 0 },
};
const ATTACKS = Object.keys(MOVES);
/** Breath a set piece takes. */
const SCENE = 42;
/** Less for someone who is already in the air. */
const CATCH = 30;
/** Seconds of plain fighting before anything larger may start. */
const OPENING = 2.6;

/** What an opening can turn into. */
const SCENES = {
  launch: ['juggle', 'bounce', 'ricochet', 'chase'],
  broken: ['rush', 'flash', 'barrage', 'grapple'],
  counter: ['flash', 'vanish', 'counter', 'chase'],
  string: ['rush', 'barrage', 'vanish', 'feint'],
  grab: ['grapple', 'wreck'],
  parried: ['counter', 'swap', 'parry', 'flash'],
  clash: ['trade', 'clash', 'even', 'weave', 'cross'],
  shots: ['volley', 'beams'],
  returned: ['deflect'],
  gap: ['quake', 'swap', 'recall', 'wreck'],
};

/** Not everybody would do everything. */
const SUITS = {
  swap: (f) => !!f.K.swaps,
  quake: (f) => f.mass > 1.1,
  vanish: (f) => !classOf(f.K).plates,
};
/** Seconds between two elements meeting. */
const MEET = 12;

let ids = 0;

class Actor {
  constructor(f) {
    this.f = f;
    this.brain = f.brain;
    /** What they are busy with: a generator. Free to choose when null. */
    this.act = null;
    /** What that looks like from outside: { id, kind, lands, done }. */
    this.doing = null;
    this.guard = f.guardLeft ?? 100;
    this.inv = 0;
    this.parry = 0;
    this.block = false;
    this.stunned = 0;
    this.dazed = false;
    this.down = false;
    this.think = rand(0.1, 0.35);
    this.goal = null;
    this.side = pick([-1, 1]);
    this.vel = vec3();
    this.string = 0;
    this.hurt = -9;
    this.known = 0;
    this.next = null;
    /** Halfway through a lunge. It has to be finished, or the body stays in pieces. */
    this.dashing = false;
    /** Worth of the next blow, and what they have left lying on the floor. */
    this.boost = 1;
    this.boosted = 0;
    /** The move they know the end of. */
    this.reads = null;
    this.traps = [];
    /** Where they were, a tenth of a second at a time. */
    this.was = [];
    this.cls = classOf(f.K);
    // What was seen before the last set piece is old news
    this.brain.past.length = 0;
  }
  get busy() {
    return !!this.act;
  }
}

/** Runs until something larger than a blow is due. `recent` holds the set pieces seen lately. */
export function* duel(left, right, { recent = [], place = false } = {}) {
  const L = new Actor(left),
    R = new Actor(right),
    both = [L, R];
  L.foe = R;
  R.foe = L;
  const ties = new Ties();
  const actor = (f) => (f === left ? L : R);
  // Bout time, not the time of this duel: minds last longer than one
  const from = left.age;
  let clock = from,
    quiet = 0,
    over = null;
  const end = (a, d, play) => {
    over ??= { a: a.f, d: d.f, play };
  };
  const gap = () => hypot(left.pos.x - right.pos.x, left.pos.z - right.pos.z);
  const edge = (f) => hypot(f.pos.x, f.pos.z) / 10;
  const fresh = (list, A) =>
    list.filter((n) => !recent.includes(n) && (n != 'recall' || A.f.scy) && SUITS[n]?.(A.f) !== false);
  /** Where they stand, and what has just happened to the one whose choice it is. */
  const situation = (A) => {
    const g = gap() - (left.K.reach + right.K.reach) / 2;
    return (g < 0.9 ? 'near' : g < 3.2 ? 'mid' : 'far') + (clock - A.hurt < 0.7 ? ', hurt' : '');
  };
  const state = (A) => ({ hp: A.f.hp, breath: A.f.breath, stun: A.f.stun, edge: edge(A.f) });

  // ---- what can be done to somebody

  /** Lets go of a move, which then tidies up after itself. One that is just running does so when it next pauses. */
  const drop = (A) => {
    const g = A.act;
    A.act = null;
    if (g && g !== A.running) g.return();
  };
  /** Whatever they were doing, they no longer are. */
  const stop = (A) => {
    if (A.dashing) {
      // Halfway somewhere: put them back together first
      A.dashing = A.f.air = false;
      A.inv = A.f.pos.y = A.f.hov = 0;
      A.f.dis(0);
    }
    drop(A);
    A.doing = A.goal = A.next = null;
    A.block = A.f.blocking = false;
    A.parry = A.stunned = 0;
    A.dazed = false;
    A.string = 0;
    A.f.run = A.f.flip = A.f.spin = 0;
    A.f.vis(true);
    A.vel.set(0, 0, 0);
  };
  const stun = (A, time, pose) => {
    stop(A);
    A.hurt = clock;
    A.stunned = time;
    A.act = (function* () {
      if (pose) A.f.pose(pose, 700);
      while (A.stunned > 0) A.stunned -= yield;
      A.f.pose('idle', 260);
    })();
  };
  const knock = (A) => {
    stop(A);
    A.hurt = clock;
    A.down = true;
    A.inv = 9;
    A.act = (function* () {
      yield* recover(A.f);
      A.down = false;
      // A moment of grace, and then it is their problem again
      A.inv = 0.3;
      A.risen = clock;
      A.hurt = clock;
    })();
  };
  const won = (A, points) => {
    A.brain.result(points);
    A.foe.brain.result(-points);
    quiet = 0;
  };

  /** A blow that has got through. */
  /** The other half of what an element does: a heavy blow on someone who still carries it. */
  const owed = (A) => {
    const q = A.foe.f.touched;
    return q?.by === A.f && q.T.pay && (A.f.ready.pay ?? 0) <= clockOf(A.f) ? q : null;
  };
  const payOut = (A, q) => {
    const D = A.foe,
      a = A.f,
      d = D.f,
      { T, c, t } = q;
    d.touched = null;
    a.ready.pay = clockOf(a) + 5;
    let more = 0;
    if (T.burn) hit(a, d, { dmg: T.burn * t * 1.7, pow: 1, quiet: 1, mercy: 1, still: true, c });
    if (T.slow || T.guard) {
      more = 0.35;
      stagger(d, 12);
      for (let i = 0; i < 3; i++)
        d.chip(d.chest().add(vec3(rand(-0.3, 0.3), rand(-0.6, 0.6), rand(-0.3, 0.3))), 2.2);
      sfx.glass(1);
    }
    if (T.tire) {
      a.breath = min(100, a.breath + 20);
      d.breath = max(0, d.breath - 20);
      // Nobody throws anyone off without breath
      d.broke = Math.max(d.broke ?? -99, clock - 6);
      thread(d.chest(), a.chest(), 0.4, 0.05, c);
    }
    burst(d.chest(), 60, PARTICLE[c], 11, { size: 0.15, life: 0.7 });
    ring(d.chest(), 3.6, c, 0.4, false);
    blast(d.chest(), c, 0.8);
    sfx.boom(0.6);
    tag(a, T.pay);
    return more;
  };

  /** A power that meets somebody it was not made for, or was made for exactly. See mix.js. */
  const mixed = (A, mix) => {
    const a = A.f,
      d = A.foe.f,
      n = direction(a.pos, d.pos);
    tag(mix.by == 'a' ? a : d, mix.say);
    for (const k of mix.look)
      burst(d.chest(), mix.none ? 22 : 34, PARTICLE[k], mix.none ? 4 : 7, { size: 0.15, life: 0.8 });
    if (mix.tire) d.breath = clamp(d.breath - mix.tire, 0, 100);
    if (mix.heal) heal(d, mix.heal);
    if (mix.back) hit(d, a, { dmg: mix.back, pow: 0, quiet: 1, mercy: 1, still: true });
    if (mix.none) return sfx.dissolve();
    ring(d.chest(), 2.2, mix.look[0] == 'snow' ? a.c : mix.look[0], 0.35, false);
    sfx.glass(0.5);
    if (!mix.push) return;
    const p = d.pos.clone();
    run(
      tween(0.24, (t) => {
        if (!over && !d.free)
          d.pos.copy(clampToArena(p.clone().addScaledVector(n, mix.push * t * (2 - t)), 10));
      }),
    );
  };

  /** Something these two can only do to each other has just been given a reason. `A` is the one who started it. */
  const cue = (A, chance) => {
    if (left.ready.encounter > clockOf(left) || min(left.hp, right.hp) < 200 || A.foe.dazed || A.foe.down)
      return;
    if (!encounterOf(left.c, right.c) || random() > chance) return;
    left.ready.encounter = Infinity;
    const [x, y] = random() < 0.6 ? [A, A.foe] : [A.foe, A];
    end(x, y, 'encounter');
  };

  const land = (A, M, o = {}) => {
    const D = A.foe,
      a = A.f,
      d = D.f,
      early = D.doing && ATTACKS.includes(D.doing.kind) && !D.doing.done,
      hp = d.hp;
    let k = A.boost;
    A.boost = 1;
    if (a.charged) {
      k *= a.charged.k;
      if (--a.charged.n <= 0) a.charged = null;
      burst(d.chest(), 16, PARTICLE[a.c], 6, { size: 0.12, life: 0.4 });
    }
    // Iron they can swing is iron they can break
    if (M.pow >= 2) ties.cut(d);
    // In the middle of their own blow, and not about to stop for this
    if (early && d.plates > 0 && M.pow < 2 && !o.sure && hp > 90) {
      d.plates--;
      hit(a, d, { dmg: M.dmg * k * 0.65, pow: 0, still: true, c: a.c });
      plate(d, direction(d.pos, a.pos));
      sfx.parry(0);
      tag(d, 'Shrugged off');
      // Counted all the same: armour is no help against that
      if (A.cls.marks && ++d.marks >= A.cls.marks) reap(A);
      won(A, hp - d.hp);
      return 'armour';
    }
    const dmg = M.dmg * k * (early ? 1.35 : 1) * max(0.5, 1 - A.string * 0.12),
      // The last blow of a bout looks like one
      last = dmg * force(a, d) * settings.damage * 0.9 > d.hp && !settings.endless,
      // Someone on their knees stays there: they are waiting for something worse
      kneels = D.dazed && !last,
      vel = last ? [13, 7] : kneels ? null : o.vel;
    hit(a, d, { dmg, pow: last ? 3 : M.pow, fin: 1, vel, react: kneels ? ['kneel'] : o.react, c: a.c });
    if (d.hp <= 0 && !vel) {
      // Harder than expected. Nobody goes out on their feet
      const n = direction(a.pos, d.pos);
      d.free = d.air = true;
      d.v.set(n.x * 11, 6, n.z * 11);
      d.pose('fly', 240);
    }
    if (d.loose?.thorns && !o.far && !last) {
      hit(d, a, { dmg: d.loose.thorns, pow: 0, quiet: 1, mercy: 1, still: true });
      burst(a.chest(), 12, PARTICLE[d.c], 4, { size: 0.12, life: 0.5 });
    }
    if (!last && !kneels && !vel) cue(A, 0.5);
    const more = o.owed && !last ? payOut(A, o.owed) : 0;
    let held = null;
    won(A, hp - d.hp);
    if (early && !last && !o.owed) {
      tag(a, 'Counter');
      a.breath = min(100, a.breath + 8);
    }
    // Pain is just more breath for some
    if (D.cls.rage) d.breath = min(100, d.breath + 7);
    if (M.touch && !last) {
      const c = o.c || a.c,
        mix = mixOf(c, d.c),
        T = touch(d, c, mix);
      if (mix && !kneels && clockOf(d) > (d.ready.mix ?? 0)) {
        d.ready.mix = clockOf(d) + 6;
        mixed(A, mix);
        a.told = true;
        if (!vel && mix.stun) held = mix;
      }
      if (T?.guard) D.guard -= T.guard;
      if (T) {
        d.touched.by = a;
        // Once is enough to learn what it is called
        if (!a.told) tag(d, T.say);
        a.told = true;
      }
    }
    if (A.cls.marks && !last && ++d.marks >= A.cls.marks) reap(A);
    if (kneels) return 'dazed';
    if (vel) knock(D);
    else if (held) stun(D, max(M.stun, held.stun), held.pose);
    else stun(D, M.stun + (early ? 0.22 : 0) + more - A.string * 0.06);
    return early ? 'counter' : 'hit';
  };

  /** The last mark. All of them are pulled out at once, and what comes with them is not wasted. */
  const reap = (A) => {
    const a = A.f,
      d = A.foe.f,
      n = d.marks;
    d.marks = 0;
    // Too angry to die of it: the marks catch fire and go back where they came from
    if (A.foe.cls.rage && d.hp < 420) {
      for (let i = 0; i < n; i++)
        thread(d.chest().add(vec3(rand(-0.5, 0.5), rand(0, 1), rand(-0.5, 0.5))), a.chest(), 0.35, 0.07, d.c);
      d.pose('win', 2400);
      d.shed(60, PARTICLE[d.c], 1, 6, 0.7);
      ring(d.chest(), 3, d.c, 0.4, false);
      hit(d, a, { dmg: 18 * n, pow: 1, quiet: 1, mercy: 1 });
      d.breath = min(100, d.breath + 25);
      sfx.roar();
      return tag(d, 'Burned off');
    }
    hit(a, d, { dmg: 34, pow: 1, quiet: 1, mercy: 1 });
    heal(a, 34);
    for (let i = 0; i < 5; i++)
      thread(
        d.chest().add(vec3(rand(-0.4, 0.4), rand(-0.6, 0.7), rand(-0.4, 0.4))),
        a.chest(),
        0.4,
        0.03,
        a.c,
      );
    burst(d.chest(), 40, PARTICLE[a.c], 6, { size: 0.13, life: 0.7 });
    ring(a.chest(), 1.8, a.c, 0.4, false);
    sfx.bell(0.7, 180);
    tag(a, 'Harvest');
  };

  /** A blow arrives where somebody may or may not be. */
  const arrive = (A, kind, o = {}) => {
    const D = A.foe,
      M = MOVES[kind],
      a = A.f,
      d = D.f;
    A.doing.done = true;
    if (gap() > a.K.reach + M.reach) return 'miss';
    // Out of some hands nobody slips
    const held = kind == 'grab' && A.cls.plates && !D.down && !D.dashing;
    if (D.inv > 0 && !held) return slipped(D);
    // Both at once: nobody gets through
    const other = D.doing;
    if (other && !other.done && other.kind == kind && kind != 'grab' && other.lands - clock < 0.07) {
      other.done = true;
      const big = kind == 'heavy';
      parried(a, d, big ? 1 : 0);
      stun(D, 0.26, 'hit');
      const list = fresh(SCENES.clash, A);
      if ((big || random() < 0.4) && list.length) {
        const f = a.breath + a.hp * 0.03 + rand(45) > d.breath + d.hp * 0.03 + rand(45) ? A : D;
        end(f, f.foe, draw('clash', list));
      }
      return 'clash';
    }
    return connect(A, kind, M, o);
  };

  /** Not there any more. For some that is where it starts. */
  /** Untouchable because they are getting up, which is no achievement. */
  const rising = (D) => clock - (D.risen ?? -9) < 0.31;
  const slipped = (D) => {
    const d = D.f;
    if (!D.down && !rising(D) && clock - (D.slid ?? -9) > 0.4) {
      D.slid = clock;
      d.breath = min(100, d.breath + 8);
      won(D, 12);
      if (D.cls.ambush && !D.dashing) {
        D.earned = 'ambush';
        D.next = null;
        D.think = 0.02;
      }
    }
    return 'miss';
  };

  /** Where no barrier looks. */
  const behind = (a, d) => classOf(a.K).ambush && d.fwd().dot(direction(d.pos, a.pos)) < -0.1;

  /** It would have hit. What is in the way? */
  const connect = (A, kind, M, o = {}) => {
    const D = A.foe,
      a = A.f,
      d = D.f;
    if (kind == 'grab') {
      if (d.air || d.free || d.loose?.ungrabbed) return 'miss';
      return land(A, M, { react: ['hang'] }) && 'grab';
    }
    const q = kind == 'heavy' || kind == 'launch' ? owed(A) : null;
    if (q) {
      o = { ...o, owed: q };
      // They never saw it, or there is nothing left to hold up against it
      if (q.T.haze) o.sure = true;
      if (q.T.guard && D.block) D.guard = 0;
    }
    // They have seen this one before
    if (D.reads && D.reads === A.doing?.id && !D.down && !D.dazed && !D.dashing) {
      D.reads = null;
      const r = ANSWERS[D.cls.answer](A, D, M, o);
      if (r) return r;
      o = { ...o, sure: false };
    }
    if (D.parry > 0 && !o.sure) {
      parried(d, a, kind == 'light' ? 0 : 1);
      tag(d, 'Parry');
      d.breath = min(100, d.breath + 14);
      won(D, 25);
      D.brain.bluffed(false);
      // From further away there is nobody to throw off balance
      if (o.far || A.dashing || gap() > 4) {
        drop(D);
        D.parry = 0;
        return 'parry';
      }
      stun(A, (kind == 'light' ? 0.6 : 0.85) + (D.cls.riposte ? 0.2 : 0), 'open');
      if (D.cls.riposte) D.boost = D.cls.riposte;
      if (D.cls.riposte) ties.cut(a);
      drop(D);
      D.parry = 0;
      D.think = 0.03;
      D.earned = 'parried';
      return 'parry';
    }
    if (D.block && !o.sure) {
      d.blocking = true;
      hit(a, d, { dmg: M.dmg, pow: M.pow });
      d.blocking = false;
      D.guard -= M.guard ?? 12;
      quiet = 0;
      if (D.guard > 0) return 'block';
      if (q) payOut(A, q);
      D.guard = 70;
      if (!q) tag(a, 'Guard broken');
      ring(d.chest(), 3, d.c, 0.35, false);
      sfx.glass(0.9);
      won(A, 30);
      stun(D, 1, 'open');
      return 'broken';
    }
    if (D.cls.barrier && !behind(a, d) && (d.ready.barrier ?? 0) <= clockOf(d) && !D.dazed) {
      d.ready.barrier = clockOf(d) + D.cls.barrier;
      const n = direction(d.pos, a.pos),
        W = raiseWard(d, 1.35);
      strikeWard(W, n, 0.2);
      // Only the side that was hit, or a pale one fills the picture
      if (W) W.material.uniforms.uCut.value = 0.15;
      dropWard(W, 0.34);
      ring(d.chest(), 2.6, d.c, 0.35, false);
      burst(d.chest().addScaledVector(n, 0.8), 34, PARTICLE[d.c], 6, { dir: n, size: 0.12, life: 0.5 });
      sfx.glass(0.6);
      // Glass, to somebody who weighs that much
      if (kind == 'heavy' && A.cls.plates) {
        burst(d.chest().addScaledVector(n, 0.6), 70, PARTICLE[d.c], 11, { size: 0.16, life: 0.8, grav: -9 });
        sfx.glass(1.3);
        shake(0.3);
        a.plates = max(0, a.plates - 1);
        tag(a, 'Straight through');
        return land(A, { ...M, dmg: M.dmg * 0.55, pow: 1 }, o);
      }
      tag(d, 'Barrier');
      won(D, 12);
      if (o.far || A.dashing || gap() > 3.5) return 'block';
      stun(A, 0.4, 'open');
      run(tween(0.2, (t) => !over && a.pos.addScaledVector(n, 7 * (1 - t) * sim.dt)));
      return 'parry';
    }
    return land(A, M, o);
  };

  /** What each kind does with a trick it has seen too often. Returns how the blow went, or nothing to let it go on. */
  const ANSWERS = {
    /** Walks through it, and takes hold of whoever is behind it. */
    wade(A, D, M) {
      const d = D.f;
      hit(A.f, d, { dmg: M.dmg * 0.5, pow: 0, still: true, c: A.f.c });
      plate(d, direction(d.pos, A.f.pos));
      sfx.parry(0);
      stop(D);
      if (gap() < 3) {
        stun(A, 0.55, 'open');
        start(D, 'grab');
      } else start(D, 'close');
      return 'armour';
    },
    /** Hits back in the same moment, and does not care what it costs. */
    trade(A, D, M) {
      const a = A.f,
        d = D.f;
      hit(a, d, { dmg: M.dmg, pow: 1, react: ['hit2'], c: a.c });
      if (gap() > 3.4) return 'hit';
      stop(D);
      d.face(a.pos);
      d.pose('cross', 3200);
      hit(d, a, { dmg: 48, pow: 2, react: ['gut'], c: d.c });
      stun(A, 0.6, 'gut');
      D.think = 0.25;
      return 'parry';
    },
    /** Is not there. */
    gone(A, D) {
      afterimage(D.f, 0.5);
      stop(D);
      D.inv = 0.5;
      won(D, 20);
      D.earned = 'ambush';
      D.think = 0.02;
      return 'miss';
    },
    /** Was only waiting for it. */
    riposte(A, D) {
      stop(D);
      D.f.face(A.f.pos);
      D.f.pose('parryR', 3000);
      D.parry = 0.1;
    },
    /** Lets it in, and sends it back in another colour. */
    mirror(A, D) {
      const d = D.f,
        n = direction(d.pos, A.f.pos),
        W = raiseWard(d, 1.3);
      strikeWard(W, n, 0.25);
      if (W) W.material.uniforms.uCut.value = 0.15;
      dropWard(W, 0.3);
      stop(D);
      d.pose('cast2', 2400);
      sfx.glass(0.7);
      won(D, 20);
      launchShot(D, d.chest().addScaledVector(n, 0.8), 1.5);
      return 'block';
    },
    /** Cuts it apart, and marks whoever sent it. */
    sever(A, D) {
      const a = A.f,
        d = D.f;
      stop(D);
      d.face(a.pos);
      d.pose('sl', 3200);
      slash(d, [0.25, 0], 2.3);
      sfx.slice();
      burst(d.chest().addScaledVector(d.fwd(), 1), 30, PARTICLE[a.c], 8, { size: 0.13, life: 0.5 });
      thread(d.at(d.handR), a.chest(), 0.4, 0.04, d.c);
      won(D, 20);
      a.marks = min(a.marks + 2, D.cls.marks);
      if (a.marks >= D.cls.marks) reap(D);
      D.think = 0.1;
      return 'block';
    },
  };

  /** Two elements that are already on each other's skin, close enough to touch. */
  const meet = () => {
    const m = left.pos.clone().lerp(right.pos, 0.5).setY(1.2);
    met = clock;
    for (const A of both) {
      const a = A.f,
        n = direction(A.foe.f.pos, a.pos),
        q = a.touched;
      a.touched = null;
      a.ready.meet = clockOf(a) + MEET;
      thread(a.chest(), m, 0.35, 0.06, q.c);
      hit(A.foe.f, a, { dmg: 30, pow: 1, quiet: 1, mercy: 1, react: ['open'], c: q.c });
      stun(A, 0.6, 'open');
      const p = a.pos.clone();
      run(
        tween(
          0.32,
          (t) => !over && a.pos.copy(clampToArena(p.clone().addScaledVector(n, 1.5 * t * (2 - t)), 10)),
        ),
      );
    }
    ring(m, 4.5, left.c, 0.5, false);
    ring(m, 3, right.c, 0.4, false);
    wave(m, 0.6);
    sfx.boom(0.9);
    react(left.c, right.c, m);
    quiet = 0;
  };
  let met = -99;

  // ---- what somebody can do

  const begin = (A, kind, time) =>
    (A.doing = { id: ++ids, kind, lands: clock + time / pace(A.f), from: situation(A) });
  const spend = (A, o) => (A.f.breath = max(0, A.f.breath - (COST[o] || 0)));

  /** One blow, and whatever follows from it. */
  function* attack(A, kind) {
    const D = A.foe,
      a = A.f,
      d = D.f,
      M = MOVES[kind],
      quick = a.K.combo.filter((s) => s != 'slam' && s != 'upper'),
      s =
        kind == 'light'
          ? quick[A.string % quick.length]
          : kind == 'launch'
            ? 'upper'
            : kind == 'grab'
              ? 'grab'
              : pick(A.cls.heavy.filter((k) => k != (a.scy ? 'cross' : 'sl') || A.cls.heavy.length < 2)),
      [w0, swing] = kind == 'grab' ? ['castW', 'grab'] : STRIKES[s],
      // Their kind has its own way of announcing it
      w = kind == 'heavy' && A.cls.poses.heavyW ? 'heavyW' : w0,
      // Speed already decides who gets there first; it should not decide everything else as well
      pace = Math.sqrt(a.K.speed),
      // The first jab can be seen coming. What follows it cannot
      start = kind == 'light' && !A.string ? 0.27 : M.start,
      time = (start * a.mass ** 0.12) / pace;
    spend(A, kind);
    begin(A, kind, time);
    a.run = 0;
    a.face(d.pos);
    a.pose(w, kind == 'light' ? 1500 : 480);
    let t = 0,
      wound = kind == 'light';
    while (t < time) {
      const dt = yield;
      t += dt;
      if (!wound && t > time * 0.45) {
        wound = true;
        a.coil();
      }
      // Step in while it is on its way
      const g = gap(),
        want = a.K.reach + M.reach * 0.35;
      if (g > want) a.pos.addScaledVector(direction(a.pos, d.pos), min(g - want, dt * 5.4 * a.K.speed));
      if (t < time * 0.7) a.face(d.pos);
      if (kind != 'light') glow(a.at(a.handR), 0.5 + (t / time) * 2.2, a.c, 0.6);
      if (time - t < 0.045 && a.poseName != swing) {
        a.pose(swing, kind == 'light' ? 3600 : 3400);
        sfx.swing(a.c);
        const far = a.K.reach > 1.8;
        if (s == 'sl') slash(a, [0.25, 0], far ? 2.4 : 1.6);
        else if (s == 'sl2') slash(a, [PI - 0.2, 0], far ? 2.3 : 1.6);
        else if (s == 'upper') slash(a, [PI / 2, 0, 0], 1.6);
        else if (s == 'slam') slash(a, [-PI / 2, 0, 0], 2);
      }
    }
    if (kind == 'heavy' && s == 'slam') wave(a.pos, 0.2);
    const r = arrive(A, kind, {
      react: REACT[s],
      vel: kind == 'launch' ? [2.5, 9.5] : kind == 'heavy' && A.string > 1 ? [10, 6] : undefined,
    });
    // Parried or answered: this generator has been replaced by then
    if (r == 'parry') return;
    if (r == 'block' || r == 'armour') a.pose(w, 500);
    else if (r != 'clash') a.follow(w, kind == 'light' ? 0.14 : 0.3);
    if (r == 'miss') {
      A.string = 0;
      A.doing.open = true;
      yield* wait((M.rest * 1.5) / pace);
      return;
    }
    if (r == 'clash') {
      A.string = 0;
      a.pose('hit', 700);
      yield* wait(0.2);
      return;
    }
    if (r == 'block' || r == 'armour') {
      A.string = 0;
      yield* wait(M.rest + 0.05);
      return;
    }
    // Down, or about to be on one knee
    if (d.hp <= 0 || D.dazed || d.stun >= 100) {
      A.string = 0;
      A.think = 0.12;
      return yield* wait(d.hp <= 0 ? 0.3 : 0.12);
    }
    A.string++;
    const how = r == 'broken' || r == 'counter' || r == 'grab' ? r : kind == 'launch' ? 'launch' : 'string';
    yield* wait(0.07);
    if (A.string > 2 && breakFree(D)) return;
    if (cash(A, how)) return;
    if (how == 'grab') {
      // No breath for more: over the hip and away
      a.pose('slam', 900);
      yield* wait(0.12);
      hit(a, d, { dmg: 16, pow: 1, fin: 1, vel: [9, 6] });
      knock(D);
      yield* wait(0.3);
      return;
    }
    yield* wait(M.rest * 0.45);
    // Go on while they cannot answer
    const go = D.stunned > 0.08 && A.string < 5 && gap() < a.K.reach + 1.2;
    if (go) {
      const o = A.string > 1 && random() < 0.35 + A.string * 0.12 ? pick(['heavy', 'launch']) : 'light';
      if (a.breath >= COST[o]) {
        A.act = attack(A, o);
        return;
      }
    }
    A.string = 0;
    yield* wait(M.rest * 0.4);
  }

  /** Enough. Whoever has breath left can throw the other one off. */
  const breakFree = (D) => {
    const d = D.f,
      A = D.foe;
    if (over || d.breath < 26 || d.free || D.dashing || d.hp <= 0 || clock - (d.broke ?? -99) < 9)
      return false;
    if (random() > 0.4 + D.brain.mind.nerve * 0.45) return false;
    d.breath -= 24;
    d.broke = clock;
    stop(D);
    D.inv = 0.45;
    D.earned = 'parried';
    d.pose('win', 2400);
    d.shed(70, PARTICLE[d.c], 1.2, 7, 0.7);
    ring(d.chest(), 4, d.c, 0.4, false);
    blast(d.chest(), d.c, 0.7);
    wave(d.pos, 0.35);
    sfx.boom(0.6);
    tag(d, 'Broke free');
    won(D, 25);
    stun(A, 0.62, 'open');
    A.f.slide = 0;
    const n = direction(d.pos, A.f.pos),
      p = A.f.pos.clone();
    run(
      tween(
        0.22,
        (t) => !over && A.f.pos.copy(clampToArena(p.clone().addScaledVector(n, 2.1 * t * (2 - t)), 10)),
      ),
    );
    D.think = 0.28;
    return true;
  };

  /** Is this opening worth a set piece? */
  /** The next one of these nobody has seen for a while. */
  const draw = (how, list) => {
    const all = SCENES[how];
    for (let i = 0; i < all.length * 2; i++) {
      const s = all[deal('scene ' + how, all.length)];
      if (list.includes(s)) return s;
    }
    return pick(list);
  };
  const cash = (A, how) => {
    const a = A.f,
      D = A.foe,
      good = {
        broken: 0.9,
        counter: 0.75,
        launch: 0.95,
        grab: 0.65,
        parried: 0.7,
        string: 0.12 + 0.2 * A.string,
      }[how],
      // What their kind does has to be seen at least once
      due = !a.styled && clock > 6 && (a.ready.style ?? 0) <= clockOf(a),
      price = how == 'launch' || due ? CATCH : SCENE;
    if (over || clock - from < OPENING || a.breath < price || D.f.hp <= 0) return false;
    const thrift = A.brain.mind.patience * 0.2,
      kill = D.f.hp < 160 ? 0.3 : 0;
    if (random() > (due ? 0.9 : good - thrift + kill)) return false;
    if (!due && a.ready.special <= clockOf(a) && random() < 0.16) {
      a.breath -= price;
      a.ready.special = clockOf(a) + 9;
      end(A, D, 'special');
      return true;
    }
    // Something only their kind can do
    if (
      (a.ready.style ?? 0) <= clockOf(a) &&
      !recent.includes(A.cls.play) &&
      random() < (a.styled ? 0.55 : 1)
    ) {
      a.styled = true;
      a.ready.style = clockOf(a) + 14;
      a.breath -= price;
      end(A, D, A.cls.play);
      return true;
    }
    let list = fresh(SCENES[how], A);
    if (place && edge(D.f) > 0.3 && random() < 0.7) list = ['terrain'];
    if (!list.length) return false;
    a.breath -= price;
    end(A, D, list[0] == 'terrain' ? 'terrain' : draw(how, list));
    return true;
  };
  // Cooldowns outlast a single duel, so they count in bout time
  const clockOf = (f) => f.age;

  /** A quick move of their own. What it does is in arts.js. */
  const quick = (A, far, move) => {
    const a = A.f,
      D = A.foe;
    return {
      a,
      d: D.f,
      c: a.c,
      gap,
      traps: A.traps,
      live: () => !over && D.f.hp > 0 && a.hp > 0,
      was: () => A.was[0],
      throw: (g) => run(g),
      next() {
        A.think = 0.02;
        A.goal = null;
      },
      /** Nothing can stop them, or get in their way, until this is over. */
      pass(on) {
        A.inv = on ? 9 : 0;
        A.dashing = on;
      },
      /** Whoever is within r of p gets it. */
      hit(p, r, M, o = {}) {
        const d = D.f;
        if (A.doing?.id === A.art) A.doing.done = true;
        if (over || d.hp <= 0 || hypot(p.x - d.pos.x, p.z - d.pos.z) > r + d.wide * 0.4) return 'miss';
        if (d.pos.y > p.y + 1.6) return 'miss';
        if (D.inv > 0) return slipped(D);
        const k = connect(A, M.pow ? 'heavy' : 'light', M, { far, ...o });
        if (move?.tie && d.hp > 0) {
          if (k == 'hit' || k == 'counter') ties.add(a, d, move.tie);
          // The thread does not mind whose foot it is
          else if (k == 'parry' && move.tie == 'floor') ties.add(d, a, 'floor');
        }
        // Not the time for walking about
        if (k == 'hit' && !A.busy) A.think = min(A.think, 0.05);
        return k;
      },
    };
  };
  /** The ones that make sense from here. */
  const arts = (A) => {
    const a = A.f,
      g = gap(),
      now = clockOf(a);
    if (a.ready.art > now) return [];
    return a.K.arts.filter((o, i) => {
      const S = SHAPES[o.shape];
      if ((a.ready['art' + i] ?? 0) > now || g < S.min || g > S.max) return false;
      return S.when ? S.when(quick(A)) : o.shape != 'stance' || !a.charged;
    });
  };
  function* art(A, o) {
    const a = A.f,
      S = SHAPES[o.shape];
    spend(A, 'art');
    a.ready.art = clockOf(a) + (night.t ? 0.35 : 0.7);
    const k = a.K.arts.indexOf(o),
      n = (a.used[k] = (a.used[k] || 0) + 1),
      D = A.foe,
      sly = D.brain.mind.cunning;
    // What has been seen often comes less often
    a.ready['art' + k] = clockOf(a) + (o.cool ?? 4) * (1 + 0.2 * min(n, 6)) * (a.loose?.arts ?? 1);
    a.lastArt = o;
    a.run = 0;
    begin(A, S.as, arrival(S, gap()));
    A.art = A.doing.id;
    if (S.as == 'move' || S.as == 'dodge') A.doing.done = true;
    else if (n > 2 && !D.f.wise && !D.down && !D.dazed && !(D.stunned > 0) && random() < 0.3 + sly * 0.5) {
      // Third time. Their eyes light up before it has even started
      D.f.wise = true;
      D.reads = A.doing.id;
      glow(D.f.at(D.f.b.hd).add(vec3(0, 0.25, 0)), 2.6, D.f.c, 1, 0.4);
      ring(D.f.at(D.f.b.hd).add(vec3(0, 0.25, 0)), 1.1, D.f.c, 0.35, false);
      sfx.tick(1.4);
      tag(D.f, 'Seen it before');
      // and whoever is clever enough stops using it for a while
      a.ready['art' + k] += 14 * a.brain.mind.cunning;
    }
    // Once is enough to learn its name
    if (n < 2) tag(a, o.name);
    // What has left the hand cannot be used to throw its owner off balance
    yield* S.go(quick(A, !!S.flight || S.as == 'move', o), o);
    a.spin = 0;
    if (a.poseName != 'idle') a.pose('idle', 240);
  }

  /** Shows a blow and keeps it. */
  function* feint(A) {
    const a = A.f;
    spend(A, 'feint');
    begin(A, 'heavy', 0.4);
    a.pose(pick(['slamW', 'windR', 'slW']), 600);
    yield* wait(0.2);
    A.doing.done = true;
    a.pose('idle', 900);
    yield* wait(0.24);
    A.think = 0.02;
    // Did they fall for it?
    const saw = A.brain.seen(clock);
    if (saw?.kind == 'parry' || saw?.kind == 'dodge') {
      tag(a, 'Baited');
      A.earned = 'open';
    }
  }

  function* guard(A, time) {
    begin(A, 'block', time).done = true;
    A.block = true;
    A.f.pose('block', 700);
    while (time > 0) {
      const dt = yield;
      time -= dt;
      A.f.face(A.foe.f.pos);
      // Hold it for as long as something is on its way
      const v = A.brain.seen(clock);
      if (time <= 0 && v && !v.done && v.lands - clock < 0.4 && ATTACKS.includes(v.kind)) time = 0.1;
    }
    A.block = false;
    A.f.pose('idle', 260);
  }

  function* parry(A, time = 0.2) {
    spend(A, 'parry');
    begin(A, 'parry', 0).done = true;
    A.f.face(A.foe.f.pos);
    A.f.pose(pick(['parryR', 'parryL']), 2200);
    A.parry = time * (A.cls.riposte ? 1.25 : 1);
    while (A.parry > 0) A.parry -= yield;
    // Nothing came
    A.brain.bluffed(true);
    A.doing.open = true;
    yield* wait(0.22);
    A.f.pose('idle', 260);
  }

  function* dodge(A, back) {
    const a = A.f,
      n = direction(A.foe.f.pos, a.pos),
      // Never into the wall
      s = edge(a) > 0.6 ? Math.sign(-a.pos.x * -n.z - a.pos.z * n.x) || 1 : A.side,
      dir = vec3(-n.z * s, 0, n.x * s).multiplyScalar(back ? 0.2 : 1);
    dir.addScaledVector(n, back ? (edge(a) > 0.8 ? 0.1 : 1) : 0.25).normalize();
    if (!back) spend(A, 'dodge');
    begin(A, back ? 'move' : 'dodge', 0).done = true;
    A.inv = back ? 0 : 0.27;
    afterimage(a, 0.35);
    a.pose(back ? 'crouch' : pick(['leanL', 'leanR', 'duck']), 1600);
    sfx.whoosh(0.35);
    const L = back ? 1.5 : 2.1;
    yield* tween(0.24, (t) => {
      const p = clampToArena(a.pos.clone().addScaledVector(dir, (L * sim.dt) / 0.24), 10);
      a.pos.copy(p);
      a.face(A.foe.f.pos);
    });
    a.pose('idle', 500);
    yield* wait(0.05);
  }

  /** Across the gap, the way only they do it, with a blow at the end. */
  function* lunge(A, then) {
    const a = A.f;
    if (then) {
      spend(A, 'lunge');
      // Fast, but not a secret
      begin(A, 'lunge', 0.2 + MOVES[then].start);
    }
    A.inv = 9;
    A.dashing = true;
    a.run = 0;
    yield* dash(a, strikeSpot(a, A.foe.f).setY(0), { look: A.foe.f.pos });
    A.inv = 0;
    A.dashing = false;
    a.vis(true);
    if (then && !over) A.act = attack(A, then);
  }

  function* shoot(A) {
    const a = A.f,
      D = A.foe;
    spend(A, 'shoot');
    begin(A, 'shoot', 0.3 + gap() / 17);
    const me = A.doing;
    a.face(D.f.pos);
    a.pose('castW', 500);
    const push = direction(a.pos, D.f.pos),
      // In, then out: the whole body throws it
      give = (d) => a.pos.copy(clampToArena(a.pos.clone().addScaledVector(push, d), 10)),
      both = random() < 0.4;
    yield* tween(0.26, (t) => {
      glow(a.at(a.handR), 0.6 + t * 1.8, a.c, 0.7);
      give(-1.6 * (1 - t) * sim.dt);
      a.spin = (both ? 0 : -0.5) * smooth(t);
    });
    a.spin = 0;
    a.pose(both ? 'cast2' : 'cast', 2600);
    give(0.3);
    const other = D.doing;
    if (other?.kind == 'shoot' && !other.done && abs(other.lands - me.lands) < 0.3) {
      // Beams meeting is something to work up to
      const list = fresh(SCENES.shots, A).filter((s) =>
        s == 'beams'
          ? clock > 18 && !night.t && (a.ready.beams ?? 0) < clockOf(a)
          : clock > 4 && random() < 0.6,
      );
      if (list.length) {
        const f = a.breath + rand(60) > D.f.breath + rand(60) ? A : D;
        const s = draw('shots', list);
        if (s == 'beams') a.ready.beams = D.f.ready.beams = clockOf(a) + 25;
        return end(f, f.foe, s);
      }
    }
    launchShot(A, a.at(a.handR), 1);
    a.ready.shoot = clockOf(a) + 1.6;
    a.follow('castW', 0.12);
    burst(a.at(a.handR), 10, PARTICLE[a.c], 4, { size: 0.09, life: 0.35 });
    // and it kicks
    yield* tween(0.3, (t) => give(-3.4 * (1 - t) ** 2 * sim.dt));
    a.pose('idle', 180);
  }
  const launchShot = (A, from, times) => {
    const a = A.f,
      D = A.foe,
      d = D.f,
      to = d.chest();
    run(
      shot(a, d, from, {
        to,
        // Slow enough to see coming
        sp: 17,
        s: times,
        then(p) {
          blast(p, a.c, 0.5 * times);
          if (over || d.hp <= 0) return;
          const off = hypot(d.pos.x - to.x, d.pos.z - to.z);
          if (off > 1 || D.inv > 0) {
            if (!D.down && off < 3) won(D, 6);
            return;
          }
          const trick = CROSSFIRE[d.c];
          if (
            trick &&
            !D.down &&
            !D.dazed &&
            !(D.stunned > 0) &&
            !D.block &&
            (d.ready.cross ?? 0) <= clockOf(d) &&
            random() < 0.55
          ) {
            d.ready.cross = clockOf(d) + 10;
            won(D, 14);
            run(
              trick({
                a,
                d,
                p: p.clone(),
                back: (q, s) => !over && a.hp > 0 && launchShot(D, q, s),
                sting: (dmg) =>
                  !over &&
                  a.hp > 0 &&
                  connect(D, 'shoot', { dmg, pow: 1, stun: 0.4 }, { far: true, sure: true }),
              }),
            );
            return;
          }
          if (D.parry > 0 && times < 2) {
            // Straight back to where it came from
            parried(d, a, 0);
            tag(d, 'Returned');
            won(D, 20);
            const list = fresh(SCENES.returned, D);
            if (list.length && d.breath >= SCENE && random() < 0.4) return end(D, A, list[0]);
            return launchShot(D, p.clone(), times + 0.5);
          }
          cue(A, 0.6);
          connect(A, 'shoot', { dmg: 22 * times, pow: 1, stun: 0.34 }, { far: true, sure: D.parry > 0 });
        },
      }),
    );
  };

  /** Seen coming from a long way off: it can be interrupted, or walked away from at the right moment. */
  /** Theirs is full, and the last one has had time to sink in. */
  const great = (A) => A.f.en >= 100 && (A.f.ready.ultimate ?? 0) <= clockOf(A.f) && night.t < 6;

  function* gather(A, kind) {
    const a = A.f,
      D = A.foe,
      time = 0.5;
    // For this they can take a light blow. A heavy one still stops it
    const had = a.plates;
    if (kind == 'ultimate') a.plates = max(a.plates, 1);
    begin(A, kind, time);
    if (kind == 'special') spend(A, 'special');
    a.run = 0;
    a.pose(kind == 'ultimate' ? 'up' : 'castW', 260);
    sfx.charge(time);
    try {
      yield* tween(time, (t) => {
        a.face(D.f.pos);
        glow(a.chest(), 1 + t * (kind == 'ultimate' ? 5 : 2.6), a.c, 0.5);
        if (random() < 0.7) a.shed(kind == 'ultimate' ? 3 : 1, PARTICLE[a.c], 0.6, 1.4, 0.6);
      });
    } finally {
      a.plates = min(a.plates, had);
    }
    A.doing.done = true;
    if (kind == 'ultimate') {
      // Theirs is ready too, and they have the nerve to answer it
      const answer = great(D) && !D.down && !(D.stunned > 0) && random() < 0.1 + D.brain.mind.nerve * 0.35;
      return end(A, D, answer ? 'both' : 'ultimate');
    }
    a.ready.special = clockOf(a) + 9;
    if (D.inv > 0 && !D.down && !rising(D)) {
      tag(D.f, 'Dodged');
      won(D, 20);
      a.pose('cast', 2000);
      blast(a.chest().addScaledVector(a.fwd(), 1.2), a.c, 0.6);
      A.doing.open = true;
      yield* wait(0.75);
      a.pose('idle', 260);
      return;
    }
    if (D.block && !recent.includes('ward')) return end(A, D, 'ward');
    const list = fresh(SCENES.gap, A);
    end(A, D, list.length && gap() > 3 && random() < 0.3 ? draw('gap', list) : 'special');
  }

  // ---- making up their mind

  /** `ready`: in answer to a blow already on its way, not on a hunch. */
  const start = (A, o, ready) => {
    A.goal = null;
    A.f.run = 0;
    if (ATTACKS.includes(o)) A.act = attack(A, o);
    else if (o == 'feint') A.act = feint(A);
    else if (o == 'block') A.act = guard(A, rand(0.3, 0.6));
    else if (o == 'parry') A.act = parry(A, ready ? 0.2 : 0.4);
    else if (o == 'dodge') A.act = dodge(A);
    else if (o == 'lunge') A.act = lunge(A, pick(['light', 'light', 'heavy', 'launch', 'grab']));
    else if (o == 'shoot') A.act = shoot(A);
    else if (o == 'art') A.act = art(A, pick(arts(A)));
    else if (o == 'special' || o == 'ultimate') A.act = gather(A, o);
    else if (o == 'back' && gap() < 3.5) A.act = dodge(A, true);
    else {
      A.goal = o;
      A.think = rand(0.25, 0.6);
      if (random() < 0.3) {
        A.side *= -1;
        if (A.cls.gait.flicker && gap() < 6) afterimage(A.f, 0.3);
      }
      if (gap() < 4) begin(A, 'move', 0).done = true;
    }
  };

  const decide = (A) => {
    const a = A.f,
      D = A.foe,
      g = gap(),
      near = g < a.K.reach + 0.75,
      me = state(A),
      foe = state(D),
      saw = A.brain.seen(clock);
    A.brain.replan(clock, me, foe);
    A.think = rand(0.06, 0.2) + a.brain.mind.patience * 0.1;
    // The settings panel wants to see one
    if (sim.force?.list == 'arts' && a === (sim.force.side ? right : left)) {
      const o = a.K.arts[sim.force.i % a.K.arts.length],
        S = SHAPES[o.shape];
      if (g < S.min) return void (A.goal = 'back');
      if (g > S.max) return void (A.goal = 'close');
      if (!settings.repeat) sim.force = null;
      return void (A.act = art(A, o));
    }
    // Somebody is on one knee
    if (D.dazed) {
      if (g < a.K.reach + 0.9) return end(A, D, 'execute');
      if (g > 4) return void (A.act = lunge(A));
      return void (A.goal = 'close');
    }
    if (A.earned == 'parried' && D.stunned > 0.1) {
      A.earned = null;
      if (cash(A, 'parried')) return;
      return start(A, near ? pick(['heavy', 'launch', 'light']) : 'lunge');
    }
    if (A.earned == 'ambush' && g < 8 && !D.down) {
      A.earned = null;
      a.tricks = (a.tricks || 0) + 1;
      // The same trick twice, on somebody who lives by the sword: they have already turned round
      if (D.cls.riposte && a.tricks % 3 == 2 && !D.dashing && !recent.includes('clash')) {
        afterimage(a, 0.5);
        tag(D.f, 'Not twice');
        return end(D, A, 'clash');
      }
      tag(a, 'Ambush');
      A.boost = A.cls.ambush;
      begin(A, 'light', 0.42);
      A.art = A.doing.id;
      return void (A.act = SHAPES.behind.go(quick(A), { dmg: 17 }));
    }
    if (A.earned == 'open') {
      A.earned = null;
      return start(A, near ? pick(['launch', 'light', 'grab']) : 'lunge');
    }
    A.earned = null;
    // The great one: when they cannot stop it, or when waiting any longer would be a waste
    if (great(A)) {
      const safe = D.stunned > 0.3 || D.down || g > 4.5 || saw?.open;
      a.held = (a.held || 0) + 1;
      if (
        safe ||
        random() <
          (a.hp < 260 ? 0.9 : a.hp < 450 ? 0.25 : 0.06) +
            a.held * 0.012 +
            // Losing, and still saving it for later?
            (a.hp < D.f.hp && a.hp < 600 ? 0.4 : 0)
      )
        return start(A, 'ultimate');
      if (g < 4.5 && random() < 0.25) return start(A, 'back');
    }
    const lean = { ...A.cls.lean },
      eager = min(0.7, quiet * 0.14);
    for (const o of ['light', 'heavy', 'grab', 'launch', 'lunge', 'shoot', 'special', 'art'])
      lean[o] = (lean[o] || 0) + eager;
    // They cannot answer yet
    if (D.stunned > 0.2 && near) for (const o of ['light', 'launch', 'art']) lean[o] += 0.7;
    // They missed, or are still picking themselves up
    if (saw?.open) {
      lean.light = lean.launch = 0.9;
      lean.heavy = 0.7;
      lean.lunge = 1;
    }
    if (a.touched && !D.f.touched) lean.art += 0.3;
    if (D.guard < 45) lean.heavy += 0.35;
    if (D.f.stun > 75) lean.heavy += 0.3;
    // There is something on them that is only waiting for it
    if (owed(A)) {
      lean.heavy += 0.4;
      lean.launch = (lean.launch || 0) + 0.35;
      if (!near) lean.close = lean.lunge += 0.3;
    }
    if (D.down) {
      // No use hitting someone who is not there yet
      lean.light = lean.heavy = lean.launch = lean.grab = lean.lunge = lean.special = lean.art = -3;
      lean.circle = 0.3;
      lean.close = g > 5 ? 0.9 : 0.2;
    }
    if (edge(a) > 0.75) {
      lean.back = -1;
      lean.dodge = 0.35;
      lean.circle = 0.4;
    }
    const opts = near
      ? ['light', 'heavy', 'launch', 'grab', 'feint', 'block', 'parry', 'dodge', 'back']
      : ['close', 'circle', 'back', 'lunge', 'dodge', 'block'];
    if (arts(A).length) opts.push('art');
    if (!near && a.ready.shoot <= clockOf(a) && g > 2.6) opts.push('shoot');
    if (clock - from > OPENING && a.ready.special <= clockOf(a) && (!near || random() < 0.3)) {
      opts.push('special');
      lean.special = (lean.special || 0) + (near ? -0.4 : 0.25);
    }
    if (!near && g > 8) opts.splice(opts.indexOf('lunge'), 1);
    const o = A.brain.choose(opts, situation(D), near, me, foe, lean, saw?.now);
    if (o) start(A, o);
    else A.goal = 'back';
  };

  /** News of the other one: habits to note, attacks to answer. */
  const watch = (A) => {
    const D = A.foe;
    A.brain.see(clock, {
      id: D.doing?.id,
      kind: D.doing?.kind,
      lands: D.doing?.lands,
      done: D.doing?.done,
      open: !!D.doing?.open,
      // A guard that is up
      now: D.block ? 'block' : null,
      from: D.doing?.from,
    });
    const live = D.doing,
      // Expected, so there is no need to wait for it to sink in
      ready =
        live && !live.done && ATTACKS.includes(live.kind) && A.brain.read(live.id, live.from, live.kind),
      v = ready ? live : A.brain.seen(clock);
    if (!v?.id) return;
    if (v.id > A.known) {
      A.known = v.id;
      if (v.kind != 'move' || random() < 0.35) A.brain.learn(v.from, v.kind);
    }
    if (v.done || v.lands < clock || A.busy || A.next) return;
    const g = gap(),
      threat =
        v.kind == 'special' ||
        v.kind == 'ultimate' ||
        v.kind == 'shoot' ||
        v.kind == 'lunge' ||
        g < D.f.K.reach + 1.8;
    if (!threat) return;
    const time = v.lands - clock,
      o = A.brain.answer(v.id, v.kind, time, state(A), g < A.f.K.reach + 0.6);
    if (!o) return;
    // Too early is as bad as too late
    const wait = o == 'dodge' ? time - 0.14 : o == 'parry' ? time - 0.1 : 0,
      shaky = 0.04 + (1 - A.brain.mind.nerve) * 0.08;
    A.next = { o, at: clock + max(0, wait + rand(-shaky, shaky)) };
  };

  const move = (A, dt) => {
    const a = A.f,
      G = A.cls.gait,
      d = A.foe.f,
      plan = PLANS[A.brain.plan],
      n = direction(a.pos, d.pos),
      g = gap(),
      want =
        A.goal == 'close' || A.foe.dazed
          ? a.K.reach * 0.9
          : A.goal == 'back'
            ? g + 2
            : // Their own idea of a good distance, given up when nothing happens
              max(a.K.reach * 0.8, a.K.reach + plan.gap * 0.9 + G.gap * max(0, 1 - quiet * 0.22)),
      r = clamp((g - want) * 1.5, -0.8, 1),
      far = g > want + 2.4 && r > 0,
      s = (far ? (g > 6 ? 8.6 : 6.4) * G.sp : 2.7) * a.K.speed * (1 + (G.hunt || 0) * d.marks),
      // The quick ones stop dead, and go again
      round = far ? 0.12 : G.side * (G.flicker && sin(clock * 2.3 + A.side) < -0.35 ? 0.05 : 1),
      v = n.clone().multiplyScalar(r);
    v.x += -n.z * A.side * round;
    v.z += n.x * A.side * round;
    // Something is lying there, and they saw who put it down
    for (const p of A.foe.traps) {
      const l = hypot(a.pos.x - p.x, a.pos.z - p.z);
      if (l < 2.4) v.addScaledVector(direction(p, a.pos), (2.4 - l) * A.brain.mind.cunning * 1.3);
    }
    // The rim is a bad place to be
    if (edge(a) > 0.6) v.addScaledVector(vec3(-a.pos.x, 0, -a.pos.z).normalize(), (edge(a) - 0.6) * 4);
    A.vel.lerp(v.multiplyScalar(s), 1 - Math.exp(-9 * dt));
    a.pos.addScaledVector(A.vel, dt);
    // The floor hears some of them coming
    if (G.stomp && (A.walked = (A.walked || 0) + A.vel.length() * dt) > G.stomp) {
      A.walked = 0;
      burst(a.pos.clone().setY(0.08), 5, PARTICLE.dust, 2, { size: 0.2, life: 0.6, grav: -1 });
      shake(0.07);
    }
    a.face(d.pos);
    if (a.poseName != 'idle') a.pose('idle', 220);
    if (far && !a.K.hover?.always) a.run += dt * s * 1.9;
    else a.run = 0;
  };

  /** What their kind carries about with them, for everyone to see. */
  const signs = (A, dt) => {
    const f = A.f;
    if ((A.beat = (A.beat ?? 0) - dt) <= 0) {
      A.beat = 0.1;
      A.was.push({ p: f.pos.clone(), hp: f.hp });
      if (A.was.length > 17) A.was.shift();
      if (A.cls.plates && f.plates < A.cls.plates && random() < 0.022) f.plates++;
    }
    const mote = (i, n, r, y, w, c) => {
      const u = clock * w + (i / n) * PI * 2;
      glow(vec3(f.pos.x + Math.cos(u) * r, f.pos.y + y, f.pos.z + Math.sin(u) * r), 0.42, c, 0.8);
    };
    if (A.cls.barrier && (f.ready.barrier ?? 0) <= clockOf(f))
      for (let i = 0; i < 3; i++) mote(i, 3, f.wide + 0.5, f.tall * 0.55, 2.2, f.c);
    for (let i = 0; i < f.marks; i++) mote(i, 4, 0.34, f.tall + 0.35, 1.5, A.foe.f.c);
    // Steam, more of it the angrier they are
    if (A.cls.rage && f.hp < 650 && random() < (1 - f.hp / 650) * 0.7)
      f.shed(1, PARTICLE[f.c], 0.4, 1.9, 0.8);
    // Loaded: the weapon burns until the last of it is spent
    if (f.charged) {
      const h = f.at(f.handR),
        n = f.fwd();
      glow(h, 1.3, f.c, 0.8);
      for (let i = 0; i < 2; i++) {
        const k = random() * 1.5;
        puff(h.x + n.x * k, h.y + k * 0.3, h.z + n.z * k, 0, 1.3, 0, 0.4, 0.12, PARTICLE[f.c], 1);
      }
    }
    // Every plate put on by a stance, until it breaks off
    if (f.plates > (A.cls.plates || 0))
      for (let i = 0; i < f.plates; i++) mote(i, f.plates, f.wide + 0.6, f.tall * 0.4, -1.3, f.c);
  };

  // ---- frame by frame

  for (const f of [left, right]) f.pose('idle', 200);
  shots.auto(left, right, 1);
  while (!over) {
    const dt = yield;
    clock += dt;
    quiet += dt;
    stepNight(left, right, dt);
    if (cam.t > 4.8) shots.auto(left, right, 1);
    // A coin decides who moves first in a frame, so neither side has the advantage
    for (const A of random() < 0.5 ? [L, R] : [R, L]) {
      const f = A.f;
      f.age += dt;
      A.inv = max(0, A.inv - dt);
      const rest = night.t ? 24 : A.busy ? 8 : A.goal == 'back' || A.goal == 'circle' ? 23 : 16;
      f.breath = min(100, f.breath + rest * (f.loose?.breath ?? 1) * dt);
      A.guard = min(100, A.guard + (A.block ? 0 : 8) * dt);
      stepTouch(f, dt);
      A.brain.haze = f.touched?.T.haze ?? 0;
      signs(A, dt);
      if (f.stun < 100) f.stun = max(0, f.stun - 1.6 * dt);
      // An advantage nobody used is gone after a moment
      if (A.boost == 1) A.boosted = 0;
      else if ((A.boosted += dt) > 1.4) A.boost = 1;
      watch(A);
      if (f.stun >= 100 && !A.dashing && !A.dazed && !A.down && f.hp > 0) {
        stop(A);
        A.dazed = true;
        sfx.gong();
        A.act = (function* () {
          f.pose('kneel', 200);
          yield* wait(2.6);
          // They were too slow about it
          f.stun = 40;
          A.dazed = false;
          f.pose('idle', 200);
        })();
      }
      if (A.act) {
        const g = (A.running = A.act),
          { done } = g.next(dt * pace(f));
        A.running = null;
        if (A.act !== g) g.return();
        else if (done) {
          A.act = null;
          if (A.doing) A.doing.open = false;
          A.f.run = 0;
        }
      } else if (f.hp > 0) {
        if (A.next && clock >= A.next.at) {
          const o = A.next.o;
          A.next = null;
          if (f.breath >= (COST[o] || 0)) start(A, o, true);
        } else if ((A.think -= dt) <= 0 && !A.next) decide(A);
        if (!A.act) move(A, dt * pace(f));
      }
      const I = instinctOf(f.c, A.foe.f.c);
      f.thought = { plan: I?.[A.brain.plan] > 0 ? I.say : PLANS[A.brain.plan].say, expects: A.brain.expects };
    }
    ties.step(dt, {
      gone: (f) => actor(f).inv > 1 || actor(f).dashing,
      yank(d, a) {
        const D = actor(d);
        // Walking, they only feel it. In a hurry, it takes their feet away
        if (!D.dashing && D.doing?.kind != 'dodge') return false;
        stun(D, 0.7, 'bow');
        tag(a, 'Not so fast');
        sfx.whoosh(0.8);
        shake(0.2);
        actor(a).think = 0.02;
        actor(a).earned = 'open';
        return true;
      },
    });
    if (ties.both && !L.busy && !R.busy) {
      react(left.c, right.c, left.pos.clone().lerp(right.pos, 0.5));
      end(L, R, 'clash');
    }
    if (
      left.touched?.by === right &&
      right.touched?.by === left &&
      clock - met > MEET &&
      clockOf(left) > (left.ready.meet ?? 0) &&
      min(left.hp, right.hp) > 90 &&
      gap() < 4 &&
      both.every((A) => !A.down && !A.dazed && !A.dashing && A.inv <= 0 && !A.f.free && !A.f.air)
    )
      meet();
    // Two bodies, two places
    const g = gap(),
      room = max(1.05, (left.wide + right.wide) * 0.95);
    if (g < room && !left.air && !right.air && !left.free && !right.free && L.inv < 1 && R.inv < 1) {
      const n = direction(left.pos, right.pos);
      left.pos.addScaledVector(n, (g - room) / 2);
      right.pos.addScaledVector(n, (room - g) / 2);
    }
    if (left.hp <= 0 || right.hp <= 0) over ??= { play: null };
    else if (!L.down && !R.down) {
      const low = both.find((A) => A.f.hp < 330 && !A.f.unb && !A.busy);
      if (sim.force && sim.force.list != 'arts') over ??= { play: null };
      else if (low) end(low, low.foe, 'unbind');
      else if (
        left.ready.encounter + 14 < clockOf(left) &&
        !L.busy &&
        !R.busy &&
        min(left.hp, right.hp) > 200 &&
        encounterOf(left.c, right.c)
      ) {
        // Once in a bout, and whoever has more left in them comes out on top
        left.ready.encounter = Infinity;
        const [A, D] = left.breath + rand(90) > right.breath + rand(90) ? [L, R] : [R, L];
        end(A, D, 'encounter');
      } else if (left.unb && right.unb && !night.seen && !L.busy && !R.busy) end(L, R, 'totality');
    }
  }
  while (L.dashing || R.dashing) {
    const dt = yield;
    for (const A of both) {
      if (!A.dashing) continue;
      // A blow in here may have ended their move already
      const g = (A.running = A.act);
      if (g) g.next(dt);
      A.running = null;
      if (g && A.act !== g) g.return();
      if (!A.act) stop(A);
    }
  }
  for (const A of both) {
    A.f.guardLeft = A.guard;
    if (!A.down) stop(A);
    A.f.blocking = false;
    A.f.thought = null;
  }
  return over;
}
