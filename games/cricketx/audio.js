(() => {
  let ctx = null;
  let muted = false;
  let lastTickMult = 1.0;

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone({ freq, endFreq = null, duration = 0.12, type = 'triangle', gainVal = 0.08, delay = 0 }) {
    const audio = ensureCtx();
    if (!audio) return;

    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(audio.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playNoiseBurst(duration = 0.24, gainVal = 0.12, filterFreq = 900) {
    const audio = ensureCtx();
    if (!audio) return;

    const length = Math.max(1, Math.floor(audio.sampleRate * duration));
    const buffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }

    const src = audio.createBufferSource();
    src.buffer = buffer;

    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;

    const gain = audio.createGain();
    gain.gain.value = gainVal;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(audio.destination);

    src.start();
  }

  window.CX_AUDIO = {
    isMuted() { return muted; },
    setMuted(val) { muted = Boolean(val); },
    toggleMute() { muted = !muted; return muted; },
    bet() {
      playTone({ freq: 340, endFreq: 510, duration: 0.09, type: 'triangle', gainVal: 0.07 });
    },
    hit() {
      playNoiseBurst(0.08, 0.14, 2400);
      playTone({ freq: 260, endFreq: 720, duration: 0.18, type: 'sine', gainVal: 0.09, delay: 0.02 });
      lastTickMult = 1.0;
    },
    climb(mult) {
      if (mult - lastTickMult < 0.25) return;
      lastTickMult = mult;
      const pitch = Math.min(1150, 420 + (mult - 1) * 120);
      playTone({ freq: pitch, endFreq: pitch * 1.06, duration: 0.045, type: 'sine', gainVal: 0.03 });
    },
    cashout() {
      playTone({ freq: 587.33, duration: 0.09, type: 'triangle', gainVal: 0.09, delay: 0 });
      playTone({ freq: 783.99, duration: 0.11, type: 'triangle', gainVal: 0.09, delay: 0.07 });
      playTone({ freq: 1046.5, duration: 0.18, type: 'sine', gainVal: 0.1, delay: 0.14 });
    },
    bust() {
      playNoiseBurst(0.28, 0.15, 780);
      playTone({ freq: 220, endFreq: 68, duration: 0.32, type: 'sawtooth', gainVal: 0.09 });
    }
  };
})();
