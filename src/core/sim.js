import { min } from './math.js';

export const sim = {
  dt: 0,
  tame: false,
  time: 0,
  real: 0,
  force: null,
  stop: 0,
  slow: 1,
  slowTo: 1,
  co: [],
  speed: 1,
  // Somebody has been beaten: no more slow motion in this bout
  over: false,
  world: 1,
};
export const run = (g) => (sim.co.push(g), g);

export function* wait(t) {
  while (t > 0) t -= yield;
}

export function* waitUntil(f, mx = 6) {
  while (!f() && mx > 0) mx -= yield;
}

export function* tween(d, f, e = (x) => x) {
  let t = 0;
  while (t < d) {
    t += yield;
    f(e(min(1, t / d)), t);
  }
}

export function* together(...a) {
  let dt = 0;
  while (1) {
    for (let i = a.length; i--;) if (a[i].next(dt).done) a.splice(i, 1);
    if (!a.length) return;
    dt = yield;
  }
}
