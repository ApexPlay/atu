// Level 9. See level1.js for what each field means.
import farm from './level1.js';

export default {
  name: 'Cinder Fields',
  cols: 20,
  rows: 12,
  seed: 9907,
  path: [[1, 6], [3, 6], [3, 2], [7, 2], [7, 7], [11, 7], [11, 3], [15, 3], [15, 9], [18, 9]],
  spots: [[2, 3], [4, 4], [6, 4], [8, 4], [6, 6], [8, 6], [9, 8], [10, 5], [12, 5], [13, 4], [14, 6], [16, 7]],
  locked: [[2, 3], [9, 8], [13, 4]],
  gold: 4,
  terrain: { trees: 0.08, water: 0.02, rocks: 0.26, graves: 10 },
  ground: ['#6b5a4e', '#54463e', '#84705f'],
  health: 1.48, // multiplies zombie health, on top of the difficulty
  waves: farm.waves,
};
