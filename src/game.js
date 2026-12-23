// The rules of the game. No drawing and no page access, so tests can run it in Node.
import { DIFFICULTIES, TOWERS, ENEMIES, START_GOLD, START_LIVES, SELL_RATE, BREAK_SECONDS, EARLY_GOLD_PER_SECOND, TILE } from './config.js';
import { generateMap } from './mapgen.js';

// Adds `percent` more zombies to a wave, rounded down over the whole wave. The extras are shared
// out in proportion to the group sizes, and never include a second boss.
export function enlarge(wave, percent) {
  const groups = wave.groups.map(g => ({ ...g }));
  const total = groups.reduce((n, g) => n + g.count, 0);
  const open = groups.filter(g => g.type !== 'boss').map(g => ({ g, base: g.count }));
  for (let extra = Math.floor(total * percent / 100); extra > 0 && open.length; extra--) {
    open.reduce((a, b) => ((b.g.count + 1) / b.base < (a.g.count + 1) / a.base ? b : a)).g.count++;
  }
  return { ...wave, groups };
}

export class Game {
  constructor(level, difficulty = 'medium') {
    this.difficulty = DIFFICULTIES[difficulty];
    this.map = generateMap(level);
    this.waves = level.waves.slice(0, this.difficulty.waves).map(w => enlarge(w, this.difficulty.extra));
    this.gold = START_GOLD;
    this.lives = START_LIVES;
    this.wave = 0; // how many waves have been started
    this.phase = 'ready'; // ready, wave, break, won, lost
    this.breakLeft = 0;
    this.time = 0;
    this.kills = 0;
    this.earned = 0; // bounties and bonuses, not the starting gold or money back from sales
    this.placed = 0; // towers built
    this.crystals = 0; // earned in this game, kept by the player whether they win or lose
    this.enemies = [];
    this.towers = new Map(); // spot id -> tower
    this.shells = [];
    this.queue = []; // zombies still to come out of the crypt
    this.events = []; // drained by the renderer and the sounds
    this.nextId = 1;
    this.exit = this.map.route.length - TILE; // the farmhouse door
  }

  get over() { return this.phase === 'won' || this.phase === 'lost'; }
  get canStartWave() { return this.phase === 'ready' || this.phase === 'break'; }
  get earlyBonus() { return this.phase === 'break' ? Math.floor(this.breakLeft * EARLY_GOLD_PER_SECOND) : 0; }
  get boss() { return this.enemies.find(e => e.type === 'boss'); }

  emit(type, data) { this.events.push({ type, ...data }); }

  earn(amount) {
    this.gold += amount;
    this.earned += amount;
  }

  startWave() {
    if (!this.canStartWave) return false;
    this.earn(this.earlyBonus);
    const wave = this.waves[this.wave++];
    this.queue = wave.groups
      .flatMap(g => Array.from({ length: g.count }, (_, i) => ({ type: g.type, hp: (wave.toughness ?? 1) * this.difficulty.health, at: this.time + (g.delay || 0) + i * g.gap })))
      .sort((a, b) => a.at - b.at);
    this.half = Math.floor(this.queue.length / 2); // the mines pay once this many are left to come
    this.phase = 'wave';
    this.emit('wave', { number: this.wave, boss: !!wave.boss });
    return true;
  }

  placeCost(type) { return Math.round(TOWERS[type].levels[0].cost * this.difficulty.cost); }
  stats(tower) { return TOWERS[tower.type].levels[tower.level]; }
  upgradeCost(tower) { return TOWERS[tower.type].levels[tower.level + 1]?.cost ?? null; }
  sellValue(tower) { return Math.floor(tower.spent * SELL_RATE); }

  // Towers go on the paved spots, drone pads on the roof and mines on the gold patches.
  fits(spotId, type) { return !!TOWERS[type] && this.map.spots[spotId]?.site === TOWERS[type].site; }

  build(spotId, type) {
    const spot = this.map.spots[spotId], cost = TOWERS[type] && this.placeCost(type);
    if (!spot || !cost || !this.fits(spotId, type) || this.over || this.towers.has(spotId) || this.gold < cost) return false;
    this.gold -= cost;
    const tower = { spotId, type, level: 0, spent: cost, x: spot.x, y: spot.y, angle: -Math.PI / 2, cooldown: 0, recoil: 0 };
    if (type === 'drone') tower.drone = { x: spot.x, y: spot.y, vx: 0, vy: 0, angle: -Math.PI / 2, target: null, flying: false };
    this.towers.set(spotId, tower);
    if (type !== 'mine') this.placed++;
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

  spawn(type, d = 0, toughness = 1) {
    const hp = ENEMIES[type].hp * toughness;
    const e = { id: this.nextId++, type, ...ENEMIES[type], hp, maxHp: hp, toughness, speed: ENEMIES[type].speed * this.difficulty.speed, d, slow: 1, slowLeft: 0, hurt: 0 };
    e.summonIn = e.summon?.every;
    Object.assign(e, this.map.route.at(d));
    this.enemies.push(e);
    this.emit('spawn', { enemy: type });
  }

  update(dt) {
    if (this.over) return;
    this.time += dt;
    if (this.phase === 'break' && (this.breakLeft -= dt) <= 0) {
      this.breakLeft = 0;
      this.startWave();
    }
    while (this.queue.length && this.queue[0].at <= this.time) {
      const z = this.queue.shift();
      this.spawn(z.type, 0, z.hp);
    }
    if (this.phase === 'wave' && this.half !== null && this.queue.length <= this.half) {
      this.half = null;
      this.payMines();
    }
    this.moveEnemies(dt);
    if (this.over) return;
    for (const t of this.towers.values()) this.runTower(t, dt);
    this.moveShells(dt);
    this.enemies = this.enemies.filter(e => !e.gone);
    if (this.phase === 'wave' && !this.queue.length && !this.enemies.length) this.endWave();
  }

  moveEnemies(dt) {
    for (const e of [...this.enemies]) {
      e.hurt = Math.max(0, e.hurt - dt);
      if ((e.slowLeft -= dt) <= 0) e.slow = 1;
      e.d += e.speed * e.slow * dt;
      Object.assign(e, this.map.route.at(e.d));
      if (e.summon && (e.summonIn -= dt) <= 0) {
        e.summonIn = e.summon.every;
        for (let i = 0; i < e.summon.count; i++) this.spawn(e.summon.type, Math.max(0, e.d - 14 * (i + 1)), e.toughness);
        this.emit('summon', { x: e.x, y: e.y });
      }
      if (e.d >= this.exit) {
        e.gone = true;
        this.lives = Math.max(0, this.lives - e.lives);
        this.emit('leak', { x: e.x, y: e.y, lives: e.lives });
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
    t.cooldown = Math.max(0, t.cooldown - dt);
    if (!d.target || d.target.gone) {
      const taken = new Set([...this.towers.values()].filter(o => o !== t && o.drone).map(o => o.drone.target));
      const alive = this.enemies.filter(e => !e.gone).sort((a, b) => b.d - a.d);
      d.target = alive.find(e => !taken.has(e)) ?? alive[0] ?? null;
    }
    const e = d.target;
    // Hover beside the zombie, the two drones on opposite sides, or head home to the pad.
    const side = t.spotId % 2 ? 1 : -1;
    const goal = e ? { x: e.x - Math.sin(e.angle) * 42 * side, y: e.y + Math.cos(e.angle) * 42 * side } : t;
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
    this.emit('shot', { tower: 'drone', x0: d.x, y0: d.y, x: e.x, y: e.y });
    this.hit(e, s.damage);
  }

  runTower(t, dt) {
    if (t.drone) { this.runDrone(t, dt); return; }
    if (t.type === 'mine') { t.recoil = Math.max(0, t.recoil - dt * 1.5); return; }
    const s = this.stats(t);
    t.cooldown -= dt;
    t.recoil = Math.max(0, t.recoil - dt * 6);
    // Aim at whoever is closest to the farmhouse.
    let target = null;
    for (const e of this.enemies) {
      if (!e.gone && Math.hypot(e.x - t.x, e.y - t.y) <= s.range && (!target || e.d > target.d)) target = e;
    }
    if (!target) { t.cooldown = Math.max(0, t.cooldown); return; }
    const flight = t.type === 'gunner' ? 0 : t.type === 'mortar' ? 0.7 : 0.4;
    const aim = flight ? this.map.route.at(target.d + target.speed * target.slow * flight) : target;
    t.angle = Math.atan2(aim.y - t.y, aim.x - t.x);
    if (t.cooldown > 0) return;
    t.cooldown += 1 / s.rate;
    t.recoil = 1;
    if (flight) {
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
      this.emit(s.type === 'mortar' ? 'blast' : 'tar', { x: s.x, y: s.y, r: s.stats.splash });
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

  hit(e, damage) {
    if (e.gone) return;
    e.hp -= damage;
    e.hurt = 0.1;
    if (e.hp > 0) return;
    e.gone = true;
    this.earn(e.bounty);
    this.kills++;
    this.emit('kill', { x: e.x, y: e.y, enemy: e.type, bounty: e.bounty, radius: e.radius });
  }

  payMines() {
    for (const t of this.towers.values()) {
      if (t.type !== 'mine') continue;
      const { pay } = this.stats(t);
      this.earn(pay);
      t.recoil = 1;
      this.emit('payout', { x: t.x, y: t.y, amount: pay });
    }
  }

  endWave() {
    this.payMines();
    const won = this.wave === this.waves.length;
    const crystals = this.difficulty.crystals + (won ? this.difficulty.winCrystals : 0);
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
