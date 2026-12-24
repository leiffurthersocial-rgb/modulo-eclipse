import { sfx } from '../audio/sfx.js';
import { hypot, max, min } from '../core/math.js';
import { chain } from '../fx/chain.js';
import { ring } from '../fx/decals.js';
import { thread } from '../fx/lightning.js';
import { PARTICLE, burst } from '../fx/particles.js';
import { clampToArena, direction } from './combat.js';
// Being tied to somebody, or to the spot one was standing on. A quick move with `tie` leaves it behind:
// 'body' is a chain between two people, whoever is heavier leads; 'floor' is a thread with a little slack.
// duel.js steps them: `yank` is what happens to somebody who runs out of thread.

const LENGTH = { body: 3.4, floor: 2.2 };
const TIME = { body: 4.5, floor: 3.5 };

export class Ties {
  list = [];
  /** `a` ties `d`. One of each owner at a time. */
  add(a, d, kind) {
    this.cut(a);
    this.list.push({ a, d, kind, t: TIME[kind], p: d.pos.clone().setY(0) });
    sfx.parry(false);
    ring(d.pos, 1.6, a.c, 0.35);
  }
  /** Everything `a` holds comes loose. */
  cut(a) {
    const q = this.list.find((o) => o.a === a);
    if (!q) return false;
    this.list.splice(this.list.indexOf(q), 1);
    burst(q.d.chest(), 24, PARTICLE[a.c], 7, { size: 0.12, life: 0.5 });
    sfx.glass(0.5);
    return true;
  }
  /** Both hold the other. That can only end one way. */
  get both() {
    return this.list.length > 1 && this.list[0].a !== this.list[1].a;
  }
  step(dt, { gone, yank }) {
    for (let i = this.list.length; i--;) {
      const q = this.list[i],
        { a, d } = q,
        L = LENGTH[q.kind];
      if ((q.t -= dt) <= 0) {
        this.list.splice(i, 1);
        continue;
      }
      const from = q.kind == 'body' ? a.at(a.handR) : q.p,
        l = q.kind == 'body' ? a.pos.distanceTo(d.pos) : hypot(d.pos.x - q.p.x, d.pos.z - q.p.z),
        slack = max(0, 1 - l / L);
      if (q.kind == 'body') chain(from, d.chest(), { size: 0.24, sag: slack * 1.1 });
      else
        for (const h of [d.b.rl, d.b.ll, d.b.pel])
          thread(from, d.at(h), 0.05, 0.02 + 0.02 * (1 - slack), a.c);
      if (l <= L || gone(a) || (q.kind == 'body' && gone(d))) continue;
      const over = l - L;
      if (q.kind == 'floor') {
        if (d.free) continue;
        d.pos.addScaledVector(direction(d.pos, q.p), over);
        if (yank(d, a)) this.cut(a);
      } else {
        const n = direction(a.pos, d.pos),
          // Somebody in the air pulls the whole weight of their flight behind them
          k = d.free ? 1 : a.free ? 0 : d.mass / (a.mass + d.mass),
          s = min(over, dt * 13);
        a.pos.addScaledVector(n, s * k);
        d.pos.addScaledVector(n, -s * (1 - k));
        clampToArena(a.pos, 10.4);
      }
    }
  }
}
