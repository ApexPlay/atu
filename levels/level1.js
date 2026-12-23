// Level 1. Coordinates are [column, row], counted from 0 at the top left.
// Terrain is not listed: src/mapgen.js grows it from `seed` around the path and the spots.
export default {
  name: 'Harrow Farm',
  cols: 20,
  rows: 12,
  seed: 1031,

  // The zombies walk this line from the crypt (first point) to the farmhouse (last point).
  path: [[1, 2], [6, 2], [6, 8], [11, 8], [11, 3], [16, 3], [16, 9], [18, 9]],

  // The only places a tower can stand.
  spots: [
    [4, 4], [7, 4], [5, 7], [8, 6], [9, 9], [10, 5],
    [12, 6], [13, 2], [13, 4], [15, 5], [17, 6], [14, 8],
  ],

  // A quarter of the spots start each game locked, and so does one of the two roof spaces.
  // The player can buy them open with gold.
  locked: [[9, 9], [10, 5], [13, 4]],

  // How many gold patches to scatter for gold mines. The seed decides where.
  gold: 4,

  // How much of the free land becomes terrain, 0 to 1.
  terrain: { trees: 0.38, water: 0.07, rocks: 0.07, graves: 7 },

  // A wave is a list of groups. `gap` is seconds between zombies, `delay` is when the group begins.
  // Each difficulty plays the first so many waves (see DIFFICULTIES in src/config.js), so every
  // game must end on a boss: waves 6, 11, 16 and 21.
  // `toughness` multiplies the health of everything in the wave.
  waves: [
    { toughness: 1, groups: [{ type: 'walker', count: 8, gap: 1.5 }] },
    { toughness: 1.2, groups: [{ type: 'walker', count: 12, gap: 1.1 }, { type: 'runner', count: 4, gap: 1.2, delay: 8 }] },
    { toughness: 1.5, groups: [{ type: 'runner', count: 14, gap: 0.7 }, { type: 'walker', count: 10, gap: 1, delay: 5 }] },
    { toughness: 1.8, groups: [{ type: 'walker', count: 16, gap: 0.8 }, { type: 'brute', count: 4, gap: 4, delay: 4 }] },
    { toughness: 2.1, groups: [{ type: 'brute', count: 7, gap: 3 }, { type: 'runner', count: 18, gap: 0.6, delay: 6 }, { type: 'walker', count: 14, gap: 0.8, delay: 10 }] },
    { boss: true, toughness: 1.7, groups: [{ type: 'walker', count: 10, gap: 1 }, { type: 'boss', count: 1, gap: 1, delay: 6 }, { type: 'brute', count: 4, gap: 5, delay: 16 }] },
    { toughness: 2.2, groups: [{ type: 'walker', count: 24, gap: 0.7 }, { type: 'runner', count: 12, gap: 0.6, delay: 8 }] },
    { toughness: 2.8, groups: [{ type: 'walker', count: 12, gap: 0.9 }, { type: 'brute', count: 10, gap: 2.4, delay: 3 }] },
    { toughness: 3.4, groups: [{ type: 'runner', count: 30, gap: 0.45 }, { type: 'walker', count: 14, gap: 0.8, delay: 6 }] },
    { toughness: 4, groups: [{ type: 'walker', count: 26, gap: 0.6 }, { type: 'runner', count: 16, gap: 0.5, delay: 10 }, { type: 'brute', count: 8, gap: 2.4, delay: 5 }] },
    { boss: true, toughness: 4.6, groups: [{ type: 'walker', count: 18, gap: 0.8 }, { type: 'boss', count: 1, gap: 1, delay: 6 }, { type: 'brute', count: 6, gap: 4, delay: 14 }] },
    { toughness: 4.8, groups: [{ type: 'runner', count: 36, gap: 0.4 }, { type: 'walker', count: 20, gap: 0.7, delay: 4 }] },
    { toughness: 4.9, groups: [{ type: 'walker', count: 20, gap: 0.7 }, { type: 'brute', count: 16, gap: 1.8, delay: 4 }] },
    { toughness: 5, groups: [{ type: 'walker', count: 40, gap: 0.45 }, { type: 'runner', count: 20, gap: 0.5, delay: 10 }] },
    { toughness: 5.1, groups: [{ type: 'runner', count: 28, gap: 0.45, delay: 14 }, { type: 'brute', count: 14, gap: 1.8 }, { type: 'walker', count: 24, gap: 0.6, delay: 8 }] },
    { boss: true, toughness: 5.3, groups: [{ type: 'walker', count: 20, gap: 0.7 }, { type: 'boss', count: 1, gap: 1, delay: 6 }, { type: 'runner', count: 16, gap: 0.6, delay: 20 }, { type: 'brute', count: 8, gap: 3.5, delay: 14 }] },
    { toughness: 5.4, groups: [{ type: 'runner', count: 46, gap: 0.35 }, { type: 'walker', count: 24, gap: 0.6, delay: 6 }] },
    { toughness: 5.5, groups: [{ type: 'brute', count: 24, gap: 1.4 }, { type: 'walker', count: 20, gap: 0.7, delay: 8 }] },
    { toughness: 5.6, groups: [{ type: 'walker', count: 50, gap: 0.4 }, { type: 'runner', count: 26, gap: 0.45, delay: 8 }, { type: 'brute', count: 8, gap: 2.4, delay: 6 }] },
    { toughness: 5.7, groups: [{ type: 'runner', count: 36, gap: 0.4, delay: 16 }, { type: 'brute', count: 22, gap: 1.4 }, { type: 'walker', count: 30, gap: 0.5, delay: 10 }] },
    { boss: true, toughness: 5.8, groups: [{ type: 'walker', count: 24, gap: 0.6 }, { type: 'boss', count: 1, gap: 1, delay: 6 }, { type: 'runner', count: 24, gap: 0.5, delay: 22 }, { type: 'brute', count: 12, gap: 2.6, delay: 14 }] },
  ],
};
