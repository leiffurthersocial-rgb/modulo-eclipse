// What fighters remember of each other from bout to bout. No engine in here, so tests can use it.
const KEY = 'modulo-eclipse-rivals';

/** 'volt>shade' → how often Raika has beaten Vesper, and who won last. */
let wins = {};
/** The same keys → the habits one has seen in the other. Kept until the page is closed. */
const habits = {};

try {
  const old = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '{}');
  for (const k in old) if (Number.isFinite(old[k].n)) wins[k] = { n: old[k].n, last: !!old[k].last };
} catch {}

const of = (a, b) => (wins[a + '>' + b] ??= { n: 0, last: false });

export function record(winner, loser) {
  if (winner === loser) return;
  const w = of(winner, loser);
  w.n++;
  w.last = true;
  of(loser, winner).last = false;
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(wins));
  } catch {}
}

/** How often each has won, and whether `a` lost the last meeting. */
export const history = (a, b) => ({
  a: wins[a + '>' + b]?.n ?? 0,
  b: wins[b + '>' + a]?.n ?? 0,
  owed: a !== b && !!wins[b + '>' + a]?.last,
});

/** Everything `a` has fought here: [won, all]. */
export const career = (a) => {
  let won = 0,
    all = 0;
  for (const k in wins) {
    const [w, l] = k.split('>');
    if (w === a) won += wins[k].n;
    if (w === a || l === a) all += wins[k].n;
  }
  return [won, all];
};

export const forget = () => (wins = {});

/** Half of what was learned last time is still there, the rest has to be seen again. */
export function recall(a, b) {
  const h = habits[a + '>' + b];
  if (!h) return {};
  return Object.fromEntries(
    Object.entries(h).map(([s, q]) => [
      s,
      Object.fromEntries(Object.entries(q).map(([c, n]) => [c, n * 0.5])),
    ]),
  );
}
export const remember = (a, b, h) => {
  if (a !== b) habits[a + '>' + b] = h;
};
