// Run with `npm test`. Checks the map and plays level 1 with a few simple strategies.
import assert from 'node:assert/strict';
import { Game, enlarge, pickWaves, modifiersOn } from '../src/game.js';
import { generateMap, PATH, SPOT, FLAT } from '../src/mapgen.js';
import { TOWERS, DIFFICULTIES, MODIFIERS } from '../src/config.js';
import { UPGRADES, BOOSTS } from '../src/progress.js';
import { NODES, node, stars, isOpen, better, walk } from '../src/campaign.js';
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
assert.deepEqual(Object.values(DIFFICULTIES).map(d => d.waves), [6, 11, 16, 19, 21]);
assert.deepEqual(Object.values(DIFFICULTIES).map(d => d.lives), [30, 15, 10, 5, 1]);
assert.equal(pickWaves(level.waves, 19).at(-1), level.waves[20]);

// A plan is a shopping list: [spot, type] builds (buying the slot first if it is locked), [spot] upgrades.
// The bot buys in order as gold allows.
function play(plan, difficulty, upgrades, seed) {
  const g = new Game(level, difficulty, upgrades, undefined, seed), todo = [...plan];
  for (let i = 0; i < 30 * 60 * 40 && !g.over; i++) {
    if (i % 15 === 0) {
      for (let tries = 0; todo.length && tries < 40; tries++) {
        const [spot, type] = todo[0], tower = g.towers.get(spot);
        if (!type && !tower) todo.push(todo.shift()); // not built yet, so upgrade it later
        else if (type && g.locked.has(spot) && !g.unlock(spot)) break;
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
  [1, 'mortar'], [9, 'gunner'], [0, 'tar'], [9], [9], [11], [0], [1], [7], [0], [6], [1], [7], [11],
  [12, 'drone'], [12], [11, 'gunner'], [7, 'gunner'], [6, 'tar'], [6], [13], [12], [13], [5, 'gunner'],
  [2, 'gunner'], [13, 'drone'], [3, 'gunner'], [8, 'tar'], [10, 'gunner'], [4, 'gunner'], [2], [2], [10], [10],
  [3], [3], [5], [5], [4], [4], [8], [8],
];
// With 5 lives or 1 there is no room for leaks, so these open differently. Found by searching.
const PLANS = {
  hardcore: [[9,'gunner'],[9],[0],[7],[0,'tar'],[6],[11],[9],[1,'mortar'],[0],[2],[12,'drone'],[13],[12],[7],[1],[6],[2],[11,'mortar'],[12],[6,'tar'],[3,'gunner'],[3],[10,'gunner'],[8,'tar'],[1],[5],[2,'gunner'],[13],[11],[7,'gunner'],[5,'gunner'],[8],[4],[13,'drone'],[3],[5],[4],[8],[10],[4,'gunner'],[10]],
  nightmare: [[9,'gunner'],[11],[7],[9],[1,'gunner'],[1],[13],[10],[2,'gunner'],[3,'mortar'],[0,'tar'],[9],[10,'tar'],[11],[1],[0],[0],[11,'mortar'],[12,'drone'],[12],[10],[4],[8,'tar'],[8],[3],[5],[8],[6],[12],[2],[7,'mortar'],[7],[13,'drone'],[5,'mortar'],[2],[4],[13],[4,'mortar'],[6],[6,'mortar'],[5],[3]],
};
const results = {};
for (const id of Object.keys(DIFFICULTIES)) {
  results[`${id}, good plan`] = play(PLANS[id] ?? GOOD, id);
  results[`${id}, four gunners`] = play([[3, 'gunner'], [1, 'gunner'], [5, 'gunner'], [6, 'gunner'], [3], [1], [5], [6], [3], [1], [5], [6]], id);
  assert.equal(results[`${id}, good plan`].phase, 'won', `${id} can be won`);
  assert.equal(play([], id).phase, 'lost');
}
console.table(results);
for (const id of ['medium', 'hard', 'hardcore', 'nightmare']) assert.equal(results[`${id}, four gunners`].phase, 'lost');

// Difficulty
const count = w => w.groups.reduce((n, g) => n + g.count, 0);
for (const [id, d] of Object.entries(DIFFICULTIES)) {
  const g = new Game(level, id);
  assert.equal(g.waves.length, d.waves);
  assert.ok(g.waves.at(-1).boss, `${id} ends on a boss`);
  g.waves.forEach((w, i) => {
    const full = count(pickWaves(level.waves, d.waves)[i]);
    assert.equal(count(w), full + Math.sign(d.extra) * Math.floor(full * Math.abs(d.extra) / 100), `${id} wave ${i + 1} size`);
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

// Modified zombies
{
  const ids = Object.keys(DIFFICULTIES);
  assert.deepEqual(ids.map(d => modifiersOn(d).length), [2, 3, 4, 5, 6], 'harder difficulties add kinds');
  for (const key of ['modified', 'power', 'double']) {
    const v = Object.values(DIFFICULTIES).map(d => d[key]);
    assert.deepEqual(v, [...v].sort((a, b) => a - b), `${key} never falls as it gets harder`);
  }
  for (const id of ids) {
    const g = new Game(level, id), again = new Game(level, id);
    assert.deepEqual(g.modifiers, again.modifiers, 'same seed, same modifiers');
    assert.notDeepEqual(g.modifiers, new Game(level, id, [], undefined, 99).modifiers);
    g.waves.forEach((w, i) => {
      const types = w.groups.flatMap(x => Array(x.count).fill(x.type)), mods = g.modifiers[i];
      const open = types.filter(t => t !== 'boss').length;
      assert.equal(mods.length, types.length);
      assert.equal(mods.filter(m => m.length).length, i < 2 ? 0 : Math.floor(open * DIFFICULTIES[id].modified / 100));
      assert.ok(mods.every((m, k) => types[k] !== 'boss' || !m.length), 'bosses carry none');
      assert.ok(mods.every(m => new Set(m).size === m.length && m.every(x => modifiersOn(id).includes(x))));
    });
  }
  assert.ok(new Game(level, 'nightmare').modifiers.flat().some(m => m.length === 2));
  assert.ok([1, 2, 3].every(seed => play(PLANS.nightmare, 'nightmare', [], seed).phase === 'won'), 'Nightmare can be won whatever is rolled');

  // Hard has a power of 1, so these are the numbers in MODIFIERS.
  const at = (...list) => {
    const g = new Game(level, 'hard');
    for (const [mods, d] of list) g.spawn('brute', d, 1, mods);
    return [g, ...g.enemies];
  };
  const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-6, `${x} is ${y}`);
  const full = 210;
  near(at([['thick'], 0])[1].maxHp, full * 1.5);
  assert.equal(at([['thick', 'mending'], 0])[1].bounty, 44, 'half as much gold again for each');

  let [g, a, b, c] = at([['protective'], 200], [[], 220], [[], 400]);
  for (const e of [a, b, c]) g.hit(e, 100);
  near(a.maxHp - a.hp, 100); // does not shield itself
  near(b.maxHp - b.hp, 75);
  near(c.maxHp - c.hp, 100); // too far away
  g.hit(a, 1e6); g.hit(b, 10);
  near(b.maxHp - b.hp, 85); // the shield goes with it

  [g, a, b, c] = at([['bloodthirsty'], 200], [[], 220], [[], 400]);
  g.hit(a, 100);
  const calm = g.pace(a);
  g.hit(c, 1e6);
  near(g.pace(a), calm);
  g.hit(b, 1e6);
  near(g.pace(a), calm * 1.12);
  near(a.hp, full - 100 + full * 0.15);
  for (let i = 0; i < 9; i++) { g.spawn('walker', 200); g.hit(g.enemies.at(-1), 1e6); }
  near(g.pace(a), calm * 1.6); // it stops speeding up
  assert.equal(a.hp, a.maxHp);

  [g, a] = at([['mending'], 100]);
  g.phase = 'wave'; g.hit(a, 100); g.update(0.5);
  near(a.hp, full - 100 + full * 0.015);

  near(at([['relentless'], 100])[1].slowResist, 0.4);
  g = new Game(level, 'nightmare');
  g.phase = 'wave'; g.spawn('brute', 200, 1, ['brood']); g.hit(g.enemies[0], 1e6); g.update(1 / 60);
  assert.deepEqual(g.enemies.map(e => [e.type, e.mods.length]), Array(3).fill(['walker', 0]));
  assert.equal(g.phase, 'wave', 'the wave is not over until the young are dead');
  near(g.enemies[0].maxHp, 42 * 0.4);
}
// Crystals
{
  const best = Object.values(DIFFICULTIES).map(d => d.waves * d.crystals + d.winCrystals);
  assert.deepEqual(best, [11, 37, 83, 131, 185]);
  for (const id of Object.keys(DIFFICULTIES)) assert.equal(results[`${id}, good plan`].crystals, best.shift());
  const lost = results['hard, four gunners'];
  assert.equal(lost.crystals, (lost.wave - 1) * 3, 'a loss still pays for the waves beaten');
}

// Locked slots
{
  const g = new Game(level, 'hard'), shut = site => g.map.spots.filter(s => s.site === site && g.locked.has(s.id));
  assert.equal(shut('ground').length, level.spots.length / 4);
  assert.equal(shut('roof').length, 1);
  assert.equal(shut('gold').length, 0);
  const { id } = shut('ground')[0];
  g.gold = 83; // 75, plus 10% on Hard
  assert.equal(g.build(id, 'gunner'), false, 'a locked slot takes no tower');
  assert.ok(g.unlock(id));
  assert.equal(g.gold, 0);
  assert.equal(g.unlock(id), false, 'bought once');
  g.gold = 500;
  assert.ok(g.build(id, 'gunner') && g.sell(id) && g.build(id, 'mortar'), 'selling does not lock it again');
  assert.ok(new Game(level, 'hard').locked.has(id), 'the next game starts locked');
}

const store = new Map(); // stands in for the browser's storage

// Upgrades
{
  const all = Object.keys(UPGRADES);
  for (const [id, u] of Object.entries(UPGRADES)) {
    for (const n of u.needs) assert.ok(UPGRADES[n]?.at[1] < u.at[1], `${id} hangs below ${n}`);
    const g = new Game(level, 'medium', [id]), plain = new Game(level, 'medium');
    const shape = x => JSON.stringify([x.bonus, x.levels]);
    assert.notEqual(shape(g), shape(plain), `${id} does something`);
  }
  const g = new Game(level, 'medium', all);
  assert.deepEqual([g.gold, g.lives, g.placeCost('gunner')], [215, 31, 58]);
  assert.equal(g.levels.gunner[0].damage, 10.3); // 9 x 1.07 x 1.07
  g.gold = 1000; g.build(0, 'gunner');
  assert.equal(g.upgradeCost(g.towers.get(0)), 51); // 55 less 7%, rounded
  const h = new Game(level, 'medium', all);
  h.spawn('boss', h.exit - 1); h.phase = 'wave'; h.update(0.2);
  assert.equal(h.phase, 'lost', 'extra lives do not survive the boss');
  assert.equal(play(PLANS.nightmare, 'nightmare', all).phase, 'won');
}

// Boosts
{
  const g = new Game(level);
  assert.equal(g.useBoost('strike'), false, 'nothing to strike yet');
  assert.equal(g.useBoost('repair'), false, 'nothing to repair yet');
  assert.ok(g.useBoost('crate') && g.gold === 160 + BOOSTS.crate.gold && g.earned === 0);
  g.startWave(); g.update(0.1); g.spawn('boss', 200);
  const [z, boss] = g.enemies;
  assert.ok(g.useBoost('strike'));
  assert.equal(g.useBoost('strike'), false, 'once per wave');
  assert.equal(z.hp, z.maxHp / 2);
  assert.equal(boss.hp, boss.maxHp * 0.9);
  assert.ok(g.useBoost('freeze'));
  const at = [z.d, boss.d];
  for (let i = 0; i < 60; i++) g.update(1 / 60);
  assert.equal(z.d, at[0], 'frozen solid');
  assert.ok(Math.abs(boss.d - at[1] - 12) < 0.1, 'the boss keeps half his speed');
  for (let i = 0; i < 60 * 5; i++) g.update(1 / 60);
  assert.ok(z.d > at[0], 'and thaws');
  g.lives = 12; assert.ok(g.useBoost('repair')); assert.equal(g.lives, 15, 'never above the full count');
  const shots = fast => {
    const h = new Game(level); h.build(3, 'gunner'); h.startWave(); h.spawn('boss', 420);
    if (fast) h.useBoost('overdrive');
    for (let i = 0; i < 120; i++) h.update(1 / 60);
    return h.events.filter(e => e.type === 'shot').length;
  };
  assert.ok(shots(true) >= shots(false) * 1.8, 'overdrive doubles the shooting');
}

// Buying and saving
{
  globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  store.set('against-the-undead', '{"crystals":40}'); // a save from before upgrades existed
  const save = await import('../src/save.js');
  assert.equal(save.crystals(), 40);
  assert.equal(save.buyUpgrade('walls'), false, 'needs Strong doors first');
  assert.ok(save.buyUpgrade('doors') && save.buyUpgrade('walls'));
  assert.equal(save.buyUpgrade('doors'), false, 'only once');
  assert.equal(save.crystals(), 8);
  assert.ok(save.buyBoost('strike'));
  assert.equal(save.buyBoost('repair'), false, 'no credit');
  assert.ok(save.takeBoost('strike'));
  assert.equal(save.takeBoost('strike'), false);
  assert.deepEqual(save.upgrades(), ['doors', 'walls']);
  store.set('against-the-undead', '{"crystals":-5,"upgrades":["nope","doors"],"boosts":7}');
  assert.deepEqual([save.crystals(), save.upgrades(), save.boosts().strike], [0, ['doors'], 0]);
}

// The level map
{
  assert.equal(new Set(NODES.map(n => n.id)).size, NODES.length);
  assert.equal(NODES.filter(n => n.challenge).length, 4);
  assert.equal(NODES.filter(n => n.quest).length, 3);
  const main = NODES.filter(n => !n.challenge && !n.quest);
  assert.deepEqual(main, NODES.slice(0, 10), 'the main trail comes first, so its numbers are right');
  main.forEach((n, i) => assert.equal(n.from, main[i - 1]?.id, `${n.id} follows on`));
  for (const n of NODES) {
    if (n.from) assert.ok(node(n.from), `${n.id} hangs off a real node`);
    const g = new Game(n.level, 'medium');
    if (n.quest) {
      assert.ok(!g.map.spots.some(s => s.site !== 'ground'), `${n.id} has only tower spots`);
      assert.ok(n.level.rules.only.every(t => TOWERS[t].price && g.allows(t)), `${n.id} lends towers from the shop`);
      for (const id of Object.keys(DIFFICULTIES)) assert.equal(new Game(n.level, id).waves.length, 4);
      continue;
    }
    assert.equal(g.map.spots.filter(s => s.site === 'gold').length, 4, `${n.id} has its gold`);
    assert.equal(g.map.spots.filter(s => s.site === 'ground').length, 12);
  }
  assert.deepEqual([stars(20, 20), stars(18, 20), stars(17, 20), stars(10, 20), stars(9, 20), stars(1, 1)], [3, 3, 2, 2, 1, 3]);
  assert.ok(isOpen(node('farm'), {}) && !isOpen(node('creek'), {}) && isOpen(node('guns'), { creek: {} }));
  assert.deepEqual(better({ stars: 3, difficulty: 'easy' }, 1, 'hard'), { stars: 3, difficulty: 'hard' });
  assert.deepEqual(better({ stars: 1, difficulty: 'hard' }, 2, 'easy'), { stars: 2, difficulty: 'hard' });
  assert.deepEqual(walk('farm', 'guns'), ['creek', 'guns']);
  assert.deepEqual(walk('guns', 'orchard'), ['creek', 'orchard']);
  assert.deepEqual(walk('creek', 'farm'), ['farm']);

  const guns = new Game(node('guns').level);
  guns.gold = 999;
  assert.equal(guns.build(0, 'mortar'), false);
  assert.ok(guns.build(0, 'gunner'));
  assert.equal(new Game(node('last').level, 'medium', ['doors']).lives, 1, 'upgrades add no lives to Last Stand');
  const rush = new Game(node('stampede').level); rush.spawn('walker');
  assert.equal(rush.enemies[0].speed, 44 * 1.35);
  const shut = new Game(node('lockdown').level); shut.startWave(); shut.update(0.1);
  assert.equal(shut.useBoost('crate'), false);
  assert.equal(shut.locked.size, 9); // 8 ground slots and a roof space

  // a quest pays its prize instead of the difficulty's winning bonus, and nothing extra when replayed
  for (const [level, paid] of [[node('crows').level, 15], [{ ...node('crows').level, prize: 0 }, 0]]) {
    const g = new Game(level, 'nightmare');
    g.wave = 4; g.phase = 'wave'; g.endWave();
    assert.deepEqual([g.phase, g.crystals], ['won', 5 + paid]);
  }

  const save = await import('../src/save.js');
  assert.deepEqual([save.won(), save.at()], [{}, 'farm']);
  save.recordWin('farm', 2, 'medium');
  save.recordWin('farm', 1, 'hard');
  save.moveTo('creek');
  assert.deepEqual(save.won(), { farm: { stars: 2, difficulty: 'hard' } });
  assert.equal(save.at(), 'creek');
}

// The equipped towers, and lives per difficulty
{
  const g = new Game(level);
  g.gold = 999;
  assert.equal(g.build(0, 'tesla'), false, 'not equipped');
  for (const type of Object.keys(TOWERS)) {
    if (TOWERS[type].site !== 'ground') continue;
    const k = new Game(level, 'medium', [], [type]);
    k.gold = 9999;
    for (const spot of [1, 3, 6]) assert.ok(k.build(spot, type), `${type} builds`);
    k.startWave();
    let harvests = 0;
    for (let i = 0; i < 60 * 60 && k.phase === 'wave'; i++) {
      k.update(1 / 60);
      harvests += k.events.splice(0).filter(e => e.type === 'payout').length;
    }
    if (type === 'farm') assert.equal(harvests, 3, 'each farm pays once');
    else assert.ok(k.kills > 0, `${type} kills`);
  }
  // a farm pays once, when the wave is cleared
  const f = new Game(level, 'medium', [], ['farm', 'gunner']);
  f.gold = 999; f.build(0, 'farm'); for (const spot of [1, 2, 3, 6]) f.build(spot, 'gunner');
  f.startWave();
  const paid = [];
  while (f.phase === 'wave') { f.update(1 / 60); for (const e of f.events.splice(0)) if (e.type === 'payout') paid.push([e.amount, f.phase]); }
  assert.deepEqual(paid, [[40, 'break']]);
  // a bell stops a zombie, and a ballista bolt goes through two in a row
  const bell = new Game(level, 'medium', [], ['bell']);
  bell.build(1, 'bell');
  const { x, y } = bell.map.spots[1];
  let d = 0; while (Math.hypot(bell.map.route.at(d).x - x, bell.map.route.at(d).y - y) > 90) d += 4;
  bell.spawn('brute', d); bell.update(1 / 60);
  assert.equal(bell.pace(bell.enemies[0]), 0);
  const bolt = new Game(level, 'medium', [], ['ballista']);
  bolt.build(1, 'ballista');
  const at = bolt.map.spots[1];
  for (const step of [0, 1]) bolt.enemies.push({ type: 'walker', x: at.x + 60 + step * 40, y: at.y, d: 2 - step, hp: 30, radius: 11, bounty: 0 });
  bolt.runTower(bolt.towers.get(1), 1 / 60);
  assert.equal(bolt.kills, 2, 'one bolt, two zombies');
  // the challenge's own towers come whatever is equipped
  const guns = new Game(node('guns').level, 'medium', [], ['mortar']);
  assert.ok(guns.allows('gunner') && !guns.allows('mortar'));
  const all = Object.keys(UPGRADES);
  assert.equal(new Game(level, 'nightmare', all).lives, 1, 'upgrades add no lives on Nightmare');
  assert.equal(new Game(level, 'easy', all).lives, 46);
  const fewer = new Game(level, 'easy').waves[0].groups[0].count;
  assert.equal(fewer, 7, '8 walkers less 20%, rounded down');

  const save = await import('../src/save.js');
  store.set('against-the-undead', '{"crystals":200,"towers":["nope","gunner"]}');
  assert.deepEqual(save.towers(), []);
  assert.deepEqual([save.loadout(), save.slots()], [['gunner', 'mortar', 'tar', 'drone'], 4]);
  assert.equal(save.equip('mine'), false, 'no free slot');
  assert.equal(save.equip('tesla'), false, 'not owned');
  assert.ok(save.buyTower('tesla'));
  assert.equal(save.buyTower('tesla'), false, 'only once');
  assert.ok(save.unequip('tar') && save.equip('tesla'));
  assert.ok(save.buySlot() && save.equip('mine'));
  assert.equal(save.buySlot(), false, 'only once');
  assert.equal(save.equip('tar'), false, 'five at most');
  assert.equal(save.buyTower('bell'), false, 'no credit');
  assert.deepEqual([save.crystals(), save.slots()], [50, 5]);
  assert.deepEqual(save.loadout(), ['gunner', 'mortar', 'drone', 'tesla', 'mine']);
}

// Gold mines
{
  const g = new Game(level, 'medium', [], ['gunner', 'mine']), gold = g.map.spots.filter(s => s.site === 'gold');
  assert.equal(gold.length, level.gold);
  for (let seed = 1; seed <= 200; seed++) {
    const at = generateMap({ ...level, seed }).spots.filter(s => s.site === 'gold');
    assert.equal(new Set(at.map(s => `${s.x},${s.y}`)).size, level.gold, `seed ${seed} has every patch`);
  }
  assert.equal(g.build(0, 'mine'), false, 'no mines off the gold');
  assert.equal(g.build(gold[0].id, 'gunner'), false, 'no gunners on the gold');
  assert.ok(g.build(gold[0].id, 'mine'));
  g.build(3, 'gunner');
  g.gold = 1000; g.build(1, 'gunner'); g.build(2, 'gunner');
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
  assert.equal(g.build(roof[1], 'drone'), false, 'the second space is locked');
  assert.ok(g.unlock(roof[1]));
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
