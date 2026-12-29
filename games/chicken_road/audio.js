export class ChickenAudio {
  constructor({ pack = 'stake', volume = 0.7 } = {}) {
    this.ctx = null;
    this.enabled = true;
    this.pack = pack;
    this.volume = Math.max(0, Math.min(1, Number(volume)));
  }

  _ensureCtx() {
    if (!this.enabled) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) this.ctx = new AudioCtx();
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  setPack(pack) {
    if (['stake', 'vip', 'highroller'].includes(pack)) this.pack = pack;
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, Number(vol)));
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) this._ensureCtx();
    return this.enabled;
  }

  _tone({ freq = 440, endFreq = null, dur = 0.12, type = 'triangle', gain = 0.22, delay = 0, pan = 0 }) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const peak = Math.max(0.0001, gain * this.volume);

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    if (typeof ctx.createStereoPanner === 'function') {
      const sp = ctx.createStereoPanner();
      sp.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
      osc.connect(g); g.connect(sp); sp.connect(ctx.destination);
    } else {
      osc.connect(g); g.connect(ctx.destination);
    }

    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  _noise({ dur = 0.35, filterType = 'bandpass', filterFreq = 900, endFreq = null, q = 1.1, gain = 0.28, delay = 0 }) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.48));
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    if (endFreq !== null) filter.frequency.exponentialRampToValueAtTime(Math.max(80, endFreq), now + dur);
    filter.Q.setValueAtTime(q, now);

    const g = ctx.createGain();
    const peak = Math.max(0.0001, gain * this.volume);
    g.gain.setValueAtTime(peak, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter); filter.connect(g); g.connect(ctx.destination);
    src.start(now);
  }

  start() {
    if (!this.enabled) return;
    this._tone({ freq: 290, endFreq: 460, dur: 0.09, type: 'triangle', gain: 0.18 });
  }

  walk(lane = 1) { this.hop(lane); }
  hop(lane = 1) {
    if (!this.enabled) return;
    const step = Math.min(24, Math.max(1, Number(lane || 1)));
    const pitch = Math.pow(1.045, step);
    const pan = ((step % 5) - 2) * 0.22;

    this._noise({ dur: 0.045, filterType: 'lowpass', filterFreq: 520, q: 0.8, gain: 0.14 });
    if (this.pack === 'vip') {
      this._tone({ freq: 480 * pitch, endFreq: 720 * pitch, dur: 0.1, type: 'sine', gain: 0.17, pan });
    } else if (this.pack === 'highroller') {
      this._tone({ freq: 260 * pitch, endFreq: 520 * pitch, dur: 0.09, type: 'sawtooth', gain: 0.12, pan });
    } else {
      this._tone({ freq: 340 * pitch, endFreq: 580 * pitch, dur: 0.09, type: 'triangle', gain: 0.2, pan });
    }
  }

  burn() {
    if (!this.enabled) return;
    this._noise({ dur: 0.48, filterType: 'bandpass', filterFreq: 320, endFreq: 1450, q: 0.9, gain: 0.36 });
    this._noise({ dur: 0.35, filterType: 'highpass', filterFreq: 2400, q: 0.7, gain: 0.18, delay: 0.08 });
    this._tone({ freq: 180, endFreq: 48, dur: 0.4, type: 'sawtooth', gain: 0.24 });
    this._tone({ freq: 110, endFreq: 38, dur: 0.42, type: 'square', gain: 0.14, delay: 0.04 });
  }

  cashOut() {
    if (!this.enabled) return;
    const notes = this.pack === 'highroller'
      ? [587.33, 783.99, 987.77, 1174.66, 1567.98]
      : [523.25, 659.25, 783.99, 1046.5];

    notes.forEach((freq, i) => {
      this._tone({
        freq,
        endFreq: freq * 1.015,
        dur: 0.18,
        type: this.pack === 'vip' ? 'sine' : 'triangle',
        gain: 0.22,
        delay: i * 0.07,
        pan: (i - 1.5) * 0.22
      });
    });
    this._tone({ freq: 2093, dur: 0.22, type: 'sine', gain: 0.1, delay: notes.length * 0.07 });
  }
}
