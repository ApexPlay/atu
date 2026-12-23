// Level 4. See level1.js for what each field means.
import farm from './level1.js';

export default {
  name: 'Black Marsh',
  cols: 20,
  rows: 12,
  seed: 4409,
  path: [[1, 9], [7, 9], [7, 5], [3, 5], [3, 2], [12, 2], [12, 8], [16, 8], [16, 5], [18, 5]],
  spots: [[5, 8], [6, 10], [5, 4], [5, 6], [2, 3], [7, 3], [10, 3], [13, 3], [13, 6], [15, 7], [17, 7], [16, 4]],
  locked: [[5, 4], [10, 3], [15, 7]],
  gold: 4,
  terrain: { trees: 0.22, water: 0.3, rocks: 0.04, graves: 6 },
  ground: ['#5f7263', '#4c6055', '#76856c'],
  health: 1.24, // multiplies zombie health, on top of the difficulty
  waves: farm.waves,
};
