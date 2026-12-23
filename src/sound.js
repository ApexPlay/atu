// Small synthesised sounds, so the game ships without audio files.
let ctx, muted = false;
const last = {};

export function unlock() {
  try { ctx ??= new AudioContext(); if (ctx.state === 'suspended') ctx.resume().catch(() => {}); } catch { /* no audio here */ }
}
export function setMuted(m) { muted = m; }

function tone(from, to, time, volume, type = 'triangle', delay = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + delay;
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + time);
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + time);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + time);
}

const SOUNDS = {
  shot: () => tone(420, 90, 0.06, 0.05, 'square'),
  fire: () => tone(160, 60, 0.15, 0.12),
  blast: () => { tone(120, 32, 0.35, 0.22); tone(300, 40, 0.12, 0.05, 'sawtooth'); },
  kill: () => tone(180, 70, 0.12, 0.06, 'sawtooth'),
  build: () => { tone(300, 300, 0.07, 0.1); tone(450, 450, 0.12, 0.1, 'triangle', 0.07); },
  sell: () => tone(450, 220, 0.18, 0.1),
  leak: () => tone(220, 60, 0.45, 0.18, 'square'),
  wave: e => (e.boss ? [70, 66, 55] : [110, 147]).forEach((f, i) => tone(f, f * 0.98, 0.5, 0.16, 'sawtooth', i * 0.28)),
  payout: () => { tone(880, 880, 0.07, 0.07); tone(1320, 1320, 0.16, 0.07, 'triangle', 0.06); },
  flame: () => tone(140, 70, 0.1, 0.025, 'sawtooth'),
  peck: () => tone(900, 500, 0.04, 0.03, 'square'),
  bolt: () => tone(520, 130, 0.12, 0.09),
  toll: () => { tone(392, 388, 0.7, 0.1, 'sine'); tone(587, 580, 0.45, 0.05, 'sine'); },
  chill: () => tone(1800, 900, 0.18, 0.025, 'sine'),
  beam: () => tone(660, 640, 0.09, 0.012, 'sine'),
  rail: () => { tone(1600, 60, 0.3, 0.12, 'sawtooth'); tone(90, 40, 0.35, 0.16); },
  zap: () => tone(1400, 180, 0.09, 0.05, 'sawtooth'),
  unlock: () => [523, 659, 988].forEach((f, i) => tone(f, f, 0.3, 0.09, 'triangle', i * 0.08)),
  boost: () => tone(240, 720, 0.25, 0.1),
  bomb: () => tone(110, 30, 0.45, 0.24),
  feed: () => tone(90, 200, 0.14, 0.05, 'sawtooth'),
  summon: () => tone(60, 140, 0.5, 0.14, 'sawtooth'),
  clear: () => [392, 523].forEach((f, i) => tone(f, f, 0.2, 0.1, 'triangle', i * 0.12)),
  won: () => [392, 523, 659, 784].forEach((f, i) => tone(f, f, 0.35, 0.12, 'triangle', i * 0.15)),
  lost: () => [220, 185, 147, 98].forEach((f, i) => tone(f, f * 0.97, 0.5, 0.14, 'sawtooth', i * 0.25)),
};

export function play(e) {
  if (muted || ctx?.state !== 'running' || !SOUNDS[e.type]) return;
  if (ctx.currentTime - (last[e.type] ?? -1) < 0.05) return;
  last[e.type] = ctx.currentTime;
  SOUNDS[e.type](e);
}
