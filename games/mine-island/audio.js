/* BetX Mine Island — Lightweight Web Audio SFX */
window.MineIslandAudio = (() => {
  let ctx = null;
  let muted = false;

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, endFreq, duration, type = "sine", gainVal = 0.14) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  return {
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    click() {
      tone(520, 380, 0.06, "triangle", 0.08);
    },
    jump() {
      tone(240, 560, 0.16, "sine", 0.14);
    },
    land() {
      tone(320, 640, 0.12, "triangle", 0.13);
    },
    collect() {
      tone(523, 784, 0.12, "triangle", 0.15);
      setTimeout(() => tone(784, 1046, 0.18, "sine", 0.14), 80);
    },
    splash() {
      tone(220, 75, 0.35, "sawtooth", 0.12);
    },
  };
})();
