// Level 2. See level1.js for what each field means.
import farm from './level1.js';

export default {
  name: 'Mill Creek',
  cols: 20,
  rows: 12,
  seed: 2207,
  path: [[1, 8], [4, 8], [4, 3], [9, 3], [9, 9], [14, 9], [14, 4], [18, 4]],
  spots: [[3, 7], [5, 5], [3, 4], [7, 4], [8, 2], [10, 7], [8, 8], [12, 8], [15, 6], [13, 6], [13, 4], [15, 3]],
  locked: [[3, 4], [8, 8], [13, 6]],
  gold: 4,
  terrain: { trees: 0.3, water: 0.16, rocks: 0.05, graves: 4 },
  ground: ['#728a5c', '#5d7750', '#8da26a'],
  health: 1.06, // multiplies zombie health, on top of the difficulty
  waves: farm.waves,
};
