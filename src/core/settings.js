import { min } from './math.js';

export const settings = {
  calm: matchMedia('(prefers-reduced-motion:reduce)').matches,
  // Which arena: a key of ARENAS, or 'turn' for a new one each bout
  place: 'turn',
  quality: 2,
  scale: min(devicePixelRatio || 1, 1.75),
  rotate: true,
  // Which camera, see camera/views.js, and whether entrances and ultimates are filmed all the same
  view: 'auto',
  film: true,
  // How strongly the camera shakes
  shake: 1,
  // Whether resolution and effects drop by themselves when frames take too long
  adapt: true,
  // For looking closely, see ui/panel.js
  hitStop: true,
  paused: false,
  step: 0,
  repeat: false,
  endless: false,
  damage: 1,
  stats: false,
  // What each fighter is thinking, under their bars
  minds: true,
};
