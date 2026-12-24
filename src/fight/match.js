import { clearChains } from '../fx/chain.js';
import { clearEncounters } from './encounters.js';
import { clearGates } from '../fx/gate.js';
import { clearImages } from '../fx/afterimage.js';
import { clearWards } from '../fx/ward.js';
import { ROSTER } from '../fighters/roster.js';
import { bolts } from '../fx/lightning.js';
import { bout, left } from './bout.js';
import { call, tally } from '../ui/hud.js';
import { debris } from '../fx/debris.js';
import { markPicks } from '../ui/controls.js';
import { random } from '../core/math.js';
import { deal } from './deck.js';
import { puffs } from '../fx/particles.js';
import { quads } from '../fx/decals.js';
import { run, sim, wait } from '../core/sim.js';
import { settings } from '../core/settings.js';

export const score = [0, 0];
let again = '';
export const sel = ['volt', 'shade'];

export function start() {
  sim.co.length = 0;
  puffs.n = 0;
  debris.length = 0;
  bolts.length = 0;
  quads.forEach((q) => (q.visible = false));
  clearWards();
  clearImages();
  clearChains();
  clearGates();
  clearEncounters();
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
    const ids = Object.keys(ROSTER),
      pair = [...sel].sort().join(' ');
    let k = sel[l];
    // Now and then the loser will not have it. Everybody else waits their turn, so that nobody waits for ever
    if (pair == again || random() > 0.2) {
      do k = ids[deal('challenger', ids.length)];
      while (sel.includes(k));
    } else again = pair;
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
