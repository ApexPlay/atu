// The rules of the game. No drawing and no page access, so tests can run it in Node.
import { DIFFICULTIES, TOWERS, ENEMIES, MODIFIERS, MODIFIED_FROM, MODIFIED_BOUNTY, START_GOLD, SELL_RATE, BREAK_SECONDS, SLOT_COST, DEFAULT_LOADOUT, EARLY_GOLD_PER_SECOND, TILE } from './config.js';
import { generateMap, rng } from './mapgen.js';
import { BOOSTS, bonuses } from './progress.js';

// The tower numbers for one game, with the player's permanent upgrades worked in.
function towerLevels(b) {
  const tenth = n => Math.round(n * 10) / 10;
  const scale = {
    sniper: {},
    flame: {},
    tesla: {},
    crow: {},
    ballista: {},
    bell: {},
    gatling: {},
    frost: {},
    sunlance: {},
    railgun: {},
    howitzer: {},
    gunner: { damage: b.gunnerDamageRate, range: b.gunnerRangeRate },
    mortar: { damage: b.mortarDamageRate, splash: b.mortarSplashRate },
    tar: { slowTime: b.tarTimeRate, splash: b.tarSplashRate },
    drone: { damage: b.droneDamageRate },
  };
  return Object.fromEntries(Object.entries(TOWERS).map(([type, { levels }]) => [type, levels.map(l => {
    if (l.pay) return { ...l, pay: Math.round(l.pay * b.mineRate) };
    const s = { ...l };
    for (const [key, rate] of Object.entries(scale[type])) s[key] *= rate;
    s.damage = tenth(s.damage * b.damageRate);
    s.range = Math.round(s.range);
    return s;
  })]));
}

// Changes a wave's size by `percent`, rounded down over the whole wave. Extra zombies are shared
// out in proportion to the group sizes, and never include a second boss.
export function enlarge(wave, percent) {
  const groups = wave.groups.map(g => ({ ...g }));
  const total = groups.reduce((n, g) => n + g.count, 0);
  // A negative percent takes zombies away, from the biggest groups first, never the boss.
  for (let fewer = Math.floor(total * -percent / 100); fewer > 0; fewer--) {
    const big = groups.filter(g => g.type !== 'boss' && g.count > 1).sort((a, b) => b.count - a.count)[0];
    if (!big) break;
    big.count--;
  }
  const open = groups.filter(g => g.type !== 'boss').map(g => ({ g, base: g.count }));
  for (let extra = Math.floor(total * percent / 100); extra > 0 && open.length; extra--) {
    open.reduce((a, b) => ((b.g.count + 1) / b.base < (a.g.count + 1) / a.base ? b : a)).g.count++;
  }
  return { ...wave, groups };
}

// The first `count` waves of a level. A game always ends on a boss, so if the last of them is not
// a boss wave, the next boss wave takes its place.
export function pickWaves(waves, count) {
  const list = waves.slice(0, count);
  if (list.length && !list.at(-1).boss) list[list.length - 1] = waves.slice(count).find(w => w.boss) ?? list.at(-1);
  return list;
}

// Which modifiers a difficulty uses: each one brings those of the easier ones along.
export function modifiersOn(difficulty) {
  const ids = Object.keys(DIFFICULTIES), rank = ids.indexOf(difficulty);
  return Object.keys(MODIFIERS).filter(m => ids.indexOf(MODIFIERS[m].from) <= rank);
}

// Picks the modified zombies of one wave: the modifiers for each zombie, in the order of the groups.
// Bosses never carry any.
function modifyWave(wave, number, { modified, double }, kinds, random) {
  const types = wave.groups.flatMap(g => Array(g.count).fill(g.type));
  const mods = types.map(() => []);
  const open = types.flatMap((t, i) => (t === 'boss' ? [] : [i]));
  const pick = list => list.splice(Math.floor(random() * list.length), 1)[0];
  for (let n = number < MODIFIED_FROM ? 0 : Math.floor(open.length * modified / 100); n > 0; n--) {
    const left = [...kinds], mine = mods[pick(open)];
    mine.push(pick(left));
    if (random() < double) mine.push(pick(left));
  }
  return mods;
}

export class Game {
  // `upgrades` lists the ids of the permanent upgrades the player owns, `loadout` the towers equipped.
  // `seed` decides which zombies are modified.
  constructor(level, difficulty = 'medium', upgrades = [], loadout = DEFAULT_LOADOUT, seed = level.seed) {
    this.loadout = loadout;
    this.bonus = bonuses(upgrades);
    this.levels = towerLevels(this.bonus);
    this.difficulty = DIFFICULTIES[difficulty];
    this.name = level.name;
    this.health = level.health ?? 1;
    // Extra rules of a challenge: only (tower types allowed), lives, speed, noBoosts.
    this.rules = level.rules ?? {};
    this.winCrystals = level.prize ?? this.difficulty.winCrystals;
    this.map = generateMap(level);
    this.waves = pickWaves(level.waves, this.difficulty.waves).map(w => enlarge(w, this.difficulty.extra));
    this.rollModifiers(seed);
    this.gold = START_GOLD + this.bonus.gold;
    const extra = this.difficulty.strict ? 0 : this.bonus.lives;
    this.maxLives = this.lives = this.rules.lives ?? this.difficulty.lives + extra; // a challenge's count is fixed
    this.boostsUsed = new Set(); // this wave
    this.frozen = 0; // seconds left
    this.overdrive = 0; // seconds left
    this.wave = 0; // how many waves have been started
    this.phase = 'ready'; // ready, wave, break, won, lost
    this.breakLeft = 0;
    this.time = 0;
    this.kills = 0;
    this.earned = 0; // bounties and bonuses, not the starting gold or money back from sales
    this.placed = 0; // towers built
    this.crystals = 0; // earned in this game, kept by the player whether they win or lose
    this.enemies = [];
    this.locked = new Set(this.map.spots.filter(s => s.locked).map(s => s.id)); // slots still to be bought
    this.towers = new Map(); // spot id -> tower
    this.shells = [];
    this.births = []; // zombies about to burst out of a dead one
    this.queue = []; // zombies still to come out of the crypt
    this.events = []; // drained by the renderer and the sounds
    this.nextId = 1;
    this.exit = this.map.route.length - TILE; // the farmhouse door
  }

  get over() { return this.phase === 'won' || this.phase === 'lost'; }
  get canStartWave() { return this.phase === 'ready' || this.phase === 'break'; }
  get earlyBonus() { return this.phase === 'break' ? Math.floor(this.breakLeft * EARLY_GOLD_PER_SECOND) : 0; }
  get haste() { return this.overdrive > 0 ? BOOSTS.overdrive.rate : 1; }
  get boss() { return this.enemies.find(e => e.type === 'boss'); }

  // Decides which zombies are modified: a list for each wave, with each zombie's modifiers.
  rollModifiers(seed) {
    const random = rng(seed), kinds = modifiersOn(Object.keys(DIFFICULTIES).find(id => DIFFICULTIES[id] === this.difficulty));
    this.modifiers = this.waves.map((w, i) => modifyWave(w, i + 1, this.difficulty, kinds, random));
  }

  emit(type, data) { this.events.push({ type, ...data }); }

  earn(amount) {
    this.gold += amount;
    this.earned += amount;
  }

  startWave() {
    if (!this.canStartWave) return false;
    this.earn(this.earlyBonus);
    const mods = this.modifiers[this.wave], wave = this.waves[this.wave++];
    this.queue = wave.groups
      .flatMap(g => Array.from({ length: g.count }, (_, i) => ({ type: g.type, hp: (wave.toughness ?? 1) * this.difficulty.health * this.health, at: this.time + (g.delay || 0) + i * g.gap })))
      .map((z, i) => ({ ...z, mods: mods[i] }))
      .sort((a, b) => a.at - b.at);
    this.half = Math.floor(this.queue.length / 2); // the mines pay once this many are left to come
    this.phase = 'wave';
    this.boostsUsed.clear();
    this.emit('wave', { number: this.wave, boss: !!wave.boss });
    return true;
  }

  placeCost(type) { return Math.round(TOWERS[type].levels[0].cost * this.difficulty.cost * this.bonus.placeRate); }
  stats(tower) { return this.levels[tower.type][tower.level]; }
  upgradeCost(tower) {
    const next = this.levels[tower.type][tower.level + 1];
    return next ? Math.round(next.cost * this.bonus.upgradeRate) : null;
  }
  sellValue(tower) { return Math.floor(tower.spent * SELL_RATE); }

  // Towers go on the paved spots, drone pads on the roof and mines on the gold patches.
  allows(type) {
    return (this.rules.only ?? this.loadout).includes(type); // a challenge hands out its own towers
  }
  fits(spotId, type) { return !!TOWERS[type] && this.map.spots[spotId]?.site === TOWERS[type].site; }

  slotCost(spotId) { return Math.round(SLOT_COST[this.map.spots[spotId].site] * this.difficulty.cost); }

  // Opens a locked slot until this game ends.
  unlock(spotId) {
    if (!this.locked.has(spotId) || this.over || this.gold < this.slotCost(spotId)) return false;
    this.gold -= this.slotCost(spotId);
    this.locked.delete(spotId);
    this.emit('unlock', this.map.spots[spotId]);
    return true;
  }

  build(spotId, type) {
    const spot = this.map.spots[spotId], cost = TOWERS[type] && this.placeCost(type);
    if (!spot || !cost || !this.fits(spotId, type) || !this.allows(type) || this.over || this.locked.has(spotId) || this.towers.has(spotId) || this.gold < cost) return false;
    this.gold -= cost;
    const tower = { spotId, type, level: 0, spent: cost, x: spot.x, y: spot.y, angle: -Math.PI / 2, cooldown: 0, recoil: 0 };
    if (type === 'drone' || type === 'crow') tower.drone = { x: spot.x, y: spot.y, vx: 0, vy: 0, angle: -Math.PI / 2, target: null, flying: false };
    this.towers.set(spotId, tower);
    if (!this.levels[type][0].pay) this.placed++;
    this.emit('build', { x: spot.x, y: spot.y });
    return true;
  }

  upgrade(spotId) {
    const tower = this.towers.get(spotId), cost = tower && this.upgradeCost(tower);
    if (!cost || this.over || this.gold < cost) return false;
    this.gold -= cost;
    tower.spent += cost;
    tower.level++;
    this.emit('build', { x: tower.x, y: tower.y });
    return true;
  }

  sell(spotId) {
    const tower = this.towers.get(spotId);
    if (!tower || this.over) return false;
    this.gold += this.sellValue(tower);
    this.towers.delete(spotId);
    this.emit('sell', { x: tower.x, y: tower.y });
    return true;
  }

  // Repairs and gold can come at any time; the others need a wave to work on.
  canBoost(id) {
    if (this.over || this.rules.noBoosts || this.boostsUsed.has(id)) return false;
    if (id === 'repair') return this.lives < this.maxLives;
    return id === 'crate' || (this.phase === 'wave' && this.enemies.length > 0);
  }

  useBoost(id) {
    if (!this.canBoost(id)) return false;
    const b = BOOSTS[id];
    this.boostsUsed.add(id);
    if (id === 'repair') this.lives = Math.min(this.maxLives, this.lives + b.lives);
    if (id === 'crate') this.gold += b.gold; // bought, so it does not count as gold earned
    if (id === 'freeze') this.frozen = b.seconds;
    if (id === 'overdrive') this.overdrive = b.seconds;
    this.emit('boost', { id });
    if (id === 'strike') {
      for (const e of this.enemies) {
        this.emit('bomb', { x: e.x, y: e.y, r: e.radius * 2.4 });
        this.hit(e, e.maxHp * (e.type === 'boss' ? b.bossShare : b.share), true);
      }
    }
    return true;
  }

  // How fast a zombie is moving right now.
  pace(e) {
    const own = e.speed * e.slow * (1 + (e.rage ?? 0));
    if (e.stun > 0) return e.type === 'boss' ? own * 0.5 : 0;
    const ice = this.frozen <= 0 ? 1 : e.type === 'boss' ? BOOSTS.freeze.bossPace : 0;
    return own * ice;
  }

  // How strong one effect of a modifier is in this game.
  modifier(id, effect) { return MODIFIERS[id][effect] * this.difficulty.power; }

  spawn(type, d = 0, toughness = 1, mods = []) {
    const hp = ENEMIES[type].hp * toughness * (mods.includes('thick') ? 1 + this.modifier('thick', 'health') : 1);
    const e = { id: this.nextId++, type, ...ENEMIES[type], hp, maxHp: hp, toughness, speed: ENEMIES[type].speed * this.difficulty.speed * this.bonus.zombieSpeedRate * (this.rules.speed ?? 1), d, slow: 1, slowLeft: 0, stun: 0, hurt: 0 };
    e.mods = mods;
    e.rage = 0; // how much faster blood has made it
    e.bounty = Math.round(e.bounty * (1 + MODIFIED_BOUNTY * mods.length));
    if (mods.includes('relentless')) e.slowResist = Math.max(0, 1 - this.modifier('relentless', 'resist'));
    e.summonIn = e.summon?.every;
    Object.assign(e, this.map.route.at(d));
    this.enemies.push(e);
    this.emit('spawn', { enemy: type, mods });
  }

  update(dt) {
    if (this.over) return;
    this.time += dt;
    this.frozen = Math.max(0, this.frozen - dt);
    this.overdrive = Math.max(0, this.overdrive - dt);
    if (this.phase === 'break' && (this.breakLeft -= dt) <= 0) {
      this.breakLeft = 0;
      this.startWave();
    }
    while (this.queue.length && this.queue[0].at <= this.time) {
      const z = this.queue.shift();
      this.spawn(z.type, 0, z.hp, z.mods);
    }
    if (this.phase === 'wave' && this.half !== null && this.queue.length <= this.half) {
      this.half = null;
      this.payOut(false);
    }
    this.moveEnemies(dt);
    if (this.over) return;
    for (const t of this.towers.values()) this.runTower(t, dt);
    this.moveShells(dt);
    this.enemies = this.enemies.filter(e => !e.gone);
    for (const b of this.births.splice(0)) this.spawn('walker', b.d, b.toughness);
    if (this.phase === 'wave' && !this.queue.length && !this.enemies.length) this.endWave();
  }

  moveEnemies(dt) {
    for (const e of [...this.enemies]) {
      e.hurt = Math.max(0, e.hurt - dt);
      if ((e.slowLeft -= dt) <= 0) e.slow = 1;
      if (e.mods?.includes('mending')) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * this.modifier('mending', 'regen') * dt);
      e.d += this.pace(e) * dt;
      e.stun = Math.max(0, e.stun - dt);
      Object.assign(e, this.map.route.at(e.d));
      if (e.summon && (e.summonIn -= dt) <= 0) {
        e.summonIn = e.summon.every;
        for (let i = 0; i < e.summon.count; i++) this.spawn(e.summon.type, Math.max(0, e.d - 14 * (i + 1)), e.toughness);
        this.emit('summon', { x: e.x, y: e.y });
      }
      if (e.d >= this.exit) {
        e.gone = true;
        const taken = Math.min(this.lives, e.lives);
        this.lives -= taken;
        this.emit('leak', { x: e.x, y: e.y, lives: taken });
        if (!this.lives) {
          this.phase = 'lost';
          this.emit('lost');
          return;
        }
      }
    }
  }

  // The drone picks the zombie closest to the farmhouse, leaving alone one that the other drone
  // is already on if there is a choice, and keeps after it until it is gone.
  runDrone(t, dt) {
    const s = this.stats(t), d = t.drone;
    t.cooldown = Math.max(0, t.cooldown - dt * this.haste);
    const near = e => !s.leash || Math.hypot(e.x - t.x, e.y - t.y) <= s.leash; // a crow stays near home
    if (!d.target || d.target.gone || !near(d.target)) {
      const taken = new Set([...this.towers.values()].filter(o => o !== t && o.drone).map(o => o.drone.target));
      const alive = this.enemies.filter(e => !e.gone && near(e)).sort((a, b) => b.d - a.d);
      d.target = alive.find(e => !taken.has(e)) ?? alive[0] ?? null;
    }
    const e = d.target;
    // Hover beside the zombie, the two drones on opposite sides, or head home to the pad.
    const side = t.spotId % 2 ? 1 : -1;
    const aside = s.leash ? 16 : 42; // a crow has to get close
    const goal = e ? { x: e.x - Math.sin(e.angle) * aside * side, y: e.y + Math.cos(e.angle) * aside * side } : t;
    const gx = goal.x - d.x, gy = goal.y - d.y, far = Math.hypot(gx, gy);
    d.flying = !!e || far > 2;
    if (!d.flying) {
      Object.assign(d, { x: t.x, y: t.y, vx: 0, vy: 0 });
      return;
    }
    const pace = Math.min(s.fly, far * 3) / (far || 1), grip = Math.min(1, dt * 5);
    d.vx += (gx * pace - d.vx) * grip;
    d.vy += (gy * pace - d.vy) * grip;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    if (!e) {
      if (far > 12) d.angle = Math.atan2(gy, gx);
      return;
    }
    d.angle = Math.atan2(e.y - d.y, e.x - d.x);
    if (t.cooldown > 0 || Math.hypot(e.x - d.x, e.y - d.y) > s.range) return;
    t.cooldown = 1 / s.rate;
    this.emit(t.type === 'crow' ? 'peck' : 'shot', { tower: t.type, x0: d.x, y0: d.y, x: e.x, y: e.y });
    this.hit(e, s.damage);
  }

  runTower(t, dt) {
    if (t.drone) { this.runDrone(t, dt); return; }
    if (this.stats(t).pay) { t.recoil = Math.max(0, t.recoil - dt * 1.5); return; }
    const s = this.stats(t);
    t.cooldown -= dt * this.haste;
    t.recoil = Math.max(0, t.recoil - dt * 6);
    // Aim at whoever is closest to the farmhouse.
    let target = null;
    for (const e of this.enemies) {
      if (!e.gone && Math.hypot(e.x - t.x, e.y - t.y) <= s.range && (!target || e.d > target.d)) target = e;
    }
    if (!target) { t.cooldown = Math.max(0, t.cooldown); return; }
    const flight = { mortar: 0.7, tar: 0.4, howitzer: 1.1 }[t.type] ?? 0; // only these lob something
    const aim = flight ? this.map.route.at(target.d + this.pace(target) * flight) : target;
    t.angle = Math.atan2(aim.y - t.y, aim.x - t.x);
    if (t.cooldown > 0) return;
    t.cooldown += 1 / s.rate;
    t.recoil = 1;
    if (t.type === 'flame') {
      this.emit('flame', { x: t.x, y: t.y, angle: t.angle, r: s.range, arc: s.arc });
      for (const e of this.enemies) {
        const off = Math.atan2(e.y - t.y, e.x - t.x) - t.angle;
        if (!e.gone && Math.hypot(e.x - t.x, e.y - t.y) <= s.range + e.radius && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) <= s.arc) this.hit(e, s.damage);
      }
    } else if (s.pierce) {
      const dx = Math.cos(t.angle), dy = Math.sin(t.angle);
      this.emit(t.type === 'railgun' ? 'rail' : 'bolt', { x: t.x, y: t.y, angle: t.angle, r: s.range });
      for (const e of this.enemies) {
        const along = (e.x - t.x) * dx + (e.y - t.y) * dy, off = Math.abs((e.y - t.y) * dx - (e.x - t.x) * dy);
        if (!e.gone && along >= 0 && along <= s.range + e.radius && off <= e.radius + 6) this.hit(e, s.damage);
      }
    } else if (t.type === 'bell') {
      this.emit('toll', { x: t.x, y: t.y, r: s.range });
      for (const e of this.enemies) {
        if (e.gone || Math.hypot(e.x - t.x, e.y - t.y) > s.range + e.radius) continue;
        e.stun = Math.max(e.stun, s.stun * (e.type === 'boss' ? 1 : e.slowResist ?? 1)); // a boss half stops instead, see pace
        this.hit(e, s.damage);
      }
    } else if (t.type === 'frost') {
      this.emit('chill', { x: t.x, y: t.y, r: s.range });
      for (const e of this.enemies) {
        if (e.gone || Math.hypot(e.x - t.x, e.y - t.y) > s.range + e.radius) continue;
        e.slow = Math.min(e.slow, 1 - (1 - s.chill) * (e.slowResist ?? 1));
        e.slowLeft = Math.max(e.slowLeft, s.slowTime);
        this.hit(e, s.damage);
      }
    } else if (t.type === 'sunlance') {
      // the beam starts cold on every new zombie
      if (t.held !== target) Object.assign(t, { held: target, since: this.time });
      const heat = 1 + (s.ramp - 1) * Math.min(1, (this.time - t.since) / s.warm);
      this.emit('beam', { x: t.x, y: t.y, x1: target.x, y1: target.y, heat: (heat - 1) / (s.ramp - 1) });
      this.hit(target, s.damage * heat);
    } else if (t.type === 'tesla') {
      const struck = [target];
      while (struck.length < s.chain) {
        const last = struck.at(-1);
        const near = this.enemies.filter(e => !e.gone && !struck.includes(e) && Math.hypot(e.x - last.x, e.y - last.y) <= 80)
          .sort((a, b) => Math.hypot(a.x - last.x, a.y - last.y) - Math.hypot(b.x - last.x, b.y - last.y))[0];
        if (!near) break;
        struck.push(near);
      }
      this.emit('zap', { points: [t, ...struck].map(p => ({ x: p.x, y: p.y })) });
      for (const e of struck) this.hit(e, s.damage);
    } else if (flight) {
      this.shells.push({ type: t.type, x0: t.x, y0: t.y, x: t.x, y: t.y, x1: aim.x, y1: aim.y, t: 0, flight, stats: s });
      this.emit('fire', { tower: t.type });
    } else {
      this.emit('shot', { tower: t.type, x0: t.x, y0: t.y, x: target.x, y: target.y });
      this.hit(target, s.damage);
    }
  }

  moveShells(dt) {
    for (const s of this.shells) {
      s.t = Math.min(1, s.t + dt / s.flight);
      s.x = s.x0 + (s.x1 - s.x0) * s.t;
      s.y = s.y0 + (s.y1 - s.y0) * s.t;
      if (s.t < 1) continue;
      this.emit(s.type === 'tar' ? 'tar' : 'blast', { x: s.x, y: s.y, r: s.stats.splash });
      for (const e of this.enemies) {
        if (e.gone || Math.hypot(e.x - s.x, e.y - s.y) > s.stats.splash + e.radius * 0.5) continue;
        if (s.stats.slow) {
          e.slow = Math.min(e.slow, 1 - (1 - s.stats.slow) * (e.slowResist ?? 1));
          e.slowLeft = Math.max(e.slowLeft, s.stats.slowTime);
        }
        this.hit(e, s.stats.damage);
      }
    }
    this.shells = this.shells.filter(s => s.t < 1);
  }

  // Whether a protective zombie, other than itself, stands close enough to shield this one.
  guarded(e) {
    return this.enemies.some(o => o !== e && !o.gone && o.mods?.includes('protective') && Math.hypot(o.x - e.x, o.y - e.y) <= MODIFIERS.protective.reach);
  }

  // `piercing` damage ignores shields.
  hit(e, damage, piercing = false) {
    if (e.gone) return;
    e.hp -= !piercing && this.guarded(e) ? damage * (1 - this.modifier('protective', 'guard')) : damage;
    e.hurt = 0.1;
    if (e.hp > 0) return;
    e.gone = true;
    this.earn(e.bounty);
    this.kills++;
    this.emit('kill', { x: e.x, y: e.y, enemy: e.type, bounty: e.bounty, radius: e.radius });
    if (e.mods?.includes('brood')) {
      const { young, share } = MODIFIERS.brood, count = Math.round(young * this.difficulty.power);
      for (let i = 0; i < count; i++) this.births.push({ d: Math.max(0, e.d - 12 * i), toughness: e.toughness * share });
    }
    const { reach, most } = MODIFIERS.bloodthirsty;
    for (const o of this.enemies) {
      if (o.gone || !o.mods?.includes('bloodthirsty') || Math.hypot(o.x - e.x, o.y - e.y) > reach) continue;
      const haste = this.modifier('bloodthirsty', 'haste');
      o.rage = Math.min(o.rage + haste, haste * most);
      o.hp = Math.min(o.maxHp, o.hp + o.maxHp * this.modifier('bloodthirsty', 'heal'));
      this.emit('feed', { x: o.x, y: o.y, r: o.radius });
    }
  }

  // Mines pay halfway through a wave and at its end; farms only at the end.
  payOut(atEnd) {
    for (const t of this.towers.values()) {
      const { pay, harvest } = this.stats(t);
      if (!pay || (harvest && !atEnd)) continue;
      this.earn(pay);
      t.recoil = 1;
      this.emit('payout', { x: t.x, y: t.y, amount: pay });
    }
  }

  endWave() {
    this.payOut(true);
    const won = this.wave === this.waves.length;
    const crystals = this.difficulty.crystals + this.bonus.crystals + (won ? this.winCrystals : 0);
    this.crystals += crystals;
    this.emit('crystals', { amount: crystals });
    if (won) {
      this.phase = 'won';
      this.emit('won');
      return;
    }
    const bonus = 25 + this.wave * 10;
    this.earn(bonus);
    this.phase = 'break';
    this.breakLeft = BREAK_SECONDS;
    this.emit('clear', { bonus, crystals });
  }
}
