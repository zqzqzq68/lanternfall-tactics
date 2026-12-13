// Tiny WebAudio synth: every sound in Lanternfall Tactics is generated,
// so the game ships no audio files and makes no network requests.
// Browsers require a user gesture first, so the context wakes on the
// first click or key press; M toggles mute.

let ctx = null;
let muted = false;

export function wakeAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === "suspended") ctx.resume();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function tone(freq, dur, type = "sine", gain = 0.12, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, gain = 0.14, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 900;
  const amp = ctx.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.07, "triangle", 0.08); },
  move()   { tone(330, 0.09, "triangle", 0.06, 420); },
  swing()  { noiseBurst(0.12, 0.10); tone(180, 0.10, "sawtooth", 0.05, 90); },
  hit()    { noiseBurst(0.16, 0.18); tone(110, 0.16, "square", 0.10, 60); },
  crit()   { noiseBurst(0.22, 0.22); tone(880, 0.18, "square", 0.10, 220); },
  miss()   { tone(520, 0.14, "sine", 0.07, 260); },
  heal()   { tone(523, 0.16, "sine", 0.09); tone(784, 0.22, "sine", 0.09, null, 0.10); },
  meteor() { noiseBurst(0.5, 0.26); tone(70, 0.5, "sawtooth", 0.14, 40); },
  death()  { tone(392, 0.25, "triangle", 0.10, 196); },
  turn()   { tone(440, 0.10, "triangle", 0.07); tone(587, 0.12, "triangle", 0.07, null, 0.09); },
  victory(){ [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.28, "triangle", 0.11, null, i * 0.14)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.34, "triangle", 0.11, null, i * 0.18)); },
};
