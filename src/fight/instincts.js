// What fighters feel about each other before anything has been learned. Plain data: who, against whom, which plan
// it pulls them towards (or, below zero, away from), and what stands under their health bar while they follow it.

export const INSTINCTS = {
  crow: {
    fire: { zone: 0.6, press: -0.4, say: 'Afraid of fire' },
    sun: { bait: 0.3, say: 'Minding the light' },
    beast: { zone: 0.3, say: 'Not a toy' },
  },
  beast: {
    blood: { press: 0.5, corner: 0.3, say: 'Following the blood' },
    bone: { press: 0.5, say: 'Wants the bone' },
    fire: { bait: 0.4, press: -0.3, say: 'Wary of the fire' },
    crow: { press: 0.4, say: 'Chasing birds' },
    ghost: { bait: 0.4, say: 'Growling at nothing' },
  },
  shade: {
    sun: { zone: 0.4, bait: 0.4, press: -0.4, say: 'Staying out of the light' },
    star: { press: 0.4, say: 'Putting out lights' },
  },
  ink: {
    tide: { zone: 0.6, press: -0.4, say: 'Keeping dry' },
    fire: { zone: 0.6, press: -0.4, say: 'Keeping off the sparks' },
  },
  silk: {
    fire: { zone: 0.4, bait: 0.4, say: 'Keeping off the sparks' },
    ghost: { bait: 0.3, say: 'Nothing to catch' },
  },
  fire: {
    tide: { zone: 0.4, bait: 0.3, say: 'Keeping dry' },
    ice: { press: 0.6, say: 'Melting it down' },
    silk: { press: 0.6, say: 'Smells something dry' },
    ink: { press: 0.6, say: 'Smells something dry' },
    crow: { press: 0.6, say: 'Smells something dry' },
  },
  ice: {
    fire: { zone: 0.4, bait: 0.3, say: 'Keeping cool' },
    tide: { press: 0.4, say: 'Waiting for the wave' },
  },
  tide: { ice: { zone: 0.4, say: 'Not that close' }, fire: { press: 0.5, say: 'Putting it out' } },
  volt: {
    metal: { press: 0.5, say: 'Loves armour' },
    earth: { zone: 0.4, say: 'Nothing gets through' },
    chain: { bait: 0.4, say: 'Not on a lead again' },
  },
  metal: { volt: { bait: 0.4, press: -0.2, say: 'Standing very still' } },
  sun: {
    shade: { corner: 0.5, press: 0.3, say: 'Leaving no shade' },
    glass: { bait: 0.4, say: 'Minding the mirror' },
  },
  star: { shade: { zone: 0.5, say: 'Staying lit' }, grav: { zone: 0.4, say: 'Keeping out of orbit' } },
  venom: {
    metal: { bait: 0.5, say: 'Looking for a gap' },
    bone: { zone: 0.4, say: 'Nothing to bite' },
    earth: { zone: 0.4, say: 'Nothing to bite' },
    wind: { bait: 0.3, say: 'Minding the wind' },
  },
  blood: { bone: { bait: 0.4, say: 'Nothing to take' }, metal: { bait: 0.4, say: 'Nothing to take' } },
  earth: { venom: { press: 0.5, say: 'Cannot be poisoned' }, tide: { corner: 0.3, say: 'Damming it up' } },
  bone: { beast: { zone: 0.6, say: 'Bad dog' }, death: { bait: 0.3, say: 'Not going back' } },
  ghost: { sun: { zone: 0.5, say: 'Not in daylight' }, metal: { press: 0.4, say: 'Room in there' } },
  death: { ghost: { press: 0.5, say: 'You are late' }, time: { press: 0.4, say: 'Time is up' } },
  time: { death: { zone: 0.5, say: 'Playing for time' } },
  glass: { earth: { zone: 0.6, say: 'Fragile' }, metal: { zone: 0.4, say: 'Fragile' } },
  wind: { grav: { zone: 0.5, say: 'Staying in the air' }, chain: { zone: 0.4, say: 'Never tied down' } },
  chain: {
    beast: { corner: 0.5, say: 'Has a collar ready' },
    wind: { corner: 0.5, say: 'Wants it tied down' },
  },
  grav: { wind: { corner: 0.4, say: 'Down you come' } },
  rift: { chain: { bait: 0.3, say: 'No doors locked' } },
};

export const instinctOf = (who, foe) => INSTINCTS[who]?.[foe] ?? null;
