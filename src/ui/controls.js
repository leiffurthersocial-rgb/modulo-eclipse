import { $ } from '../core/dom.js';
import { ROSTER } from '../fighters/roster.js';
import { atan2, clamp, exp, hypot } from '../core/math.js';
import { cam } from '../camera/director.js';
import { camera, canvas } from '../render/renderer.js';
import { classOf } from '../fight/classes.js';
import { score, sel, start } from '../fight/match.js';
import { setSound } from '../audio/synth.js';
import { settings } from '../core/settings.js';
import { choosePlace, setPaused, setSpeed } from './panel.js';
import { tally } from './hud.js';
import { glyph } from './glyph.js';

const who = (k) => `${ROSTER[k].name}, ${ROSTER[k].element}, ${classOf(ROSTER[k]).name}`;

[0, 1].forEach((i) => {
  const p = $('#p' + i);
  p.innerHTML = Object.keys(ROSTER)
    .map(
      (k) =>
        `<button id="p${i}${k}" style="--c:${ROSTER[k].color}" data-k="${k}" aria-label="${who(k)}" title="${who(k)}. ${ROSTER[k].story}">${glyph(k)}</button>`,
    )
    .join('');
  p.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    sel[i] = b.dataset.k;
    setRot(false);
    score.fill(0);
    tally();
    markPicks();
    setPaused(false);
    start();
  };
});

export const markPicks = () =>
  [0, 1].forEach((i) =>
    $('#p' + i)
      .querySelectorAll('button')
      .forEach((b) => b.setAttribute('aria-pressed', b.dataset.k == sel[i])),
  );

const setRot = (v) => {
  settings.rotate = v;
  $('#rot').setAttribute('aria-pressed', v);
};

$('#pau').onclick = () => setPaused(!settings.paused);
addEventListener('keydown', (e) => {
  // Space presses a focused button and P may be typed into a list, so leave those alone
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('button, input, select')) return;
  if (e.code !== 'Space' && e.key.toLowerCase() !== 'p') return;
  e.preventDefault();
  setPaused(!settings.paused);
});

$('#go').onclick = () => {
  setPaused(false);
  score.fill(0);
  tally();
  start();
};

// The same as picking a fighter: it begins there and then
$('#place').onchange = (e) => {
  choosePlace(e.target.value);
  setPaused(false);
  start();
};

/** Nothing but the fight and the bars. A small button in the corner, or M, brings the rest back. */
const hideMenu = (v, keys) => {
  $('#dock').hidden = v;
  $('#menu').hidden = !v;
  // Only for the keyboard: after a tap the focus would keep the small button from fading
  if (keys) $(v ? '#menu' : '#hide').focus({ preventScroll: true });
};
// A click made with a key has no click count
$('#hide').onclick = (e) => hideMenu(true, !e.detail);
$('#menu').onclick = (e) => hideMenu(false, !e.detail);
addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, select')) return;
  if (e.key.toLowerCase() === 'm') hideMenu(!$('#dock').hidden);
});

const toggle = (id, f) => {
  const b = $(id);
  b.onclick = () => {
    const v = b.getAttribute('aria-pressed') != 'true';
    b.setAttribute('aria-pressed', v);
    f(v);
  };
};

toggle('#snd', (v) => {
  try {
    setSound(v);
  } catch {}
});

toggle('#rot', (v) => (settings.rotate = v));

toggle('#cam', (v) => {
  cam.free = v;
  const d = camera.position.clone().sub(cam.l);
  cam.az = atan2(d.x, d.z);
  cam.dist = clamp(d.length(), 5, 16);
});

toggle('#slo', (v) => setSpeed(v ? 0.35 : 1));
toggle('#calm', (v) => {
  settings.calm = v;
  document.body.classList.toggle('calm', v);
});
document.body.classList.toggle('calm', settings.calm);
$('#calm').setAttribute('aria-pressed', settings.calm);

export const tickIdle = (real) => {
  if ((idleT += real) > 4 && !document.body.classList.contains('panel')) document.body.classList.add('idle');
};

const ptr = new Map();
let pinch = 0;

canvas.onpointerdown = (e) => {
  ptr.set(e.pointerId, [e.clientX, e.clientY]);
  canvas.setPointerCapture(e.pointerId);
  pinch = 0;
};

canvas.onpointerup = canvas.onpointercancel = (e) => ptr.delete(e.pointerId);

canvas.onpointermove = (e) => {
  const q = ptr.get(e.pointerId);
  if (!q || !cam.free) return;
  if (ptr.size == 1) {
    cam.az -= (e.clientX - q[0]) * 0.006;
    cam.el = clamp(cam.el + (e.clientY - q[1]) * 0.005, -0.02, 1.3);
  }
  q[0] = e.clientX;
  q[1] = e.clientY;
  if (ptr.size == 2) {
    const [a, b] = [...ptr.values()],
      d = hypot(a[0] - b[0], a[1] - b[1]);
    if (pinch) cam.dist = clamp((cam.dist * pinch) / d, 4, 26);
    pinch = d;
  }
};

canvas.addEventListener(
  'wheel',
  (e) => {
    if (cam.free) {
      e.preventDefault();
      cam.dist = clamp(cam.dist * exp(e.deltaY * 0.001), 4, 26);
    }
  },
  { passive: false },
);

let idleT = 0;

const wake = () => {
  idleT = 0;
  document.body.classList.remove('idle');
};

for (const e of ['pointermove', 'pointerdown', 'keydown']) addEventListener(e, wake);
