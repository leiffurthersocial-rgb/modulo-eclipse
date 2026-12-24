import { ROSTER } from '../fighters/roster.js';

export const SCORCH = Object.fromEntries(Object.keys(ROSTER).map((k, i) => [k, i]));

export const LIGHT = {
  ...Object.fromEntries(Object.values(ROSTER).map((f) => [f.id, f.light])),
  white: [1, 0.9, 0.8],
};

// The same colours for light that is added on top of the picture. Pale elements would turn it white,
// so they get darker and lose some of what red, green and blue have in common.
export const TINT = Object.fromEntries(
  Object.entries(LIGHT).map(([k, c]) => {
    const grey = Math.min(...c) * 0.45,
      q = c.map((x) => x - grey),
      bright = q[0] * 0.3 + q[1] * 0.55 + q[2] * 0.15,
      f = k === 'white' ? 1 : Math.min(1, 0.36 / bright);
    return [k, k === 'white' ? c : q.map((x) => x * f)];
  }),
);
