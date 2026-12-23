// All tunable numbers live here. Distances are in map units: one tile is TILE units.
export const TILE = 48;

export const START_GOLD = 160;
export const SELL_RATE = 0.7;
// Price in gold of opening a locked slot, for one game. The difficulty's `cost` applies to it too.
export const SLOT_COST = { ground: 75, roof: 200 };
// The towers taken into a game. Four slots are open and the fifth is bought once, for crystals.
export const TOWER_SLOTS = { open: 4, price: 60 };
export const DEFAULT_LOADOUT = ['gunner', 'mortar', 'tar', 'drone'];
export const BREAK_SECONDS = 20; // pause between waves before the next starts by itself
export const EARLY_GOLD_PER_SECOND = 1; // reward for sending the next wave early

// Medium is the middle: Easy sits as far below it as Nightmare sits above.
// `waves` is how many of the level's waves are played. `cost` multiplies the price of placing a tower (upgrades keep their price), `health` multiplies
// zombie health, `speed` multiplies how fast zombies walk, and `extra` is the percentage of additional zombies in each wave, rounded down.
// `crystals` is earned for each wave beaten, and `winCrystals` once more for beating the last one.
export const DIFFICULTIES = {
  easy: { name: 'Easy', waves: 6, lives: 30, cost: 0.7, health: 0.75, speed: 0.9, extra: -20, crystals: 1, winCrystals: 5 },
  medium: { name: 'Medium', waves: 11, lives: 15, cost: 1, health: 1, speed: 1, extra: 0, crystals: 2, winCrystals: 15 },
  hard: { name: 'Hard', waves: 16, lives: 10, cost: 1.1, health: 1.08, speed: 1.04, extra: 10, crystals: 3, winCrystals: 35 },
  hardcore: { name: 'Hardcore', waves: 19, lives: 5, cost: 1.2, health: 1.16, speed: 1.07, extra: 15, crystals: 4, winCrystals: 55 },
  // `strict` means upgrades cannot add lives.
  nightmare: { name: 'Nightmare', waves: 21, lives: 1, strict: true, cost: 1.3, health: 1.2, speed: 1.1, extra: 20, crystals: 5, winCrystals: 80 },
};

// `site` is where a tower fits: 'ground' (the paved spots), 'roof' or 'gold' (the gold patches).
// A tower with a `price` must first be bought on the Towers tab, for that many crystals.
// Each tower has three levels. `cost` on level 1 is the build price, then the upgrade price.
export const TOWERS = {
  gunner: {
    name: 'Gunner',
    blurb: 'Fast shots at one zombie',
    site: 'ground',
    levels: [
      { cost: 60, range: 125, damage: 9, rate: 2.2 },
      { cost: 55, range: 140, damage: 15, rate: 2.6 },
      { cost: 100, range: 160, damage: 24, rate: 3.2 },
    ],
  },
  mortar: {
    name: 'Mortar',
    blurb: 'Slow shells that hit a crowd',
    site: 'ground',
    levels: [
      { cost: 100, range: 165, damage: 32, rate: 0.55, splash: 46 },
      { cost: 90, range: 180, damage: 54, rate: 0.6, splash: 52 },
      { cost: 150, range: 200, damage: 90, rate: 0.7, splash: 60 },
    ],
  },
  tar: {
    name: 'Tar thrower',
    blurb: 'Sticky tar that slows them down',
    site: 'ground',
    levels: [
      { cost: 75, range: 110, damage: 4, rate: 0.9, splash: 34, slow: 0.6, slowTime: 1.8 },
      { cost: 60, range: 125, damage: 8, rate: 1.0, splash: 42, slow: 0.5, slowTime: 2.1 },
      { cost: 95, range: 140, damage: 14, rate: 1.2, splash: 50, slow: 0.4, slowTime: 2.4 },
    ],
  },
  // Sits on the farmhouse roof, which has room for two. Its drone flies anywhere on the map at
  // `fly` units a second, stays with one zombie until it drops, and shoots from within `range`.
  drone: {
    name: 'Drone pad',
    blurb: 'Hunts zombies anywhere',
    site: 'roof',
    levels: [
      { cost: 300, range: 85, damage: 12, rate: 3, fly: 130 },
      { cost: 220, range: 95, damage: 21, rate: 3.3, fly: 150 },
      { cost: 320, range: 105, damage: 34, rate: 3.6, fly: 170 },
    ],
  },
  sniper: {
    name: 'Sniper nest',
    blurb: 'Huge range, huge hits, slow',
    site: 'ground',
    price: 40,
    levels: [
      { cost: 120, range: 260, damage: 60, rate: 0.45 },
      { cost: 110, range: 290, damage: 110, rate: 0.5 },
      { cost: 180, range: 330, damage: 190, rate: 0.55 },
    ],
  },
  // Burns every zombie in a cone `arc` radians to either side of its aim.
  flame: {
    name: 'Flamethrower',
    blurb: 'Burns everything close by',
    site: 'ground',
    price: 60,
    levels: [
      { cost: 90, range: 105, damage: 6, rate: 5, arc: 0.6 },
      { cost: 80, range: 115, damage: 10, rate: 5, arc: 0.65 },
      { cost: 140, range: 128, damage: 16, rate: 5.5, arc: 0.7 },
    ],
  },
  // Lightning that jumps from zombie to zombie, `chain` of them in all.
  tesla: {
    name: 'Tesla coil',
    blurb: 'Lightning jumps between zombies',
    site: 'ground',
    price: 90,
    levels: [
      { cost: 130, range: 120, damage: 36, rate: 1.1, chain: 3 },
      { cost: 120, range: 130, damage: 58, rate: 1.2, chain: 4 },
      { cost: 190, range: 145, damage: 95, rate: 1.3, chain: 5 },
    ],
  },
  // Sends a crow after zombies within `leash` of the roost. It pecks from within `range`.
  crow: {
    name: 'Crow roost',
    blurb: 'A crow chases nearby zombies',
    site: 'ground',
    price: 50,
    levels: [
      { cost: 85, leash: 140, range: 40, damage: 13, rate: 3, fly: 170 },
      { cost: 80, leash: 160, range: 40, damage: 22, rate: 3.3, fly: 190 },
      { cost: 140, leash: 180, range: 40, damage: 36, rate: 3.6, fly: 210 },
    ],
  },
  // The bolt goes through every zombie in a straight line, as far as `range`.
  ballista: {
    name: 'Ballista',
    blurb: 'Bolts pierce a whole line',
    site: 'ground',
    price: 70,
    levels: [
      { cost: 110, range: 170, damage: 36, rate: 0.75, pierce: true },
      { cost: 100, range: 185, damage: 62, rate: 0.8, pierce: true },
      { cost: 170, range: 200, damage: 100, rate: 0.9, pierce: true },
    ],
  },
  // Each toll hurts every zombie in range and stops it for `stun` seconds (a boss only half stops).
  bell: {
    name: 'Bell tower',
    blurb: 'Tolls stun everything nearby',
    site: 'ground',
    price: 80,
    levels: [
      { cost: 120, range: 100, damage: 28, rate: 0.75, stun: 0.35 },
      { cost: 110, range: 112, damage: 48, rate: 0.8, stun: 0.45 },
      { cost: 180, range: 126, damage: 80, rate: 0.85, stun: 0.55 },
    ],
  },
  // Takes up a paved spot. Pays `pay` gold once, when a wave is cleared.
  farm: {
    name: 'Pumpkin farm',
    blurb: 'A big harvest after each wave',
    site: 'ground',
    price: 45,
    levels: [
      { cost: 110, pay: 40, harvest: true },
      { cost: 100, pay: 70, harvest: true },
      { cost: 160, pay: 110, harvest: true },
    ],
  },
  // Does not shoot. Pays `pay` gold twice per wave: when half its zombies are out, and when it is cleared.
  mine: {
    name: 'Gold mine',
    blurb: 'Pays gold twice per wave',
    site: 'gold',
    levels: [
      { cost: 100, pay: 15 },
      { cost: 90, pay: 27 },
      { cost: 140, pay: 42 },
    ],
  },
};

// `lives` is what a zombie costs you if it reaches the farmhouse.
export const ENEMIES = {
  walker: { name: 'Walker', hp: 42, speed: 44, bounty: 7, lives: 1, radius: 11 },
  runner: { name: 'Runner', hp: 30, speed: 84, bounty: 7, lives: 1, radius: 10 },
  brute: { name: 'Brute', hp: 210, speed: 31, bounty: 22, lives: 3, radius: 16 },
  boss: {
    name: 'The Gravedigger', hp: 3000, speed: 24, bounty: 200, lives: Infinity, // he takes every life you have
    radius: 25,
    slowResist: 0.5, // slows are half as strong on the boss
    summon: { type: 'walker', count: 3, every: 7 },
  },
};
