const ChickenAudio = (() => {
  let ctx = null;
  let enabled = true;

  function ensure() {
    if (!enabled) return null;
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(f1, f2, dur, type = 'sine', gainVal = 0.08, delay = 0) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, t);
    if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gainVal, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  return {
    toggle() { enabled = !enabled; return enabled; },
    step() { tone(360, 620, 0.11, 'triangle', 0.08); },
    cashout() {
      tone(587.33, 587.33, 0.12, 'sine', 0.09, 0);
      tone(783.99, 783.99, 0.14, 'sine', 0.09, 0.07);
      tone(1046.5, 1046.5, 0.25, 'triangle', 0.1, 0.14);
    },
    burn() {
      tone(280, 75, 0.35, 'sawtooth', 0.09);
      tone(120, 48, 0.32, 'sine', 0.1, 0.04);
    },
    click() { tone(520, 400, 0.05, 'sine', 0.04); }
  };
})();
