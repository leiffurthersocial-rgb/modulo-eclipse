import { ARENAS } from '../world/arenas.js';
import { openBook } from './book.js';
import { $ } from '../core/dom.js';
import { settings } from '../core/settings.js';
import { sim } from '../core/sim.js';
import { left, other, right } from '../fight/bout.js';
import { hit } from '../fight/combat.js';
import { EXCHANGES } from '../fight/exchanges.js';
import { KITS } from '../fighters/kits.js';
import { debris } from '../fx/debris.js';
import { bolts } from '../fx/lightning.js';
import { puffs } from '../fx/particles.js';
import { holdSound } from '../audio/synth.js';
import { VIEW_NAMES } from '../camera/views.js';
import { cam } from '../camera/director.js';
import { atan2, clamp } from '../core/math.js';
import { resize, setQuality } from '../render/post.js';
import { camera, renderer } from '../render/renderer.js';
// The settings panel. Every row is described once below; the page builds itself from that.
const KEY = 'modulo-eclipse-settings';
const panel = $('#panel');
const button = $('#set');
const DEFAULTS = {};
const rows = [];

const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};

// Only what the viewer chose is remembered, not what dropped by itself on a slow machine
const store = () => {
  try {
    localStorage[KEY] = JSON.stringify(
      Object.fromEntries(rows.filter((r) => r.keep && r.mine).map((r) => [r.id, r.get()])),
    );
  } catch {}
};

/** One setting: how to read it, how to change it, and whether to remember it. */
function row(control, { id, label, get, set, keep = true, show }) {
  const text = el('span', { textContent: label }),
    out = el('output'),
    r = {
      id,
      get,
      keep,
      node: el('label', { className: 'row' }, text, out, control),
      sync() {
        const v = get();
        if (control.type === 'checkbox') control.checked = v;
        else control.value = v;
        out.textContent = show ? show(v) : '';
      },
      set(v) {
        set(v);
        r.sync();
      },
    };
  control.id = 'set-' + id;
  control.oninput = () => {
    r.set(
      control.type === 'checkbox'
        ? control.checked
        : control.type === 'range'
          ? +control.value
          : control.value,
    );
    r.mine = true;
    store();
  };
  DEFAULTS[id] = get();
  rows.push(r);
  return r.node;
}

const check = (o) => row(el('input', { type: 'checkbox' }), o);
const slide = (min, max, step, o) => {
  const c = el('input', { type: 'range' });
  // The order matters: a value outside the old limits would be cut off
  Object.assign(c, { min, max, step });
  return row(c, o);
};
const choose = (list, o) =>
  row(el('select', {}, ...list.map(([v, t]) => el('option', { value: v, textContent: t }))), o);
const flag = (key) => ({ id: key, get: () => settings[key], set: (v) => (settings[key] = v) });
const act = (label, f) => el('button', { type: 'button', textContent: label, onclick: f });
const part = (title, ...kids) => el('section', {}, el('h2', { textContent: title }), ...kids);
const percent = (v) => Math.round(v * 100) + '%';

$('#place').append(
  ...[['turn', 'Any arena'], ...Object.entries(ARENAS).map(([k, q]) => [k, q.name])].map(([v, t]) =>
    el('option', { value: v, textContent: t }),
  ),
);

let textScale = 1;
let bare = false;

export const setSpeed = (v) => {
  sim.speed = v;
  $('#slo').setAttribute('aria-pressed', v < 0.5);
  sync('speed');
};
const sync = (id) => rows.find((r) => r.id === id)?.sync();

/** Changes a setting from outside the panel, and remembers it like one changed inside. */
const change = (id, v) => {
  const r = rows.find((q) => q.id === id);
  r.set(v);
  r.mine = true;
  store();
};
export const choosePlace = (v) => change('place', v);
export const chooseView = (v) => change('view', v);

function setView(v) {
  settings.view = VIEW_NAMES.some(([k]) => k === v) ? v : 'auto';
  const free = settings.view === 'free';
  if (free && !cam.free) {
    // From wherever the camera is now
    const d = camera.position.clone().sub(cam.l);
    cam.az = atan2(d.x, d.z);
    cam.dist = clamp(d.length(), 5, 16);
  }
  cam.free = free;
  $('#cam').setAttribute('aria-pressed', free);
}

// The move picker lists whatever the chosen side can do
const side = el('select', { id: 'move-side' });
const move = el('select', { id: 'move-name' });
side.setAttribute('aria-label', 'Attacker');
move.setAttribute('aria-label', 'Move');
let listed = '';
const NAMES = {
  recall: 'Throw and recall',
  wreck: 'Tear up the arena',
  execute: 'Execution',
  terrain: 'The arena joins in',
  flash: 'Flawless blow',
  swap: 'Trading places',
  even: 'Both at once',
  trade: 'Blow for blow',
  worlds: 'Two skies',
  bulwark: 'Titan: through all of it',
  frenzy: 'Berserker: hit me again',
  ambush: 'Assassin: count to four',
  iaido: 'Duelist: only one cut',
  sigils: 'Sorcerer: every one loaded',
  harvest: 'Reaper: what you owe',
};

function listMoves() {
  if (!left || !right) return;
  const f = side.value === '1' ? right : left,
    key = left.c + right.c + side.value;
  if (key === listed) return;
  listed = key;
  side.replaceChildren(
    ...[left, right].map((q, i) =>
      el('option', { value: i, textContent: q.K.name + (i ? ' (right)' : ' (left)') }),
    ),
  );
  side.value = f === right ? '1' : '0';
  const old = move.value,
    group = (label, list, names) =>
      Object.assign(
        el('optgroup', {}, ...names.map(([v, t]) => el('option', { value: list + ':' + v, textContent: t }))),
        { label },
      ),
    kit = KITS[f.c];
  move.replaceChildren(
    group(
      'Ultimates',
      'ultimates',
      kit.ultimates.map((_, i) => [i, f.K.about.ultimates[i][0]]),
    ),
    group(
      'Specials',
      'specials',
      kit.specials.map((_, i) => [i, f.K.about.specials[i][0]]),
    ),
    group(
      'Quick moves',
      'arts',
      f.K.arts.map((o, i) => [i, o.name]),
    ),
    group(
      'Exchanges',
      'exchange',
      Object.keys(EXCHANGES)
        .filter((k) => k !== 'special')
        .map((k) => [k, NAMES[k] || k[0].toUpperCase() + k.slice(1)]),
    ),
  );
  if ([...move.options].some((o) => o.value === old)) move.value = old;
}
side.onchange = () => {
  listed = '';
  listMoves();
};

const order = () => {
  const [list, i] = move.value.split(':');
  return { side: +side.value, list, i: list === 'exchange' ? i : +i };
};
const beat = (f) => f && f.hp > 0 && hit(other(f), f, { dmg: 2000, pow: 3, fin: 1, vel: [9, 7] });

const stats = el('dl', { id: 'stats' });
const pause = act('Pause', () => setPaused(!settings.paused));

export function setPaused(v) {
  settings.paused = v;
  document.body.classList.toggle('paused', v);
  holdSound(v);
  $('#pau').textContent = v ? 'Resume' : 'Pause';
  pause.textContent = v ? 'Resume' : 'Pause';
}
const step = () => {
  setPaused(true);
  settings.step++;
};

panel.append(
  el(
    'header',
    {},
    el('h1', { textContent: 'Settings' }),
    el('button', { type: 'button', id: 'panel-close', textContent: 'Close', onclick: () => open(false) }),
  ),
  el(
    'div',
    { className: 'acts' },
    act('Characters', () => {
      open(false);
      openBook();
    }),
  ),
  part(
    'Camera',
    choose(VIEW_NAMES, { ...flag('view'), set: setView, label: 'Camera' }),
    check({ ...flag('film'), label: 'Film entrances and ultimates' }),
    slide(0, 1.5, 0.1, { ...flag('shake'), label: 'Camera shake', show: percent }),
  ),
  part(
    'Display',
    slide(0.6, 1.8, 0.1, {
      id: 'text',
      label: 'Fight text size',
      get: () => textScale,
      set(v) {
        textScale = v;
        document.documentElement.style.setProperty('--text', v);
      },
      show: percent,
    }),
    check({ ...flag('minds'), label: 'Show what they think' }),
    check({
      id: 'bare',
      label: 'Hide health bars and names',
      get: () => bare,
      set: (v) => document.body.classList.toggle('bare', (bare = v)),
    }),
    choose(
      [
        [3, 'Ultra'],
        [2, 'High'],
        [1, 'Medium'],
        [0, 'Low'],
      ],
      { ...flag('quality'), set: (v) => setQuality(+v), label: 'Effects quality' },
    ),
    choose([['turn', 'A new one each fight'], ...Object.entries(ARENAS).map(([k, q]) => [k, q.name])], {
      ...flag('place'),
      set: (v) => ($('#place').value = settings.place = ARENAS[v] ? v : 'turn'),
      label: 'Next arena',
    }),
    slide(0.4, 2, 0.05, {
      ...flag('scale'),
      label: 'Resolution',
      set(v) {
        settings.scale = v;
        resize();
      },
      show: percent,
    }),
    check({ ...flag('adapt'), label: 'Lower quality when slow' }),
  ),
  part(
    'Debug: time',
    slide(0.05, 2, 0.05, {
      id: 'speed',
      label: 'Speed',
      get: () => sim.speed,
      set: setSpeed,
      keep: false,
      show: percent,
    }),
    check({ ...flag('hitStop'), label: 'Freeze on hits' }),
    el('div', { className: 'acts' }, pause, act('One frame', step)),
  ),
  part(
    'Debug: moves',
    el('div', { className: 'move' }, side, move),
    el(
      'div',
      { className: 'acts' },
      act('Play next', () => (sim.force = order())),
    ),
    check({
      id: 'repeat',
      label: 'Keep repeating it',
      keep: false,
      get: () => settings.repeat,
      set: (v) => {
        settings.repeat = v;
        sim.force = v ? order() : null;
      },
    }),
  ),
  part(
    'Debug: fighters',
    check({ ...flag('endless'), label: 'Nobody can lose', keep: false }),
    slide(0, 5, 0.25, { ...flag('damage'), label: 'Damage', keep: false, show: percent }),
    el(
      'div',
      { className: 'acts' },
      act('Fill energy', () => [left, right].forEach((f) => f && (f.en = 100))),
      act('Heal both', () => [left, right].forEach((f) => f && f.hp > 0 && (f.hp = 1000))),
      act('Beat left', () => beat(left)),
      act('Beat right', () => beat(right)),
    ),
  ),
  part('Debug: numbers', check({ ...flag('stats'), label: 'Show over the fight' }), stats),
  el(
    'div',
    { className: 'acts' },
    act('Reset all settings', () => {
      for (const r of rows) {
        r.set(DEFAULTS[r.id]);
        r.mine = false;
      }
      setPaused(false);
      sim.force = null;
      store();
    }),
  ),
);

try {
  const old = JSON.parse(localStorage[KEY]);
  for (const r of rows)
    if (r.keep && r.id in old && typeof old[r.id] === typeof DEFAULTS[r.id]) {
      r.set(old[r.id]);
      r.mine = true;
    }
} catch {}
rows.forEach((r) => r.sync());

function open(v) {
  panel.hidden = !v;
  button.setAttribute('aria-expanded', v);
  document.body.classList.toggle('panel', v);
  if (v) {
    rows.forEach((r) => r.sync());
    listMoves();
    $('#panel-close').focus({ preventScroll: true });
  } else button.focus({ preventScroll: true });
}
button.onclick = () => open(panel.hidden);
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !panel.hidden) open(false);
});

const overlay = $('#numbers');
let t = 0;
let n = 0;

/** Called once per drawn frame with the real time it took. */
export function stepPanel(real) {
  t += real;
  n++;
  if (t < 0.5) return;
  const fps = n / t;
  t = n = 0;
  if (!panel.hidden) {
    listMoves();
    // These two change by themselves on slow machines
    sync('scale');
    sync('quality');
  }
  overlay.hidden = !settings.stats;
  if (panel.hidden && !settings.stats) return;
  const { calls, triangles } = renderer.info.render,
    who = (f) =>
      f ? `${Math.round(f.hp)} health, ${Math.round(f.en)} energy, ${Math.round(f.breath)} breath` : '',
    list = [
      ['Frames per second', fps.toFixed(0)],
      ['Draw calls', calls],
      ['Triangles', triangles.toLocaleString('en')],
      ['Particles', puffs.n],
      ['Loose cubes', debris.length],
      ['Bolts', bolts.length],
      [left?.K.name ?? 'Left', who(left)],
      [right?.K.name ?? 'Right', who(right)],
    ];
  if (!panel.hidden)
    stats.replaceChildren(
      ...list.flatMap(([a, b]) => [el('dt', { textContent: a }), el('dd', { textContent: b })]),
    );
  overlay.textContent = list.map((q) => q.join(': ')).join('\n');
}
