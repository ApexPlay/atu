// Level 7. See level1.js for what each field means.
import farm from './level1.js';

export default {
  name: 'Chapel Ruins',
  cols: 20,
  rows: 12,
  seed: 7703,
  path: [[1, 2], [5, 2], [5, 9], [9, 9], [9, 5], [13, 5], [13, 9], [18, 9]],
  spots: [[4, 4], [6, 4], [4, 7], [6, 7], [8, 7], [10, 7], [10, 4], [12, 6], [12, 4], [14, 7], [16, 8], [7, 10]],
  locked: [[4, 7], [10, 4], [16, 8]],
  gold: 4,
  terrain: { trees: 0.2, water: 0.03, rocks: 0.2, graves: 18 },
  ground: ['#7a8078', '#656b64', '#92978d'],
  health: 1.22, // multiplies zombie health, on top of the difficulty
  waves: farm.waves,
};
