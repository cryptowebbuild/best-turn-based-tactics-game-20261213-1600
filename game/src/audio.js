let muted = false;
let ctx = null;

function ensureCtx() {
  if (muted) return null;
  if (!ctx && typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export function setMuted(v) {
  muted = v;
}

export function isMuted() {
  return muted;
}

export function playTone(freq, dur = 0.08, type = 'triangle', gainVal = 0.08) {
  const c = ensureCtx();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, c.currentTime);
  g.gain.setValueAtTime(gainVal, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
  o.connect(g);
  g.connect(c.destination);
  o.start();
  o.stop(c.currentTime + dur);
}

export const sfx = {
  step: () => playTone(220, 0.05, 'sine', 0.05),
  hit: () => playTone(145, 0.12, 'sawtooth', 0.1),
  crit: () => { playTone(320, 0.08, 'square', 0.1); setTimeout(() => playTone(520, 0.14, 'sawtooth', 0.1), 50); },
  miss: () => playTone(180, 0.12, 'triangle', 0.05),
  heal: () => { playTone(520, 0.09, 'sine', 0.08); setTimeout(() => playTone(680, 0.12, 'sine', 0.08), 70); },
  turn: () => playTone(392, 0.1, 'triangle', 0.06),
};
