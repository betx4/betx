export class MineIslandAudio {
  constructor() {
    this.muted = false;
    this.ctx = null;
  }
  ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }
  tone(freq, dur = 0.12, type = 'sine', gainVal = 0.08) {
    const ctx = this.ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }
  jump(step = 0) { this.tone(360 + step * 45, 0.11, 'triangle', 0.09); }
  collect() { this.tone(660, 0.14, 'sine', 0.1); setTimeout(() => this.tone(880, 0.18, 'sine', 0.1), 90); }
  bust() { this.tone(130, 0.35, 'sawtooth', 0.12); }
}
