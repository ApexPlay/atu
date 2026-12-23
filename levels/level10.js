// Level 10, the last on the main trail. See level1.js for what each field means.
import farm from './level1.js';

export default {
  name: 'The First Crypt',
  cols: 20,
  rows: 12,
  seed: 10103,
  path: [[1, 10], [6, 10], [6, 6], [2, 6], [2, 2], [10, 2], [10, 7], [14, 7], [14, 3], [18, 3]],
  spots: [[4, 9], [5, 8], [7, 8], [4, 5], [3, 4], [5, 3], [8, 3], [9, 5], [11, 5], [12, 6], [13, 5], [15, 5]],
  locked: [[5, 8], [5, 3], [12, 6]],
  gold: 4,
  terrain: { trees: 0.14, water: 0.05, rocks: 0.12, graves: 40 },
  ground: ['#565264', '#454152', '#6d687c'],
  health: 1.5, // multiplies zombie health, on top of the difficulty
  waves: farm.waves,
};
