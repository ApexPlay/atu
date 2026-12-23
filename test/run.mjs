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
assert.equal(level.waves.length, 21);
assert.deepEqual(level.waves.flatMap((w, i) => (w.boss ? [i + 1] : [])), [6, 11, 16, 21]);
assert.ok(level.waves.every(w => !!w.boss === w.groups.some(g => g.type === 'boss')));
assert.deepEqual(Object.values(DIFFICULTIES).map(d => d.waves), [6, 11, 16, 21]);

// A plan is a shopping list: [spot, type] builds, [spot] upgrades. The bot buys in order as gold allows.
function play(plan, difficulty) {
  const g = new Game(level, difficulty), todo = [...plan];
  for (let i = 0; i < 30 * 60 * 40 && !g.over; i++) {
    if (i % 15 === 0) {
      for (let tries = 0; todo.length && tries < 40; tries++) {
        const [spot, type] = todo[0], tower = g.towers.get(spot);
        if (!type && !tower) todo.push(todo.shift()); // not built yet, so upgrade it later
        else if (tower?.level === 2 || (type ? g.build(spot, type) : g.upgrade(spot))) todo.shift();
        else break;
      }
      if (g.phase === 'ready') g.startWave();
    }
    g.update(1 / 30);
    g.events.length = 0;
  }
  assert.ok(g.over, 'the game ends');
  return { phase: g.phase, wave: g.wave, lives: g.lives, kills: g.kills, earned: g.earned, crystals: g.crystals, minutes: +(g.time / 60).toFixed(1) };
}

const GOOD = [
  [8, 'gunner'], [0, 'gunner'], [1, 'tar'], [7, 'gunner'], [1], [8], [9, 'gunner'], [9], [7], [0], [8], [1], [9],
  [12, 'drone'], [12], [7], [0], [6, 'mortar'], [12], [3, 'gunner'], [4, 'gunner'], [5, 'tar'], [13], [2, 'mortar'],
  [13, 'drone'], [10, 'tar'], [11, 'mortar'], [13], [2], [2], [5], [5], [6], [6], [11], [11], [4], [4], [10], [10], [3], [3],
];
const results = {};
for (const id of Object.keys(DIFFICULTIES)) {
  results[`${id}, good plan`] = play(GOOD, id);
  results[`${id}, four gunners`] = play([[3, 'gunner'], [1, 'gunner'], [5, 'gunner'], [6, 'gunner'], [3], [1], [5], [6], [3], [1], [5], [6]], id);
  assert.equal(results[`${id}, good plan`].phase, 'won', `${id} can be won`);
  assert.equal(play([], id).phase, 'lost');
}
console.table(results);
for (const id of ['medium', 'hard', 'nightmare']) assert.equal(results[`${id}, four gunners`].phase, 'lost');

// Difficulty
const count = w => w.groups.reduce((n, g) => n + g.count, 0);
for (const [id, d] of Object.entries(DIFFICULTIES)) {
  const g = new Game(level, id);
  assert.equal(g.waves.length, d.waves);
  assert.ok(g.waves.at(-1).boss, `${id} ends on a boss`);
  g.waves.forEach((w, i) => {
    assert.equal(count(w), Math.floor(count(level.waves[i]) * (100 + d.extra) / 100), `${id} wave ${i + 1} size`);
    assert.equal(w.groups.filter(x => x.type === 'boss').length, w.boss ? 1 : 0);
    assert.ok(w.groups.every(x => x.type !== 'boss' || x.count === 1), 'only one boss');
  });
  g.build(0, 'gunner');
  assert.equal(g.gold, 160 - Math.round(60 * d.cost));
  g.startWave(); g.update(1 / 60);
  assert.equal(g.enemies[0].maxHp, 42 * d.health);
  assert.equal(g.enemies[0].speed, 44 * d.speed);
}
assert.equal(count(enlarge({ groups: [{ type: 'walker', count: 8 }] }, 10)), 8, 'rounds down');
// Crystals
{
  const best = Object.values(DIFFICULTIES).map(d => d.waves * d.crystals + d.winCrystals);
  assert.deepEqual(best, [11, 37, 83, 185]);
  for (const id of Object.keys(DIFFICULTIES)) assert.equal(results[`${id}, good plan`].crystals, best.shift());
  const lost = results['hard, four gunners'];
  assert.equal(lost.crystals, (lost.wave - 1) * 3, 'a loss still pays for the waves beaten');
}

// Gold mines
{
  const g = new Game(level), gold = g.map.spots.filter(s => s.site === 'gold');
  assert.equal(gold.length, level.gold);
  for (let seed = 1; seed <= 200; seed++) {
    const at = generateMap({ ...level, seed }).spots.filter(s => s.site === 'gold');
    assert.equal(new Set(at.map(s => `${s.x},${s.y}`)).size, level.gold, `seed ${seed} has every patch`);
  }
  assert.equal(g.build(0, 'mine'), false, 'no mines off the gold');
  assert.equal(g.build(gold[0].id, 'gunner'), false, 'no gunners on the gold');
  assert.ok(g.build(gold[0].id, 'mine'));
  g.build(3, 'gunner');
  g.gold = 1000; g.build(1, 'gunner'); g.build(5, 'gunner');
  for (const wave of [1, 2]) {
    g.startWave();
    const paid = [];
    while (g.phase === 'wave') {
      g.update(1 / 60);
      for (const e of g.events.splice(0)) if (e.type === 'payout') paid.push([e.amount, g.phase]);
    }
    assert.deepEqual(paid, [[15, 'wave'], [15, 'break']], `the mine pays twice in wave ${wave}`);
  }
}

// Drone pads
{
  const g = new Game(level), roof = g.map.spots.filter(s => s.site === 'roof').map(s => s.id);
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

// What counts as gold earned
{
  const g = new Game(level);
  g.build(0, 'gunner'); g.sell(0);
  assert.equal(g.earned, 0, 'selling is not earning');
  assert.equal(g.placed, 1);
  g.spawn('walker'); g.hit(g.enemies[0], 1e6);
  assert.equal(g.earned, 7);
}

const g = new Game(level);
assert.equal(g.build(0, 'gunner'), true);
assert.equal(g.build(0, 'gunner'), false, 'one tower per spot');
assert.equal(g.build(99, 'gunner'), false, 'no building off the spots');
g.sell(0);
assert.equal(g.gold, 160 - 60 + Math.floor(TOWERS.gunner.levels[0].cost * 0.7));
console.log('All checks passed.');
