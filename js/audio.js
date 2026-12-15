// Small procedural sound engine: wind, edge carving, landings, tricks, bails.
export class Sfx {
  constructor() { this.ctx = null; this.enabled = true; this.vol = 0.8; }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5 + w * 0.15; }
    this.master = ctx.createGain();
    this.master.gain.value = this.enabled ? this.vol : 0;
    this.master.connect(ctx.destination);
    const loop = (type, freq, q) => {
      const src = ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain(); g.gain.value = 0;
      src.connect(f); f.connect(g); g.connect(this.master); src.start();
      return { f, g };
    };
    this.wind = loop('bandpass', 500, 0.7);
    this.carve = loop('highpass', 1800, 0.5);
  }

  setEnabled(on, vol = this.vol) {
    this.enabled = on;
    this.vol = vol;
    if (this.master) this.master.gain.setTargetAtTime(on ? vol : 0, this.ctx.currentTime, 0.05);
  }

  update(speed, carve, air) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const s = Math.min(1, speed / 26);
    this.wind.g.gain.setTargetAtTime(0.04 + s * s * (air ? 0.5 : 0.32), t, 0.15);
    this.wind.f.frequency.setTargetAtTime(350 + speed * 45, t, 0.2);
    this.carve.g.gain.setTargetAtTime(air ? 0 : carve * 0.35, t, 0.06);
  }

  silence() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.wind.g.gain.setTargetAtTime(0.02, t, 0.2);
    this.carve.g.gain.setTargetAtTime(0, t, 0.05);
  }

  _burst(dur, freq, gain, type = 'lowpass') {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noise;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t, Math.random()); src.stop(t + dur + 0.05);
  }

  _tone(freq, dur, gain, type = 'sine', delay = 0, slide = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime + delay;
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  }

  thump(s) { this._tone(110, 0.22, 0.25 + s * 0.5, 'sine', 0, 40); this._burst(0.25, 900, 0.15 + s * 0.4); }
  pop() { this._burst(0.12, 2400, 0.12, 'bandpass'); }
  ding(level = 1) { this._tone(880, 0.25, 0.12 * level, 'triangle'); this._tone(1318, 0.35, 0.1 * level, 'triangle', 0.07); }
  bank() { [660, 880, 1320].forEach((f, i) => this._tone(f, 0.3, 0.1, 'triangle', i * 0.06)); }
  crash() { this._burst(0.6, 700, 0.7); this._tone(90, 0.4, 0.4, 'sine', 0, 35); }
  rail(on) { if (on) this._tone(1900, 0.12, 0.08, 'square'); }
  click() { this._tone(1200, 0.05, 0.06, 'square'); }
}
