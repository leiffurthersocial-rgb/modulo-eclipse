import { floor, random } from '../core/math.js';
// Moves are dealt like cards, so nothing comes back before the rest have been seen. Survives from bout to bout.
const decks = {};
const lastDealt = {};

export function deal(key, n) {
  const d = (decks[key] ??= []);
  if (!d.length) {
    for (let i = 0; i < n; i++) d.splice(floor(random() * (d.length + 1)), 0, i);
    if (n > 1 && d[0] === lastDealt[key]) d.push(d.shift());
  }
  return (lastDealt[key] = d.shift());
}
