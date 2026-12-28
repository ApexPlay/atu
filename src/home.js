// The home screen: travel the level map, spend crystals on the skill tree, or stock up on boosts.
import { DIFFICULTIES, TOWERS, TOWER_SLOTS, VERSION } from './config.js';
import { drawTower } from './render.js';
import { UPGRADES, BOOSTS, unlocked, bonuses } from './progress.js';
import { rng } from './mapgen.js';
import { icon } from './icons.js';
import * as save from './save.js';
import * as sound from './sound.js';
import { buildWorld, refreshWorld, shown } from './world.js';

const $ = id => document.getElementById(id);
const TABS = ['play', 'upgrades', 'towers', 'boosts'];
const ROWS = 5;
const START = [50, 0]; // where the farmhouse sits in the tree
let chosen = null; // upgrade shown in the bar under the tree

export const isHome = () => !!document.body.dataset.home;

export function showHome(tab = 'play') {
  document.body.dataset.home = tab;
  for (const t of TABS) {
    $(`tab-${t}`).setAttribute('aria-selected', t === tab);
    $(`tab-${t}`).tabIndex = t === tab ? 0 : -1;
    $(t).hidden = t !== tab;
  }
  refreshHome();
  if (tab === 'upgrades') paintSpace();
  if (tab === 'play') refreshWorld();
}

export function leaveHome() {
  delete document.body.dataset.home;
  for (const t of TABS) $(t).hidden = true;
}

function refreshHome() {
  const have = save.crystals(), owned = save.upgrades(), stock = save.boosts();
  $('total').textContent = have;

  for (const b of $('stars').children) {
    const id = b.dataset.id;
    if (!id) continue;
    const state = owned.includes(id) ? 'owned' : !unlocked(id, owned) ? 'locked' : have >= UPGRADES[id].cost ? 'ready' : 'open';
    b.dataset.state = state;
    b.setAttribute('aria-pressed', id === chosen);
    b.querySelector('i').textContent = state === 'owned' ? 'Owned' : UPGRADES[id].cost;
  }
  for (const line of $('links').children) {
    const from = line.dataset.from, on = !from || owned.includes(from);
    line.setAttribute('class', owned.includes(line.dataset.to) ? 'lit' : on ? 'near' : '');
  }

  const u = UPGRADES[chosen], done = owned.includes(chosen);
  $('buyUpgrade').hidden = !u || done;
  $('uName').textContent = u ? u.name : `${owned.length} of ${Object.keys(UPGRADES).length} upgrades owned`;
  if (!u) $('uText').textContent = 'Pick a star. Upgrades last for good, on every difficulty.';
  else {
    const missing = u.needs.filter(n => !owned.includes(n)).map(n => UPGRADES[n].name);
    $('uText').textContent = `${u.text}.${done ? ' You own this.' : missing.length ? ` Unlock ${missing.join(' and ')} first.` : ''}`;
    $('buyUpgrade').textContent = missing.length ? 'Locked' : have < u.cost ? `Need ${u.cost - have} more` : `Unlock for ${u.cost}`;
    $('buyUpgrade').disabled = missing.length > 0 || have < u.cost;
  }

  const bought = save.towers(), loadout = save.loadout(), open = save.slots(), full = loadout.length >= open;
  refreshSlots(loadout, open, have);
  for (const card of $('armory').children) {
    const id = card.dataset.id, price = TOWERS[id].price, b = card.querySelector('button');
    const mine = !price || bought.includes(id), on = loadout.includes(id);
    card.querySelector('.stock').textContent = on ? 'Equipped' : mine ? 'Owned' : '';
    b.textContent = !mine ? `Buy for ${price}` : on ? 'Remove' : full ? 'Slots full' : 'Equip';
    b.className = mine && on ? '' : 'main';
    b.disabled = !mine ? have < price : !on && full;
    b.setAttribute('aria-label', !mine ? `Buy ${TOWERS[id].name} for ${price} crystals` : `${on ? 'Remove' : 'Equip'} ${TOWERS[id].name}`);
  }

  for (const card of $('stall').children) {
    const id = card.dataset.id, b = card.querySelector('button');
    card.querySelector('.stock').textContent = `You have ${stock[id]}`;
    b.disabled = have < BOOSTS[id].cost;
  }
}

function element(tag, props = {}, ...children) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children);
  return e;
}

// The choices offered on entering a node, filled in for that node by describeDifficulties.
function buildDifficulties(onPlay) {
  for (const [id, d] of Object.entries(DIFFICULTIES)) {
    const b = element('button', { onclick: () => onPlay(shown(), id) },
      element('b', { textContent: d.name }), element('small', { className: 'note' }), element('small', { className: 'reward' }));
    b.dataset.level = id;
    $('levels').append(b);
  }
}

function describeDifficulties({ id: nodeId, level }) {
  const percent = (value, more, less) => (value === 1 ? null : `${Math.round(Math.abs(value - 1) * 100)}% ${value > 1 ? more : less}`);
  const extra = bonuses(save.upgrades()).crystals, prize = level.prize && !save.won()[nodeId] ? level.prize : 0;
  for (const b of $('levels').children) {
    const id = b.dataset.level, d = DIFFICULTIES[id], each = d.crystals + extra, lives = level.rules?.lives ?? d.lives;
    b.querySelector('.note').textContent = [
      `${Math.min(d.waves, level.waves.length)} waves`,
      `${lives} ${lives === 1 ? 'life' : 'lives'}`,
      percent(d.cost, 'pricier towers', 'cheaper towers'),
      percent(d.health, 'more zombie health', 'less zombie health'),
      percent(d.speed, 'faster zombies', 'slower zombies'),
      `${d.modified}% of zombies modified`,
      d.extra ? `${Math.abs(d.extra)}% ${d.extra > 0 ? 'more' : 'fewer'} zombies` : null,
    ].filter(Boolean).join(', ') + (id === 'medium' ? ', standard prices and zombies' : '');
    const win = level.prize ? prize : d.winCrystals;
    b.querySelector('.reward').textContent = `${each} crystal${each > 1 ? 's' : ''} per wave${win ? `, ${win} more for ${level.prize ? 'the first win' : 'winning'}` : ''}`;
  }
}

function buildTree() {
  const place = ([x, row]) => [x, (row + 0.42) / ROWS * 100];
  const star = (at, name, picture) => {
    const [x, y] = place(at);
    const b = element('button', { style: `left:${x}%;top:${y}%` }, element('span', { innerHTML: icon(picture) }), element('b', { textContent: name }), element('i'));
    $('stars').append(b);
    return b;
  };
  const link = (from, to, a, b) => {
    const [x1, y1] = place(a), [x2, y2] = place(b);
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    for (const [k, v] of Object.entries({ x1, y1, x2, y2 })) line.setAttribute(k, v);
    if (from) line.dataset.from = from;
    line.dataset.to = to;
    $('links').append(line);
  };
  const farm = star(START, 'Harrow Farm', 'home');
  farm.dataset.state = 'owned';
  farm.onclick = () => { chosen = null; refreshHome(); };
  for (const [id, u] of Object.entries(UPGRADES)) {
    if (!u.needs.length) link('', id, START, u.at);
    for (const n of u.needs) link(n, id, UPGRADES[n].at, u.at);
    const b = star(u.at, u.name, u.icon);
    b.dataset.id = id;
    b.onclick = () => { chosen = id; refreshHome(); };
  }
  $('buyUpgrade').onclick = () => {
    if (save.buyUpgrade(chosen)) sound.play({ type: 'unlock' });
    refreshHome();
    $('stars').querySelector(`[data-id=${chosen}]`).focus();
  };
}

// A picture of a tower as it looks on the map.
export function towerIcon(type) {
  const canvas = element('canvas', { width: 96, height: 96 });
  const c = canvas.getContext('2d');
  c.scale(2, 2);
  drawTower(c, { type, level: 0, x: 23, y: 25, angle: -Math.PI / 4, recoil: 0 });
  return canvas;
}

// The row of equip slots above the tower list. Redrawn whenever it changes.
function refreshSlots(loadout, open, have) {
  const slots = Array.from({ length: TOWER_SLOTS.open + 1 }, (_, i) => {
    const id = loadout[i];
    if (i >= open) {
      const b = element('button', { className: 'locked', disabled: have < TOWER_SLOTS.price, onclick: () => {
        if (save.buySlot()) sound.play({ type: 'unlock' });
        refreshHome();
      } }, element('span', { innerHTML: icon('lock') }), element('b', { textContent: `Unlock for ${TOWER_SLOTS.price}` }));
      b.setAttribute('aria-label', `Unlock the fifth tower slot for ${TOWER_SLOTS.price} crystals`);
      return b;
    }
    if (!id) return element('button', { className: 'empty', disabled: true }, element('span'), element('b', { textContent: 'Empty' }));
    const b = element('button', { onclick: () => { save.unequip(id); refreshHome(); } }, element('span', {}, towerIcon(id)), element('b', { textContent: TOWERS[id].name }));
    b.setAttribute('aria-label', `Remove ${TOWERS[id].name} from slot ${i + 1}`);
    return b;
  });
  $('slots').replaceChildren(...slots.map(b => element('li', {}, b)));
}

function buildArmory() {
  for (const [id, t] of Object.entries(TOWERS).sort((a, b) => (a[1].price ?? 0) - (b[1].price ?? 0))) {
    const buy = element('button', { onclick: () => {
      if (save.loadout().includes(id)) save.unequip(id);
      else if (!t.price || save.towers().includes(id)) save.equip(id);
      else if (save.buyTower(id)) { sound.play({ type: 'unlock' }); save.equip(id); } // straight into a free slot
      refreshHome();
    } });
    const about = `${t.blurb}. ${t.levels[0].cost} gold to place${t.site === 'ground' ? '' : t.site === 'roof' ? ', on the farmhouse roof' : ', on a gold patch'}.`;
    const card = element('li', {}, element('span', {}, towerIcon(id)),
      element('div', {}, element('b', { textContent: t.name }), element('p', { textContent: about })),
      element('em', { className: 'stock' }), buy);
    card.dataset.id = id;
    $('armory').append(card);
  }
}

function buildStall() {
  for (const [id, b] of Object.entries(BOOSTS)) {
    const buy = element('button', { className: 'main', textContent: `Buy for ${b.cost}`, onclick: () => {
      if (save.buyBoost(id)) sound.play({ type: 'build' });
      refreshHome();
    } });
    buy.setAttribute('aria-label', `Buy ${b.name} for ${b.cost} crystals`);
    const card = element('li', {}, element('span', { innerHTML: icon(id) }),
      element('div', {}, element('b', { textContent: b.name }), element('p', { textContent: `${b.text}.` })),
      element('em', { className: 'stock' }), buy);
    card.dataset.id = id;
    $('stall').append(card);
  }
}

// Stars, dust and a dead green world behind the tree.
function paintSpace() {
  const canvas = $('space'), box = $('upgrades').getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
  const w = box.width, h = box.height;
  if (!w || !h) return;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const c = canvas.getContext('2d'), r = rng(42);
  c.scale(dpr, dpr);
  c.fillStyle = '#070912';
  c.fillRect(0, 0, w, h);
  const glow = (x, y, size, color, alpha) => {
    const g = c.createRadialGradient(x, y, 0, x, y, size);
    g.addColorStop(0, `rgba(${color},${alpha})`);
    g.addColorStop(1, `rgba(${color},0)`);
    c.fillStyle = g;
    c.fillRect(x - size, y - size, size * 2, size * 2);
  };
  // a band of dust from the lower left to the upper right
  for (let i = 0; i < 46; i++) {
    const t = r(), size = (0.08 + r() * 0.16) * Math.max(w, h);
    glow(t * w, h * (0.95 - t * 0.85) + (r() - 0.5) * h * 0.3, size, ['38,92,112', '122,44,78', '58,70,128'][Math.floor(r() * 3)], 0.13);
  }
  for (let i = 0; i < w * h / 900; i++) {
    const s = r() ** 5 * 1.6 + 0.35;
    c.globalAlpha = 0.35 + r() * 0.65;
    c.fillStyle = ['#ffffff', '#cfe6ff', '#ffe3bd'][Math.floor(r() * 3)];
    c.beginPath(); c.arc(r() * w, r() * h, s, 0, 7); c.fill();
  }
  c.globalAlpha = 1;
  for (let i = 0; i < 7; i++) {
    const x = r() * w, y = r() * h, s = 5 + r() * 6;
    glow(x, y, s * 2.2, '190,220,255', 0.45);
    c.strokeStyle = 'rgba(235,245,255,.75)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(x - s, y); c.lineTo(x + s, y); c.moveTo(x, y - s); c.lineTo(x, y + s); c.stroke();
  }
  // the dead world, half in shadow at the lower right
  const R = Math.min(w, h) * 0.34, px = w - R * 0.35, py = h - R * 0.2;
  glow(px, py, R * 1.35, '150,200,90', 0.22);
  c.save();
  c.beginPath(); c.arc(px, py, R, 0, 7); c.clip();
  c.fillStyle = '#5f7a3c'; c.fillRect(px - R, py - R, R * 2, R * 2);
  for (let i = 0; i < 26; i++) {
    c.fillStyle = r() < 0.5 ? '#4c6431' : '#74904a';
    c.beginPath(); c.ellipse(px + (r() - 0.5) * R * 2, py + (r() - 0.5) * R * 2, R * (0.06 + r() * 0.2), R * (0.03 + r() * 0.08), 0.4, 0, 7); c.fill();
  }
  const shade = c.createRadialGradient(px - R * 0.5, py - R * 0.55, R * 0.15, px - R * 0.3, py - R * 0.3, R * 1.05);
  shade.addColorStop(0, 'rgba(7,9,18,0)'); shade.addColorStop(1, 'rgba(7,9,18,.94)');
  c.fillStyle = shade; c.fillRect(px - R, py - R, R * 2, R * 2);
  c.restore();
}

export function initHome(onPlay) {
  $('version').textContent = `Version ${VERSION}`;
  buildDifficulties(onPlay);
  buildWorld(describeDifficulties);
  buildTree();
  buildStall();
  buildArmory();
  for (const t of TABS) $(`tab-${t}`).onclick = () => showHome(t);
  $('tabs').onkeydown = ev => {
    const step = { ArrowRight: 1, ArrowLeft: TABS.length - 1 }[ev.key];
    if (!step) return;
    const next = TABS[(TABS.indexOf(document.body.dataset.home) + step) % TABS.length];
    showHome(next);
    $(`tab-${next}`).focus();
  };
  new ResizeObserver(() => { if (!$('upgrades').hidden) paintSpace(); }).observe($('upgrades'));
}

export function homeKey(key) {
  const id = Object.keys(DIFFICULTIES)[key - 1];
  if (id && !$('choose').hidden) $('levels').querySelector(`[data-level=${id}]`).click();
}

