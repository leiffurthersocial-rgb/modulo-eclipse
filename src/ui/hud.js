import { $ } from '../core/dom.js';
import { left, right } from '../fight/bout.js';
import { score } from '../fight/match.js';

export const cine = (x) => document.body.classList.toggle('cine', x);
const callEl = $('#call');

export function call(t, f, hold) {
  callEl.className = 'd';
  callEl.textContent = '';
  if (!t) return;
  if (f && f.K && !t.includes('wins')) {
    const s = document.createElement('small');
    s.textContent = f.K.name;
    callEl.append(s);
  }
  callEl.append(t);
  callEl.style.setProperty('--c', f ? f.K.color : '#f6ebdf');
  void callEl.offsetWidth;
  callEl.classList.add(t.includes('wins') ? 'hold' : 'on');
}

export function callName(f) {
  callEl.className = 'd';
  callEl.textContent = '';
  const s = document.createElement('small');
  s.textContent = f.K.element;
  callEl.append(s, f.K.name);
  callEl.style.setProperty('--c', f.K.color);
  void callEl.offsetWidth;
  callEl.classList.add('on');
}

const bars = [0, 1].map((i) => {
  const q = $('#s' + i);
  return {
    q,
    n: q.querySelector('.d'),
    g: q.querySelector('.hp i'),
    h: q.querySelector('.hp b'),
    e: q.querySelector('.en i'),
    w: q.querySelector('.en'),
  };
});

export function hud() {
  [left, right].forEach((f, i) => {
    if (!f) return;
    const b = bars[i];
    b.q.style.setProperty('--c', f.K.color);
    if (b.n.textContent != f.K.name) b.n.textContent = f.K.name;
    const h = `scaleX(${(f.hp / 1000).toFixed(3)})`;
    if (b.lh != h) {
      b.lh = h;
      b.h.style.transform = b.g.style.transform = h;
    }
    b.e.style.transform = `scaleX(${f.en / 100})`;
    b.w.classList.toggle('full', f.en >= 100);
  });
}

export const tally = () => ($('#tally').textContent = score.join(' : '));
