// Level 3. See level1.js for what each field means.
import farm from './level1.js';

export default {
  name: 'Pumpkin Orchard',
  cols: 20,
  rows: 12,
  seed: 3301,
  path: [[1, 5], [5, 5], [5, 2], [13, 2], [13, 6], [8, 6], [8, 9], [18, 9]],
  spots: [[3, 4], [6, 4], [6, 1], [11, 3], [12, 1], [12, 5], [12, 7], [10, 7], [7, 8], [11, 10], [14, 8], [16, 8]],
  locked: [[6, 1], [12, 7], [11, 10]],
  gold: 4,
  terrain: { trees: 0.55, water: 0.03, rocks: 0.03, graves: 3 },
  ground: ['#94804a', '#7d6c3c', '#ae9655'],
  health: 1.2, // multiplies zombie health, on top of the difficulty
  waves: farm.waves,
};
