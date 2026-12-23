// Run with `npm test`. Checks the map and plays level 1 with a few simple strategies.
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { generateMap, PATH, SPOT, FLAT } from '../src/mapgen.js';
import { TOWERS } from '../src/config.js';
import level from '../levels/level1.js';

const a = generateMap(level), b = generateMap(level);
assert.deepEqual(a.tiles, b.tiles, 'same seed gives the same map');
assert.notDeepEqual(a.tiles, generateMap({ ...level, seed: 5 }).tiles, 'another seed gives another map');
for (const [c, r] of level.spots) assert.equal(a.get(c, r), SPOT);
assert.ok(a.tiles.includes(FLAT) && a.tiles.includes(PATH));
assert.throws(() => generateMap({ ...level, spots: [[6, 5]] }), /not on free land/);
assert.equal(level.waves.length, 6);
assert.deepEqual(level.waves.map(w => !!w.boss), [false, false, false, false, false, true]);

// `plan` lists [spot, type] in build order; once all are built, the bot upgrades in the same order.
function play(plan) {
  const g = new Game(level), log = [];
  for (let i = 0; i < 60 * 60 * 20 && !g.over; i++) {
    if (i % 30 === 0) {
      const next = plan.find(([s]) => !g.towers.has(s));
      if (next) g.build(...next);
      else for (const level of [0, 1]) {
        const t = plan.map(([s]) => g.towers.get(s)).find(t => t.level === level);
        if (t) { g.upgrade(t.spotId); break; }
      }
      if (g.phase === 'ready') g.startWave();
    }
    g.update(1 / 60);
    for (const e of g.events.splice(0)) if (e.type === 'clear') log.push(`w${g.wave}:${g.lives}♥ ${g.gold}g`);
  }
  assert.ok(g.over, 'the game ends');
  return { phase: g.phase, wave: g.wave, lives: g.lives, kills: g.kills, minutes: +(g.time / 60).toFixed(1), log: log.join(' ') };
}
const mix = [[3, 'gunner'], [1, 'gunner'], [5, 'mortar'], [6, 'tar'], [8, 'gunner'], [9, 'mortar'], [2, 'gunner']];
const results = {
  nothing: play([]),
  oneGunner: play([[3, 'gunner']]),
  fourGunners: play([[3, 'gunner'], [1, 'gunner'], [5, 'gunner'], [6, 'gunner']]),
  gunnersOnly: play(mix.map(([s]) => [s, 'gunner'])),
  mortarsOnly: play(mix.map(([s]) => [s, 'mortar'])),
  mix: play(mix),
};
console.table(results);
assert.equal(results.nothing.phase, 'lost');
assert.equal(results.oneGunner.phase, 'lost');
assert.equal(results.mix.phase, 'won', 'a sensible mixed defence wins');

const g = new Game(level);
assert.equal(g.build(0, 'gunner'), true);
assert.equal(g.build(0, 'gunner'), false, 'one tower per spot');
assert.equal(g.build(99, 'gunner'), false, 'no building off the spots');
g.sell(0);
assert.equal(g.gold, 160 - 60 + Math.floor(TOWERS.gunner.levels[0].cost * 0.7));
console.log('All checks passed.');
