// SPDX-License-Identifier: MIT
// audio.js — every sound Lanterndeep makes, synthesised with WebAudio:
// soft footsteps on stone, the chime of a gem, a brass key turning, the
// gate grinding open, a warden's hiss, and a low lantern-room drone.
// No audio files, nothing fetched; M mutes the lot.

export class LanternAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.droneNodes = null;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, dur, type = 'sine', gain = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  noise(dur, gain = 0.12, filterFreq = 900, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, (dur * this.ctx.sampleRate) | 0);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
  }

  step(dashing) { this.noise(0.07, dashing ? 0.055 : 0.035, dashing ? 1500 : 700); }
  bump() { this.tone(92, 0.12, 'triangle', 0.1, 60); this.noise(0.08, 0.05, 420); }
  gem() { this.tone(1318, 0.22, 'sine', 0.14); this.tone(1975, 0.3, 'sine', 0.1, null, 0.06); }
  key() {
    this.tone(784, 0.16, 'triangle', 0.16);
    this.tone(1046, 0.2, 'triangle', 0.16, null, 0.1);
    this.tone(1568, 0.34, 'sine', 0.14, null, 0.2);
    this.noise(0.12, 0.05, 3200, 0.05);
  }
  gateLocked() { this.tone(164, 0.22, 'square', 0.06, 130); this.noise(0.14, 0.07, 500); }
  gateOpen() {
    this.noise(0.9, 0.16, 300);
    this.tone(98, 0.9, 'sawtooth', 0.07, 147);
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.13, null, 0.35 + i * 0.13));
  }
  flare() { this.noise(0.45, 0.2, 2600); this.tone(440, 0.45, 'sine', 0.1, 1320); }
  chalk() { this.noise(0.1, 0.06, 2400); }
  portal() { this.tone(660, 0.4, 'sine', 0.12, 1980); this.tone(990, 0.4, 'sine', 0.08, 330, 0.08); }
  hurt() { this.tone(220, 0.35, 'sawtooth', 0.14, 82); this.noise(0.3, 0.12, 1100); }
  hiss() { this.noise(0.5, 0.05, 3800); }
  tick() { this.tone(1174, 0.07, 'square', 0.045); }
  click() { this.tone(880, 0.07, 'triangle', 0.09); }
  depthClear() {
    [392, 523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.55, 'triangle', 0.14, null, i * 0.14));
  }
  gameOver() {
    [330, 262, 196, 131].forEach((f, i) => this.tone(f, 0.7, 'triangle', 0.14, f * 0.94, i * 0.26));
  }
  victory() {
    [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.6, 'triangle', 0.14, null, i * 0.17));
  }

  // A barely-there room tone: two detuned low oscillators through a slow
  // swell, so the dark sounds like somewhere rather than nothing.
  startDrone() {
    if (!this.ctx || this.droneNodes) return;
    const g = this.ctx.createGain();
    g.gain.value = 0.016;
    const a = this.ctx.createOscillator(); a.type = 'sine'; a.frequency.value = 55;
    const b = this.ctx.createOscillator(); b.type = 'sine'; b.frequency.value = 82.6;
    const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lfoGain = this.ctx.createGain(); lfoGain.gain.value = 0.007;
    lfo.connect(lfoGain).connect(g.gain);
    a.connect(g); b.connect(g); g.connect(this.master);
    a.start(); b.start(); lfo.start();
    this.droneNodes = { a, b, lfo, g };
  }
}
