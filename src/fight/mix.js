// What a power does to somebody it was not meant for. In the live fight a blow leaves its element on whoever it
// hits (`touch` in data.js); for the pairs below it goes differently. Plain data, so tests can read it.
//
// say   what stands over whoever was hit, or over the one who hit them with `by: 'a'`
// none  nothing sticks to them at all
// with  changes to the trace that is left: time, burn, slow, guard, haze
// stun  seconds they are held, in `pose`
// push  metres they are thrown back
// tire  breath they lose, or gain if it is negative
// heal  health they get out of it
// back  damage that comes back to the one who hit them
// look  the powers whose particles come out of it

const nothing = (say, look) => ({ say, none: true, look });

export const MIX = {
  volt: {
    tide: {
      say: 'Conducts',
      with: { burn: 14, time: 1.6 },
      stun: 0.55,
      pose: 'open',
      look: ['volt', 'tide'],
    },
    metal: {
      say: 'Conducts',
      with: { burn: 12, time: 1.4 },
      stun: 0.5,
      pose: 'open',
      look: ['volt', 'metal'],
    },
    chain: { say: 'Conducts', with: { burn: 11, time: 1.4 }, stun: 0.45, pose: 'open', look: ['volt'] },
    earth: nothing('Grounded', ['earth']),
    glass: nothing('Insulated', ['glass']),
  },
  fire: {
    ice: { say: 'Melting', with: { burn: 13, time: 2.4 }, tire: 8, look: ['snow', 'fire'] },
    silk: { say: 'Up in flames', with: { burn: 15, time: 2.6 }, stun: 0.35, pose: 'bear', look: ['fire'] },
    ink: { say: 'Paper burns', with: { burn: 15, time: 2.6 }, stun: 0.35, pose: 'bear', look: ['fire'] },
    crow: { say: 'Dry straw', with: { burn: 16, time: 2.6 }, stun: 0.35, pose: 'bear', look: ['fire'] },
    beast: { say: 'Singed', with: { burn: 11 }, push: 1.2, look: ['fire'] },
    tide: nothing('Fizzles out', ['snow', 'tide']),
    sun: nothing('Hotter than that', ['sun']),
    metal: { say: 'Red hot', with: { guard: 22 }, look: ['fire', 'metal'] },
    wind: { say: 'Fanned', with: { burn: 11, time: 4 }, look: ['fire', 'wind'] },
  },
  ice: {
    tide: { say: 'Frozen solid', stun: 0.75, pose: 'brace', look: ['ice', 'tide'] },
    blood: { say: 'Blood runs cold', with: { slow: 0.62, time: 3.4 }, look: ['ice', 'blood'] },
    venom: { say: 'Cold-blooded', with: { slow: 0.6, time: 3.4 }, look: ['ice'] },
    fire: nothing('Steams off', ['snow', 'fire']),
    earth: { say: 'Frost in the cracks', with: { guard: 30 }, look: ['ice', 'earth'] },
    glass: { say: 'Brittle', with: { guard: 24 }, look: ['ice', 'glass'] },
  },
  tide: {
    fire: { say: 'Put out', tire: 20, stun: 0.4, pose: 'gut', look: ['snow', 'fire'] },
    ink: { say: 'Running', with: { burn: 11, time: 2.4 }, tire: 8, look: ['ink', 'tide'] },
    metal: { say: 'Rusting', with: { guard: 32, time: 3 }, look: ['fire', 'tide'] },
    chain: { say: 'Rusting', with: { guard: 26, time: 3 }, look: ['fire', 'tide'] },
    crow: { say: 'Soaked straw', with: { slow: 0.62, time: 3 }, look: ['tide'] },
    volt: { say: 'Short circuit', tire: 16, stun: 0.4, pose: 'open', look: ['volt', 'tide'] },
    ice: { say: 'Freezes on', none: true, heal: 14, look: ['ice', 'tide'] },
  },
  wind: {
    fire: { say: 'Feeds the fire', none: true, tire: -14, look: ['fire'] },
    star: { say: 'Blown about', push: 2, look: ['star', 'wind'] },
    ink: { say: 'Page turned', push: 2.2, look: ['ink', 'wind'] },
    crow: { say: 'Feathers everywhere', push: 2, look: ['crow', 'wind'] },
    venom: { say: 'Blown clear', push: 1.8, look: ['venom', 'wind'] },
    earth: nothing('Does not move', ['earth']),
    grav: nothing('Does not move', ['grav']),
  },
  sun: {
    shade: { say: 'Shrinks back', with: { burn: 10 }, push: 2.2, look: ['shade', 'sun'] },
    ghost: { say: 'Seen in daylight', with: { burn: 11 }, stun: 0.4, pose: 'bear', look: ['ghost', 'sun'] },
    crow: { say: 'Sent to roost', push: 1.8, look: ['crow', 'sun'] },
    ice: { say: 'Thawing', with: { burn: 9 }, tire: 8, look: ['ice', 'sun'] },
    glass: { say: 'Shines it back', none: true, back: 22, look: ['glass', 'sun'] },
  },
  shade: {
    sun: nothing('No shadow at noon', ['sun']),
    star: { say: 'Lights out', with: { time: 4 }, tire: 10, look: ['shade', 'star'] },
    ghost: { say: 'Feels at home', none: true, heal: 12, look: ['ghost', 'shade'] },
  },
  blood: {
    metal: nothing('Nobody inside', ['metal']),
    bone: nothing('Nothing left to bleed', ['bone']),
    ghost: nothing('Long since bled', ['ghost']),
    crow: nothing('Only straw', ['crow']),
    beast: { say: 'Smells blood', tire: -14, look: ['blood'] },
  },
  venom: {
    metal: nothing('Nobody inside', ['metal']),
    bone: nothing('Already dead', ['bone']),
    ghost: nothing('Already dead', ['ghost']),
    earth: nothing('Drinks it up', ['earth']),
    blood: { say: 'In the blood', with: { burn: 11, time: 5 }, look: ['venom', 'blood'] },
    beast: { say: 'Licked the wound', with: { burn: 8.5, time: 6 }, look: ['venom'] },
  },
  metal: {
    ghost: nothing('Straight through', ['ghost']),
    volt: { say: 'Lightning rod', none: true, tire: -12, back: 10, look: ['volt'] },
    silk: { say: 'Threads cut', with: { guard: 30 }, tire: 8, look: ['silk'] },
  },
  earth: {
    ghost: nothing('Straight through', ['ghost']),
    glass: { say: 'Cracked', with: { guard: 36, burn: 7, time: 2.4 }, look: ['glass'] },
    volt: { say: 'Earthed', tire: 16, look: ['volt', 'earth'] },
    wind: { say: 'Weighed down', with: { slow: 0.68, time: 2.6 }, look: ['earth'] },
  },
  grav: {
    wind: {
      say: 'Brought down',
      with: { slow: 0.6, time: 2.4 },
      stun: 0.35,
      pose: 'kneel',
      look: ['grav', 'wind'],
    },
    crow: { say: 'Grounded', with: { slow: 0.62, time: 2.6 }, look: ['grav', 'crow'] },
    ghost: nothing('Weighs nothing', ['ghost']),
    star: { say: 'Falling star', stun: 0.4, pose: 'kneel', look: ['star', 'grav'] },
  },
  ink: {
    tide: nothing('Washes off', ['ink', 'tide']),
    glass: { say: 'Painted over', with: { haze: 0.24, time: 4 }, look: ['ink', 'glass'] },
    ghost: { say: 'Outlined', with: { guard: 18 }, look: ['ink', 'ghost'] },
  },
  ghost: {
    beast: { say: 'Hackles up', push: 1.4, look: ['ghost'] },
    bone: { say: 'An old friend', none: true, heal: 12, look: ['ghost', 'bone'] },
    metal: { say: 'Somebody home', with: { slow: 0.7, time: 3 }, look: ['ghost', 'metal'] },
  },
  death: {
    bone: nothing('Already on the list', ['bone']),
    ghost: { say: 'Overdue', with: { burn: 13 }, look: ['ghost', 'death'] },
    silk: { say: 'Snip', with: { guard: 24 }, tire: 10, look: ['silk'] },
    time: { say: 'Out of time', with: { burn: 11 }, tire: 8, look: ['time', 'death'] },
  },
  beast: {
    bone: { say: 'Gnawed', by: 'a', with: { burn: 8, guard: 26, time: 2 }, look: ['bone'] },
    ghost: nothing('Bites on air', ['ghost']),
    crow: { say: 'Mouth full of straw', by: 'a', none: true, look: ['crow'] },
    blood: { say: 'Tears it open', with: { burn: 12, guard: 0 }, look: ['blood'] },
  },
  glass: {
    sun: { say: 'Blinded by it', with: { haze: 0.2 }, stun: 0.3, pose: 'bear', look: ['sun', 'glass'] },
    ghost: nothing('No reflection', ['ghost']),
    metal: { say: 'Splinters', none: true, back: 8, look: ['glass'] },
  },
  time: {
    metal: { say: 'Centuries of rust', with: { guard: 34, time: 3 }, look: ['time', 'metal'] },
    star: { say: 'Light years late', with: { slow: 0.62, time: 3 }, look: ['time', 'star'] },
    earth: nothing('Has all the time', ['earth']),
    bone: nothing('Past caring', ['bone']),
  },
  chain: {
    ghost: nothing('Nothing to hold', ['ghost']),
    beast: { say: 'Back on the leash', with: { slow: 0.6, time: 3 }, look: ['chain'] },
    volt: { say: 'Back on the leash', with: { slow: 0.62, time: 3 }, look: ['chain', 'volt'] },
  },
  silk: {
    fire: nothing('Burns through', ['fire']),
    crow: { say: 'Birds in a net', with: { slow: 0.6, time: 3 }, look: ['silk', 'crow'] },
    ghost: nothing('Nothing to hold', ['ghost']),
    wind: { say: 'Caught in flight', with: { slow: 0.62, time: 3 }, look: ['silk', 'wind'] },
  },
  bone: {
    beast: { say: 'Good dog', none: true, heal: 10, tire: -10, look: ['bone'] },
    earth: { say: 'Dug up', with: { guard: 34 }, look: ['bone', 'earth'] },
    ghost: { say: 'Has a body again', with: { slow: 0.66, time: 3 }, look: ['bone', 'ghost'] },
  },
  star: {
    shade: { say: 'Found in the dark', with: { haze: 0.18 }, push: 1.2, look: ['star', 'shade'] },
    grav: { say: 'Pulled in', none: true, tire: -10, look: ['star', 'grav'] },
    sun: nothing('Outshone', ['sun']),
  },
  crow: {
    bone: { say: 'Picked clean', with: { burn: 11 }, look: ['bone', 'crow'] },
    glass: { say: 'Loves shiny things', with: { burn: 11, time: 4 }, look: ['crow', 'glass'] },
    star: { say: 'Stolen', by: 'a', tire: 10, look: ['star', 'crow'] },
    wind: { say: 'Blown off course', none: true, look: ['crow', 'wind'] },
  },
  rift: {
    grav: { say: 'Falls both ways', stun: 0.4, pose: 'hang', look: ['rift', 'grav'] },
    ghost: { say: 'Wrong side', stun: 0.35, pose: 'bear', look: ['rift', 'ghost'] },
    chain: { say: 'Link by link', with: { guard: 28 }, look: ['rift', 'chain'] },
  },
};

export const mixOf = (by, on) => MIX[by]?.[on] ?? null;
