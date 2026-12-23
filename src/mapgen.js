// Turns a level file into a playable map: the walking route, the tower spots, and terrain
// grown from the level's seed. The same seed always gives the same map.
import { TILE } from './config.js';

export const FLAT = 0, PATH = 1, SPOT = 2, BUILDING = 3, TREE = 4, WATER = 5, ROCK = 6, GRAVE = 7, GOLD = 8;

// Where the two drone pads fit on the farmhouse roof, measured from the end of the path.
const ROOF = [[38, -31], [38, 31]];

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth random field, so that trees and water form clumps instead of static.
function noise(cols, rows, cell, rand) {
  const w = Math.ceil(cols / cell) + 2, h = Math.ceil(rows / cell) + 2;
  const grid = Array.from({ length: w * h }, rand);
  const ease = t => t * t * (3 - 2 * t);
  return (c, r) => {
    const x = c / cell, y = r / cell, i = Math.floor(x), j = Math.floor(y);
    const u = ease(x - i), v = ease(y - j), at = (a, b) => grid[b * w + a];
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v)
      + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
}

export const centre = ([c, r]) => ({ x: (c + 0.5) * TILE, y: (r + 0.5) * TILE });

// Rounds the corners of the path and measures it, so that at(distance) gives a position.
function buildRoute(points) {
  const p = points.map(centre), line = [p[0]], R = TILE * 0.45;
  for (let i = 1; i < p.length - 1; i++) {
    const toward = q => {
      const d = Math.hypot(q.x - p[i].x, q.y - p[i].y);
      return { x: p[i].x + (q.x - p[i].x) / d * R, y: p[i].y + (q.y - p[i].y) / d * R };
    };
    const a = toward(p[i - 1]), b = toward(p[i + 1]);
    for (let k = 0; k <= 8; k++) {
      const t = k / 8, s = 1 - t;
      line.push({
        x: s * s * a.x + 2 * s * t * p[i].x + t * t * b.x,
        y: s * s * a.y + 2 * s * t * p[i].y + t * t * b.y,
      });
    }
  }
  line.push(p[p.length - 1]);
  const dist = [0];
  for (let i = 1; i < line.length; i++) {
    dist.push(dist[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y));
  }
  const length = dist[dist.length - 1];
  const at = d => {
    d = Math.max(0, Math.min(length, d));
    let i = 1;
    while (i < dist.length - 1 && dist[i] < d) i++;
    const a = line[i - 1], b = line[i], t = (d - dist[i - 1]) / (dist[i] - dist[i - 1]);
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, angle: Math.atan2(b.y - a.y, b.x - a.x) };
  };
  return { line, length, at };
}

export function generateMap(level) {
  const { cols, rows, path, spots, terrain } = level;
  const tiles = new Uint8Array(cols * rows);
  const inside = (c, r) => c >= 0 && r >= 0 && c < cols && r < rows;
  const get = (c, r) => (inside(c, r) ? tiles[r * cols + c] : -1);
  const set = (c, r, t) => { tiles[r * cols + c] = t; };
  const rand = rng(level.seed);

  // Path
  for (let i = 1; i < path.length; i++) {
    const [c0, r0] = path[i - 1], [c1, r1] = path[i];
    if ((c0 !== c1) === (r0 !== r1)) throw new Error(`${level.name}: path leg ${i} must be straight`);
    if (!inside(c0, r0) || !inside(c1, r1)) throw new Error(`${level.name}: path leg ${i} leaves the map`);
    const dc = Math.sign(c1 - c0), dr = Math.sign(r1 - r0);
    for (let c = c0, r = r0; ; c += dc, r += dr) {
      set(c, r, PATH);
      if (c === c1 && r === r1) break;
    }
  }

  // Start and end buildings cover the 3 x 3 tiles around the path's two ends.
  for (const [c, r] of [path[0], path[path.length - 1]]) {
    for (let y = r - 1; y <= r + 1; y++) {
      for (let x = c - 1; x <= c + 1; x++) if (inside(x, y) && get(x, y) !== PATH) set(x, y, BUILDING);
    }
  }

  // Tower spots
  for (const [c, r] of spots) {
    if (get(c, r) !== FLAT) throw new Error(`${level.name}: spot ${c},${r} is not on free land`);
    set(c, r, SPOT);
  }

  // Gold patches: off the path, inside the edge, and as spread out as the map allows.
  const digs = [], dice = rng(level.seed + 1);
  const quiet = [];
  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      const beside = [-1, 0, 1].some(y => [-1, 0, 1].some(x => [PATH, BUILDING].includes(get(c + x, r + y))));
      if (get(c, r) === FLAT && !beside) quiet.push({ at: [c, r], order: dice() });
    }
  }
  quiet.sort((a, b) => a.order - b.order);
  for (let gap = 7; digs.length < level.gold && gap >= 1; gap--) {
    for (const { at } of quiet) {
      if (digs.length < level.gold && digs.every(d => Math.hypot(d[0] - at[0], d[1] - at[1]) >= gap)) digs.push(at);
    }
  }
  for (const [c, r] of digs) set(c, r, GOLD);

  // Terrain: the wettest tiles become ponds, the most wooded become trees, the rest stays flat.
  const nearPath = (c, r) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([x, y]) => get(c + x, r + y) === PATH);
  const free = () => {
    const list = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (get(c, r) === FLAT) list.push([c, r]);
    return list;
  };
  const land = free().length;
  const wet = noise(cols, rows, 3.5, rand), wood = noise(cols, rows, 2.5, rand);
  const grow = (type, share, score, list) => list
    .map(t => ({ t, s: score(t) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, Math.round(land * share))
    .forEach(({ t }) => set(t[0], t[1], type));
  grow(WATER, terrain.water, ([c, r]) => wet(c, r), free().filter(t => !nearPath(...t)));
  grow(TREE, terrain.trees, ([c, r]) => {
    const edge = Math.min(c, r, cols - 1 - c, rows - 1 - r);
    return wood(c, r) + (edge === 0 ? 0.35 : 0) - (nearPath(c, r) ? 0.4 : 0);
  }, free());
  grow(ROCK, terrain.rocks, rand, free());
  // Graves gather near the crypt.
  const [sc, sr] = path[0];
  free().sort((a, b) => Math.hypot(a[0] - sc, a[1] - sr) - Math.hypot(b[0] - sc, b[1] - sr))
    .slice(0, terrain.graves).forEach(([c, r]) => set(c, r, GRAVE));

  for (const l of level.locked ?? []) {
    if (!spots.some(s => s[0] === l[0] && s[1] === l[1])) throw new Error(`${level.name}: locked spot ${l} is not a spot`);
  }

  const end = centre(path[path.length - 1]);
  const places = [
    ...spots.map(s => ({ ...centre(s), site: 'ground', locked: (level.locked ?? []).some(l => l[0] === s[0] && l[1] === s[1]) })),
    ...(level.roof === false ? [] : ROOF).map(([x, y], i) => ({ x: end.x + x, y: end.y + y, site: 'roof', locked: i === 1 })),
    ...digs.map(d => ({ ...centre(d), site: 'gold' })),
  ];
  return {
    level, cols, rows, tiles, get,
    width: cols * TILE, height: rows * TILE,
    route: buildRoute(path),
    spots: places.map((s, id) => ({ id, ...s })),
    start: centre(path[0]), end,
  };
}
