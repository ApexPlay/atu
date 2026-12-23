// Level 6. See level1.js for what each field means.
import farm from './level1.js';

export default {
  name: "Gravedigger's Hollow",
  cols: 20,
  rows: 12,
  seed: 6607,
  path: [[1, 6], [4, 6], [4, 2], [8, 2], [8, 10], [12, 10], [12, 4], [16, 4], [16, 7], [18, 7]],
  spots: [[3, 5], [5, 4], [7, 3], [9, 3], [9, 8], [7, 9], [11, 9], [13, 6], [11, 5], [15, 5], [17, 5], [15, 7]],
  locked: [[7, 3], [11, 9], [15, 5]],
  gold: 4,
  terrain: { trees: 0.25, water: 0.04, rocks: 0.08, graves: 34 },
  ground: ['#67685a', '#54564a', '#7e7c68'],
  health: 1.27, // multiplies zombie health, on top of the difficulty
  waves: farm.waves,
};
