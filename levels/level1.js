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

  // How much of the free land becomes terrain, 0 to 1.
  terrain: { trees: 0.38, water: 0.07, rocks: 0.07, graves: 7 },

  // A wave is a list of groups. `gap` is seconds between zombies, `delay` is when the group begins.
  // `toughness` multiplies the health of everything in the wave.
  waves: [
    { toughness: 1, groups: [{ type: 'walker', count: 8, gap: 1.5 }] },
    { toughness: 1.2, groups: [{ type: 'walker', count: 12, gap: 1.1 }, { type: 'runner', count: 4, gap: 1.2, delay: 8 }] },
    { toughness: 1.5, groups: [{ type: 'runner', count: 14, gap: 0.7 }, { type: 'walker', count: 10, gap: 1, delay: 5 }] },
    { toughness: 1.8, groups: [{ type: 'walker', count: 16, gap: 0.8 }, { type: 'brute', count: 4, gap: 4, delay: 4 }] },
    { toughness: 2.1, groups: [{ type: 'brute', count: 7, gap: 3 }, { type: 'runner', count: 18, gap: 0.6, delay: 6 }, { type: 'walker', count: 14, gap: 0.8, delay: 10 }] },
    { boss: true, toughness: 2.2, groups: [{ type: 'walker', count: 10, gap: 1 }, { type: 'boss', count: 1, gap: 1, delay: 6 }, { type: 'brute', count: 4, gap: 5, delay: 16 }] },
  ],
};
