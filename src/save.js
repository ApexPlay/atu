// What the player keeps between games. It lives in this browser only.
// Other games share the apexplay.github.io address, so the key is named after this one.
const KEY = 'against-the-undead';
let memory = { crystals: 0 }; // used when the browser refuses storage

function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (Number.isSafeInteger(saved?.crystals) && saved.crystals >= 0) memory = saved;
  } catch { /* storage is off or damaged: carry on with what we have */ }
  return memory;
}

export const crystals = () => read().crystals;

export function addCrystals(amount) {
  memory = { ...read(), crystals: read().crystals + amount };
  try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* kept for this visit only */ }
}
