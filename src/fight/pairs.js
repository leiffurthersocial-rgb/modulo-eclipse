// What each pair of elements does when the two meet. Plain data, so tests can read it.
const NAMES = {
  volt: {
    shade: 'Dark Thunder',
    fire: 'Plasma',
    ice: 'Superconductor',
    wind: 'Thunderhead',
    blood: 'Red Lightning',
    grav: 'Ball Lightning',
    tide: 'Live Water',
    bloom: 'Burnt Orchard',
    time: 'Stopped Bolt',
  },
  shade: {
    fire: 'Black Flame',
    ice: 'Dead Winter',
    wind: 'Crow Wind',
    blood: 'Night Bloom',
    grav: 'Event Horizon',
    tide: 'Lightless Water',
    bloom: 'Nightshade',
    time: 'Last Hour',
  },
  fire: {
    ice: 'White-out',
    wind: 'Firestorm',
    blood: 'Boiling Point',
    grav: 'Small Sun',
    tide: 'Steam Burst',
    bloom: 'Wildfire',
    time: 'Long Burn',
  },
  ice: {
    wind: 'Blizzard',
    blood: 'Frozen Roses',
    grav: 'Comet',
    tide: 'Pack Ice',
    bloom: 'Late Frost',
    time: 'Ice Age',
  },
  wind: {
    blood: 'Red Mist',
    grav: 'Low Pressure',
    tide: 'Waterspout',
    bloom: 'Petal Storm',
    time: 'Trade Wind',
  },
  blood: { grav: 'Heavy Blood', tide: 'Red Tide', bloom: 'Rose Fever', time: 'Slow Pulse' },
  grav: { tide: 'Spring Tide', bloom: 'Windfall', time: 'Time Well' },
  tide: { bloom: 'Mangrove', time: 'High Water' },
  bloom: { time: 'Four Seasons' },
};

/** The name of the reaction, whichever order the elements come in. */
export const reactionName = (a, b) => NAMES[a]?.[b] ?? NAMES[b]?.[a];
