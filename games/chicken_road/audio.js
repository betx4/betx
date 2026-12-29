(() => {
  let ctx = null;

  function ensureCtx() {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
    return ctx;
  }

  function tone(freq, duration = 0.12, type = 'triangle', gainVal = 0.08) {
    const audio = ensureCtx();
    if (!audio) return;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.value = gainVal;
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + duration);
  }

  window.CR_AUDIO = {
    step() { tone(520, 0.08, 'triangle', 0.07); },
    cashout() {
      tone(660, 0.1, 'sine', 0.09);
      setTimeout(() => tone(880, 0.16, 'sine', 0.09), 90);
    },
    burn() {
      tone(190, 0.25, 'sawtooth', 0.1);
    }
  };
})();
