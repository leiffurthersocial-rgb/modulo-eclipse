// Behaviour for every fighter: body, movement, attacks and sounds. Read it only from inside functions.

import { kit as raika } from './raika/kit.js';

import { kit as vesper } from './vesper/kit.js';

import { kit as kiln } from './kiln/kit.js';

import { kit as sival } from './sival/kit.js';

import { kit as suzu } from './suzu/kit.js';

import { kit as morrow } from './morrow/kit.js';

import { kit as ovo } from './ovo/kit.js';

export const KITS = {
  volt: raika,
  shade: vesper,
  fire: kiln,
  ice: sival,
  wind: suzu,
  blood: morrow,
  grav: ovo,
};
