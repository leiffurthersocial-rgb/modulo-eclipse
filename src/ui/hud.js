import { uniforms } from '../render/uniforms.js';
import { settings } from '../core/settings.js';
import { classOf } from '../fight/classes.js';
import { glyph } from './glyph.js';
import { $ } from '../core/dom.js';
import { left, right } from '../fight/bout.js';
import { score } from '../fight/match.js';

export const cine = (x) => document.body.classList.toggle('cine', x);
const callEl = $('#call');

// It also ends by itself for those who have animations turned off
function show(cls) {
  callEl.classList.add(cls);
  clearTimeout(callEl.timer);
  if (cls === 'on') callEl.timer = setTimeout(() => callEl.classList.remove('on'), 2400);
}

/** `small` is the line above it; without one it is the name of `f`, or whoever `f.credit` says is behind it. */
export function call(t, f, hold, small) {
  callEl.className = 'd';
  callEl.textContent = '';
  if (!t) return clearTimeout(callEl.timer);
  small ??= f?.K && !t.includes('wins') ? (f.credit?.name ?? f.K.name) : '';
  if (small) {
    const s = document.createElement('small');
    s.textContent = small;
    callEl.append(s);
  }
  callEl.append(t);
  callEl.style.setProperty('--c', f ? (f.credit?.color ?? f.K.color) : '#f6ebdf');
  void callEl.offsetWidth;
  show(t.includes('wins') ? 'hold' : 'on');
}

export function callName(f) {
  callEl.className = 'd';
  callEl.textContent = '';
  const s = document.createElement('small');
  s.textContent = `${f.K.element} · ${classOf(f.K).name}`;
  const story = document.createElement('p');
  story.textContent = f.K.story;
  callEl.append(s, f.K.name, story);
  callEl.style.setProperty('--c', f.K.color);
  void callEl.offsetWidth;
  show('on');
}

// A bar is a row of cubes. The last one that counts empties from the top, and a lost one jumps out of the row
class Cubes {
  constructor(el, n) {
    this.el = el;
    this.n = n;
    this.on = Array(n).fill(-1);
    el.replaceChildren(...on(n));
  }
  /** `v` from 0 to 1. */
  set(v) {
    for (let i = 0; i < this.n; i++) {
      // Four steps in a cube
      const f = Math.ceil(Math.min(1, Math.max(0, v * this.n - i)) * 4) / 4,
        old = this.on[i];
      if (f === old) continue;
      this.on[i] = f;
      const c = this.el.children[i];
      c.style.setProperty('--f', f);
      c.classList.toggle('off', f === 0);
      c.classList.remove('pop');
      if (f === 0 && old > 0) {
        void c.offsetWidth;
        c.classList.add('pop');
      }
    }
  }
}
const on = (n) => [...Array(n)].map(() => document.createElement('i'));

const bars = [0, 1].map((i) => {
  const q = $('#s' + i);
  return {
    q,
    n: q.querySelector('.d'),
    g: q.querySelector('.crest'),
    r: q.querySelector('.role'),
    p: q.querySelector('.hp'),
    h: null,
    e: new Cubes(q.querySelector('.en'), 10),
    w: q.querySelector('.en'),
    t: q.querySelector('.st'),
    now: {},
    s: new Cubes(q.querySelector('.st'), 5),
  };
});

const sunleft = $('#tally');
let moon = -1;

export function hud() {
  // The same eclipse as in the sky, for when the camera looks away from it
  const m = Math.round(uniforms.uMoon.value * 8);
  if (m != moon) sunleft.style.setProperty('--moon', (moon = m) / 8);
  [left, right].forEach((f, i) => {
    if (!f) return;
    const b = bars[i];
    b.q.style.setProperty('--c', f.K.color);
    if (b.n.textContent != f.K.name) {
      b.n.textContent = f.K.name;
      b.r.textContent = classOf(f.K).name;
      // Tough fighters have more cubes, each worth the same
      b.h = new Cubes(b.p, Math.round(20 * f.tough));
      b.g.innerHTML = glyph(f.c);
      for (const [k, what] of [
        ['p', 'health'],
        ['w', 'energy'],
        ['t', 'stagger'],
      ])
        b[k].setAttribute('aria-label', `${f.K.name}: ${what}`);
    }
    for (const [k, v] of [
      ['p', f.hp],
      ['w', f.en],
      ['t', f.stun],
    ]) {
      const n = Math.max(0, Math.ceil(v));
      if (b.now[k] !== n) b[k].setAttribute('aria-valuenow', (b.now[k] = n));
    }
    b.h.set(f.hp / 1000);
    b.e.set(f.en / 100);
    b.s.set(f.stun / 100);
    b.w.classList.toggle('full', f.en >= 100);
    b.q.classList.toggle('low', f.hp < 250);
    think(i, f);
  });
}

// What they are up to, and what they believe the other one is about to do
const minds = [0, 1].map((i) => $('#s' + i).querySelector('.mind'));
const WORDS = {
  light: 'a quick blow',
  heavy: 'a heavy blow',
  grab: 'a throw',
  block: 'a block',
  parry: 'a parry',
  dodge: 'a dodge',
  shoot: 'a shot',
  special: 'something big',
};
function think(i, f) {
  const q = settings.minds ? f.thought : null,
    e = q?.expects,
    t = q ? q.plan + (e && e.sure > 0.24 && WORDS[e.choice] ? `. Expects ${WORDS[e.choice]}` : '') : '';
  if (minds[i].textContent != t) minds[i].textContent = t;
}

// Short notes under a fighter's bars: hits in a row, a parry, a broken guard
const tags = [0, 1].map((i) => $('#s' + i).querySelector('.tag'));
let hits = 0;
let hitter = null;

function setTag(f, t, cls) {
  const e = tags[f === left ? 0 : 1];
  e.className = 'tag d';
  e.textContent = t;
  void e.offsetWidth;
  e.classList.add(cls);
  clearTimeout(e.timer);
  e.timer = setTimeout(() => e.classList.remove(cls), 1500);
}

export const tag = (f, t) => setTag(f, t, 'word');

export function countHit(f) {
  if (f !== left && f !== right) return;
  hits = f === hitter ? hits + 1 : 1;
  hitter = f;
  if (hits > 2) setTag(f, hits + ' hits', 'count');
}

export const endCombo = () => {
  hits = 0;
  hitter = null;
};

export const tally = () => ($('#tally').textContent = score.join(' : '));
