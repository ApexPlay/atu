// Side quest 3. See quest1.js.
export default {
  name: 'Storm Cellar',
  cols: 14,
  rows: 9,
  seed: 343,
  path: [[1, 2], [6, 2], [6, 5], [3, 5], [3, 7], [12, 7]],
  spots: [[4, 3], [5, 4], [7, 3], [7, 5], [4, 6], [6, 6], [9, 6]],
  locked: [[7, 5]],
  roof: false,
  gold: 0,
  terrain: { trees: 0.12, water: 0.12, rocks: 0.12, graves: 4 },
  ground: ['#5d6470', '#4c525d', '#747c89'],
  health: 1.6,
  prize: 40,
  waves: [
    { toughness: 1.4, groups: [{ type: 'walker', count: 16, gap: 0.7 }] },
    { toughness: 1.7, groups: [{ type: 'runner', count: 20, gap: 0.5 }] },
    { toughness: 2, groups: [{ type: 'walker', count: 26, gap: 0.45 }, { type: 'runner', count: 10, gap: 0.6, delay: 6 }] },
    { toughness: 2.3, groups: [{ type: 'walker', count: 30, gap: 0.4 }, { type: 'runner', count: 16, gap: 0.5, delay: 6 }, { type: 'brute', count: 5, gap: 2.5, delay: 4 }] },
  ],
};
