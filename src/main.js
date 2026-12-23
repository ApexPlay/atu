// Connects the rules, the drawing and the controls.
import { node, stars } from './campaign.js';
import { Game } from './game.js';
import { Renderer } from './render.js';
import { TOWERS, ENEMIES, MODIFIERS, DIFFICULTIES } from './config.js';
import { BOOSTS } from './progress.js';
import { initHome, showHome, leaveHome, isHome, homeKey, towerIcon } from './home.js';
import { worldKey, focusWorld } from './world.js';
import { icon } from './icons.js';
import * as sound from './sound.js';
import * as save from './save.js';

const $ = id => document.getElementById(id);
const STEP = 1 / 60;
const types = Object.keys(TOWERS);
let game, renderer, here = save.at(), difficulty = 'medium', speed = 1, paused = false, stock = save.boosts(), bannerTimer;
// selected: chosen spot id. armed: tower type waiting for a spot. preview: type under the pointer.
const ui = { selected: null, armed: null, hover: null, preview: null };

function newGame() {
  let { level } = node(here);
  if (level.prize && save.won()[here]) level = { ...level, prize: 0 }; // a quest's prize is paid once
  game = new Game(level, difficulty, save.upgrades(), save.loadout());
  $('map').setAttribute('aria-label', `Bird's-eye map of ${level.name}. Press Q and E to move between tower spots.`);
  for (const b of $('shop').children) b.hidden = !game.allows(b.dataset.type);
  const shown = [...$('shop').children].filter(b => !b.hidden);
  $('shop').style.setProperty('--n', shown.length);
  stock = save.boosts();
  renderer = new Renderer($('map'), game.map);
  Object.assign(ui, { selected: null, armed: null, hover: null, preview: null });
  paused = false;
  game.rollModifiers(Math.random() * 2 ** 32); // different ones every game
  $('end').hidden = true;
  $('banner').classList.remove('show');
  fit();
  refresh();
}

function goHome() {
  here = save.at();
  showHome('play');
  focusWorld();
}

function choose(nodeId, id) {
  here = nodeId;
  difficulty = id;
  leaveHome();
  newGame();
  banner(`${game.name}: ${DIFFICULTIES[id].name}`);
}

function fit() {
  const { clientWidth, clientHeight } = $('stage'); // without the home screen's top border
  renderer.resize(clientWidth, clientHeight);
}

function banner(text, big) {
  $('banner').textContent = text;
  $('banner').className = big ? 'show big' : 'show';
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => $('banner').classList.remove('show'), big ? 3200 : 2000);
}

const met = new Set(); // modifiers already explained since the page opened
function explain(id) {
  met.add(id);
  banner(`${MODIFIERS[id].name}: ${MODIFIERS[id].text.toLowerCase()}`);
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => $('banner').classList.remove('show'), 3500);
}

// ---------- Panels ----------

const text = (id, v) => { if ($(id).textContent !== String(v)) $(id).textContent = v; };

const SITES = {
  ground: { pick: 'a paved spot', empty: 'Pick a tower to build here.' },
  roof: { pick: 'a space on the farmhouse roof', empty: 'Only a drone pad fits up here.' },
  gold: { pick: 'a gold patch', empty: 'Only a gold mine fits here.' },
};
const placeFor = type => SITES[TOWERS[type].site].pick;

function describe(stats) {
  if (stats.pay) return `pays ${stats.pay} gold ${stats.harvest ? 'after each wave' : 'twice per wave'}`;
  const bits = [`${stats.damage} damage`, `${+stats.rate.toFixed(2)} shots/s`, `${stats.leash ?? stats.range} range`];
  if (stats.fly && !stats.leash) bits.push('flies anywhere');
  if (stats.pierce) bits.push('pierces a line');
  if (stats.chill) bits.push(`slows all by ${Math.round((1 - stats.chill) * 100)}%`);
  if (stats.ramp) bits.push(`heats up to ${stats.ramp}x`);
  if (stats.stun) bits.push(`stuns for ${stats.stun}s`);
  if (stats.arc) bits.push('burns a whole cone');
  if (stats.chain) bits.push(`jumps to ${stats.chain} zombies`);
  if (stats.slow) bits.push(`slows by ${Math.round((1 - stats.slow) * 100)}%`);
  return bits.join(', ');
}

function waveSummary(wave) {
  const n = {};
  for (const g of wave.groups) n[g.type] = (n[g.type] || 0) + g.count;
  return Object.entries(n).map(([t, c]) => (t === 'boss' ? ENEMIES.boss.name : `${c} ${ENEMIES[t].name.toLowerCase()}${c > 1 ? 's' : ''}`)).join(', ');
}

// The modifiers in the wave being fought, or in the next one during a break.
function refreshModifiers() {
  const n = {}, wave = game.phase === 'wave' ? game.wave - 1 : game.wave;
  if (!game.over) for (const id of game.modifiers[wave]?.flat() ?? []) n[id] = (n[id] || 0) + 1;
  for (const li of $('mods').children) {
    li.hidden = !n[li.dataset.id];
    const count = li.querySelector('i');
    if (count.textContent !== String(n[li.dataset.id])) count.textContent = n[li.dataset.id];
  }
}

function refresh() {
  refreshModifiers();
  text('lives', game.lives);
  text('gold', game.gold);
  text('wave', `${game.wave} of ${game.waves.length}`);

  const tower = game.towers.get(ui.selected), shut = game.locked.has(ui.selected);
  $('shop').hidden = !!tower || shut;
  $('detail').hidden = !tower && !shut;
  $('sell').hidden = shut;
  if (shut) {
    const cost = game.slotCost(ui.selected);
    text('dName', game.map.spots[ui.selected].site === 'roof' ? 'Locked drone slot' : 'Locked tower slot');
    text('dStats', 'Buy it to build here. It stays open until this game ends.');
    text('dNext', '');
    text('upgrade', game.gold < cost ? `Need ${cost - game.gold} more gold` : `Buy slot for ${cost}`);
    $('upgrade').disabled = game.gold < cost || game.over;
  }
  if (tower) {
    const cost = game.upgradeCost(tower);
    text('dName', `${TOWERS[tower.type].name}, level ${tower.level + 1}`);
    text('dStats', describe(game.stats(tower)));
    text('dNext', cost ? `Next: ${describe(game.levels[tower.type][tower.level + 1])}` : 'Fully upgraded');
    text('upgrade', cost ? `Upgrade for ${cost}` : 'Top level');
    $('upgrade').disabled = !cost || game.gold < cost || game.over;
    text('sell', `Sell for ${game.sellValue(tower)}`);
    $('sell').disabled = game.over;
  }
  for (const b of $('shop').children) {
    b.classList.toggle('poor', game.gold < game.placeCost(b.dataset.type));
    b.lastChild.textContent = game.placeCost(b.dataset.type);
    b.setAttribute('aria-pressed', ui.armed === b.dataset.type);
  }

  $('boostBar').hidden = !Object.values(stock).some(Boolean);
  for (const b of $('boostBar').children) {
    const { id } = b.dataset;
    b.hidden = !stock[id];
    b.disabled = !game.canBoost(id);
    b.lastChild.textContent = stock[id];
  }

  const next = game.waves[game.wave];
  const show = ui.armed || ui.preview, spot = game.map.spots[ui.selected];
  if (shut && !game.over) text('hint', 'This slot is locked.');
  else if (show && !tower && !game.over) text('hint', `${TOWERS[show].blurb}. ${ui.armed ? 'Now pick' : 'Goes on'} ${placeFor(show)}.`);
  else if (spot && !tower && !game.over) text('hint', SITES[spot.site].empty);
  else if (game.phase === 'ready') text('hint', 'Pick a paved spot, then a tower.');
  else if (game.phase === 'wave') text('hint', `${game.enemies.length + game.queue.length} zombies left in this wave.`);
  else if (game.phase === 'break') text('hint', `Next: ${waveSummary(next)}.`);
  else text('hint', game.phase === 'won' ? 'Every wave beaten.' : 'The zombies got in.');
  $('go').disabled = !game.canStartWave;
  const boss = next?.boss;
  text('go', game.phase === 'ready' ? 'Start wave 1' : game.phase === 'break'
    ? `${boss ? 'Boss wave' : `Wave ${game.wave + 1}`} in ${Math.ceil(game.breakLeft)}s${game.earlyBonus ? ` (now: +${game.earlyBonus})` : ''}`
    : game.waves[game.wave - 1]?.boss ? 'Boss wave' : `Wave ${game.wave} running`);
  text('pause', paused ? 'Resume' : 'Pause');
  $('pause').setAttribute('aria-pressed', paused);
  text('speed', `${speed}x speed`);

  const b = game.boss;
  $('bossBar').hidden = !b;
  if (b) $('bossFill').style.width = `${Math.max(0, b.hp / b.maxHp * 100)}%`;
}

for (const type of types) {
  const t = TOWERS[type], b = document.createElement('button');
  b.dataset.type = type;
  b.title = `${t.blurb}. ${describe(t.levels[0])}. Goes on ${placeFor(type)}.`;
  const icon = towerIcon(type);
  const label = document.createElement('span');
  label.innerHTML = '<b></b><small></small>';
  label.firstChild.textContent = t.name;
  label.lastChild.textContent = t.blurb;
  const cost = document.createElement('i');
  b.append(icon, label, cost);
  b.onclick = () => pickType(type);
  b.onpointerenter = () => { ui.preview = type; };
  b.onpointerleave = () => { ui.preview = null; };
  $('shop').append(b);
}

for (const [id, b] of Object.entries(BOOSTS)) {
  const button = document.createElement('button');
  button.dataset.id = id;
  button.title = `${b.text}. Once per wave.`;
  button.innerHTML = `${icon(id)}<span></span><i></i>`;
  button.querySelector('span').textContent = b.name;
  button.onclick = () => {
    if (game.canBoost(id) && save.takeBoost(id)) game.useBoost(id);
    stock = save.boosts();
    refresh();
  };
  $('boostBar').append(button);
}

for (const [id, m] of Object.entries(MODIFIERS)) {
  const li = document.createElement('li'), b = document.createElement('button');
  li.dataset.id = id;
  b.title = m.text;
  b.setAttribute('aria-label', `${m.name}: ${m.text.toLowerCase()}`);
  b.innerHTML = `<svg viewBox="-7 -7 14 14" aria-hidden="true"><path d="${m.mark}" fill="${m.color}"/></svg><span></span><i></i>`;
  b.querySelector('span').textContent = m.name;
  b.onclick = () => explain(id);
  li.append(b);
  $('mods').append(li);
}

// ---------- Controls ----------

function tryBuild(spot, type) {
  if (!game.allows(type)) banner('Not available in this game');
  else if (!game.fits(spot, type)) banner(`${TOWERS[type].name}: pick ${placeFor(type)}`);
  else if (game.build(spot, type)) {
    ui.selected = spot; ui.armed = null; ui.preview = null;
  } else if (!game.over) banner(`You need ${game.placeCost(type)} gold`);
}

function pickType(type) {
  if (ui.selected !== null && !game.locked.has(ui.selected) && !game.towers.has(ui.selected) && game.fits(ui.selected, type)) tryBuild(ui.selected, type);
  else { ui.armed = ui.armed === type ? null : type; ui.selected = null; }
  refresh();
}

function pickSpot(id) {
  if (id !== null && ui.armed && !game.locked.has(id) && !game.towers.has(id)) tryBuild(id, ui.armed);
  else { ui.selected = id === ui.selected ? null : id; ui.armed = null; }
  refresh();
}

function spotAt(ev) {
  const p = renderer.toMap(ev.clientX, ev.clientY);
  const reach = Math.max(25, 22 / renderer.scale); // stays finger-sized on small screens
  let best = null, near = reach;
  for (const s of game.map.spots) {
    const d = Math.hypot(s.x - p.x, s.y - p.y);
    if (d < near) { near = d; best = s.id; }
  }
  return best;
}

const act = {
  go: () => game.startWave(),
  pause: () => { if (!game.over) paused = !paused; },
  speed: () => { speed = speed === 3 ? 1 : speed + 1; },
  mute: () => {
    const m = $('mute').getAttribute('aria-pressed') !== 'true';
    $('mute').setAttribute('aria-pressed', m);
    $('mute').textContent = m ? 'Sound off' : 'Sound on';
    sound.setMuted(m);
  },
  upgrade: () => (game.locked.has(ui.selected) ? game.unlock(ui.selected) : game.upgrade(ui.selected)),
  sell: () => game.sell(ui.selected),
  close: () => { ui.selected = ui.armed = null; },
  again: newGame,
  change: goHome,
};
for (const [id, fn] of Object.entries(act)) $(id).onclick = () => { fn(); refresh(); };

$('map').onclick = ev => pickSpot(spotAt(ev));
$('map').onpointermove = ev => {
  ui.hover = ev.pointerType === 'mouse' ? spotAt(ev) : null;
  $('map').style.cursor = ui.hover === null ? 'default' : 'pointer';
};
$('map').onpointerleave = () => { ui.hover = null; };
addEventListener('pointerdown', sound.unlock);
addEventListener('keydown', ev => {
  sound.unlock();
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const k = ev.key.toLowerCase(), n = game.map.spots.length;
  if (isHome()) {
    if (worldKey(ev.key)) ev.preventDefault();
    else homeKey(k);
    return;
  }
  const usable = types.filter(t => game.allows(t));
  if (usable[k - 1]) pickType(usable[k - 1]);
  else if (k === 'q' || k === 'e') { // walk through the spots without a mouse
    ui.selected = ui.selected === null ? 0 : (ui.selected + (k === 'e' ? 1 : n - 1)) % n;
    ui.armed = null;
  } else if (k === 'n') act.go();
  else if (k === 'p') act.pause();
  else if (k === 'u') act.upgrade();
  else if (k === 'x') act.sell();
  else if (k === 'escape') act.close();
  else return;
  refresh();
});

// ---------- Loop ----------

function handle(e) {
  renderer.note(e);
  sound.play(e);
  if (e.type === 'wave') banner(e.boss ? `Boss wave: ${ENEMIES.boss.name}` : `Wave ${e.number}`, e.boss);
  if (e.type === 'spawn') {
    const fresh = e.mods.find(id => !met.has(id));
    if (fresh) explain(fresh);
  }
  if (e.type === 'crystals') save.addCrystals(e.amount); // banked at once, so closing the page loses nothing
  if (e.type === 'clear') banner(`Wave cleared: +${e.bonus} gold, +${e.crystals} crystal${e.crystals > 1 ? 's' : ''}`);
  if (e.type === 'boost') banner(BOOSTS[e.id].name);
  if (e.type === 'leak') { $('livesBox').classList.remove('hit'); void $('livesBox').offsetWidth; $('livesBox').classList.add('hit'); }
  if (e.type === 'won' || e.type === 'lost') {
    const won = e.type === 'won';
    const earned = won ? stars(game.lives, game.maxLives) : 0;
    if (won) save.recordWin(here, earned, difficulty);
    text('endTitle', won ? `${game.name} is safe` : `${game.name} has fallen`);
    text('endText', won ? `You beat ${game.difficulty.name}.` : `You lost on ${game.difficulty.name}.`);
    $('endStars').hidden = !won;
    $('endStars').innerHTML = `${'★'.repeat(earned)}<em>${'★'.repeat(3 - earned)}</em>`;
    $('endStars').setAttribute('aria-label', `${earned} of 3 stars`);
    const seconds = Math.round(game.time);
    $('endList').replaceChildren(...[
      ['Gold Earned', game.earned],
      ['Enemies Killed', game.kills],
      ['Waves Beaten', `${won ? game.wave : game.wave - 1} of ${game.waves.length}`],
      ['Lives Left', `${game.lives} of ${game.maxLives}`],
      ['Towers Placed', game.placed],
      ['Crystals Earned', won && game.winCrystals ? `${game.crystals} (${game.winCrystals} for winning)` : game.crystals],
      ['Total Crystals', save.crystals()],
      ['Time', `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`],
    ].map(([name, value]) => {
      const li = document.createElement('li'), b = document.createElement('b');
      b.textContent = value;
      li.append(`${name}: `, b);
      return li;
    }));
    $('banner').classList.remove('show');
    $('end').hidden = false;
    $('again').focus();
  }
}

let then = performance.now(), owed = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - then) / 1000);
  then = now;
  if (!paused) owed += dt * speed;
  while (owed >= STEP) { game.update(STEP); owed -= STEP; }
  for (const e of game.events.splice(0)) handle(e);
  renderer.draw(game, ui, paused ? 0 : dt);
  refresh();
  requestAnimationFrame(frame);
}

initHome(choose);
newGame(); // the loop always has a game, even behind the level map
goHome();
new ResizeObserver(fit).observe($('stage'));
requestAnimationFrame(frame);
window.atu = { get game() { return game; }, ui }; // for poking at the game from the console
