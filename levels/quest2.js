// Side quest 2. See quest1.js.
export default {
  name: 'The Old Belfry',
  cols: 14,
  rows: 9,
  seed: 232,
  path: [[1, 6], [9, 6], [9, 2], [12, 2]],
  spots: [[3, 5], [5, 7], [6, 5], [8, 7], [8, 4], [10, 6], [10, 4]],
  locked: [[8, 7]],
  roof: false,
  gold: 0,
  terrain: { trees: 0.15, water: 0.03, rocks: 0.18, graves: 10 },
  ground: ['#7b8479', '#667065', '#939b8f'],
  health: 1.2,
  prize: 25,
  waves: [
    { toughness: 1.2, groups: [{ type: 'walker', count: 10, gap: 1.1 }] },
    { toughness: 1.4, groups: [{ type: 'walker', count: 18, gap: 0.6 }] },
    { toughness: 1.6, groups: [{ type: 'brute', count: 5, gap: 2.5 }, { type: 'walker', count: 10, gap: 0.8, delay: 4 }] },
    { toughness: 1.9, groups: [{ type: 'brute', count: 8, gap: 2 }, { type: 'runner', count: 12, gap: 0.7, delay: 8 }] },
  ],
};
