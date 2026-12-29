const AviatorAudio = (() => {
  let ctx = null;
  let enabled = true;

  function ensure() {
    if (!enabled) return null;
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function beep(freq, dur, type = 'sine', gainVal = 0.08) {
    const c = ensure();
    if (!c) return;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gainVal, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + dur);
  }

  return {
    toggle() {
      enabled = !enabled;
      return enabled;
    },
    isEnabled() {
      return enabled;
    },
    takeoff() { beep(320, 0.22, 'triangle', 0.09); },
    cashout() { beep(660, 0.14, 'sine', 0.11); setTimeout(() => beep(880, 0.22, 'sine', 0.11), 90); },
    crash() { beep(180, 0.35, 'sawtooth', 0.09); },
    click() { beep(480, 0.06, 'sine', 0.05); }
  };
})();
