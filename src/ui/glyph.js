import { ROSTER } from '../fighters/roster.js';

/** A fighter's emblem, drawn in squares. */
export const glyph = (k) =>
  `<svg viewBox="0 0 8 8" aria-hidden="true">${ROSTER[k].glyph.map((r, y) => [...r].map((c, x) => (c == '#' ? `<path d="M${x} ${y}h1.02v1.02h-1.02z"/>` : '')).join('')).join('')}</svg>`;
