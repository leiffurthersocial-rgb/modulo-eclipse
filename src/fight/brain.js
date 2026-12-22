// How a fighter thinks. No engine in here: it is given what can be seen, and answers with what to do.
//
// It never reads the other one's mind. What it sees is `reflex` seconds old, so slow blows can be answered
// and quick ones have to be expected. What to expect it learns: every choice the other one makes is counted by
// situation, and older habits fade. Then it picks what pays best against that, a little unpredictably on purpose.

/** What somebody can be seen choosing. */
export const CHOICES = ['light', 'heavy', 'grab', 'block', 'parry', 'dodge', 'shoot', 'special', 'move'];

/** What each option is worth against each choice, near enough to touch. Order as in CHOICES. */
const NEAR = {
  light: [0.05, 0.8, 0.8, -0.15, -0.9, -0.4, 0.8, 0.9, 0.45],
  heavy: [-0.4, 0.4, 0.7, 0.65, -0.8, -0.6, 0.8, 0.8, 0.75],
  launch: [-0.13, 0.72, 1.12, -0.38, -0.68, -0.48, 1.02, 1.12, 0.82],
  grab: [-0.72, -0.52, 0.08, 1.08, 1.08, -0.62, 0.58, 0.68, 0.53],
  feint: [-0.35, -0.15, -0.15, 0.45, 1.15, 1.05, 0.25, 0.25, 0.3],
  block: [0.55, 0.3, -1, -0.1, 0, 0, 0.2, -0.5, 0],
  parry: [0.8, 1.1, -1, -0.25, 0, -0.2, 0.4, -0.5, -0.3],
  dodge: [0.17, 0.92, 0.82, -0.18, -0.08, -0.08, 0.52, 0.82, -0.23],
  back: [0.4, 0.55, 0.8, 0, 0.1, 0, -0.3, -0.2, 0],
};

/** The same from further away, where getting there is part of the question. */
const FAR = {
  lunge: [0.15, -0.15, 0.75, 0, -0.75, -0.35, 0.85, 1.15, 0.55],
  shoot: [0.4, 0.5, 0.5, 0, -0.5, -0.4, 0.1, 0.7, 0.35],
  special: [0.4, 0.5, 0.6, 0.45, 0.5, -1, 0.6, 0.2, 0.4],
  close: [0.05, -0.05, 0.35, 0.45, 0.45, 0.35, -0.15, -0.05, 0.3],
  back: [0.3, 0.4, 0.3, 0, 0, 0, -0.2, -0.3, 0],
  circle: [-0.05, 0.05, -0.05, -0.05, -0.05, -0.05, 0.3, 0.05, -0.1],
  dodge: [0.1, 0.4, 0.3, -0.2, -0.2, -0.1, 0.7, 1, -0.3],
  block: [0.1, 0, -0.5, -0.2, -0.2, 0, 0.35, -0.3, -0.15],
};

/** Breath each option takes. Someone out of breath has fewer ideas. */
export const COST = {
  light: 5,
  heavy: 11,
  launch: 13,
  grab: 12,
  feint: 7,
  parry: 9,
  dodge: 17,
  lunge: 16,
  shoot: 10,
  special: 30,
};

/** Longer intentions. Each leans on the options that serve it. */
export const PLANS = {
  press: {
    say: 'Pressing',
    gap: 0.9,
    light: 0.25,
    heavy: 0.15,
    lunge: 0.4,
    close: 0.4,
    back: -0.5,
    circle: -0.2,
  },
  zone: {
    say: 'Keeping away',
    gap: 5.5,
    shoot: 0.4,
    special: 0.2,
    back: 0.35,
    circle: 0.2,
    lunge: -0.4,
    close: -0.5,
  },
  bait: {
    say: 'Waiting for a mistake',
    gap: 2.6,
    parry: 0.25,
    dodge: 0.2,
    circle: 0.3,
    back: 0.1,
    feint: 0.3,
    heavy: -0.2,
    lunge: -0.3,
  },
  corner: {
    say: 'Cutting off the ring',
    gap: 1.6,
    close: 0.4,
    heavy: 0.15,
    grab: 0.25,
    lunge: 0.2,
    back: -0.6,
  },
  breathe: {
    say: 'Catching their breath',
    gap: 5,
    back: 0.5,
    circle: 0.4,
    block: 0.25,
    lunge: -0.7,
    heavy: -0.4,
    special: -0.3,
  },
  gamble: {
    say: 'Everything on one blow',
    gap: 1.2,
    heavy: 0.35,
    launch: 0.3,
    special: 0.4,
    parry: 0.25,
    lunge: 0.35,
  },
};

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

export class Brain {
  /** `random` can be replaced, so that tests get the same fight twice. */
  constructor(mind = {}, random = Math.random) {
    this.mind = { attack: 0.5, patience: 0.5, cunning: 0.5, nerve: 0.5, reflex: 0.24, range: 0.4, ...mind };
    this.random = random;
    this.past = [];
    /** Situation → how often the other one chose what. */
    this.habits = {};
    /** Situation → what this one did, to notice becoming readable. */
    this.own = {};
    /** Plan → how it has been going, in health won or lost. */
    this.worth = Object.fromEntries(Object.keys(PLANS).map((p) => [p, 0]));
    this.plan = 'press';
    this.planned = -9;
    this.score = 0;
    this.expects = null;
    this.answered = 0;
  }

  /** Everything visible right now. It will be understood a moment later. */
  see(t, view) {
    this.past.push([t, view]);
    while (this.past.length > 2 && this.past[1][0] <= t - this.mind.reflex) this.past.shift();
  }

  /** What has sunk in by now: null if nothing has yet. */
  seen(t) {
    const [first] = this.past;
    return first && first[0] <= t - this.mind.reflex ? first[1] : null;
  }

  /** The other one was seen making a choice. */
  learn(situation, choice) {
    const h = (this.habits[situation] ??= {});
    for (const k in h) h[k] *= 0.88;
    h[choice] = (h[choice] || 0) + 1;
  }

  /** How likely each choice is, in the order of CHOICES. Without evidence, anything is possible. */
  predict(situation) {
    const h = this.habits[situation] || {},
      // A cunning fighter needs less evidence to believe in a habit
      doubt = 0.75 - this.mind.cunning * 0.5,
      P = CHOICES.map((c) => (h[c] || 0) + doubt),
      sum = P.reduce((a, b) => a + b);
    return P.map((p) => p / sum);
  }

  /** What they think is coming, and how sure they are. */
  guess(situation) {
    const P = this.predict(situation),
      i = P.indexOf(Math.max(...P));
    return { choice: CHOICES[i], sure: P[i] };
  }

  /** Health won since the last look at the plan, or lost. */
  result(points) {
    this.score += points;
  }

  /** Every few seconds: is this working? `me` and `foe` as in `choose`. */
  replan(t, me, foe) {
    const rested = this.plan == 'breathe' && me.breath > 55;
    if (t - this.planned < 2.4 + this.mind.patience * 2 && me.breath > 18 && !rested) return this.plan;
    this.worth[this.plan] = this.worth[this.plan] * 0.6 + this.score / 90;
    this.score = 0;
    this.planned = t;
    const m = this.mind,
      lead = (me.hp - foe.hp) / 1000,
      late = 1 - Math.min(me.hp, foe.hp) / 1000,
      V = {
        press: m.attack * 1.1 + (foe.breath < 35 ? 0.5 : 0) + (foe.stun > 60 ? 0.4 : 0),
        zone: m.range * 1.4 + lead * 0.6 - (me.edge > 0.7 ? 0.5 : 0),
        bait: m.patience * 0.8 + m.cunning * 0.3 + lead * 0.5,
        corner: m.attack * 0.4 + (foe.edge > 0.65 ? 0.7 : -0.3),
        breathe: me.breath < 25 ? 1.3 : -0.6,
        gamble: m.nerve * 0.5 - lead * 1.2 + late * 0.5 - 0.1,
      };
    let best = -9;
    for (const p in V) {
      const v = V[p] + clamp(this.worth[p], -0.9, 0.9) + this.random() * 0.45;
      if (v > best) {
        best = v;
        this.plan = p;
      }
    }
    return this.plan;
  }

  /**
   * Choose from `options`. `me` and `foe` hold hp, breath (0 to 100), stun and edge (0 centre, 1 the rim);
   * `lean` adds to single options whatever the engine knows, such as a shot that is ready.
   */
  choose(options, situation, near, me, foe, lean = {}) {
    const table = near ? NEAR : FAR,
      P = this.predict(situation),
      plan = PLANS[this.plan],
      mine = this.own[situation] || {},
      total = Object.values(mine).reduce((a, b) => a + b, 0) || 1,
      // Fear makes the hand shake; nerve steadies it
      heat = 0.16 + (1 - this.mind.nerve) * 0.16 * (me.hp < 300 ? 2 : 1);
    this.expects = this.guess(situation);
    let best = null,
      top = -99;
    for (const o of options) {
      const cost = COST[o] || 0;
      if (cost > me.breath) continue;
      const row = table[o] || [];
      let v = P.reduce((s, p, i) => s + p * (row[i] || 0), 0) * 1.6;
      v += (plan[o] || 0) + (lean[o] || 0);
      // Attacking is worth something in itself, or two careful fighters would wait for ever
      if (['light', 'heavy', 'launch', 'grab', 'lunge', 'special', 'shoot'].includes(o))
        v += this.mind.attack * 0.35;
      // The last breath is expensive
      v -= (cost / 100) * (me.breath < 40 ? 1.6 : 0.5);
      // Whoever always does the same is about to be punished for it
      v -= ((mine[o] || 0) / total) * (0.25 + this.mind.cunning * 0.55);
      // What cannot be taken back is riskier with little health left
      if (me.hp < 250 && (o == 'heavy' || o == 'launch')) v -= (1 - this.mind.nerve) * 0.3;
      if (foe.hp < 120 && (o == 'light' || o == 'shoot')) v += 0.4;
      v += (this.random() + this.random() - 1) * heat * 2;
      if (v > top) {
        top = v;
        best = o;
      }
    }
    if (best) this.remember(situation, best);
    return best;
  }

  remember(situation, o) {
    const mine = (this.own[situation] ??= {});
    for (const k in mine) mine[k] *= 0.85;
    mine[o] = (mine[o] || 0) + 1;
  }

  /**
   * An attack has been seen coming. `left` is how long until it lands, `kind` one of CHOICES.
   * Answers once per attack, null for "take it" or "did not see it in time".
   */
  answer(id, kind, left, me, canHit) {
    if (this.answered === id) return null;
    this.answered = id;
    const m = this.mind,
      // Seeing it is not the same as believing it
      calm = 0.62 + m.nerve * 0.2 + m.cunning * 0.12 - (me.hp < 250 ? 0.12 : 0) - (me.breath < 25 ? 0.15 : 0);
    if (left < 0.03 || this.random() > calm) return null;
    const V = {
      block: kind == 'grab' ? -1 : kind == 'special' ? -1 : 0.45 + m.patience * 0.2,
      parry:
        kind == 'grab' || kind == 'special' || kind == 'shoot'
          ? kind == 'shoot'
            ? 0.4
            : -1
          : left < 0.3
            ? 0.35 + m.cunning * 0.35
            : 0.1,
      dodge: kind == 'special' ? 1.1 : kind == 'grab' ? 0.8 : 0.35 + (1 - m.attack) * 0.25,
      light:
        canHit && left > 0.16 ? 0.4 + m.attack * 0.45 + (kind == 'special' || kind == 'grab' ? 0.5 : 0) : -1,
    };
    let best = null,
      top = 0;
    for (const o in V) {
      if ((COST[o] || 0) > me.breath) continue;
      const v = V[o] + this.random() * 0.4;
      if (v > top) {
        top = v;
        best = o;
      }
    }
    return best;
  }
}
