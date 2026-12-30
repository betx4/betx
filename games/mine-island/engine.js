async function collectPayout(ratio = 1) {
  if (state.phase !== 'playing' || state.step === 0 || state.inFlight) return;
  const safeRatio = ratio < 1 ? 0.5 : 1;
  state.inFlight = true;

  const stakeBase = Number.isFinite(state.activeStake) ? state.activeStake : state.bet;
  const gross = stakeBase * state.currentMult;
  let credited = Number((gross * safeRatio).toFixed(2));
  let serverClosedRound = false;

  if (state.backendOnline && state.roundId) {
    try {
      const data = await apiPost(
        '/api/mine-island/collect',
        { roundId: state.roundId, ratio: safeRatio },
        safeRatio < 1 ? 'mi_half' : 'mi_collect'
      );
      if (typeof data.balance === 'number' && Number.isFinite(data.balance)) {
        state.balance = Number(data.balance.toFixed(2));
      } else {
        state.balance = Number((state.balance + credited).toFixed(2));
      }
      if (typeof data.credited === 'number' && Number.isFinite(data.credited)) {
        credited = Number(data.credited.toFixed(2));
      }
      serverClosedRound = Boolean(data.roundClosed || data.finished || data.active === false);
    } catch {
      state.balance = Number((state.balance + credited).toFixed(2));
    }
  } else {
    state.balance = Number((state.balance + credited).toFixed(2));
  }

  try { sound.playCollect?.(safeRatio < 1); } catch {}

  if (safeRatio < 1 && !serverClosedRound) {
    state.banked = Number(((state.banked || 0) + credited).toFixed(2));
    state.activeStake = Math.max(0.01, Number((stakeBase * 0.5).toFixed(2)));
    state.halfLocked = true;
    showToast(`Locked ${credited.toFixed(2)} ${state.currency} (50%)`);
    notifyParent('half_collect', {
      credited,
      balance: state.balance,
      currency: state.currency,
      roundId: state.roundId,
    });
  } else {
    const totalPaid = safeRatio < 1
      ? Number(((state.banked || 0) + credited).toFixed(2))
      : credited;
    showToast(`Collected ${totalPaid.toFixed(2)} ${state.currency}!`);
    notifyParent('round_win', {
      credited: totalPaid,
      balance: state.balance,
      currency: state.currency,
      roundId: state.roundId,
    });
    state.phase = 'idle';
    state.step = 0;
    state.currentMult = 1;
    state.activeStake = state.bet;
    state.banked = 0;
    state.halfLocked = false;
    state.roundId = null;
  }

  state.inFlight = false;
  syncHud();
}
