import { clearImages } from '../fx/afterimage.js';
import { clearWards } from '../fx/ward.js';
import { ROSTER } from '../fighters/roster.js';
import { bolts } from '../fx/lightning.js';
import { bout, left } from './bout.js';
import { call, tally } from '../ui/hud.js';
import { debris } from '../fx/debris.js';
import { markPicks } from '../ui/controls.js';
import { pick } from '../core/math.js';
import { puffs } from '../fx/particles.js';
import { quads } from '../fx/decals.js';
import { run, sim, wait } from '../core/sim.js';
import { settings } from '../core/settings.js';

export const score = [0, 0];
/** What the winner carries: something of the last three they have beaten. Gone with their first defeat. */
export const spoils = { of: null, list: [] };
export function claim(w, l) {
  if (spoils.of !== w) Object.assign(spoils, { of: w, list: [] });
  spoils.list = [...spoils.list, l].slice(-3);
}
export const sel = ['volt', 'shade'];

export function start() {
  sim.co.length = 0;
  puffs.n = 0;
  debris.length = 0;
  bolts.length = 0;
  quads.forEach((q) => (q.visible = false));
  clearWards();
  clearImages();
  call('');
  markPicks();
  save();
  run(bout(...sel));
}

// Winner stays, a challenger arrives
export function next() {
  const w = left.hp > 0 ? 0 : 1,
    l = 1 - w;
  if (settings.rotate) {
    const k = pick(Object.keys(ROSTER).filter((k) => k != sel[w]));
    if (k != sel[l]) score[l] = 0;
    sel[l] = k;
    tally();
  }
  run(
    (function* () {
      yield* wait(0.1);
      start();
    })(),
  );
}

export const save = () => {
  try {
    localStorage['modulo-eclipse'] = JSON.stringify({ sel });
  } catch {}
};
