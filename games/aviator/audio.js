const AviatorAudio = (() => {
  let ctx = null;
  let enabled = true;

  function ensure() {
    if (!enabled) return null;
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freqStart, freqEnd, dur, type = 'sine', gainVal = 0.08, delay = 0) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + dur);
    }
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gainVal, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noiseBurst(dur, filterStart, filterEnd, gainVal = 0.07, delay = 0) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime + delay;
    const bufferSize = Math.floor(c.sampleRate * dur);
    const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = c.createBufferSource();
    src.buffer = buffer;

    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterStart, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, filterEnd), t + dur);
    filter.Q.value = 1.6;

    const g = c.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gainVal, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(c.destination);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  return {
    toggle() {
      enabled = !enabled;
      return enabled;
    },
    isEnabled() {
      return enabled;
    },
    countdown(sec) {
      const urgent = Number(sec) <= 3 && Number(sec) > 0;
      tone(urgent ? 980 : 620, urgent ? 880 : 520, urgent ? 0.11 : 0.07, 'triangle', urgent ? 0.08 : 0.045);
    },
    takeoff() {
      tone(140, 520, 0.42, 'sawtooth', 0.06);
      tone(220, 680, 0.38, 'triangle', 0.05, 0.03);
      noiseBurst(0.48, 300, 1400, 0.06);
    },
    cashout() {
      tone(587.33, 587.33, 0.12, 'sine', 0.10, 0);
      tone(783.99, 783.99, 0.14, 'sine', 0.10, 0.07);
      tone(1046.5, 1046.5, 0.24, 'triangle', 0.11, 0.14);
      tone(1318.5, 1318.5, 0.28, 'sine', 0.08, 0.21);
    },
    crash() {
      tone(380, 72, 0.45, 'sawtooth', 0.08);
      tone(120, 48, 0.36, 'sine', 0.10, 0.04);
      noiseBurst(0.55, 1600, 260, 0.08);
    },
    click() {
      tone(520, 380, 0.05, 'sine', 0.045);
    }
  };
})();
