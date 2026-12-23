// Level 5. See level1.js for what each field means.
import farm from './level1.js';

export default {
  name: 'Quarry Pass',
  cols: 20,
  rows: 12,
  seed: 5501,
  path: [[1, 3], [8, 3], [8, 8], [14, 8], [14, 5], [18, 5]],
  spots: [[3, 2], [6, 4], [6, 2], [9, 6], [7, 6], [9, 9], [12, 7], [13, 9], [15, 9], [15, 7], [13, 5], [15, 4]],
  locked: [[6, 2], [12, 7], [15, 7]],
  gold: 4,
  terrain: { trees: 0.1, water: 0.03, rocks: 0.34, graves: 3 },
  ground: ['#8d8673', '#777160', '#a39b85'],
  health: 0.95, // multiplies zombie health, on top of the difficulty
  waves: farm.waves,
};
