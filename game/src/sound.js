// Ember & Tide — generated sound. No audio files: every cue is a short
// WebAudio figure (lantern chime, card swish, strike, mend, victory and
// defeat phrases), so the game stays fully offline.

let context = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, start, duration, type = 'sine', gain = 0.12) {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  const at = ctx.currentTime + start;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  amp.gain.setValueAtTime(0, at);
  amp.gain.linearRampToValueAtTime(gain, at + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  osc.connect(amp).connect(ctx.destination);
  osc.start(at);
  osc.stop(at + duration + 0.05);
}

function noiseBurst(start, duration, gain = 0.08, lowpass = 900) {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const at = ctx.currentTime + start;
  const frames = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const amp = ctx.createGain();
  amp.gain.value = gain;
  source.connect(filter).connect(amp).connect(ctx.destination);
  source.start(at);
}

export const sfx = {
  click() { tone(660, 0, 0.08, 'triangle', 0.06); },
  draw() { noiseBurst(0, 0.12, 0.05, 2400); },
  play() { noiseBurst(0, 0.16, 0.07, 1800); tone(392, 0.02, 0.22, 'triangle', 0.09); tone(587, 0.09, 0.26, 'sine', 0.08); },
  attack() { noiseBurst(0, 0.14, 0.12, 700); tone(147, 0, 0.2, 'sawtooth', 0.05); },
  hurt() { tone(196, 0, 0.24, 'square', 0.05); tone(131, 0.06, 0.3, 'square', 0.04); },
  mend() { tone(523, 0, 0.3, 'sine', 0.08); tone(659, 0.1, 0.34, 'sine', 0.08); tone(784, 0.2, 0.4, 'sine', 0.07); },
  spark() { noiseBurst(0, 0.1, 0.09, 4200); tone(1175, 0, 0.12, 'square', 0.035); },
  turn() { tone(440, 0, 0.16, 'triangle', 0.07); tone(554, 0.08, 0.2, 'triangle', 0.06); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.16, 0.55, 'triangle', 0.1)); },
  loss() { [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.2, 0.6, 'sine', 0.1)); },
};
