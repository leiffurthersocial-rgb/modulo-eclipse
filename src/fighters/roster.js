// Plain data for every fighter. No engine imports here, so any module may read it while loading.

import raika from './raika/data.js';

import vesper from './vesper/data.js';

import kiln from './kiln/data.js';

import sival from './sival/data.js';

import suzu from './suzu/data.js';

import morrow from './morrow/data.js';

import ovo from './ovo/data.js';

import nerin from './nerin/data.js';

import aurel from './aurel/data.js';

import hagane from './hagane/data.js';

import naja from './naja/data.js';

import orrin from './orrin/data.js';

export const ROSTER = {};
for (const f of [raika, vesper, kiln, sival, suzu, morrow, ovo, nerin, orrin, aurel, hagane, naja])
  ROSTER[f.id] = f;
