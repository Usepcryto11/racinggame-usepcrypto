// RaceAudio — every sound is synthesized with WebAudio, no audio files.
// Engine hum follows speed, skids hiss, the countdown beeps, checkpoints
// chime and the finish plays a little fanfare. Created lazily on the first
// user gesture, because browsers block audio before one.

export class RaceAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineOsc2 = null;
    this.engineGain = null;
    this.skidGain = null;
    this.skidSrc = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    // Engine: two detuned saws through a lowpass, gain tied to throttle.
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = 'square';
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter);
    this.engineOsc2.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.ctx.destination);
    this.engineOsc.start();
    this.engineOsc2.start();
    // Skid: looped white noise through a bandpass, silent until drifting.
    const len = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.skidSrc = this.ctx.createBufferSource();
    this.skidSrc.buffer = buf;
    this.skidSrc.loop = true;
    const band = this.ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1100;
    band.Q.value = 0.8;
    this.skidGain = this.ctx.createGain();
    this.skidGain.gain.value = 0;
    this.skidSrc.connect(band);
    band.connect(this.skidGain);
    this.skidGain.connect(this.ctx.destination);
    this.skidSrc.start();
  }

  setEngine(speedKmh, throttle) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const base = 55 + speedKmh * 1.15;
    this.engineOsc.frequency.setTargetAtTime(base, t, 0.06);
    this.engineOsc2.frequency.setTargetAtTime(base * 1.5 + 3, t, 0.06);
    const vol = throttle > 0 ? 0.05 + Math.min(0.09, speedKmh / 2400) : 0.025;
    this.engineGain.gain.setTargetAtTime(vol, t, 0.1);
  }

  setSkid(amount) {
    if (!this.ctx || this.muted) return;
    this.skidGain.gain.setTargetAtTime(amount * 0.11, this.ctx.currentTime, 0.05);
  }

  beep(freq, dur, vol = 0.16, when = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  countdownTick(final) {
    this.beep(final ? 880 : 440, final ? 0.5 : 0.18, 0.18);
  }

  lapChime() {
    this.beep(660, 0.14, 0.15);
    this.beep(880, 0.22, 0.15, 0.12);
  }

  boostWhoosh() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(220, t);
    o.frequency.exponentialRampToValueAtTime(880, t + 0.35);
    g.gain.setValueAtTime(0.09, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(t);
    o.stop(t + 0.45);
  }

  finishFanfare() {
    [523, 659, 784, 1047].forEach((f, i) => this.beep(f, 0.34, 0.16, i * 0.13));
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx) {
      const t = this.ctx.currentTime;
      if (this.engineGain) this.engineGain.gain.setTargetAtTime(0, t, 0.02);
      if (this.skidGain) this.skidGain.gain.setTargetAtTime(0, t, 0.02);
    }
    return this.muted;
  }
}
