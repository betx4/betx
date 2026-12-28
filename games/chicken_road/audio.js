export class ChickenAudio {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  tone(freq, duration = 0.09, type = 'triangle', gainPeak = 0.07) {
    if (!this.enabled) return;
    try {
      this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch (_) {}
  }

  start() { this.tone(520, 0.11, 'sine', 0.08); }
  hop(step) { this.tone(620 + step * 52, 0.1, 'triangle', 0.08); }
  cashOut() {
    this.tone(780, 0.12, 'triangle', 0.08);
    setTimeout(() => this.tone(1040, 0.18, 'sine', 0.09), 80);
  }
  burn() {
    this.tone(210, 0.24, 'sawtooth', 0.09);
    setTimeout(() => this.tone(120, 0.28, 'square', 0.07), 90);
  }
}
