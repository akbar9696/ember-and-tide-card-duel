// Ember & Tide — the card pool.
// Four elements chase each other in a ring: Ember burns Grove, Grove roots
// Storm, Storm splits Tide, Tide quenches Ember. Attacking a creature your
// element beats deals +1 damage, so the ring is a real combat decision and
// not just paint. Every card is original: name, numbers, ability, flavour.

export const ELEMENTS = {
  ember: { label: 'Ember', colour: '#e4572e', deep: '#8f2d12', beats: 'grove', glyph: 'flame' },
  grove: { label: 'Grove', colour: '#4c956c', deep: '#265c3d', beats: 'storm', glyph: 'leaf' },
  storm: { label: 'Storm', colour: '#8a63c9', deep: '#4b2e7d', beats: 'tide', glyph: 'bolt' },
  tide: { label: 'Tide', colour: '#2e86ab', deep: '#174d66', beats: 'ember', glyph: 'wave' },
};

export const ABILITY_TEXT = {
  guard: 'Guard — enemies must\nattack this first.',
  swift: 'Swift — attacks the\nturn it arrives.',
  spark2: 'Arrival: 2 damage —\nweakest foe or hero.',
  spark3: 'Arrival: 3 damage —\nweakest foe or hero.',
  mend3: 'Arrival: restore 3 life\nto your hero.',
  mend5: 'Arrival: restore 5 life\nto your hero.',
  draw1: 'Arrival: draw a card.',
  surge1: 'Arrival: gain 1 lantern\nthis turn.',
  none: 'A steady lantern-fleet regular.',
};

// body: the silhouette family the renderer draws (beast, bird, fish,
// serpent, insect, shell). hue shifts the totem paint inside its element.
export const CARDS = [
  // ---- Ember: fast, fragile, sparks ----
  { id: 'cinder-koi', name: 'Cinder Koi', element: 'ember', cost: 1, attack: 2, health: 1, ability: 'swift', body: 'fish', flavour: 'It swims upstream through ash.' },
  { id: 'torch-moth', name: 'Torch Moth', element: 'ember', cost: 2, attack: 2, health: 2, ability: 'spark2', body: 'insect', flavour: 'Every lantern is a rumour to it.' },
  { id: 'kiln-crab', name: 'Kiln Crab', element: 'ember', cost: 3, attack: 2, health: 5, ability: 'guard', body: 'shell', flavour: 'Baked hard. Still grumpy.' },
  { id: 'ashwing-gull', name: 'Ashwing Gull', element: 'ember', cost: 3, attack: 4, health: 2, ability: 'swift', body: 'bird', flavour: 'It steals chips and occasionally ships.' },
  { id: 'magma-eel', name: 'Magma Eel', element: 'ember', cost: 5, attack: 5, health: 4, ability: 'spark3', body: 'serpent', flavour: 'The harbour glows where it passes.' },
  { id: 'forge-turtle', name: 'Forge Turtle', element: 'ember', cost: 7, attack: 6, health: 9, ability: 'guard', body: 'shell', flavour: 'A slow furnace with opinions.' },

  // ---- Tide: mending, drawing, patient walls ----
  { id: 'pearl-otter', name: 'Pearl Otter', element: 'tide', cost: 1, attack: 1, health: 3, ability: 'mend3', body: 'beast', flavour: 'It pays its debts in shiny things.' },
  { id: 'mist-heron', name: 'Mist Heron', element: 'tide', cost: 2, attack: 3, health: 2, ability: 'draw1', body: 'bird', flavour: 'It fishes for secrets at dawn.' },
  { id: 'harbour-seal', name: 'Harbour Seal', element: 'tide', cost: 3, attack: 2, health: 6, ability: 'guard', body: 'beast', flavour: 'Officially: dock security.' },
  { id: 'current-fox', name: 'Current Fox', element: 'tide', cost: 4, attack: 4, health: 4, ability: 'swift', body: 'beast', flavour: 'Never where the net lands.' },
  { id: 'moon-jelly', name: 'Moon Jelly', element: 'tide', cost: 5, attack: 3, health: 7, ability: 'mend5', body: 'insect', flavour: 'A soft moon that stings politely.' },
  { id: 'abyss-whale', name: 'Lantern Whale', element: 'tide', cost: 8, attack: 8, health: 10, ability: 'draw1', body: 'fish', flavour: 'Ships navigate by its dreams.' },

  // ---- Grove: big bodies, roots, surge ----
  { id: 'acorn-imp', name: 'Acorn Imp', element: 'grove', cost: 1, attack: 2, health: 2, ability: 'surge1', body: 'insect', flavour: 'Small. Loud. Planted everywhere.' },
  { id: 'lantern-frog', name: 'Lantern Frog', element: 'grove', cost: 2, attack: 2, health: 3, ability: 'draw1', body: 'beast', flavour: 'Its croak lights the marsh path.' },
  { id: 'briar-badger', name: 'Briar Badger', element: 'grove', cost: 3, attack: 3, health: 4, ability: 'guard', body: 'beast', flavour: 'The hedge fights back now.' },
  { id: 'petal-crane', name: 'Petal Crane', element: 'grove', cost: 4, attack: 5, health: 3, ability: 'swift', body: 'bird', flavour: 'Spring, arriving at speed.' },
  { id: 'moss-stag', name: 'Moss Stag', element: 'grove', cost: 6, attack: 6, health: 7, ability: 'mend3', body: 'beast', flavour: 'Old as the dock pilings. Older.' },
  { id: 'root-serpent', name: 'Root Serpent', element: 'grove', cost: 7, attack: 7, health: 8, ability: 'guard', body: 'serpent', flavour: 'The forest has a keel.' },

  // ---- Storm: burst, speed, glass cannons ----
  { id: 'zephyr-hare', name: 'Zephyr Hare', element: 'storm', cost: 1, attack: 3, health: 1, ability: 'swift', body: 'beast', flavour: 'Gone before the thunder files paperwork.' },
  { id: 'static-ray', name: 'Static Ray', element: 'storm', cost: 2, attack: 3, health: 3, ability: 'spark2', body: 'fish', flavour: 'It hums in a key ships avoid.' },
  { id: 'gale-falcon', name: 'Gale Falcon', element: 'storm', cost: 3, attack: 4, health: 3, ability: 'swift', body: 'bird', flavour: 'The wind owes it money.' },
  { id: 'thunder-cat', name: 'Thunder Cat', element: 'storm', cost: 4, attack: 5, health: 4, ability: 'spark2', body: 'beast', flavour: 'Purrs at 40 decibels. Then louder.' },
  { id: 'cloud-serpent', name: 'Cloud Serpent', element: 'storm', cost: 6, attack: 7, health: 5, ability: 'swift', body: 'serpent', flavour: 'Rain follows it like a debt.' },
  { id: 'tempest-owl', name: 'Tempest Owl', element: 'storm', cost: 8, attack: 9, health: 8, ability: 'spark3', body: 'bird', flavour: 'It has seen your hand. All of it.' },
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((card) => [card.id, card]));

// A 30-card deck: the full 24-card pool plus a second copy of the six
// cheap openers, so early turns always have a play and late turns still
// find the big finishers.
export function deckList() {
  const openers = CARDS.filter((card) => card.cost <= 2).slice(0, 6).map((card) => card.id);
  return [...CARDS.map((card) => card.id), ...openers];
}

export function elementBeats(attackerElement, defenderElement) {
  return ELEMENTS[attackerElement]?.beats === defenderElement;
}
