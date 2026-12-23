// The level map: which nodes there are, how they connect, and what a win is worth.
import farm from '../levels/level1.js';
import creek from '../levels/level2.js';
import orchard from '../levels/level3.js';
import marsh from '../levels/level4.js';
import quarry from '../levels/level5.js';
import hollow from '../levels/level6.js';
import chapel from '../levels/level7.js';
import ferry from '../levels/level8.js';
import cinder from '../levels/level9.js';
import crypt from '../levels/level10.js';
import crows from '../levels/quest1.js';
import belfry from '../levels/quest2.js';
import cellar from '../levels/quest3.js';
import { DIFFICULTIES } from './config.js';

// A challenge replays a map under extra rules (see `rules` in src/game.js).
const challenge = (level, name, rules, changes) => ({ ...level, ...changes, name, rules });

// `from` is the node that must be won to open this one. `at` is [along the trail, across it] in
// percent: the trail runs left to right on wide screens and top to bottom on tall ones.
// The main trail comes first, in order. A `challenge` replays one of its maps under extra rules. A
// `quest` is a short game on a small map of its own, with towers lent for it.
export const NODES = [
  { id: 'farm', level: farm, at: [4.5, 56], text: 'The dead have found the farm.' },
  { id: 'creek', level: creek, from: 'farm', at: [14.6, 44], text: 'A long path past the mill ponds.' },
  { id: 'orchard', level: orchard, from: 'creek', at: [24.7, 58], text: 'Crooked rows and a winding road.' },
  { id: 'marsh', level: marsh, from: 'orchard', at: [34.8, 42], text: 'Black water on every side.' },
  { id: 'quarry', level: quarry, from: 'marsh', at: [44.9, 58], text: 'A short, straight road. There is little time.' },
  { id: 'hollow', level: hollow, from: 'quarry', at: [55, 44], text: 'Where the Gravedigger sleeps.' },
  { id: 'chapel', level: chapel, from: 'hollow', at: [65.1, 58], text: 'He was only guarding the road. It goes on.' },
  { id: 'ferry', level: ferry, from: 'chapel', at: [75.2, 42], text: 'The last boat left without us.' },
  { id: 'cinder', level: cinder, from: 'ferry', at: [85.3, 58], text: 'Burnt ground, and nowhere to hide.' },
  { id: 'crypt', level: crypt, from: 'cinder', at: [95.4, 44], text: 'Where the first of them rose.' },
  {
    id: 'guns', from: 'creek', at: [14.6, 13], challenge: 'Only gunners can be built.',
    level: challenge(creek, 'Powder and Lead', { only: ['gunner'] }, { health: 0.47 }),
  },
  {
    id: 'last', from: 'orchard', at: [24.7, 86], challenge: 'One life. Nothing may get through.',
    level: challenge(orchard, 'Last Stand', { lives: 1 }, { health: 1 }),
  },
  {
    id: 'stampede', from: 'marsh', at: [34.8, 12], challenge: 'Every zombie walks 35% faster.',
    level: challenge(marsh, 'Stampede', { speed: 1.35 }, { health: 1 }),
  },
  {
    id: 'lockdown', from: 'quarry', at: [44.9, 86], challenge: 'Most slots start locked, and boosts do not work.',
    level: challenge(quarry, 'Lockdown', { noBoosts: true }, { health: 0.85, locked: quarry.spots.filter((_, i) => i % 3 !== 0) }),
  },
  {
    id: 'crows', from: 'farm', at: [4.5, 86], quest: 'Hold on with crow roosts and pumpkin farms.',
    level: { ...crows, rules: { only: ['crow', 'farm'] } },
  },
  {
    id: 'belfry', from: 'hollow', at: [55, 13], quest: 'Hold on with ballistas and bell towers.',
    level: { ...belfry, rules: { only: ['ballista', 'bell'] } },
  },
  {
    id: 'cellar', from: 'cinder', at: [85.3, 86], quest: 'Hold on with flamethrowers and Tesla coils.',
    level: { ...cellar, rules: { only: ['flame', 'tesla'] } },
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
