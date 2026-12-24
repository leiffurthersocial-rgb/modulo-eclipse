import { $ } from '../core/dom.js';
import { settings } from '../core/settings.js';
import { sim } from '../core/sim.js';
import { CLASSES, classOf } from '../fight/classes.js';
import { TOLD, encounterOf } from '../fight/meetings.js';
import { mixOf } from '../fight/mix.js';
import { reactionName } from '../fight/pairs.js';
import { career } from '../fight/rivals.js';
import { sel, start } from '../fight/match.js';
import { left } from '../fight/bout.js';
import { ROSTER } from '../fighters/roster.js';
import { glyph } from './glyph.js';
import { setPaused } from './panel.js';
import { dismiss, handle, present } from './stage.js';
// The character overview: everybody by class, and one page about each. It is filled from data.js and classes.js.
const book = $('#book');

const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};

const PLAYS = {
  bulwark: ['Through all of it', 'walks through everything they throw and hits once'],
  frenzy: ['Hit me again', 'trades blows and gets faster with every one'],
  ambush: ['Count to four', 'is gone, and strikes from four sides'],
  iaido: ['Only one cut', 'both wait, and one of them draws first'],
  sigils: ['Every one loaded', 'fills the air with signs, and all of them fire'],
  harvest: ['What you owe', 'takes back every mark at once'],
};
const SHAPES = {
  through: 'Goes straight through them, and hits on the way.',
  crest: 'Something comes up out of the floor, in a row towards them.',
  fan: 'Throws a spread of small shots.',
  snare: 'Leaves a trap on the floor.',
  hook: 'Catches them from a distance and pulls them in.',
  nova: 'A burst all around that pushes them off.',
  pounce: 'Jumps and comes down on them.',
  swing: 'Swings something heavy in a wide circle.',
  descend: 'Up out of sight, and down from above.',
  behind: 'Vanishes and strikes from behind.',
  whirl: 'Spins, and keeps hitting whoever stays close.',
  seekers: 'Small shots that find their own way.',
  lance: 'One thin, very fast line.',
  rain: 'Falls on the place where they stand.',
  stance: 'Gathers strength, and the next blows are harder.',
  rewind: 'Takes back the last few seconds.',
  boomerang: 'Flies out in a curve, comes back, and hits both ways.',
  orbit: 'Circles round its owner and hits whoever comes close.',
  gate: 'A blade goes in at one door and comes out of another, beside them.',
  swap: 'The two of them trade places, and one was not ready for it.',
  copy: 'Uses one of their quick moves against them.',
};

/** What an element leaves behind and what a heavy blow makes of it, in words. */
function trace({ say, pay, slow, burn, tire, haze, guard }) {
  const does = [
      slow && 'slows them down',
      burn && 'keeps eating their health',
      tire && 'costs them breath',
      haze && 'makes them react late',
      guard && 'breaks up their guard',
    ].filter(Boolean),
    then = burn
      ? 'the rest of it hits at once'
      : tire
        ? 'it takes their breath away'
        : haze
          ? 'they never see it coming'
          : 'it lands harder and shakes them';
  return [
    [say, `Their hits leave this behind for a moment. It ${does.join(' and ')}.`],
    [pay, `A heavy blow on somebody who still carries it: ${then}.`],
  ];
}

const all = Object.values(ROSTER);
/** Where a value lies among everybody's, from 3 to 10 cubes. */
const among = (f) => {
  const v = all.map(f),
    lo = Math.min(...v),
    hi = Math.max(...v);
  return (K) => Math.round(3 + (7 * (f(K) - lo)) / (hi - lo));
};
const STATS = [
  ['Health', among((K) => K.health)],
  ['Strength', among((K) => classOf(K).deal * K.power)],
  ['Speed', among((K) => K.speed * (classOf(K).gait.sp ?? 1))],
  ['Reach', among((K) => K.reach)],
  ['Aggression', among((K) => K.mind.attack)],
  ['Patience', among((K) => K.mind.patience)],
  ['Cunning', among((K) => K.mind.cunning)],
  ['Reflexes', among((K) => -K.mind.reflex)],
];

const cubes = (n) => {
  const e = el('span', { className: 'cubes' });
  e.setAttribute('role', 'img');
  e.setAttribute('aria-label', `${n} of 10`);
  for (let i = 0; i < 10; i++) e.append(el('i', { className: i < n ? 'on' : '' }));
  return e;
};
const badge = (K) => el('span', { className: 'badge', innerHTML: glyph(K.id) });

/** Closes the book and shows the move in a real fight. */
function watch(K, list, i, foe) {
  close();
  setPaused(false);
  let side = sel.indexOf(K.id);
  if (side < 0 || !left || (foe && sel[1 - side] !== foe)) {
    side = Math.max(0, side);
    sel[side] = K.id;
    if (foe) sel[1 - side] = foe;
    else if (sel[0] === sel[1]) sel[1 - side] = all.find((o) => o !== K).id;
    start();
  }
  sim.force = { side, list, i };
}

const moves = (K, list, rows) =>
  el(
    'ul',
    {},
    ...rows.map(([name, text], i) => {
      const b = el('button', { type: 'button', textContent: 'Watch', onclick: () => watch(K, list, i) });
      b.setAttribute('aria-label', 'Watch ' + name);
      return el('li', {}, el('div', {}, el('b', { textContent: name }), el('p', { textContent: text })), b);
    }),
  );
/** Everybody this one shares a scene with, and what their hits do to each other. */
const meetings = (K) =>
  el(
    'ul',
    {},
    ...all.flatMap((O) => {
      const e = O !== K && encounterOf(K.id, O.id);
      if (!e) return [];
      const small = [
          [K, mixOf(K.id, O.id)],
          [O, mixOf(O.id, K.id)],
        ].filter(([, m]) => m),
        name = reactionName(K.id, O.id),
        b = el('button', {
          type: 'button',
          textContent: 'Watch',
          onclick: () => watch(K, 'exchanges', 'encounter', O.id),
        });
      b.setAttribute('aria-label', `Watch ${K.name} and ${O.name}: ${name}`);
      return el(
        'li',
        {},
        el(
          'div',
          {},
          el('b', { textContent: `${O.name}: ${name}` }),
          el('p', { textContent: TOLD[e.k] }),
          ...small.map(([Q, m]) => el('p', { textContent: `When ${Q.name} hits: ${m.say}` })),
        ),
        b,
      );
    }),
  );
const facts = (rows) =>
  el(
    'ul',
    {},
    ...rows.map(([name, text]) =>
      el('li', {}, el('div', {}, el('b', { textContent: name }), el('p', { textContent: text }))),
    ),
  );
const part = (title, ...kids) => el('section', {}, el('h3', { textContent: title }), ...kids);

const list = el('nav', { className: 'cast' });
list.setAttribute('aria-label', 'All characters');
const page = el('article', { tabIndex: -1 });
const stage = el(
  'div',
  { className: 'stage', tabIndex: 0 },
  el('span', { textContent: 'Drag to turn, tap for a blow' }),
);
stage.setAttribute('role', 'img');
handle(stage);
const back = el('button', {
  type: 'button',
  className: 'back',
  textContent: 'All',
  onclick: () => turn(null),
});

for (const [role, C] of Object.entries(CLASSES))
  list.append(
    el('h2', { textContent: C.name }),
    el(
      'div',
      {},
      ...all
        .filter((K) => K.role === role)
        .map((K) => {
          const b = el(
            'button',
            { type: 'button', onclick: () => turn(K, true) },
            badge(K),
            el('span', { textContent: K.name }),
          );
          b.dataset.k = K.id;
          b.style.setProperty('--c', K.color);
          return b;
        }),
    ),
  );

/** Opens somebody's page. Without one, only the list, which matters on a phone. */
function turn(K, go) {
  book.classList.toggle('one', !!K);
  for (const b of list.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.k === K?.id);
  if (!K) return dismiss();
  present(K.id, stage);
  stage.setAttribute('aria-label', `${K.name} in 3D. The arrow keys turn, Enter shows a blow`);
  const C = classOf(K),
    [won, fought] = career(K.id);
  page.style.setProperty('--c', K.color);
  page.replaceChildren(
    el(
      'div',
      { className: 'top' },
      el('h2', {}, badge(K), K.name),
      el('p', { className: 'kind', textContent: `${K.element} · ${C.name}` }),
      el('p', { className: 'story', textContent: K.story }),
      el(
        'dl',
        {},
        ...STATS.flatMap(([name, f]) => [el('dt', { textContent: name }), el('dd', {}, cubes(f(K)))]),
      ),
      el('p', {
        className: 'dim',
        textContent: fought
          ? `Won ${won} of ${fought} fights on this device`
          : 'No fights on this device yet',
      }),
    ),
    el(
      'div',
      { className: 'parts' },
      part('Ultimates', moves(K, 'ultimates', K.about.ultimates)),
      part('Specials', moves(K, 'specials', K.about.specials)),
      part(
        'Quick moves',
        moves(
          K,
          'arts',
          K.arts.map((o) => [o.name, SHAPES[o.shape]]),
        ),
      ),
      part('Only with some', meetings(K)),
      part(`What ${K.element.toLowerCase()} does`, facts(trace(K.touch))),
      part(
        `As a ${C.name.toLowerCase()}`,
        facts([
          ['Always', C.what + '.'],
          [PLAYS[C.play][0], `Set piece of the class: ${PLAYS[C.play][1]}.`],
        ]),
      ),
    ),
  );
  page.scrollTop = book.scrollTop = 0;
  if (go) page.focus({ preventScroll: true });
}

book.append(
  el(
    'header',
    {},
    back,
    el('h1', { textContent: 'Characters' }),
    el('button', { type: 'button', id: 'book-close', textContent: 'Close', onclick: () => close() }),
  ),
  el('div', { className: 'spread' }, list, stage, page),
);

let was = false;
/** The fight waits in the meantime. */
export function openBook() {
  was = settings.paused;
  setPaused(true);
  book.hidden = false;
  document.body.classList.add('panel', 'book');
  // Next to the list there is room for a page; on a phone the list comes first
  turn(matchMedia('(max-width: 760px)').matches ? null : ROSTER[sel[0]]);
  $('#book-close').focus({ preventScroll: true });
}
function close() {
  dismiss();
  book.hidden = true;
  document.body.classList.remove('panel', 'book');
  setPaused(was);
  $('#set').focus({ preventScroll: true });
}
// Before the shortcuts of the fight, which would otherwise start it again behind the page
addEventListener(
  'keydown',
  (e) => {
    if (book.hidden) return;
    if (e.key === 'Escape') close();
    // The stage has keys of its own
    if (e.target === stage && ['ArrowLeft', 'ArrowRight', 'Enter'].includes(e.key)) return;
    if (e.key !== 'Tab') return e.stopPropagation();
    const f = [...book.querySelectorAll('button, .stage')].filter((b) => b.offsetParent),
      edge = e.shiftKey ? f[0] : f.at(-1);
    if (document.activeElement === edge) {
      e.preventDefault();
      (e.shiftKey ? f.at(-1) : f[0]).focus();
    }
  },
  true,
);
