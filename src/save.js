// What the player keeps between games. It lives in this browser only.
// Other games share the apexplay.github.io address, so the key is named after this one.
import { UPGRADES, BOOSTS, unlocked } from './progress.js';
import { NODES, better } from './campaign.js';
import { DIFFICULTIES, TOWERS, TOWER_SLOTS, DEFAULT_LOADOUT } from './config.js';

const KEY = 'against-the-undead';
let memory = { crystals: 0 }; // used when the browser refuses storage

const whole = n => (Number.isSafeInteger(n) && n >= 0 ? n : 0);

// Always reads afresh, so two open tabs do not undo each other. Unknown or damaged parts are dropped.
function read() {
  let saved = memory;
  try { saved = JSON.parse(localStorage.getItem(KEY)) ?? memory; } catch { /* storage is off or damaged */ }
  const towers = Array.isArray(saved.towers) ? [...new Set(saved.towers)].filter(id => Object.hasOwn(TOWERS, id) && TOWERS[id].price) : [];
  const slot = saved.slot === true;
  const loadout = (Array.isArray(saved.loadout) ? [...new Set(saved.loadout)] : DEFAULT_LOADOUT)
    .filter(id => Object.hasOwn(TOWERS, id) && (!TOWERS[id].price || towers.includes(id)))
    .slice(0, TOWER_SLOTS.open + (slot ? 1 : 0));
  return {
    towers,
    slot, // whether the fifth tower slot is bought
    loadout,
    crystals: whole(saved.crystals),
    upgrades: Array.isArray(saved.upgrades) ? [...new Set(saved.upgrades)].filter(id => Object.hasOwn(UPGRADES, id)) : [],
    // Best result on each node of the level map.
    won: Object.fromEntries(NODES.map(n => [n.id, saved.won?.[n.id]])
      .filter(([, w]) => [1, 2, 3].includes(w?.stars) && Object.hasOwn(DIFFICULTIES, w.difficulty))),
    at: NODES.some(n => n.id === saved.at) ? saved.at : NODES[0].id, // where the player stands
    boosts: Object.fromEntries(Object.keys(BOOSTS).map(id => [id, whole(saved.boosts?.[id])])),
  };
}

function write(next) {
  memory = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* kept for this visit only */ }
}

export const crystals = () => read().crystals;
export const upgrades = () => read().upgrades;
export const boosts = () => read().boosts;

export const won = () => read().won;
export const at = () => read().at;
export const moveTo = id => write({ ...read(), at: id });

export function recordWin(id, stars, difficulty) {
  const s = read();
  write({ ...s, won: { ...s.won, [id]: better(s.won[id], stars, difficulty) } });
}

export function addCrystals(amount) {
  const s = read();
  write({ ...s, crystals: s.crystals + amount });
}

export function buyUpgrade(id) {
  const s = read(), { cost } = UPGRADES[id];
  if (s.upgrades.includes(id) || !unlocked(id, s.upgrades) || s.crystals < cost) return false;
  write({ ...s, crystals: s.crystals - cost, upgrades: [...s.upgrades, id] });
  return true;
}

export const towers = () => read().towers;

export function buyTower(id) {
  const s = read(), price = TOWERS[id]?.price;
  if (!price || s.towers.includes(id) || s.crystals < price) return false;
  write({ ...s, crystals: s.crystals - price, towers: [...s.towers, id] });
  return true;
}

export const loadout = () => read().loadout;
export const hasSlot = () => read().slot;
export const slots = () => TOWER_SLOTS.open + (read().slot ? 1 : 0);

export function buySlot() {
  const s = read();
  if (s.slot || s.crystals < TOWER_SLOTS.price) return false;
  write({ ...s, crystals: s.crystals - TOWER_SLOTS.price, slot: true });
  return true;
}

// Puts an owned tower in a free slot, or takes it out.
export function equip(id) {
  const s = read(), mine = TOWERS[id] && (!TOWERS[id].price || s.towers.includes(id));
  if (!mine || s.loadout.includes(id) || s.loadout.length >= slots()) return false;
  write({ ...s, loadout: [...s.loadout, id] });
  return true;
}

export function unequip(id) {
  const s = read();
  if (!s.loadout.includes(id)) return false;
  write({ ...s, loadout: s.loadout.filter(t => t !== id) });
  return true;
}

export function buyBoost(id) {
  const s = read(), { cost } = BOOSTS[id];
  if (s.crystals < cost) return false;
  write({ ...s, crystals: s.crystals - cost, boosts: { ...s.boosts, [id]: s.boosts[id] + 1 } });
  return true;
}

export function takeBoost(id) {
  const s = read();
  if (!s.boosts[id]) return false;
  write({ ...s, boosts: { ...s.boosts, [id]: s.boosts[id] - 1 } });
  return true;
}
