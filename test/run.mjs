// Run with `npm test`. Checks the map and plays level 1 with a few simple strategies.
import assert from 'node:assert/strict';
import { Game, enlarge } from '../src/game.js';
import { generateMap, PATH, SPOT, FLAT } from '../src/mapgen.js';
import { TOWERS, DIFFICULTIES } from '../src/config.js';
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
function play(plan, difficulty) {
  const g = new Game(level, difficulty), log = [];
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

// Difficulty
const count = w => w.groups.reduce((n, g) => n + g.count, 0);
for (const [id, d] of Object.entries(DIFFICULTIES)) {
  const g = new Game(level, id);
  g.waves.forEach((w, i) => {
    assert.equal(count(w), Math.floor(count(level.waves[i]) * (100 + d.extra) / 100), `${id} wave ${i + 1} size`);
    assert.equal(w.groups.filter(x => x.type === 'boss').length, w.boss ? 1 : 0);
    assert.ok(w.groups.every(x => x.type !== 'boss' || x.count === 1), 'only one boss');
  });
  g.build(0, 'gunner');
  assert.equal(g.gold, 160 - Math.round(60 * d.cost));
  g.startWave(); g.update(1 / 60);
  assert.equal(g.enemies[0].maxHp, 42 * d.health);
}
assert.equal(count(enlarge({ groups: [{ type: 'walker', count: 8 }] }, 10)), 8, 'rounds down');
const wide = [...mix, [0, 'tar'], [10, 'gunner'], [4, 'gunner'], [7, 'mortar'], [11, 'gunner']];
const guns = [3, 5, 1, 6, 8, 2, 9, 0, 10, 4, 7, 11].map(s => [s, 'gunner']);
const byLevel = {};
for (const id of Object.keys(DIFFICULTIES)) for (const [n, p] of Object.entries({ four: guns.slice(0, 4), mix, wide, guns, guns8: guns.slice(0, 8) })) {
  const r = play(p, id);
  byLevel[`${id} ${n}`] = { phase: r.phase, wave: r.wave, lives: r.lives, log: r.log };
}
console.table(byLevel);

// Drone pads
{
  const g = new Game(level), roof = g.map.spots.filter(s => s.roof).map(s => s.id);
  assert.equal(roof.length, 2, 'two pads at most');
  g.gold = 2000;
  assert.equal(g.build(0, 'drone'), false, 'no drone pads on the ground');
  assert.equal(g.build(roof[0], 'gunner'), false, 'no gunners on the roof');
  assert.ok(g.build(roof[0], 'drone') && g.build(roof[1], 'drone'));
  g.startWave();
  const [a, b] = roof.map(id => g.towers.get(id));
  let split = false;
  for (let i = 0; i < 60 * 60 && g.phase === 'wave'; i++) {
    g.update(1 / 60);
    if (a.drone.target && b.drone.target && a.drone.target !== b.drone.target) split = true;
  }
  assert.equal(g.kills, 8, 'two drones clear wave 1 alone');
  assert.ok(split, 'the drones take different zombies');
  for (let i = 0; i < 60 * 15; i++) g.update(1 / 60);
  assert.ok(!a.drone.flying && a.drone.x === a.x, 'the drone lands back on its pad');

  const h = new Game(level);
  h.gold = 300; h.build(roof[0], 'drone');
  h.spawn('runner', 0, 1000);
  const { drone } = h.towers.get(roof[0]), prey = h.enemies[0];
  let reached = 0, lost = 0;
  for (let i = 0; i < 60 * 12; i++) {
    h.update(1 / 60);
    const near = Math.hypot(prey.x - drone.x, prey.y - drone.y) < 85;
    if (near) reached++; else if (reached) lost++;
  }
  assert.ok(reached > 200 && lost === 0, 'once it catches a runner, the drone never falls behind');
}

const g = new Game(level);
assert.equal(g.build(0, 'gunner'), true);
assert.equal(g.build(0, 'gunner'), false, 'one tower per spot');
assert.equal(g.build(99, 'gunner'), false, 'no building off the spots');
g.sell(0);
assert.equal(g.gold, 160 - 60 + Math.floor(TOWERS.gunner.levels[0].cost * 0.7));
console.log('All checks passed.');
