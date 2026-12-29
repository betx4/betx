window.CricketAudio = (() => {
  let enabled = true;

  function playTone(freq, duration = 0.08, type = 'sine', gainVal = 0.06) {
    if (!enabled) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.value = gainVal;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
      setTimeout(() => ctx.close().catch(() => {}), (duration + 0.05) * 1000);
    } catch (_) {}
  }

  return {
    toggle() { enabled = !enabled; return enabled; },
    click() { playTone(520, 0.05, 'triangle', 0.04); },
    takeoff() { playTone(340, 0.14, 'sawtooth', 0.05); },
    cashout() { playTone(880, 0.14, 'sine', 0.07); },
    crash() { playTone(135, 0.28, 'sawtooth', 0.08); },
    countdown(n) { if (n <= 3 && n > 0) playTone(660, 0.05, 'sine', 0.03); }
  };
})();
