export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  tone(freq, endFreq, duration, type = 'sine', gainPeak = 0.12) {
    const ctx = this.unlock();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playJump() {
    this.tone(260, 620, 0.16, 'triangle', 0.14);
  }

  playLand(stepIndex = 0) {
    const base = 360 + Math.min(stepIndex, 9) * 35;
    this.tone(base, base * 1.28, 0.12, 'sine', 0.13);
  }

  playCollect(isHalf = false) {
    this.tone(isHalf ? 520 : 587, isHalf ? 784 : 1046, 0.22, 'triangle', 0.15);
  }

  playCrash() {
    this.tone(190, 52, 0.36, 'sawtooth', 0.16);
  }
}
