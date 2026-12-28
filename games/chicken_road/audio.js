export function createAudio() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  let ctx = null;
  let muted = false;

  function ensure() {
    if (muted || !AudioCtx) return null;
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur = 0.09, type = 'triangle', gainVal = 0.11, delay = 0) {
    const audio = ensure();
    if (!audio) return;
    const t = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(gainVal, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  return {
    isMuted: () => muted,
    toggleMute: () => { muted = !muted; return muted; },
    hop: (idx) => tone(380 + idx * 45, 0.08, 'triangle', 0.12),
    cash: () => {
      tone(660, 0.12, 'sine', 0.13, 0);
      tone(880, 0.14, 'sine', 0.13, 0.07);
      tone(1174, 0.22, 'sine', 0.14, 0.14);
    },
    burn: () => {
      tone(170, 0.24, 'sawtooth', 0.16, 0);
      tone(95, 0.3, 'square', 0.12, 0.06);
    }
  };
}
