(function () {
  class GameAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    ensure() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }

    tone(freq, dur, type = "sine", vol = 0.12) {
      if (this.muted) return;
      this.ensure();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur);
    }

    playKick(mult) {
      const pitch = Math.min(480, 140 + mult * 24);
      this.tone(pitch, 0.09, "triangle", 0.16);
    }

    playCashout() {
      this.tone(523, 0.1, "sine", 0.14);
      setTimeout(() => this.tone(659, 0.12, "sine", 0.14), 80);
      setTimeout(() => this.tone(784, 0.2, "sine", 0.16), 160);
    }

    playDrop() {
      this.tone(180, 0.18, "sawtooth", 0.12);
      setTimeout(() => this.tone(100, 0.28, "sawtooth", 0.12), 120);
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }
  }

  window.gameAudio = new GameAudio();
})();
