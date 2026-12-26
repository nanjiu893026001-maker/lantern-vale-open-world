// Lantern Vale — all sound is synthesised with WebAudio: bell chimes, shard
// sparkles, footsteps, cart rumble and a soft wind-and-birds ambience.
// Nothing is loaded from disk or network; audio starts on first interaction.
export class ValeAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.ambientTimer = 0;
  }

  ensureStarted() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.ctx = new AudioCtor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startWind();
  }

  tone(freq, start, length, type = 'sine', volume = 0.2, slideTo = null) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + start;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + length);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + length + 0.05);
  }

  // A struck bell: fundamental plus inharmonic partials, long decay.
  bell(step = 0) {
    const base = 392 * Math.pow(2, step / 12); // G major climb across the quest
    this.tone(base, 0, 2.6, 'sine', 0.34);
    this.tone(base * 2.02, 0, 1.8, 'sine', 0.16);
    this.tone(base * 2.74, 0.01, 1.2, 'sine', 0.1);
    this.tone(base * 4.07, 0.01, 0.7, 'sine', 0.05);
    this.tone(base / 2, 0, 2.2, 'triangle', 0.12);
  }

  fanfare() {
    [0, 4, 7, 12, 16, 19, 24].forEach((step, i) => {
      setTimeout(() => this.bell(step), i * 190);
    });
  }

  shard() {
    this.tone(1318, 0, 0.35, 'sine', 0.14);
    this.tone(1975, 0.07, 0.45, 'sine', 0.12);
  }

  talk() { this.tone(660, 0, 0.12, 'triangle', 0.1, 880); }
  jump() { this.tone(300, 0, 0.22, 'sine', 0.1, 560); }
  land() { this.tone(140, 0, 0.14, 'triangle', 0.12, 90); }
  cartMount() { this.tone(220, 0, 0.18, 'triangle', 0.14, 330); }

  footstep(running) {
    this.tone(running ? 110 : 95, 0, 0.07, 'triangle', 0.045, 70);
  }

  startWind() {
    // Filtered noise loop for valley wind.
    const length = this.ctx.sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.055;
    source.connect(filter).connect(gain).connect(this.master);
    source.start();
  }

  // Occasional birdsong chirps while exploring by day.
  updateAmbient(dt, daylight) {
    if (!this.ctx || daylight < 0.35) return;
    this.ambientTimer -= dt;
    if (this.ambientTimer <= 0) {
      this.ambientTimer = 2.5 + Math.random() * 5;
      const base = 2100 + Math.random() * 900;
      this.tone(base, 0, 0.14, 'sine', 0.028, base * 1.25);
      this.tone(base * 1.1, 0.17, 0.12, 'sine', 0.024, base * 0.9);
    }
  }
}
