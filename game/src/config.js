// Emberfall Isle — tuning constants. One place for every number the
// designers argue about, so balance changes never touch game logic.
export const CONFIG = {
  tile: 32,
  worldTiles: 64,
  viewW: 1280,
  viewH: 800,

  // A full day is 220 seconds: a long safe day, a short orange dusk,
  // and a night long enough to matter. Survive to the dawn of day 6.
  dayLength: 220,
  dayFraction: 0.55, // of the cycle spent in daylight
  duskFraction: 0.10,
  winDay: 6,

  player: {
    speed: 165,
    radius: 13,
    maxHealth: 100,
    maxHunger: 100,
    hungerDrainPerSec: 0.55,
    nightHungerDrainPerSec: 0.9,
    starveDps: 2.5,
    fireRegenPerSec: 3,
    gatherRange: 64,
    attackRange: 72,
    attackArc: 1.1,
    attackCooldown: 0.38,
  },

  tools: {
    hatchet: { damage: 1, gather: 1, name: 'Hatchet' },
    torch: { damage: 0, gather: 0, name: 'Torch', lightRadius: 150 },
    spear: { damage: 2, gather: 0, name: 'Spear' },
    bandage: { damage: 0, gather: 0, name: 'Bandage' },
  },

  // Node yields: how many hits a node takes, and what each hit gives.
  nodes: {
    pine: { hits: 3, yield: { wood: 2 }, name: 'Pine' },
    boulder: { hits: 4, yield: { stone: 2 }, name: 'Boulder' },
    berryBush: { hits: 2, yield: { berry: 2, fiber: 1 }, name: 'Berry bush' },
    tallGrass: { hits: 1, yield: { fiber: 2 }, name: 'Tall grass' },
  },

  recipes: {
    campfire: { wood: 5, stone: 3, name: 'Campfire' },
    torch: { wood: 2, fiber: 1, name: 'Torch' },
    spear: { wood: 3, stone: 2, name: 'Spear' },
    bandage: { fiber: 2, berry: 1, name: 'Bandage' },
  },

  fire: {
    baseRadius: 190,
    fuelMax: 100,
    burnPerSec: 0.9,
    rainBurnPerSec: 1.9,
    feedWood: 2, // wood spent per feed
    feedFuel: 35, // fuel restored per feed
  },

  wolf: {
    hp: 3,
    speed: 118,
    nightSpeed: 132,
    radius: 14,
    biteDamage: 9,
    biteCooldown: 1.1,
    senseRadius: 520,
    // Wolves will not step inside a lit circle; they pace at its rim.
    fearMargin: 26,
    spawnPerNight: 3,
  },

  weather: {
    rainChancePerDay: 0.35,
    rainLengthSec: 45,
  },
};
