// The level map: which nodes there are, how they connect, and what a win is worth.
import farm from '../levels/level1.js';
import creek from '../levels/level2.js';
import orchard from '../levels/level3.js';
import marsh from '../levels/level4.js';
import quarry from '../levels/level5.js';
import hollow from '../levels/level6.js';
import { DIFFICULTIES } from './config.js';

// A challenge replays a map under extra rules (see `rules` in src/game.js).
const challenge = (level, name, rules, changes) => ({ ...level, ...changes, name, rules });

// `from` is the node that must be won to open this one. `at` is [along the trail, across it] in
// percent: the trail runs left to right on wide screens and top to bottom on tall ones.
export const NODES = [
  { id: 'farm', level: farm, at: [7, 56], text: 'The dead have found the farm.' },
  { id: 'creek', level: creek, from: 'farm', at: [24, 44], text: 'A long path past the mill ponds.' },
  { id: 'orchard', level: orchard, from: 'creek', at: [41, 58], text: 'Crooked rows and a winding road.' },
  { id: 'marsh', level: marsh, from: 'orchard', at: [58, 42], text: 'Black water on every side.' },
  { id: 'quarry', level: quarry, from: 'marsh', at: [75, 58], text: 'A short, straight road. There is little time.' },
  { id: 'hollow', level: hollow, from: 'quarry', at: [92, 44], text: 'Where the Gravedigger sleeps.' },
  {
    id: 'guns', from: 'creek', at: [24, 13], challenge: 'Only gunners can be built.',
    level: challenge(creek, 'Powder and Lead', { only: ['gunner'] }, { health: 0.47 }),
  },
  {
    id: 'last', from: 'orchard', at: [41, 88], challenge: 'One life. Nothing may get through.',
    level: challenge(orchard, 'Last Stand', { lives: 1 }, { health: 1 }),
  },
  {
    id: 'stampede', from: 'marsh', at: [58, 12], challenge: 'Every zombie walks 35% faster.',
    level: challenge(marsh, 'Stampede', { speed: 1.35 }, { health: 1 }),
  },
  {
    id: 'lockdown', from: 'quarry', at: [75, 88], challenge: 'Most slots start locked, and boosts do not work.',
    level: challenge(quarry, 'Lockdown', { noBoosts: true }, { health: 0.85, locked: quarry.spots.filter((_, i) => i % 3 !== 0) }),
  },
];

export const node = id => NODES.find(n => n.id === id);

// Three stars for losing hardly any lives, two for keeping half, one for winning at all.
export const stars = (lives, most) => (lives >= most * 0.9 ? 3 : lives >= most / 2 ? 2 : 1);

// `won` maps node ids to the best result so far.
export const isOpen = (n, won) => !n.from || Object.hasOwn(won, n.from);

// Keeps the most stars and the hardest difficulty ever won on a node.
export function better(old, stars, difficulty) {
  const rank = d => Object.keys(DIFFICULTIES).indexOf(d);
  return {
    stars: Math.max(stars, old?.stars ?? 0),
    difficulty: old && rank(old.difficulty) > rank(difficulty) ? old.difficulty : difficulty,
  };
}

// The nodes walked through to get from one node to another, not counting the first.
export function walk(from, to) {
  const back = id => (id ? [id, ...back(node(id).from)] : []);
  const a = back(from), b = back(to), meet = a.find(id => b.includes(id));
  return [...a.slice(1, a.indexOf(meet) + 1), ...b.slice(0, b.indexOf(meet)).reverse()];
}
