import { min } from './math.js';

export const settings = {
  calm: matchMedia('(prefers-reduced-motion:reduce)').matches,
  quality: 2,
  scale: min(devicePixelRatio || 1, 1.75),
  speed: 1,
  rotate: true,
};
