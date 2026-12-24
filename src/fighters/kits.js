// Behaviour for every fighter: body, movement, attacks and sounds. Read it only from inside functions.

import { kit as raika } from './raika/kit.js';
import { kit as vesper } from './vesper/kit.js';
import { kit as kiln } from './kiln/kit.js';
import { kit as sival } from './sival/kit.js';
import { kit as suzu } from './suzu/kit.js';
import { kit as morrow } from './morrow/kit.js';
import { kit as ovo } from './ovo/kit.js';
import { kit as nerin } from './nerin/kit.js';
import { kit as aurel } from './aurel/kit.js';
import { kit as hagane } from './hagane/kit.js';
import { kit as naja } from './naja/kit.js';
import { kit as orrin } from './orrin/kit.js';
import { kit as dolmen } from './dolmen/kit.js';
import { kit as sumi } from './sumi/kit.js';
import { kit as kanna } from './kanna/kit.js';
import { kit as mujo } from './mujo/kit.js';
import { kit as ulva } from './ulva/kit.js';
import { kit as iris } from './iris/kit.js';
import { kit as gorran } from './gorran/kit.js';
import { kit as ito } from './ito/kit.js';
import { kit as gasha } from './gasha/kit.js';
import { kit as estra } from './estra/kit.js';
import { kit as crake } from './crake/kit.js';
import { kit as kiri } from './kiri/kit.js';

export const KITS = {
  volt: raika,
  shade: vesper,
  fire: kiln,
  ice: sival,
  wind: suzu,
  blood: morrow,
  grav: ovo,
  tide: nerin,
  time: orrin,
  sun: aurel,
  metal: hagane,
  venom: naja,
  earth: dolmen,
  ink: sumi,
  ghost: kanna,
  death: mujo,
  beast: ulva,
  glass: iris,
  chain: gorran,
  silk: ito,
  bone: gasha,
  star: estra,
  crow: crake,
  rift: kiri,
};
