class GameAudio {
  constructor() {
    this.muted = false;
    this.ctx = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, endFreq, duration, type = "sine", volume = 0.14) {
    if (this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playJump() {
    this.tone(240, 540, 0.18, "triangle", 0.16);
  }

  playLand() {
    this.tone(420, 620, 0.12, "sine", 0.14);
  }

  playCashout() {
    this.tone(523, 784, 0.18, "sine", 0.16);
    setTimeout(() => this.tone(784, 1046, 0.25, "triangle", 0.16), 90);
  }

  playFail() {
    this.tone(220, 75, 0.35, "sawtooth", 0.15);
  }
}

window.gameAudio = new GameAudio();
