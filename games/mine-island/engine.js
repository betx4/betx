async function collectPayout(ratio = 1) {
  if (state.phase !== 'playing' || state.step === 0 || state.inFlight) return;
  state.inFlight = true;

  const gross = state.activeStake * state.currentMult;
  let credited = Number((gross * ratio).toFixed(2));

  if (state.backendOnline && state.roundId) {
    try {
      const data = await apiPost(
        '/api/mine-island/collect',
        { roundId: state.roundId, ratio },
        ratio < 1 ? 'mi_half' : 'mi_collect'
      );
      if (typeof data.balance === 'number') state.balance = data.balance;
      if (typeof data.credited === 'number') credited = data.credited;
    } catch {
      state.balance = Number((state.balance + credited).toFixed(2));
    }
  } else {
    state.balance = Number((state.balance + credited).toFixed(2));
  }

  try { sound.playCollect?.(ratio < 1); } catch {}

  if (ratio < 1) {
    state.banked = Number((state.banked + credited).toFixed(2));
    state.activeStake = Math.max(0.01, Number((state.activeStake * 0.5).toFixed(2)));
    state.halfLocked = true;
    showToast(`Locked ${credited.toFixed(2)} ${state.currency} (50%)`);
    notifyParent('half_collect', { credited, balance: state.balance });
  } else {
    showToast(`Collected ${credited.toFixed(2)} ${state.currency}!`);
    notifyParent('round_win', { credited, balance: state.balance });
    state.phase = 'idle';
    state.step = 0;
    state.currentMult = 1;
    state.activeStake = state.bet;
    state.banked = 0;
    state.halfLocked = false;
  }

  state.inFlight = false;
  syncHud();
}
