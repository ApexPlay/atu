// Level 8. See level1.js for what each field means.
import farm from './level1.js';

export default {
  name: 'Ferry Landing',
  cols: 20,
  rows: 12,
  seed: 8809,
  path: [[1, 9], [5, 9], [5, 6], [10, 6], [10, 2], [15, 2], [15, 6], [18, 6]],
  spots: [[4, 8], [6, 8], [4, 6], [7, 7], [8, 5], [9, 4], [11, 4], [11, 7], [12, 3], [14, 4], [14, 1], [16, 4]],
  locked: [[4, 6], [11, 7], [14, 1]],
  gold: 4,
  terrain: { trees: 0.18, water: 0.36, rocks: 0.05, graves: 4 },
  ground: ['#a08f62', '#877850', '#b9a878'],
  health: 1.2, // multiplies zombie health, on top of the difficulty
  waves: farm.waves,
};
