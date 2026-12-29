const AviatorAudio = (() => {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
  }

  function playTone(freq, duration, type = 'sine', volume = 0.1, endFreq = null) {
    if (muted) return;
    ensureContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, ctx.currentTime + duration);
    }

    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  return {
    toggleMute() {
      muted = !muted;
      return muted;
    },
    playTakeoff() {
      playTone(220, 0.25, 'triangle', 0.1, 460);
    },
    playCashout() {
      const notes = [587.33, 783.99, 1046.5];
      notes.forEach((n, i) => setTimeout(() => playTone(n, 0.16, 'triangle', 0.12), i * 70));
    },
    playCrash() {
      playTone(190, 0.4, 'sawtooth', 0.14, 52);
    }
  };
})();
