// Side quest 1: a small map with four waves and lent towers. See level1.js for what each field
// means. `prize` is the crystals paid for the first win, in place of the difficulty's `winCrystals`.
export default {
  name: 'Crow Country',
  cols: 14,
  rows: 9,
  seed: 121,
  path: [[1, 2], [5, 2], [5, 6], [12, 6]],
  spots: [[3, 3], [6, 3], [4, 5], [6, 5], [8, 5], [7, 7], [9, 7]],
  locked: [[9, 7]],
  roof: false, // no drone pads
  gold: 0,
  terrain: { trees: 0.3, water: 0.03, rocks: 0.03, graves: 3 },
  ground: ['#a08c48', '#87753a', '#bba65e'],
  health: 1,
  prize: 15,
  waves: [
    { toughness: 1, groups: [{ type: 'walker', count: 8, gap: 1.5 }] },
    { toughness: 1.2, groups: [{ type: 'runner', count: 10, gap: 1 }] },
    { toughness: 1.4, groups: [{ type: 'walker', count: 12, gap: 1 }, { type: 'runner', count: 6, gap: 1, delay: 6 }] },
    { toughness: 1.6, groups: [{ type: 'runner', count: 16, gap: 0.8 }, { type: 'brute', count: 3, gap: 4, delay: 3 }] },
  ],
};
