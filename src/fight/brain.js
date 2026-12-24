// How a fighter thinks. No engine in here: it is given what can be seen, and answers with what to do.
//
// It never reads the other one's mind. What it sees is `reflex` seconds old, so slow blows can be answered
// and quick ones have to be expected. What to expect it learns: every choice the other one makes is counted by
// situation, and older habits fade. Then it picks what pays best against that, a little unpredictably on purpose.

/** What somebody can be seen choosing. */
export const CHOICES = [
  'light',
  'heavy',
  'grab',
  'block',
  'parry',
  'dodge',
  'shoot',
  'special',
  'move',
  'launch',
];

/**
 * What each option is worth against each choice, near enough to touch. Order as in CHOICES.
 * Measured, not guessed: the health won or lost in the next second or so of thousands of exchanges.
 * Change the timing of a blow in duel.js and these are out of date.
 */
const NEAR = {
  light: [0.24, 0.69, 0.9, -0.02, -0.7, -0.38, 0.8, 0.8, 0.48, 0.16],
  heavy: [-0.33, 0.56, 0.52, 0.5, -0.91, -0.43, 0.8, 0.8, 0.75, -0.25],
  launch: [-0.04, 0.74, 0.95, -0.2, -0.68, -0.33, 1.02, 1.09, 0.61, -0.04],
  grab: [-0.28, 0.09, 0.19, 0.98, 1, -0.55, 0.58, 0.68, 0.57, -0.4],
  feint: [-0.48, -0.16, -0.29, 0.44, 0.97, 0.9, 0.21, 0.18, 0.34, -0.35],
  block: [0.27, 0.12, -0.96, 0.03, -0.02, 0.07, 0.2, -0.49, -0.04, 0.22],
  parry: [0.65, 0.77, -0.87, -0.21, 0.06, -0.12, 0.38, -0.58, -0.09, 0.56],
  dodge: [0.17, 0.62, 0.71, -0.17, -0.07, 0.02, 0.5, 0.74, -0.02, 0.75],
  art: [0.05, 0.6, 0.7, 0.15, -0.4, -0.3, 0.75, 0.8, 0.6, 0.05],
  back: [0.28, 0.33, 0.67, 0.01, 0.08, -0.03, -0.2, -0.37, 0.09, 0.48],
};

/** The same from further away, where getting there is part of the question. */
const FAR = {
  lunge: [0, 0.29, 0.39, 0.18, -0.35, -0.01, 0.03, 0.49, 0.2, 0.22],
  shoot: [0.19, 0.49, 0.49, 0.01, -0.56, -0.07, 0.01, 0.13, 0.11, 0.49],
  art: [0.3, 0.45, 0.5, 0.15, -0.3, -0.05, 0.3, 0.5, 0.35, 0.4],
  special: [0.49, 0.5, 0.56, 1, 0.79, -0.37, 0.77, 0.82, 0.88, 0.43],
  close: [-0.12, -0.03, 0.27, 0.2, 0.27, 0.12, -0.06, -0.85, 0.16, -0.06],
  back: [0.01, 0.36, 0.3, 0.05, 0.01, 0.05, -0, -0.83, 0.08, 0.4],
  circle: [-0.12, -0.01, -0.22, 0.05, -0.05, 0.05, 0.07, -0.74, 0.06, 0.02],
  dodge: [-0.04, 0.38, 0.3, -0.05, -0.2, -0.07, 0.17, -0.32, 0.03, 0.4],
  block: [-0.1, -0.02, -0.51, -0.02, -0.19, -0.01, 0.1, -0.82, -0.02, -0.02],
};

/** Breath each option takes. Someone out of breath has fewer ideas. */
export const COST = {
  light: 7,
  heavy: 11,
  launch: 13,
  grab: 12,
  feint: 7,
  parry: 9,
  dodge: 17,
  lunge: 16,
  shoot: 10,
  art: 9,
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
    art: 0.2,
    close: 0.4,
    back: -0.5,
    circle: -0.2,
  },
  zone: {
    say: 'Keeping away',
    gap: 5.5,
    shoot: 0.4,
    art: 0.3,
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
    art: 0.3,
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
    /** How often they stood ready for a blow that never came. Feints feed on this. */
    this.fooled = 0;
    /** Seconds everything takes longer to sink in: something is in their eyes. */
    this.haze = 0;
  }

  /** Everything visible right now. It will be understood a moment later. */
  see(t, view) {
    this.past.push([t, view]);
    while (this.past.length > 2 && this.past[1][0] <= t - this.mind.reflex - this.haze) this.past.shift();
  }

  /** What has sunk in by now: null if nothing has yet. */
  seen(t) {
    const [first] = this.past;
    return first && first[0] <= t - this.mind.reflex - this.haze ? first[1] : null;
  }

  /** Stood ready, and something came (false) or nothing did (true). */
  bluffed(yes) {
    this.fooled = clamp(this.fooled * 0.7 + (yes ? 1 : -0.3), 0, 3);
  }

  /** The other one was seen making a choice. */
  learn(situation, choice) {
    const h = (this.habits[situation] ??= {});
    for (const k in h) h[k] *= 0.88;
    if (choice == 'ultimate') choice = 'special';
    if (choice == 'lunge') choice = 'light';
    h[choice] = (h[choice] || 0) + 1;
  }

  /** How likely each choice is, in the order of CHOICES. Without evidence, anything is possible. */
  predict(situation) {
    const h = this.habits[situation] || {},
      // A cunning fighter needs less evidence to believe in a habit
      doubt = 0.5 - this.mind.cunning * 0.35,
      P = CHOICES.map((c) => (h[c] || 0) + doubt),
      sum = P.reduce((a, b) => a + b);
    return P.map((p) => p / sum);
  }

  /** A blow has begun. Did they see it coming, because it is what always comes? Asked once per blow. */
  read(id, situation, kind) {
    if (this.asked !== id) {
      this.asked = id;
      if (kind == 'lunge') kind = 'light';
      const p = this.predict(situation)[CHOICES.indexOf(kind)] || 0;
      this.saw = this.random() < (p - 0.18) * (1 + this.mind.cunning);
    }
    return this.saw;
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

  /** What they feel about this opponent in particular: plan to number, see instincts.js. */
  feel = {};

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
      const v = V[p] + (this.feel[p] || 0) + clamp(this.worth[p], -0.9, 0.9) + this.random() * 0.45;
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
  choose(options, situation, near, me, foe, lean = {}, now = null) {
    const table = near ? NEAR : FAR,
      habit = this.predict(situation),
      // What they are plainly doing at this moment counts for more than what they usually do
      P = now && CHOICES.includes(now) ? habit.map((p, i) => p * 0.3 + (CHOICES[i] == now ? 0.7 : 0)) : habit,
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
      if (['light', 'heavy', 'launch', 'grab', 'lunge', 'special', 'shoot', 'art'].includes(o))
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
    // Anyone can see an orb coming
    if (left < 0.03 || this.random() > calm + (kind == 'shoot' ? 0.2 : 0)) return null;
    const slow = kind == 'heavy' || kind == 'launch',
      wary = this.fooled * 0.25,
      V = {
        block:
          kind == 'grab' || kind == 'special'
            ? -1
            : 0.25 + m.patience * 0.25 + wary * 0.5 + (kind == 'lunge' ? 0.25 : 0),
        // Pays best, unless there is nothing there to parry
        parry:
          kind == 'grab' || kind == 'special'
            ? -1
            : (slow ? 0.75 : kind == 'shoot' ? 0.2 : 0.4) + m.cunning * 0.3 - wary,
        dodge:
          kind == 'special'
            ? 1.1
            : kind == 'grab'
              ? 0.9
              : kind == 'shoot'
                ? 0.85
                : 0.25 + (1 - m.attack) * 0.25,
        // Only a slow opening can be beaten to it
        light: canHit && left > 0.3 ? 0.2 + m.attack * 0.35 + (kind == 'special' ? 0.9 : 0) : -1,
        // The great ones cannot be dodged. They can be interrupted
        lunge: kind == 'ultimate' && left > 0.3 ? 1.2 : -1,
      };
    if (kind == 'ultimate') V.block = V.parry = V.dodge = -1;
    if (kind == 'ultimate' && canHit) V.light = 1.5;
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
