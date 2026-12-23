// Draws the game from straight above. Still scenery is painted once per size; the rest every frame.
import { TILE as T, MODIFIERS } from './config.js';
import { rng, TREE, WATER, ROCK, GRAVE, FLAT, PATH } from './mapgen.js';

const TAU = Math.PI * 2;
const disc = (c, x, y, r, fill) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const oval = (c, x, y, rx, ry, fill, a = 0) => { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, TAU); c.fill(); };
const box = (c, x, y, w, h, fill, r = 0) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const SHADOW = 'rgba(26,22,20,.32)';
const MARKS = Object.fromEntries(Object.entries(MODIFIERS).map(([id, m]) => [id, new Path2D(m.mark)]));

export class Renderer {
  constructor(canvas, map) {
    this.canvas = canvas;
    this.c = canvas.getContext('2d');
    this.map = map;
    this.fx = [];
    this.stains = [];
  }

  // Tall screens show the map turned a quarter so that it fills the space.
  resize(availW, availH) {
    const { width, height } = this.map;
    this.turned = availH > availW * 1.05;
    const w = this.turned ? height : width, h = this.turned ? width : height;
    const s = Math.max(0.1, Math.min(availW / w, availH / h));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.scale = s;
    this.canvas.style.width = `${Math.floor(w * s)}px`;
    this.canvas.style.height = `${Math.floor(h * s)}px`;
    this.canvas.width = Math.round(w * s * dpr);
    this.canvas.height = Math.round(h * s * dpr);
    this.px = s * dpr;
    this.scenery = document.createElement('canvas');
    this.scenery.width = this.canvas.width;
    this.scenery.height = this.canvas.height;
    const c = this.scenery.getContext('2d');
    this.view(c);
    paintScenery(c, this.map);
  }

  view(c) {
    if (this.turned) c.setTransform(0, this.px, -this.px, 0, this.map.height * this.px, 0);
    else c.setTransform(this.px, 0, 0, this.px, 0, 0);
  }

  toMap(clientX, clientY) {
    const b = this.canvas.getBoundingClientRect();
    const x = (clientX - b.left) / this.scale, y = (clientY - b.top) / this.scale;
    return this.turned ? { x: y, y: this.map.height - x } : { x, y };
  }

  // Runs `fn` around (x, y) with text and bars level on screen, turned map or not.
  upright(x, y, fn) {
    const c = this.c;
    c.save();
    c.translate(x, y);
    if (this.turned) c.rotate(-Math.PI / 2);
    fn(c);
    c.restore();
  }

  note(e) {
    const add = f => this.fx.push({ t: 0, ...f });
    if (e.type === 'shot') add({ kind: 'tracer', life: 0.07, ...e, type: 0 });
    if (e.type === 'flame') add({ kind: 'flame', life: 0.22, x: e.x, y: e.y, r: e.r, angle: e.angle, arc: e.arc });
    if (e.type === 'bolt') add({ kind: 'bolt', life: 0.16, x: e.x, y: e.y, r: e.r, angle: e.angle });
    if (e.type === 'toll') add({ kind: 'toll', life: 0.45, x: e.x, y: e.y, r: e.r });
    if (e.type === 'rail') add({ kind: 'rail', life: 0.35, x: e.x, y: e.y, r: e.r, angle: e.angle });
    if (e.type === 'chill') add({ kind: 'chill', life: 0.5, x: e.x, y: e.y, r: e.r });
    if (e.type === 'beam') add({ kind: 'beam', life: 0.11, x: e.x, y: e.y, x1: e.x1, y1: e.y1, heat: e.heat });
    if (e.type === 'zap') add({ kind: 'zap', life: 0.16, x: 0, y: 0, points: e.points });
    if (e.type === 'bomb') add({ kind: 'blast', life: 0.55, x: e.x, y: e.y, r: e.r });
    if (e.type === 'boost' && e.id === 'strike') add({ kind: 'flash', life: 0.35, x: 0, y: 0 });
    if (e.type === 'blast') add({ kind: 'blast', life: 0.4, x: e.x, y: e.y, r: e.r });
    if (e.type === 'tar') add({ kind: 'tar', life: 1.6, x: e.x, y: e.y, r: e.r });
    if (['build', 'sell', 'unlock'].includes(e.type)) add({ kind: 'dust', life: 0.45, x: e.x, y: e.y });
    if (e.type === 'summon') add({ kind: 'ring', life: 0.7, x: e.x, y: e.y });
    if (e.type === 'feed') add({ kind: 'feed', life: 0.4, x: e.x, y: e.y, r: e.r });
    if (e.type === 'leak') add({ kind: 'text', life: 1.2, x: e.x, y: e.y - 18, text: `−${e.lives}`, color: '#ff8d7a' });
    if (e.type === 'payout') add({ kind: 'text', life: 1.4, x: e.x, y: e.y - 16, text: `+${e.amount}`, color: '#ffe08a' });
    if (e.type === 'kill') {
      add({ kind: 'text', life: 0.9, x: e.x, y: e.y - 10, text: `+${e.bounty}`, color: '#ffe08a' });
      this.stains.push({ x: e.x, y: e.y, r: e.radius, seed: Math.random() * 1000, t: 0 });
      if (this.stains.length > 40) this.stains.shift();
    }
  }

  draw(game, ui, dt) {
    const c = this.c;
    this.clock = (this.clock || 0) + dt;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(this.scenery, 0, 0);
    this.view(c);

    this.stains = this.stains.filter(s => (s.t += dt) < 9);
    for (const s of this.stains) {
      const r = rng(s.seed);
      c.globalAlpha = Math.min(1, (9 - s.t) / 4) * 0.5;
      for (let i = 0; i < 6; i++) disc(c, s.x + (r() - 0.5) * s.r * 2, s.y + (r() - 0.5) * s.r * 2, s.r * (0.2 + r() * 0.4), '#4a5a26');
    }
    c.globalAlpha = 1;
    for (const f of this.fx) if (f.kind === 'tar') {
      c.globalAlpha = 0.7 * Math.min(1, (f.life - f.t) * 2);
      const r = rng(f.x | 0);
      for (let i = 0; i < 9; i++) disc(c, f.x + (r() - 0.5) * f.r * 1.3, f.y + (r() - 0.5) * f.r * 1.3, f.r * (0.2 + r() * 0.22), '#241c22');
      c.globalAlpha = 1;
    }

    this.drawCryptGlow(c, game);
    this.drawSpots(c, game, ui);
    this.drawShields(c, game);
    for (const e of game.enemies) if (e.mods?.length) drawModifierRing(c, e, this.clock);
    for (const e of [...game.enemies].sort((a, b) => a.radius - b.radius)) drawZombie(c, e, game.frozen > 0 ? 0 : this.clock);
    if (game.frozen > 0) this.drawIce(c, game);
    if (game.overdrive > 0) this.drawOverdrive(c, game);
    for (const t of game.towers.values()) drawTower(c, t);
    this.drawShells(c, game);
    for (const t of game.towers.values()) if (t.drone) (t.type === 'crow' ? drawCrow : drawDrone)(c, t.drone, t.level, this.clock);
    this.drawFx(c, dt);
    for (const e of game.enemies) if (e.hp < e.maxHp) {
      this.upright(e.x, e.y, k => {
        const w = e.radius * 1.9, y = -e.radius - 11;
        box(k, -w / 2 - 1, y - 1, w + 2, 5, '#1d1518');
        k.fillStyle = e.slow < 1 ? '#8f7fb0' : '#d8412f';
        k.fillRect(-w / 2, y, w * Math.max(0, e.hp / e.maxHp), 3);
      });
    }
    for (const e of game.enemies) if (e.mods?.length) this.upright(e.x, e.y, k => drawBadges(k, e));
  }

  // The ground a protective zombie shields.
  drawShields(c, game) {
    const { reach, color } = MODIFIERS.protective;
    for (const e of game.enemies) if (e.mods?.includes('protective')) {
      c.globalAlpha = 0.1; disc(c, e.x, e.y, reach, color);
      c.globalAlpha = 0.55; c.strokeStyle = color; c.lineWidth = 1.5;
      c.setLineDash([7, 5]); c.lineDashOffset = -this.clock * 8;
      c.beginPath(); c.arc(e.x, e.y, reach, 0, TAU); c.stroke();
      c.setLineDash([]); c.globalAlpha = 1;
    }
  }

  drawIce(c, game) {
    c.globalAlpha = Math.min(1, game.frozen * 2);
    for (const e of game.enemies) {
      const r = e.radius * 1.45;
      c.fillStyle = 'rgba(150,214,235,.5)'; c.strokeStyle = 'rgba(236,250,255,.95)'; c.lineWidth = 1.6;
      c.beginPath();
      for (let i = 0; i < 7; i++) c.lineTo(e.x + Math.cos(i * 0.9 + e.id) * r * (i % 2 ? 1.1 : 0.9), e.y + Math.sin(i * 0.9 + e.id) * r * (i % 2 ? 1.1 : 0.9));
      c.closePath(); c.fill(); c.stroke();
    }
    c.globalAlpha = 1;
  }

  drawOverdrive(c, game) {
    const beat = (this.clock * 2) % 1;
    for (const t of game.towers.values()) if (!game.stats(t).pay) {
      c.strokeStyle = `rgba(255,160,60,${1 - beat})`; c.lineWidth = 4;
      c.beginPath(); c.arc(t.x, t.y, 20 + beat * 14, 0, TAU); c.stroke();
    }
  }

  drawCryptGlow(c, game) {
    const { x, y } = this.map.start, on = game.phase === 'wave' ? 1 : 0.45;
    const g = c.createRadialGradient(x + T * 1.1, y, 2, x + T * 1.1, y, T * 1.1);
    g.addColorStop(0, `rgba(178,232,96,${on * (0.5 + 0.12 * Math.sin(this.clock * 3))})`);
    g.addColorStop(1, 'rgba(178,232,96,0)');
    c.fillStyle = g;
    c.fillRect(x, y - T * 1.2, T * 2.3, T * 2.4);
  }

  drawSpots(c, game, ui) {
    const chosen = this.map.spots[ui.selected];
    const pulse = 0.5 + 0.5 * Math.sin(this.clock * 3.2);
    for (const s of this.map.spots) {
      if (game.towers.has(s.id)) continue;
      const shut = game.locked.has(s.id);
      if (shut) drawLock(c, s, this.turned);
      const ready = !shut && (ui.armed ? game.fits(s.id, ui.armed) : s.site === 'ground' && game.phase === 'ready' && !game.towers.size);
      if (!ready && s.id !== ui.hover) continue;
      c.strokeStyle = `rgba(255,233,168,${ready ? 0.45 + pulse * 0.5 : 0.9})`;
      c.lineWidth = 2.5;
      c.beginPath(); c.roundRect(s.x - 21, s.y - 21, 42, 42, 9); c.stroke();
    }
    const at = chosen || (ui.armed && this.map.spots[ui.hover]);
    if (!at) return;
    const tower = game.towers.get(at.id);
    const wanted = ui.preview || ui.armed;
    const type = tower ? tower.type : !game.locked.has(at.id) && game.fits(at.id, wanted) ? wanted : null;
    if (type && game.levels[type][0].range) {
      const s = game.levels[type][tower ? tower.level : 0];
      const from = s.leash ? at : tower?.drone ?? at, r = s.leash ?? s.range; // a crow's circle stays on its roost
      c.fillStyle = 'rgba(255,240,200,.13)'; c.strokeStyle = 'rgba(255,240,200,.75)'; c.lineWidth = 1.5;
      c.beginPath(); c.arc(from.x, from.y, r, 0, TAU); c.fill(); c.stroke();
    }
    c.strokeStyle = '#fff3cf'; c.lineWidth = 3;
    c.beginPath(); c.roundRect(at.x - 22, at.y - 22, 44, 44, 10); c.stroke();
    if (!tower && type) {
      c.globalAlpha = 0.6;
      drawTower(c, { type, level: 0, x: at.x, y: at.y, angle: -Math.PI / 2, recoil: 0 });
      c.globalAlpha = 1;
    }
  }

  drawShells(c, game) {
    for (const s of game.shells) {
      const lift = Math.sin(s.t * Math.PI), r = s.type === 'mortar' ? 5 : 6;
      disc(c, s.x + 4 + lift * 12, s.y + 4 + lift * 12, r * 0.9, SHADOW);
      disc(c, s.x, s.y, r * (1 + lift * 0.6), s.type === 'mortar' ? '#2b2a2e' : '#241c22');
      disc(c, s.x - 1.5, s.y - 1.5, r * 0.35, s.type === 'mortar' ? '#8d8a90' : '#6b5a75');
    }
  }

  drawFx(c, dt) {
    for (const f of this.fx) {
      const p = f.t / f.life, q = 1 - p;
      if (f.kind === 'tracer') {
        const a = Math.atan2(f.y - f.y0, f.x - f.x0), muzzle = f.tower === 'drone' ? 11 : 24;
        const x = f.x0 + Math.cos(a) * muzzle, y = f.y0 + Math.sin(a) * muzzle;
        c.strokeStyle = `rgba(255,236,170,${q})`; c.lineWidth = 2;
        c.beginPath(); c.moveTo(x, y); c.lineTo(f.x, f.y); c.stroke();
        disc(c, x, y, 5 * q, '#fff2b8');
      } else if (f.kind === 'blast') {
        c.globalAlpha = q;
        disc(c, f.x, f.y, f.r * (0.4 + p * 0.6), '#e9793a');
        disc(c, f.x, f.y, f.r * (0.3 + p * 0.35), '#ffd98a');
        c.strokeStyle = '#4b3a30'; c.lineWidth = 5 * q;
        c.beginPath(); c.arc(f.x, f.y, f.r * (0.5 + p * 0.5), 0, TAU); c.stroke();
      } else if (f.kind === 'dust') {
        c.globalAlpha = q * 0.7;
        for (let i = 0; i < 8; i++) disc(c, f.x + Math.cos(i * 0.785) * (12 + p * 18), f.y + Math.sin(i * 0.785) * (12 + p * 18), 6 * q, '#d9c49a');
      } else if (f.kind === 'flame') {
        const r = rng((f.x * 7 + f.angle * 1000) | 0);
        for (let i = 0; i < 16; i++) {
          const a = f.angle + (r() - 0.5) * 2 * f.arc, d = 20 + r() * (f.r - 20) * (0.5 + p * 0.5);
          c.globalAlpha = q * 0.85;
          disc(c, f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, 3 + (d / f.r) * 8, ['#ffd45e', '#f0862f', '#d8412f'][Math.floor(r() * 3)]);
        }
      } else if (f.kind === 'bolt') {
        const dx = Math.cos(f.angle), dy = Math.sin(f.angle), head = 30 + (f.r - 30) * p;
        c.globalAlpha = q;
        c.strokeStyle = '#f1e6cf'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(f.x + dx * 24, f.y + dy * 24); c.lineTo(f.x + dx * f.r, f.y + dy * f.r); c.stroke();
        disc(c, f.x + dx * head, f.y + dy * head, 4, '#d3dadd');
      } else if (f.kind === 'toll') {
        c.globalAlpha = q; c.strokeStyle = '#ffe08a'; c.lineWidth = 5 * q + 1;
        c.beginPath(); c.arc(f.x, f.y, 18 + (f.r - 18) * p, 0, TAU); c.stroke();
      } else if (f.kind === 'feed') {
        c.globalAlpha = q; c.strokeStyle = MODIFIERS.bloodthirsty.color; c.lineWidth = 3;
        c.beginPath(); c.arc(f.x, f.y, f.r * (2.4 - p * 1.4), 0, TAU); c.stroke(); // drawn in towards it
      } else if (f.kind === 'rail') {
        const dx = Math.cos(f.angle), dy = Math.sin(f.angle);
        c.globalAlpha = q; c.lineCap = 'round';
        for (const [width, color] of [[14 * q + 2, 'rgba(110,190,255,.55)'], [4 * q + 1, '#f2fbff']]) {
          c.strokeStyle = color; c.lineWidth = width;
          c.beginPath(); c.moveTo(f.x + dx * 24, f.y + dy * 24); c.lineTo(f.x + dx * f.r, f.y + dy * f.r); c.stroke();
        }
      } else if (f.kind === 'chill') {
        c.globalAlpha = q * 0.3; disc(c, f.x, f.y, f.r * (0.4 + p * 0.6), '#bfeaf5');
        c.globalAlpha = q; c.strokeStyle = '#eefaff'; c.lineWidth = 2;
        for (let i = 0; i < 8; i++) {
          const a = i * TAU / 8, d = f.r * (0.3 + p * 0.65);
          c.beginPath(); c.moveTo(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d); c.lineTo(f.x + Math.cos(a) * (d + 9), f.y + Math.sin(a) * (d + 9)); c.stroke();
        }
      } else if (f.kind === 'beam') {
        c.lineCap = 'round';
        for (const [width, color] of [[7 + f.heat * 8, `rgba(255,170,50,${0.3 + f.heat * 0.3})`], [2 + f.heat * 3, '#fff6c8']]) {
          c.strokeStyle = color; c.lineWidth = width;
          c.beginPath(); c.moveTo(f.x, f.y); c.lineTo(f.x1, f.y1); c.stroke();
        }
        disc(c, f.x1, f.y1, 4 + f.heat * 6, '#ffd45e');
      } else if (f.kind === 'zap') {
        const r = rng((f.t * 997 + f.points[0].x) | 0);
        for (const [width, color] of [[6, 'rgba(120,200,255,.45)'], [2, '#eefaff']]) {
          c.strokeStyle = color; c.lineWidth = width; c.lineJoin = 'round';
          c.beginPath(); c.moveTo(f.points[0].x, f.points[0].y);
          for (let i = 1; i < f.points.length; i++) {
            const a = f.points[i - 1], b = f.points[i];
            for (let k = 1; k < 4; k++) c.lineTo(a.x + (b.x - a.x) * k / 4 + (r() - 0.5) * 16, a.y + (b.y - a.y) * k / 4 + (r() - 0.5) * 16);
            c.lineTo(b.x, b.y);
          }
          c.stroke();
        }
      } else if (f.kind === 'flash') {
        c.globalAlpha = q * 0.45; c.fillStyle = '#fff2d0'; c.fillRect(0, 0, this.map.width, this.map.height);
      } else if (f.kind === 'ring') {
        c.globalAlpha = q; c.strokeStyle = '#b2e860'; c.lineWidth = 4;
        c.beginPath(); c.arc(f.x, f.y, 20 + p * 40, 0, TAU); c.stroke();
      } else if (f.kind === 'text') {
        this.upright(f.x, f.y, k => {
          k.globalAlpha = Math.min(1, q * 2);
          k.font = '700 15px "Barlow Condensed", "Arial Narrow", sans-serif';
          k.textAlign = 'center'; k.lineWidth = 3.5; k.lineJoin = 'round'; k.strokeStyle = '#241a1e';
          k.strokeText(f.text, 0, -p * 20); k.fillStyle = f.color; k.fillText(f.text, 0, -p * 20);
        });
      }
      c.globalAlpha = 1;
      f.t += dt;
    }
    this.fx = this.fx.filter(f => f.t < f.life);
  }
}

// ---------- Scenery ----------

function paintScenery(c, map) {
  const { cols, rows, width, height, level, route, get } = map;
  const r = rng(level.seed + 77);
  const each = fn => { for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) fn(get(x, y), (x + 0.5) * T, (y + 0.5) * T, x, y); };

  // Ground: broad soft patches, then tufts of dry grass
  const [soil, dark, pale] = level.ground ?? ['#7f8650', '#6a7544', '#9a985c'];
  c.fillStyle = soil; c.fillRect(0, 0, width, height);
  for (let i = 0; i < 90; i++) {
    c.globalAlpha = 0.16;
    oval(c, r() * width, r() * height, 30 + r() * 70, 20 + r() * 45, r() < 0.5 ? dark : pale, r() * 3);
  }
  c.globalAlpha = 1; c.lineWidth = 1.4; c.lineCap = 'round';
  for (let i = 0; i < 650; i++) {
    const x = r() * width, y = r() * height;
    c.strokeStyle = r() < 0.5 ? '#646e3d' : '#a9a869';
    c.beginPath(); c.moveTo(x - 2, y - 3); c.lineTo(x, y); c.lineTo(x + 2.5, y - 3.5); c.stroke();
  }

  // Ponds
  const water = (grow, fill) => {
    c.fillStyle = fill;
    each((t, x, y, i, j) => {
      if (t !== WATER) return;
      disc(c, x, y, T * 0.5 + grow, fill);
      if (get(i + 1, j) === WATER) c.fillRect(x, y - T * 0.46 - grow, T, T * 0.92 + grow * 2);
      if (get(i, j + 1) === WATER) c.fillRect(x - T * 0.46 - grow, y, T * 0.92 + grow * 2, T);
      if ([[1, 0], [0, 1], [1, 1]].every(([a, b]) => get(i + a, j + b) === WATER)) c.fillRect(x, y, T, T);
    });
  };
  water(5, '#5d5a3a'); water(0, '#3f6f73'); water(-7, '#4d8585');
  each((t, x, y) => {
    if (t !== WATER) return;
    c.strokeStyle = 'rgba(214,236,222,.4)'; c.lineWidth = 1.5;
    const a = x + (r() - 0.5) * 16, b = y + (r() - 0.5) * 16;
    c.beginPath(); c.moveTo(a - 7, b); c.quadraticCurveTo(a, b - 4, a + 7, b); c.stroke();
    if (r() < 0.4) { disc(c, x + 8, y + 9, 5, '#6f8f48'); disc(c, x + 13, y + 4, 3.5, '#7fa052'); }
  });

  // Path
  const trail = (w, color, dash) => {
    c.save(); c.strokeStyle = color; c.lineWidth = w; c.lineJoin = c.lineCap = 'round';
    if (dash) c.setLineDash(dash);
    c.beginPath(); route.line.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.stroke(); c.restore();
  };
  trail(T * 0.92, '#6b6239'); trail(T * 0.84, '#c2a274'); trail(T * 0.5, '#cdb085');
  for (let d = 0; d < route.length; d += 3.2) {
    const p = route.at(d), side = r() < 0.5 ? -1 : 1, off = side * (14 + r() * 8);
    const x = p.x - Math.sin(p.angle) * off, y = p.y + Math.cos(p.angle) * off;
    disc(c, x, y, 1 + r() * 2.6, r() < 0.5 ? '#a4875b' : '#7d7146');
  }
  for (let d = 6; d < route.length; d += 11) { // footprints
    const p = route.at(d), off = (d % 22 < 11 ? 1 : -1) * 5 + (r() - 0.5) * 12;
    oval(c, p.x - Math.sin(p.angle) * off, p.y + Math.cos(p.angle) * off, 3.6, 1.8, 'rgba(110,82,50,.4)', p.angle);
  }

  // Tower spots: a paved square
  for (const s of map.spots) {
    if (s.site !== 'ground') continue;
    box(c, s.x - 18, s.y - 16, 42, 42, SHADOW, 8);
    box(c, s.x - 21, s.y - 21, 42, 42, '#6f6a66', 8);
    box(c, s.x - 20, s.y - 21, 40, 39, '#aaa297', 7);
    c.strokeStyle = '#857d74'; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(s.x - 20, s.y - 4); c.lineTo(s.x + 20, s.y - 4); c.moveTo(s.x - 5, s.y - 20); c.lineTo(s.x - 5, s.y - 4);
    c.moveTo(s.x + 6, s.y - 4); c.lineTo(s.x + 6, s.y + 18); c.stroke();
    c.fillStyle = 'rgba(255,248,226,.35)'; c.fillRect(s.x - 16, s.y - 19, 32, 1.8);
  }

  for (const s of map.spots) if (s.site === 'gold') goldPatch(c, s.x, s.y, r);

  // Flat land gets a few flowers and pebbles so that it does not read as empty
  each((t, x, y) => {
    if (t !== FLAT || r() > 0.4) return;
    const color = r() < 0.5 ? '#e8d9a6' : '#c9705c';
    for (let i = 0; i < 3; i++) disc(c, x + (r() - 0.5) * 30, y + (r() - 0.5) * 30, 1.7, color);
  });
  each((t, x, y) => { if (t === GRAVE) grave(c, x, y, r); });
  each((t, x, y) => { if (t === ROCK) rock(c, x, y, r); });
  crypt(c, map.start.x, map.start.y);
  farmhouse(c, map.end.x, map.end.y);
  roofSpots(c, map.spots);
  each((t, x, y, i, j) => {
    if (t !== TREE) return;
    // Lean away from the path so that no crown hangs over the walkers.
    let ox = 0, oy = 0;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (get(i + a, j + b) === PATH) { ox -= a * 5; oy -= b * 5; }
    tree(c, x + ox + (r() - 0.5) * 8, y + oy + (r() - 0.5) * 8, 17 + r() * 6, r);
  });
}

// Bare earth with gold showing through, where a mine can go.
function goldPatch(c, x, y, r) {
  const lump = (n, reach, size, fill) => { for (let i = 0; i < n; i++) disc(c, x + Math.cos(i * TAU / n) * reach, y + Math.sin(i * TAU / n) * reach, size + r() * 3, fill); };
  lump(9, 13, 8, '#6b5a34'); disc(c, x, y, 17, '#6b5a34');
  lump(8, 11, 7, '#8d7443'); disc(c, x, y, 14, '#8d7443');
  for (const [a, b, s] of [[-9, -7, 5], [6, -10, 4], [10, 4, 5.5], [-3, 3, 6.5], [-12, 8, 3.5], [3, 13, 4]]) {
    const turn = r() * 6;
    const nugget = (ox, oy, m, fill) => {
      c.fillStyle = fill; c.beginPath();
      for (let i = 0; i < 6; i++) c.lineTo(x + a + ox + Math.cos(turn + i * TAU / 6) * s * m * (i % 2 ? 1 : 0.8), y + b + oy + Math.sin(turn + i * TAU / 6) * s * m);
      c.fill();
    };
    nugget(2, 2.5, 1, SHADOW); nugget(0, 0, 1, '#c8901f'); nugget(-0.6, -0.8, 0.72, '#f5c33b'); nugget(-1.2, -1.6, 0.3, '#fff0a8');
  }
}

function tree(c, x, y, s, r) {
  if (r() < 0.16) { // dead tree: bare branches
    for (const [dx, color, w] of [[5, SHADOW, 3.5], [0, '#5a4636', 3.5]]) {
      c.strokeStyle = color; c.lineWidth = w * 0.7; c.lineCap = 'round';
      const a0 = x;
      for (let i = 0; i < 5; i++) {
        const a = i * 1.26 + a0, long = s * (i % 2 ? 0.75 : 1.05), ex = x + dx + Math.cos(a) * long, ey = y + dx + Math.sin(a) * long;
        c.beginPath(); c.moveTo(x + dx, y + dx); c.lineTo(ex, ey);
        c.moveTo(x + dx + Math.cos(a) * s * 0.45, y + dx + Math.sin(a) * s * 0.45);
        c.lineTo(x + dx + Math.cos(a + 0.5) * s * 0.8, y + dx + Math.sin(a + 0.5) * s * 0.8); c.stroke();
      }
    }
    disc(c, x, y, 4, '#735a45');
    return;
  }
  const [dark, mid, light] = [['#2f4a35', '#3f6142', '#5a7d4e'], ['#34503a', '#486a44', '#6a8a52'], ['#5a4a2c', '#7d6535', '#a08243']][r() < 0.12 ? 2 : r() < 0.5 ? 0 : 1];
  const turn = r() * 6;
  const crown = (cx, cy, size, fill) => {
    disc(c, cx, cy, size * 0.8, fill);
    for (let i = 0; i < 7; i++) disc(c, cx + Math.cos(turn + i * 0.9) * size * 0.62, cy + Math.sin(turn + i * 0.9) * size * 0.62, size * 0.4, fill);
  };
  crown(x + 6, y + 7, s, SHADOW); crown(x, y, s, dark); crown(x - 2, y - 2, s * 0.78, mid); crown(x - 5, y - 5, s * 0.4, light);
}

function rock(c, x, y, r) {
  for (let k = 0; k < 2; k++) {
    const s = k ? 7 : 13, px = x + (k ? 14 : -3), py = y + (k ? 10 : -2), a0 = r() * 6;
    const shape = (ox, oy, m, fill) => {
      c.fillStyle = fill; c.beginPath();
      for (let i = 0; i < 7; i++) c.lineTo(px + ox + Math.cos(a0 + i * 0.9) * s * m * (i % 2 ? 1 : 0.85), py + oy + Math.sin(a0 + i * 0.9) * s * m);
      c.fill();
    };
    shape(4, 5, 1, SHADOW); shape(0, 0, 1, '#77736f'); shape(-1.5, -2, 0.72, '#98938b'); shape(-3, -4, 0.32, '#b9b3a8');
  }
}

function grave(c, x, y, r) {
  c.save(); c.translate(x, y); c.rotate((r() - 0.5) * 0.3);
  box(c, -9, -8, 18, 28, '#6d5a3c', 7); box(c, -7, -6, 14, 24, '#836c48', 6);
  box(c, -8, -15, 22, 10, SHADOW, 3);
  box(c, -11, -18, 22, 9, '#77747a', 3); box(c, -11, -18, 22, 5, '#a5a1a6', 3);
  c.restore();
}

// The start: a stone crypt seen from above, its doors open onto the path.
function crypt(c, x, y) {
  box(c, x - 52, y - 50, 116, 118, SHADOW, 6);
  box(c, x - 62, y - 62, 116, 124, '#57535c', 5);
  box(c, x - 56, y - 56, 104, 112, '#77727c', 3);
  c.fillStyle = '#8f8a93'; c.beginPath(); c.moveTo(x - 56, y - 56); c.lineTo(x + 48, y - 56); c.lineTo(x + 20, y); c.lineTo(x - 30, y); c.fill();
  c.fillStyle = '#625d68'; c.beginPath(); c.moveTo(x - 56, y + 56); c.lineTo(x + 48, y + 56); c.lineTo(x + 20, y); c.lineTo(x - 30, y); c.fill();
  c.strokeStyle = 'rgba(40,34,44,.35)'; c.lineWidth = 1.4;
  for (let i = 1; i < 5; i++) { const k = i * 11; c.beginPath(); c.moveTo(x - 56 + k * 0.45, y - 56 + k); c.lineTo(x + 48 - k * 0.5, y - 56 + k); c.moveTo(x - 56 + k * 0.45, y + 56 - k); c.lineTo(x + 48 - k * 0.5, y + 56 - k); c.stroke(); }
  // doorway
  box(c, x + 24, y - 23, 34, 46, '#46424b', 3); box(c, x + 30, y - 17, 30, 34, '#17131a', 2);
  c.fillStyle = 'rgba(178,232,96,.45)'; c.fillRect(x + 48, y - 15, 12, 30);
  c.save(); c.translate(x + 58, y - 20); c.rotate(-0.5); box(c, 0, -3, 22, 6, '#4e3a2c', 1); c.restore();
  c.save(); c.translate(x + 58, y + 20); c.rotate(0.5); box(c, 0, -3, 22, 6, '#3d2d23', 1); c.restore();
  // cross lying along the ridge
  box(c, x - 31, y - 1, 44, 9, SHADOW, 2); box(c, x - 34, y - 5, 44, 9, '#c3bdb8', 2); box(c, x - 7, y - 17, 9, 33, '#c3bdb8', 2);
  c.fillStyle = '#e2ddd4'; c.fillRect(x - 33, y - 5, 26, 2.4); c.fillRect(x - 7, y - 16, 2.4, 11);
  for (const [a, b] of [[-54, -54], [46, -54], [-54, 54], [46, 54]]) { box(c, x + a - 7, y + b - 7, 14, 14, '#4b4750', 2); box(c, x + a - 5, y + b - 6, 9, 9, '#a09ba3', 2); }
}

// The end: the farmhouse the player protects.
function farmhouse(c, x, y) {
  box(c, x - 40, y - 50, 112, 118, SHADOW, 4);
  box(c, x - 56, y - 26, 30, 52, '#7c5c3e', 2);
  c.strokeStyle = '#5f452e'; c.lineWidth = 1.5;
  for (let i = -18; i <= 18; i += 9) { c.beginPath(); c.moveTo(x - 56, y + i); c.lineTo(x - 26, y + i); c.stroke(); }
  c.fillStyle = '#8e3527'; c.fillRect(x - 36, y - 62, 104, 62);
  c.fillStyle = '#6c251d'; c.fillRect(x - 36, y, 104, 62);
  for (let j = 0; j < 10; j++) for (let i = 0; i < 9; i++) {
    c.strokeStyle = j < 5 ? 'rgba(255,190,150,.2)' : 'rgba(20,5,5,.28)'; c.lineWidth = 1.5;
    c.beginPath(); c.arc(x - 30 + i * 12 + (j % 2) * 5 - 4, y - 56 + j * 12.4, 5.5, 0, Math.PI); c.stroke();
  }
  box(c, x - 39, y - 4, 110, 8, '#b7533b', 2);
  c.fillStyle = '#5b2019'; c.fillRect(x - 39, y - 64, 4, 128);
  // porch roof lamp and door
  box(c, x - 46, y - 13, 9, 26, '#ffd982', 2); disc(c, x - 50, y - 20, 4, '#ffe9a8'); disc(c, x - 50, y + 20, 4, '#ffe9a8');
  // chimney
  box(c, x - 18, y + 28, 24, 24, SHADOW, 2); box(c, x - 24, y + 20, 24, 24, '#8a8078', 2); box(c, x - 19, y + 25, 14, 14, '#2a2222', 2);
  // skylights
  for (const i of [-27, -8]) { box(c, x + i, y - 42, 15, 19, '#4a1a14', 2); box(c, x + i + 2, y - 40, 11, 15, '#ffd982', 1); c.fillStyle = '#4a1a14'; c.fillRect(x + i + 6.5, y - 40, 2, 15); }
}

// Two flat patches in the shingles show where drone pads can go.
function roofSpots(c, spots) {
  for (const s of spots) if (s.site === 'roof') {
    box(c, s.x - 20, s.y - 20, 40, 40, '#4a1a14', 5); box(c, s.x - 17, s.y - 17, 34, 34, '#7a4a36', 3);
    c.strokeStyle = '#5c3426'; c.lineWidth = 1.5;
    for (const i of [-8.5, 0, 8.5]) { c.beginPath(); c.moveTo(s.x - 17, s.y + i); c.lineTo(s.x + 17, s.y + i); c.stroke(); }
  }
}

// ---------- Moving things ----------

const LOOK = {
  walker: { skin: '#93ad5e', dark: '#6c8443', shirt: '#5a6f8f', shirtDark: '#445672', hair: '#3c3328' },
  runner: { skin: '#b3bd6a', dark: '#8a9349', shirt: '#c06a35', shirtDark: '#96502a', hair: '#6d3b22' },
  brute: { skin: '#7f9a5f', dark: '#5b7345', shirt: '#6e4456', shirtDark: '#523040', hair: '#5b7345' },
  boss: { skin: '#a4b98a', dark: '#72875d', shirt: '#2c2730', shirtDark: '#1b171e', hair: '#1b171e' },
};

function drawZombie(c, e, clock) {
  const k = LOOK[e.type], s = e.radius / 11;
  const step = Math.sin(e.d / (5 * s) + e.id), sway = Math.sin(clock * 2 + e.id) * 0.08;
  c.save();
  c.translate(e.x, e.y);
  oval(c, 4 * s, 5 * s, 11 * s, 10 * s, SHADOW);
  c.rotate(e.angle + sway + step * 0.07);
  c.scale(s, s);
  const flash = e.hurt > 0, col = v => (flash ? '#fff1d8' : v);
  // feet
  oval(c, step * 6, -4, 4.5, 2.8, '#33291f'); oval(c, -step * 6, 4, 4.5, 2.8, '#33291f');
  // reaching arms
  c.lineCap = 'round'; c.lineWidth = 4;
  c.strokeStyle = col(k.dark); c.beginPath(); c.moveTo(1, 8); c.lineTo(13 - step * 2, 6.5); c.stroke();
  c.strokeStyle = col(k.skin); c.beginPath(); c.moveTo(1, -8); c.lineTo(14 + step * 2, -5.5); c.stroke();
  disc(c, 14.5 + step * 2, -5.4, 2.6, col(k.skin)); disc(c, 13.5 - step * 2, 6.4, 2.6, col(k.dark));
  // shoulders
  oval(c, -1, 0, 6.5, 10.5, col(k.shirtDark)); oval(c, -1, -1.5, 5.6, 8.6, col(k.shirt));
  if (e.type === 'boss') {
    // coat tails and the spade on its back
    c.fillStyle = col(k.shirt); c.beginPath(); c.moveTo(-4, -9); c.lineTo(-15, -6 + step); c.lineTo(-11, 0); c.lineTo(-15, 6 + step); c.lineTo(-4, 9); c.fill();
    c.strokeStyle = '#8a6a45'; c.lineWidth = 2; c.beginPath(); c.moveTo(-12, -9); c.lineTo(5, 9); c.stroke();
    c.save(); c.translate(-13, -10); c.rotate(0.8); box(c, -5, -4, 8, 8, '#b9b6b4', 2); c.restore();
  }
  // head
  disc(c, 2.5, 0, 6.2, col(k.dark)); disc(c, 2.8, -0.7, 5.4, col(k.skin));
  c.fillStyle = col(k.hair); c.beginPath(); c.arc(2, 0, 5.6, Math.PI * 0.6, Math.PI * 1.45); c.fill();
  disc(c, 6, -2.3, 1.2, '#f6e27a'); disc(c, 6, 2.1, 1.2, '#f6e27a');
  if (e.type === 'boss') { disc(c, 1, 0, 8, '#1b171e'); disc(c, 0.6, -0.6, 7, '#352e3a'); disc(c, 0.6, 0, 4.6, '#b3202a'); disc(c, 0.3, -0.5, 4, '#2a242e'); }
  if (e.type === 'brute') { disc(c, 0, 2, 1.8, '#c9584a'); disc(c, -1, -9, 3.4, col(k.dark)); }
  c.restore();
}

// A glowing ring under a modified zombie, shared between its modifiers' colours.
function drawModifierRing(c, e, clock) {
  const share = TAU / e.mods.length, r = e.radius * 1.35 + Math.sin(clock * 4 + e.id) * 0.8;
  e.mods.forEach((id, i) => {
    const pie = radius => { c.beginPath(); c.arc(e.x, e.y, radius, i * share, (i + 1) * share); };
    c.globalAlpha = 0.35; c.fillStyle = MODIFIERS[id].color; pie(r); c.fill();
    c.globalAlpha = 0.95; c.strokeStyle = MODIFIERS[id].color; c.lineWidth = 2.2; pie(r); c.stroke();
  });
  c.globalAlpha = 1;
}

// One badge for each modifier, above the health bar.
function drawBadges(c, e) {
  e.mods.forEach((id, i) => {
    c.save();
    c.translate((i - (e.mods.length - 1) / 2) * 18, -e.radius - 21);
    disc(c, 0, 0, 8.5, '#1d1518');
    c.fillStyle = MODIFIERS[id].color; c.scale(0.95, 0.95); c.fill(MARKS[id]);
    c.restore();
  });
}

// Boards, a chain and a padlock over a slot that has not been bought.
function drawLock(c, { x, y }, turned) {
  c.save();
  c.translate(x, y);
  if (turned) c.rotate(-Math.PI / 2);
  box(c, -20, -20, 40, 40, 'rgba(26,18,22,.5)', 6);
  for (const a of [-0.72, 0.72]) {
    c.save(); c.rotate(a);
    box(c, -25, -3, 52, 10, SHADOW, 2); box(c, -26, -5, 52, 10, '#5d432e', 2); box(c, -26, -5, 52, 4, '#7f6042', 2);
    disc(c, -21, 0, 1.4, '#2a1d14'); disc(c, 21, 0, 1.4, '#2a1d14');
    c.restore();
  }
  c.strokeStyle = '#3b3f45'; c.lineWidth = 6; c.beginPath(); c.arc(0, -4, 6, Math.PI, 0); c.stroke();
  c.strokeStyle = '#cfd6d8'; c.lineWidth = 3; c.beginPath(); c.arc(0, -4, 6, Math.PI, 0); c.stroke();
  box(c, -10, -4, 20, 16, '#7d5410', 3); box(c, -9, -4, 18, 14, '#e2a92f', 3); box(c, -9, -4, 18, 4, '#ffd976', 3);
  disc(c, 0, 3, 2.4, '#3a2708'); box(c, -1, 3, 2, 5, '#3a2708');
  c.restore();
}

function drawCrow(c, d, level, clock) {
  const up = d.flying ? 1 : 0, flap = up ? Math.abs(Math.sin(clock * 14)) : 0.15, size = 1 + level * 0.12;
  c.save();
  c.translate(d.x, d.y);
  if (up) { c.save(); c.translate(8, 10); c.rotate(d.angle); oval(c, 0, 0, 7, 4, 'rgba(26,22,20,.28)'); c.restore(); }
  c.rotate(d.angle);
  c.scale(size, size);
  c.fillStyle = '#1d1a22';
  for (const side of [-1, 1]) { c.beginPath(); c.moveTo(4, side * 3); c.lineTo(-3, side * (6 + flap * 10)); c.lineTo(-7, side * 3); c.fill(); }
  oval(c, 0, 0, 8, 4.6, '#2b2833'); disc(c, 7, 0, 3.6, '#2b2833');
  box(c, -13, -2.5, 6, 5, '#1d1a22', 1); box(c, 9.5, -1.3, 4.5, 2.6, '#e9a93a', 1);
  disc(c, 8, -1.5, 0.9, '#ffd45e');
  c.restore();
}

function drawDrone(c, d, level, clock) {
  const up = d.flying ? 1 : 0, bob = up * Math.sin(clock * 5 + d.y * 0.02) * 1.2;
  c.save();
  c.translate(d.x, d.y);
  const parts = shade => {
    for (const [i, [a, b]] of [[10, 9], [10, -9], [-9, 9], [-9, -9]].entries()) {
      c.strokeStyle = shade || '#3a4148'; c.lineWidth = 3; c.lineCap = 'round';
      c.beginPath(); c.moveTo(0, 0); c.lineTo(a, b); c.stroke();
      if (shade) { disc(c, a, b, 6, shade); continue; }
      disc(c, a, b, 6.4, up ? 'rgba(226,238,240,.5)' : 'rgba(226,238,240,.18)');
      c.save(); c.translate(a, b); c.rotate(up * clock * 38 + i); box(c, -6, -0.9, 12, 1.8, '#dfe6e6', 1); c.restore();
      disc(c, a, b, 1.8, '#23282c');
    }
  };
  c.save(); c.translate(2 + up * 9, 2 + up * 11); c.rotate(d.angle); parts('rgba(26,22,20,.28)'); c.restore();
  c.translate(0, bob);
  c.rotate(d.angle);
  parts();
  for (const o of level === 2 ? [-2.8, 2.8] : [0]) box(c, 5, o - 1.4, 10, 2.8, '#23282c', 1);
  box(c, -8, -5.5, 16, 11, '#c9d2d2', 4); box(c, -8, -5.5, 16, 4, '#eef3ef', 4);
  disc(c, 3.5, 0, 2.8, '#d8412f'); disc(c, 4, -0.7, 1, '#ffc2b5');
  c.restore();
}

export function drawTower(c, t) {
  const L = t.level, kick = t.recoil * 4;
  c.save();
  c.translate(t.x, t.y);
  if (t.type === 'gunner') {
    box(c, -12, -11, 30, 30, SHADOW, 5);
    box(c, -16, -16, 32, 32, '#5f4630', 4);
    for (let i = 0; i < 4; i++) box(c, -15, -15 + i * 7.6, 30, 6.6, i % 2 ? '#8d6b48' : '#9b7852', 1);
    for (const [a, b] of [[-15, -15], [9, -15], [-15, 9], [9, 9]]) box(c, a, b, 6, 6, L ? '#c9c2b4' : '#5f4630', 1);
    c.rotate(t.angle);
    for (const o of L === 2 ? [-3.5, 3.5] : [0]) { box(c, 2 - kick, o - 2.4, 21, 4.8, '#2c2b30', 1); box(c, 2 - kick, o - 2.4, 21, 1.6, '#6d6b74', 1); }
    oval(c, -1, 0, 6, 9, '#3f5a6b'); disc(c, 0, 0, 5.8, '#2f4552'); disc(c, -1, -1, 4.2, L === 2 ? '#d8412f' : '#5c8296');
  } else if (t.type === 'drone') {
    box(c, -17, -15, 38, 38, SHADOW, 5);
    box(c, -19, -19, 38, 38, '#3a4148', 5); box(c, -18, -18, 36, 34, '#566068', 4);
    c.strokeStyle = '#ffd45e'; c.lineWidth = 2;
    c.beginPath(); c.arc(0, -1, 13, 0, TAU); c.stroke();
    for (const [a, b] of [[-15, -15], [15, -15], [-15, 14], [15, 14]]) disc(c, a, b, 1.8, L ? '#ff8d7a' : '#c9d2d2');
    if (!t.drone) drawDrone(c, { x: 0, y: -1, angle: t.angle, flying: false }, L, 0);
  } else if (t.type === 'sniper') {
    // a sandbagged platform with a long rifle
    box(c, -15, -15, 38, 38, SHADOW, 12);
    disc(c, 0, 0, 19, '#4d5a3a'); disc(c, -1, -1, 16, '#6f7d50'); disc(c, 0, 0, 11, '#4d5a3a');
    c.rotate(t.angle);
    box(c, -4 - kick, -2, 32 + L * 2, 4, '#23282c', 1); box(c, 20 + L * 2 - kick, -3.5, 7, 7, '#23282c', 1);
    box(c, 2 - kick, -4.5, 9, 3.5, '#8d959b', 1);
    oval(c, -5, 0, 7, 9, '#3f4a2c'); disc(c, -4, 0, 5, L === 2 ? '#d8412f' : '#8a9a5c');
  } else if (t.type === 'flame') {
    // the sniper nest's platform in scorched red, with fuel tanks and a wide nozzle
    box(c, -15, -15, 38, 38, SHADOW, 12);
    disc(c, 0, 0, 19, '#6e2f27'); disc(c, -1, -1, 16, '#9c4536'); disc(c, 0, 0, 11, '#6e2f27');
    c.rotate(t.angle);
    for (const y of [-9, 9]) { oval(c, -9, y, 7, 4.5, '#3a2424'); oval(c, -9.5, y - 1, 5, 2.5, '#b7533b'); }
    box(c, -4 - kick / 2, -3, 24 + L * 2, 6, '#23282c', 1); box(c, 17 + L * 2 - kick / 2, -5 - L / 2, 7, 10 + L, '#c97b3d', 2);
    box(c, 2 - kick / 2, -5, 9, 3.5, '#8d959b', 1);
    disc(c, 25.5 + L * 2 - kick / 2, 0, 2.5, '#ffd45e');
    oval(c, -5, 0, 7, 9, '#4a2420'); disc(c, -4, 0, 5, L === 2 ? '#ffd45e' : '#d8412f');
  } else if (t.type === 'crow') {
    // a straw nest on a post
    disc(c, 4, 5, 18, SHADOW);
    disc(c, 0, 0, 18, '#6f5236'); disc(c, 0, 0, 13, '#c2a25a'); disc(c, 0, 0, 7, '#8f7436');
    c.strokeStyle = '#e3c97e'; c.lineWidth = 1.6;
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12; c.beginPath(); c.moveTo(Math.cos(a) * 9, Math.sin(a) * 9); c.lineTo(Math.cos(a + 0.5) * 17, Math.sin(a + 0.5) * 17); c.stroke(); }
    for (let i = 0; i <= L; i++) oval(c, -5 + i * 5, 6, 2.2, 3, '#e8e4d4');
    if (!t.drone) drawCrow(c, { x: 0, y: -2, angle: t.angle, flying: false }, L, 0);
  } else if (t.type === 'ballista') {
    box(c, -15, -15, 38, 38, SHADOW, 6);
    box(c, -18, -18, 36, 36, '#4e3926', 6); box(c, -16, -16, 32, 32, '#7a5a3a', 5);
    c.rotate(t.angle);
    c.strokeStyle = '#2c2b30'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(2, -17); c.quadraticCurveTo(17, 0, 2, 17); c.stroke();
    c.strokeStyle = '#e8e4d4'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(2, -17); c.lineTo(-8 + kick * 2, 0); c.lineTo(2, 17); c.stroke();
    box(c, -13, -3.5, 27, 7, '#b18c5f', 2);
    box(c, -8 - kick, -1.2, 29 + L * 2, 2.4, '#d3dadd'); disc(c, 22 + L * 2 - kick, 0, 3, L === 2 ? '#d8412f' : '#8d959b');
  } else if (t.type === 'bell') {
    box(c, -15, -15, 38, 38, SHADOW, 4);
    box(c, -19, -19, 38, 38, '#77726b', 4); box(c, -16, -16, 32, 32, '#9d978c', 3);
    for (const [a, b] of [[-19, -19], [11, -19], [-19, 11], [11, 11]]) box(c, a, b, 8, 8, '#5b5660', 2);
    const swing = Math.sin(t.recoil * 9) * t.recoil * 3;
    disc(c, swing, 0, 11 + L, '#8a6420'); disc(c, swing - 1, -1, 9 + L, '#d9a22b'); disc(c, swing - 3, -3, 4, '#ffe08a'); disc(c, swing, 0, 2.6, '#5f4630');
  } else if (t.type === 'gatling') {
    // a steel turret with a ring of barrels
    disc(c, 4, 5, 19, SHADOW);
    disc(c, 0, 0, 19, '#3a4148'); disc(c, -1, -1, 16, '#6c767e');
    for (let i = 0; i < 6; i++) disc(c, Math.cos(i * TAU / 6) * 14, Math.sin(i * TAU / 6) * 14, 2, '#c99a3d');
    c.rotate(t.angle);
    for (const o of [-6, -2, 2, 6].slice(L === 2 ? 0 : 1, L === 0 ? 3 : 4)) { box(c, 2 - kick, o - 1.6, 24, 3.2, '#23282c', 1); box(c, 2 - kick, o - 1.6, 24, 1, '#8d959b', 1); }
    box(c, 17 - kick, -9, 4, 18, '#c99a3d', 1);
    box(c, -13, -9, 17, 18, '#4a535a', 4); box(c, -10, 9, 10, 6, '#8a6420', 1); disc(c, -5, 0, 5, L === 2 ? '#d8412f' : '#9fb0b8');
  } else if (t.type === 'frost') {
    // a crystal of ice on a stone ring
    disc(c, 4, 5, 19, SHADOW);
    disc(c, 0, 0, 19, '#5b6b78'); disc(c, 0, 0, 15, '#bfeaf5');
    for (let i = 0; i < 6; i++) {
      c.save(); c.rotate(i * TAU / 6);
      c.fillStyle = i % 2 ? '#eefaff' : '#7fc6e0';
      c.beginPath(); c.moveTo(0, -4); c.lineTo(15 + L * 2, 0); c.lineTo(0, 4); c.fill();
      c.restore();
    }
    disc(c, 0, 0, 7 + L, '#4fa6cc'); disc(c, -2, -2, 3.2, '#fff');
  } else if (t.type === 'sunlance') {
    // a brass mirror dish around a burning glass
    disc(c, 4, 5, 19, SHADOW);
    disc(c, 0, 0, 19, '#6f5236'); disc(c, 0, 0, 16, '#d9a22b');
    for (let i = 0; i < 8 + L * 2; i++) disc(c, Math.cos(i * TAU / (8 + L * 2)) * 13, Math.sin(i * TAU / (8 + L * 2)) * 13, 2.2, '#ffe08a');
    c.rotate(t.angle);
    box(c, -4, -5, 20, 10, '#8a6420', 3); box(c, 12, -7 - L, 7, 14 + L * 2, '#c99a3d', 3);
    disc(c, -3, 0, 8, '#f0862f'); disc(c, -3, 0, 5, '#fff6c8'); disc(c, 20, 0, 3.4, '#fff6c8');
  } else if (t.type === 'railgun') {
    // twin rails with charged coils
    box(c, -15, -15, 38, 38, SHADOW, 8);
    box(c, -19, -19, 38, 38, '#262b33', 8); box(c, -16, -16, 32, 32, '#3f4754', 6);
    c.rotate(t.angle);
    for (const o of [-6, 3]) { box(c, -8 - kick, o, 36 + L * 2, 3, '#aeb8c4', 1); }
    box(c, -6 - kick, -2.5, 32 + L * 2, 5, '#6db8ff', 1);
    for (let i = 0; i <= L + 1; i++) box(c, -2 + i * 7 - kick, -8, 3.4, 16, '#1c2028', 1);
    box(c, -15 - kick, -8, 12, 16, '#59636f', 3); disc(c, -9 - kick, 0, 4, L === 2 ? '#d8412f' : '#bfeaf5');
  } else if (t.type === 'howitzer') {
    // a wheeled field gun on a concrete pad
    box(c, -15, -15, 38, 38, SHADOW, 8);
    box(c, -20, -20, 40, 40, '#8b867e', 8); box(c, -17, -17, 34, 34, '#a8a298', 6);
    c.rotate(t.angle);
    for (const o of [-16, 9]) { box(c, -12, o, 18, 7, '#23282c', 3); box(c, -9, o + 2, 12, 3, '#6d6b74', 1); }
    box(c, -18, -3, 14, 6, '#4d5a3a', 2);
    box(c, -4 - kick * 1.5, -5.5 - L / 2, 30 + L * 2, 11 + L, '#4d5a3a', 2); box(c, -4 - kick * 1.5, -5.5 - L / 2, 30 + L * 2, 3.5, '#8a9a5c', 2);
    box(c, 22 + L * 2 - kick * 1.5, -7 - L / 2, 6, 14 + L, '#2f3824', 2);
    box(c, -10, -9, 12, 18, '#6f7d50', 3); disc(c, -4, 0, 4, L === 2 ? '#d8412f' : '#c2ab78');
  } else if (t.type === 'farm') {
    box(c, -15, -15, 38, 38, SHADOW, 6);
    box(c, -19, -19, 38, 38, '#5f4630', 6);
    for (let i = 0; i < 4; i++) box(c, -16, -16 + i * 9, 32, 5, '#7a5a3a', 2);
    for (const [a, b, r] of [[-8, -8, 7], [8, -5, 6], [-5, 9, 6], [9, 9, 7], [1, 1, 5]].slice(0, 3 + L)) {
      disc(c, a, b, r + kick / 3, '#b9561f'); oval(c, a, b, r * 0.55, r * 0.9, '#f0862f'); box(c, a - 1, b - r - 1, 2.4, 4, '#4f7a3c', 1);
    }
  } else if (t.type === 'tesla') {
    disc(c, 4, 5, 18, SHADOW);
    disc(c, 0, 0, 18, '#3a4148'); disc(c, 0, 0, 15, '#566068');
    for (const [r, color] of [[12, '#c97b3d'], [9, '#8f4f24'], [7, '#c97b3d']]) disc(c, 0, 0, r, color);
    disc(c, 0, 0, 5.5 + L, '#bfeaf5'); disc(c, -1.5, -1.5, 2.2, '#fff');
    for (let i = 0; i < 3 + L; i++) disc(c, Math.cos(i * TAU / (3 + L)) * 15, Math.sin(i * TAU / (3 + L)) * 15, 2.4, '#bfeaf5');
  } else if (t.type === 'mine') {
    // a timbered shaft with a loaded cart on its rails
    box(c, -15, -15, 38, 38, SHADOW, 4);
    box(c, -19, -19, 38, 38, '#6f5236', 4); box(c, -17, -18, 34, 34, '#94714a', 3); box(c, -12, -13, 24, 24, '#17110f', 2);
    for (const i of [-6, 1, 8]) box(c, -9, i, 18, 2.4, '#5d4630');
    box(c, -6.5, -13, 2, 30, '#a5a1a6'); box(c, 4.5, -13, 2, 30, '#a5a1a6');
    for (const [a, b] of [[-19, -19], [12, -19], [-19, 12], [12, 12]]) box(c, a, b, 7, 7, L ? '#c9c2b4' : '#4e3926', 1);
    c.translate(0, -2 + kick);
    box(c, -9, -8, 18, 17, '#3a4148', 3); box(c, -7, -6, 14, 13, '#23282c', 2);
    for (const [a, b, s] of [[-3, -2, 4.5], [3, 0, 4.5], [-2, 4, 3.6], [3, -4, 3]].slice(0, 2 + L)) { disc(c, a, b, s, '#c8901f'); disc(c, a - 0.7, b - 0.9, s * 0.65, '#f5c33b'); }
    c.translate(0, 2 - kick);
  } else if (t.type === 'mortar') {
    disc(c, 4, 5, 18, SHADOW);
    for (let i = 0; i < 9; i++) { // ring of sandbags
      const a = i * TAU / 9;
      oval(c, Math.cos(a) * 14, Math.sin(a) * 14, 4.6, 6.4, '#9a8558', a); oval(c, Math.cos(a) * 14 - 1, Math.sin(a) * 14 - 1, 3.2, 5, '#c2ab78', a);
    }
    disc(c, 0, 0, 10, '#6a5a40');
    c.rotate(t.angle);
    const w = 8 + L * 1.6;
    box(c, -9 - kick, -w, 22, w * 2, '#34373b', 5); box(c, -9 - kick, -w, 22, w * 0.7, '#6f757b', 5);
    for (let i = 0; i <= L; i++) box(c, -5 + i * 5 - kick, -w, 2.4, w * 2, '#c99a3d');
    disc(c, 13 - kick, 0, w * 0.85, '#4d5257'); disc(c, 13 - kick, 0, w * 0.55, '#121214');
  } else {
    disc(c, 4, 5, 17, SHADOW);
    disc(c, 0, 0, 16.5, '#3b2f33'); disc(c, 0, 0, 14.5, L ? '#a65f3a' : '#7b6659'); disc(c, 0, 0, 11.5, '#1a1418');
    const b = t.cooldown || 0;
    disc(c, -3, -3, 2.6 + Math.sin(b * 9), '#51405c'); disc(c, 4, 2, 2 + Math.cos(b * 7), '#51405c'); disc(c, -2, 5, 1.6, '#6b5a75');
    c.rotate(t.angle);
    box(c, -17 + kick * 2, -2.4, 34, 4.8, '#8b6a45', 2); box(c, -17 + kick * 2, -2.4, 34, 1.6, '#b18c5f', 2);
    disc(c, 16 + kick * 2, 0, 6 + L, '#574a4e'); disc(c, 16 + kick * 2, 0, 4 + L, '#241c22');
  }
  c.restore();
  for (let i = 0; i < L; i++) disc(c, t.x - 5 + i * 10 + (L === 1 ? 5 : 0), t.y + 20, 3, '#ffd45e');
}
