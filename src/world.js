// Draws the level map and moves the player around it.
import { NODES, node, isOpen, walk } from './campaign.js';
import { DIFFICULTIES } from './config.js';
import { rng } from './mapgen.js';
import { icon } from './icons.js';
import * as save from './save.js';

const $ = id => document.getElementById(id);
let spot = save.at(); // the node the player stands on, or is walking to
let tall = false, timer, onChoose;

export const shown = () => spot;

const place = n => (tall ? [n.at[1], n.at[0] * 0.94 + 1] : n.at);
const stars = count => `${'★'.repeat(count)}<em>${'★'.repeat(3 - count)}</em>`;

function stand(id) {
  const [x, y] = place(node(id));
  Object.assign($('walker').style, { left: `${x}%`, top: `${y}%` });
}

// Walks node by node to the chosen one.
function go(id) {
  if (!isOpen(node(id), save.won())) return show(id);
  const steps = walk(spot, id);
  spot = id;
  save.moveTo(id);
  clearTimeout(timer);
  const next = () => {
    if (!steps.length) return;
    stand(steps.shift());
    timer = setTimeout(next, 320);
  };
  next();
  show(id);
}

const questText = (n, best) => `${n.quest} ${n.level.waves.length} waves${best ? '' : `, ${n.level.prize} crystals for the first win`}.`;

// Fills the bar under the map. A locked node can be looked at, but not walked to.
function show(id) {
  const n = node(id), won = save.won(), open = isOpen(n, won), best = won[id];
  for (const b of $('nodes').children) b.setAttribute('aria-pressed', b.dataset.id === id);
  $('pName').textContent = `${n.challenge ? 'Challenge: ' : n.quest ? 'Side quest: ' : ''}${n.level.name}`;
  $('pText').textContent = !open
    ? `Locked. Win ${node(n.from).level.name} first.`
    : `${n.challenge ?? n.text ?? questText(n, best)} ${best ? `Best: ${best.stars} of 3 stars, hardest win ${DIFFICULTIES[best.difficulty].name}.` : 'Not yet won.'}`;
  $('enter').disabled = !open;
}

function choosing(on) {
  $('choose').hidden = !on;
  $('world').inert = $('place').inert = on;
  const n = node(spot);
  if (on) {
    onChoose(n);
    $('chooseTitle').textContent = n.level.name;
    $('chooseText').textContent = n.challenge ?? n.quest ?? 'Choose a difficulty.';
    $('levels').querySelector('[data-level=medium]').focus();
  } else focusWorld();
}

// `describe` is told which node the difficulties are about to be shown for.
export function buildWorld(describe) {
  onChoose = describe;
  for (const n of NODES) {
    const b = document.createElement('button');
    b.dataset.id = n.id;
    b.dataset.kind = n.challenge ? 'challenge' : n.quest ? 'quest' : 'main';
    b.innerHTML = '<span></span><b></b><i></i>';
    b.children[1].textContent = n.level.name;
    b.onclick = () => go(n.id);
    $('nodes').append(b);
  }
  $('walker').innerHTML = '<svg viewBox="0 0 28 34"><path d="M5 2v31" stroke="#f1e6cf" stroke-width="3" stroke-linecap="round"/><path d="M6 3h20l-6 6.5 6 6.5H6z" fill="#ffd45e"/></svg>';
  $('enter').onclick = () => choosing(true);
  $('back').onclick = () => choosing(false);
  new ResizeObserver(() => { if (!$('play').hidden) layout(); }).observe($('world'));
}

export function refreshWorld() {
  spot = save.at();
  $('choose').hidden = true;
  $('world').inert = $('place').inert = false;
  const won = save.won();
  for (const [i, b] of [...$('nodes').children].entries()) {
    const n = NODES[i], open = isOpen(n, won), best = won[n.id];
    b.dataset.state = best ? 'won' : open ? 'open' : 'locked';
    b.children[0].innerHTML = open ? (n.challenge ? '!' : n.quest ? icon('crystal') : String(i + 1)) : icon('lock');
    b.children[2].innerHTML = open ? stars(best?.stars ?? 0) : '';
    b.setAttribute('aria-label', `${n.level.name}${n.challenge ? ', challenge' : n.quest ? ', side quest' : ''}, ${best ? `${best.stars} of 3 stars` : open ? 'open' : 'locked'}`);
  }
  layout();
  show(spot);
  // Small screens scroll the map, so bring the player into view.
  $('nodes').querySelector(`[data-id=${spot}]`).scrollIntoView({ block: 'center', inline: 'center' });
}

export const focusWorld = () => $('nodes').querySelector(`[data-id=${spot}]`).focus();

// Arrow keys step to the neighbouring node that lies that way. Returns true if the key was used.
export function worldKey(key) {
  if ($('play').hidden) return false;
  if (!$('choose').hidden) {
    if (key === 'Escape') choosing(false);
    return key === 'Escape';
  }
  const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key];
  if (!way || document.activeElement?.getAttribute('role') === 'tab') return false;
  const [x, y] = place(node(spot));
  const near = NODES.filter(n => n.id === node(spot).from || n.from === spot)
    .map(n => { const [a, b] = place(n); return { id: n.id, fit: ((a - x) * way[0] + (b - y) * way[1]) / Math.hypot(a - x, b - y) }; })
    .filter(n => n.fit > 0.3)
    .sort((a, b) => b.fit - a.fit)[0];
  if (near) {
    go(near.id);
    $('nodes').querySelector(`[data-id=${near.id}]`).focus();
  }
  return true;
}

// Places the nodes and paints the countryside for the current shape of the screen.
function layout() {
  const view = $('world').getBoundingClientRect();
  if (!view.width) return;
  tall = view.width < 600 || view.height > view.width;
  $('land').classList.toggle('tall', tall);
  for (const [i, b] of [...$('nodes').children].entries()) {
    const [x, y] = place(NODES[i]);
    Object.assign(b.style, { left: `${x}%`, top: `${y}%` });
  }
  stand(spot);
  paint();
}

function paint() {
  const canvas = $('ground'), { width: w, height: h } = $('land').getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const c = canvas.getContext('2d'), r = rng(7), won = save.won();
  c.scale(dpr, dpr);
  const xy = n => { const [x, y] = place(n); return [x / 100 * w, y / 100 * h]; };
  const oval = (x, y, rx, ry, fill, a = 0) => { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, 7); c.fill(); };
  c.fillStyle = '#6f8047';
  c.fillRect(0, 0, w, h);
  // Each main node tints the country around it in its own ground colour.
  for (const n of NODES) {
    const [x, y] = xy(n), color = n.level.ground?.[0] ?? '#7f8650';
    const g = c.createRadialGradient(x, y, 0, x, y, 170);
    g.addColorStop(0, color); g.addColorStop(1, `${color}00`);
    c.fillStyle = g; c.fillRect(x - 170, y - 170, 340, 340);
  }
  // Trees, rocks and ponds, kept clear of the trail and the nodes.
  const trail = NODES.filter(n => n.from).map(n => [xy(node(n.from)), xy(n)]);
  const clear = (x, y) => trail.every(([[ax, ay], [bx, by]]) => {
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
    return Math.hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t) > 34;
  }) && NODES.every(n => { const [a, b] = xy(n); return Math.abs(x - a) > 66 || y - b < -54 || y - b > 84; });
  for (let i = 0; i < w * h / 3200; i++) {
    const x = r() * w, y = r() * h, kind = r(), s = 9 + r() * 9;
    if (!clear(x, y)) continue;
    if (kind < 0.08) { oval(x, y, s * 1.8, s, '#5d5a3a'); oval(x, y, s * 1.5, s * 0.75, '#4d8585'); }
    else if (kind < 0.2) { oval(x + 3, y + 4, s * 0.7, s * 0.5, 'rgba(26,22,20,.3)'); oval(x, y, s * 0.7, s * 0.55, '#8b867f'); oval(x - 2, y - 2, s * 0.3, s * 0.22, '#b9b3a8'); }
    else {
      oval(x + 4, y + 5, s, s * 0.9, 'rgba(26,22,20,.3)');
      oval(x, y, s, s, kind < 0.3 ? '#7d6535' : '#34503a');
      oval(x - s * 0.25, y - s * 0.25, s * 0.6, s * 0.6, kind < 0.3 ? '#a08243' : '#4f7046');
    }
  }
  // The trail: solid earth where it is open, a faint track where it is still locked.
  c.lineCap = 'round';
  for (const n of NODES) {
    if (!n.from) continue;
    const a = xy(node(n.from)), b = xy(n), open = isOpen(n, won);
    const line = (width, color, dash = []) => { c.strokeStyle = color; c.lineWidth = width; c.setLineDash(dash); c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); };
    if (open) { line(20, '#6b6239'); line(15, '#c9a97a'); }
    line(open ? 3 : 7, open ? '#8d6f47' : 'rgba(40,30,24,.45)', open ? [2, 12] : [2, 16]);
  }
  c.setLineDash([]);
}
