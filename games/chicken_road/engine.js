export const DIFFS = {
  easy:     { fail: 0.16, mults: [1.18, 1.42, 1.72, 2.1, 2.6, 3.3, 4.4, 6.2] },
  medium:   { fail: 0.26, mults: [1.32, 1.78, 2.45, 3.4, 4.9, 7.2, 11.0, 18.0] },
  hard:     { fail: 0.38, mults: [1.58, 2.55, 4.2, 7.1, 12.5, 23.0, 45.0, 95.0] },
  hardcore: { fail: 0.50, mults: [2.05, 4.2, 8.8, 19.0, 42.0, 96.0, 240.0, 650.0] }
};

export function createEngine(onWalletDelta) {
  const state = {
    balance: 10000,
    user: 'Guest',
    diff: 'easy',
    inRound: false,
    stake: 100,
    step: 0,
    burnedLane: -1,
    streak: 0
  };

  function currentMult() {
    if (state.step <= 0) return 1;
    const list = DIFFS[state.diff].mults;
    return list[Math.min(state.step - 1, list.length - 1)];
  }

  function syncWallet(balance, user) {
    if (Number.isFinite(Number(balance))) state.balance = Math.max(0, Number(balance));
    if (user) state.user = String(user);
  }

  function setDiff(diff) {
    if (state.inRound || !DIFFS[diff]) return;
    state.diff = diff;
  }

  function setStake(amount) {
    if (state.inRound) return;
    state.stake = Math.max(10, Number(amount || 100));
  }

  function startRound() {
    if (state.balance < state.stake) return { ok: false, reason: 'insufficient' };
    state.inRound = true;
    state.step = 0;
    state.burnedLane = -1;
    state.balance -= state.stake;
    onWalletDelta(-state.stake);
    return { ok: true, event: 'start' };
  }

  function hop() {
    const cfg = DIFFS[state.diff];
    if (Math.random() < cfg.fail) {
      const lane = state.step;
      state.burnedLane = lane;
      state.inRound = false;
      state.streak = 0;
      return { ok: true, event: 'burn', lane, lost: state.stake };
    }

    state.step += 1;
    state.streak += 1;
    const mult = currentMult();
    const isMax = state.step >= cfg.mults.length;

    if (isMax) {
      const payout = state.stake * mult;
      state.balance += payout;
      state.inRound = false;
      onWalletDelta(payout);
      return { ok: true, event: 'egg', lane: state.step - 1, mult, payout };
    }

    return { ok: true, event: 'hop', lane: state.step - 1, mult };
  }

  function cashOut() {
    if (!state.inRound || state.step <= 0) return null;
    const mult = currentMult();
    const payout = state.stake * mult;
    state.balance += payout;
    state.inRound = false;
    onWalletDelta(payout);
    return { event: 'cashout', lane: state.step - 1, mult, payout };
  }

  return { state, currentMult, syncWallet, setDiff, setStake, startRound, hop, cashOut };
}
