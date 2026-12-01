// All sound is synthesised with WebAudio: no audio files, no network.
// Each effect is a few oscillators or filtered noise, kept short and quiet.
let ctx = null;
let muted = false;
let crackleTimer = null;

function ac() {
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      return null;
    }
  }
  if (ctx && ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(vol || 0.12, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, vol, filterFreq) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = filterFreq || 1200;
  const g = c.createGain();
  g.gain.setValueAtTime(vol || 0.15, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start(t0);
}

export const sfx = {
  unlock() { ac(); },
  toggleMute() {
    muted = !muted;
    return muted;
  },
  chop() { noiseBurst(0.09, 0.22, 900); tone(140, 0.08, 'triangle', 0.12, 70); },
  gather() { tone(660, 0.09, 'sine', 0.1, 880); },
  pickup() { tone(520, 0.07, 'sine', 0.09, 780); },
  eat() { tone(300, 0.12, 'sine', 0.12, 180); tone(420, 0.1, 'sine', 0.08, 240); },
  cook() { noiseBurst(0.25, 0.12, 2400); tone(880, 0.15, 'sine', 0.06, 1320); },
  build() { tone(220, 0.1, 'square', 0.07, 330); tone(330, 0.12, 'square', 0.06, 440); },
  hurt() { tone(180, 0.18, 'sawtooth', 0.14, 90); },
  wolfDie() { tone(320, 0.3, 'sawtooth', 0.1, 60); },
  growl() { tone(70, 0.5, 'sawtooth', 0.12, 45); },
  dawn() { tone(523, 0.25, 'sine', 0.09); setTimeout(() => tone(659, 0.3, 'sine', 0.09), 140); setTimeout(() => tone(784, 0.4, 'sine', 0.09), 280); },
  dusk() { tone(392, 0.3, 'sine', 0.09, 262); },
  gameOver() { tone(392, 0.3, 'triangle', 0.12, 370); setTimeout(() => tone(311, 0.35, 'triangle', 0.12, 294), 220); setTimeout(() => tone(233, 0.7, 'triangle', 0.12, 196), 480); },
  click() { tone(700, 0.05, 'sine', 0.07); },
};

export function startCrackle() {
  if (crackleTimer !== null) return;
  crackleTimer = setInterval(() => {
    if (!muted && Math.random() < 0.5) noiseBurst(0.05 + Math.random() * 0.08, 0.03 + Math.random() * 0.03, 3000);
  }, 260);
}

export function stopCrackle() {
  if (crackleTimer !== null) { clearInterval(crackleTimer); crackleTimer = null; }
}
