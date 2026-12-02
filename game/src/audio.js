// audio.js — all sound is synthesized with the Web Audio API:
// a two-oscillator engine hum that follows speed, a filtered noise burst
// for skids, and short beeps for the countdown and the finish. No audio
// files are loaded, so the game stays fully offline.

export function makeAudio() {
  return {
    ctx: null,
    master: null,
    engineOsc: null,
    engineOsc2: null,
    engineGain: null,
    skidSrc: null,
    skidGain: null,
    muted: false,
    started: false,
  };
}

export function ensureAudio(a) {
  if (a.started) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    a.ctx = new Ctx();
    a.master = a.ctx.createGain();
    a.master.gain.value = 0.5;
    a.master.connect(a.ctx.destination);
    // Engine: sawtooth + square an octave up, through a low-pass filter.
    a.engineOsc = a.ctx.createOscillator();
    a.engineOsc.type = 'sawtooth';
    a.engineOsc.frequency.value = 60;
    a.engineOsc2 = a.ctx.createOscillator();
    a.engineOsc2.type = 'square';
    a.engineOsc2.frequency.value = 120;
    const filter = a.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    a.engineGain = a.ctx.createGain();
    a.engineGain.gain.value = 0;
    a.engineOsc.connect(filter);
    a.engineOsc2.connect(filter);
    filter.connect(a.engineGain);
    a.engineGain.connect(a.master);
    a.engineOsc.start();
    a.engineOsc2.start();
    // Skid: looping white noise through a band-pass filter.
    const len = a.ctx.sampleRate;
    const buf = a.ctx.createBuffer(1, len, a.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    a.skidSrc = a.ctx.createBufferSource();
    a.skidSrc.buffer = buf;
    a.skidSrc.loop = true;
    const bp = a.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1400;
    bp.Q.value = 0.8;
    a.skidGain = a.ctx.createGain();
    a.skidGain.gain.value = 0;
    a.skidSrc.connect(bp);
    bp.connect(a.skidGain);
    a.skidGain.connect(a.master);
    a.skidSrc.start();
    a.started = true;
  } catch {
    // Audio is decoration: the game plays fine without it.
    a.started = false;
  }
}

export function setMuted(a, muted) {
  a.muted = muted;
  if (a.master && a.ctx) a.master.gain.value = muted ? 0 : 0.5;
}

export function updateEngineSound(a, speed, drifting, racing) {
  if (!a.started || !a.ctx) return;
  const t = a.ctx.currentTime;
  const rpm = 55 + Math.abs(speed) * 0.42;
  a.engineOsc.frequency.setTargetAtTime(rpm, t, 0.05);
  a.engineOsc2.frequency.setTargetAtTime(rpm * 2.02, t, 0.05);
  a.engineGain.gain.setTargetAtTime(racing ? 0.05 + Math.abs(speed) / 420 * 0.06 : 0, t, 0.08);
  a.skidGain.gain.setTargetAtTime(drifting && racing ? 0.09 : 0, t, 0.05);
}

export function beep(a, freq, durMs, whenMs = 0) {
  if (!a.started || !a.ctx || a.muted) return;
  const t0 = a.ctx.currentTime + whenMs / 1000;
  const osc = a.ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = freq;
  const g = a.ctx.createGain();
  g.gain.setValueAtTime(0.22, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + durMs / 1000);
  osc.connect(g);
  g.connect(a.master);
  osc.start(t0);
  osc.stop(t0 + durMs / 1000 + 0.02);
}

export function playCountdownBeeps(a) {
  beep(a, 440, 140, 0);
  beep(a, 440, 140, 800);
  beep(a, 440, 140, 1600);
  beep(a, 880, 420, 2400);
}

export function playFinishFanfare(a) {
  beep(a, 523, 160, 0);
  beep(a, 659, 160, 170);
  beep(a, 784, 160, 340);
  beep(a, 1046, 420, 510);
}
