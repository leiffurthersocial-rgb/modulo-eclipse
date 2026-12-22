import { ROSTER } from '../fighters/roster.js';

export const SCORCH = Object.fromEntries(Object.keys(ROSTER).map((k, i) => [k, i]));

export const LIGHT = {
  ...Object.fromEntries(Object.values(ROSTER).map((f) => [f.id, f.light])),
  white: [1, 0.9, 0.8],
};
