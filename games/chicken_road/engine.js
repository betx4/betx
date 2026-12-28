export const DIFF_CONFIG = {
  easy:     { rtp: '97% RTP', risk: 0.16, mults: [1.36, 1.44, 1.53, 1.72, 2.10, 2.60, 3.30, 6.50] },
  medium:   { rtp: '96.5% RTP', risk: 0.28, mults: [1.48, 1.85, 2.40, 3.20, 4.60, 6.90, 11.2, 20.0] },
  hard:     { rtp: '96% RTP', risk: 0.42, mults: [1.75, 2.75, 4.50, 7.60, 13.0, 24.0, 48.0, 110.0] },
  hardcore: { rtp: '95.5% RTP', risk: 0.56, mults: [2.30, 4.95, 11.2, 26.0, 62.0, 155.0, 420.0, 1200.0] }
};

export class ChickenEngine {
  constructor({ balance = 0, embedded = false, onWalletDelta = null } = {}) {
    this.balance = Math.max(0, Number(balance || 0));
    this.embedded = Boolean(embedded);
    this.onWalletDelta = onWalletDelta;
    this.diff = 'easy';
    this.stake = 100;
    this.active = false;
    this.laneIndex = 0;
    this.burnedLane = -1;
    this.lastEvent = 'idle';
  }

  get mults() { return DIFF_CONFIG[this.diff].mults; }
  get risk() { return DIFF_CONFIG[this.diff].risk; }
  get rtpLabel() { return DIFF_CONFIG[this.diff].rtp; }
  get currentMult() { return this.active && this.laneIndex > 0 ? this.mults[this.laneIndex - 1] : 1; }
  get cashOutValue() { return this.active && this.laneIndex > 0 ? Number((this.stake * this.currentMult).toFixed(2)) : 0; }

  syncBalance(nextBalance) {
    this.balance = Math.max(0, Number(nextBalance || 0));
  }

  setStake(value) {
    if (this.active) return false;
    this.stake = Math.max(10, Number(value || 100));
    return true;
  }

  setDiff(diff) {
    if (this.active || !DIFF_CONFIG[diff]) return false;
    this.diff = diff;
    this.laneIndex = 0;
    this.burnedLane = -1;
    this.lastEvent = 'idle';
    return true;
  }

  emitDelta(delta) {
    if (typeof this.onWalletDelta === 'function') this.onWalletDelta(delta);
  }

  stepOrStart() {
    if (!this.active) {
      if (this.balance < this.stake) {
        return { ok: false, reason: 'INSUFFICIENT_BALANCE' };
      }
      this.active = true;
      this.laneIndex = 0;
      this.burnedLane = -1;
      this.lastEvent = 'hop';
      this.balance = Number((this.balance - this.stake).toFixed(2));
      this.emitDelta(-this.stake);
      return { ok: true, phase: 'started' };
    }

    const hitBurn = Math.random() < this.risk;
    if (hitBurn) {
      this.burnedLane = this.laneIndex;
      this.active = false;
      this.lastEvent = 'shake';
      return { ok: true, phase: 'burned', lane: this.laneIndex + 1 };
    }

    this.laneIndex += 1;
    this.lastEvent = 'hop';

    if (this.laneIndex >= this.mults.length) {
      return this.cashOut(true);
    }

    return {
      ok: true,
      phase: 'hop',
      lane: this.laneIndex,
      mult: this.mults[this.laneIndex - 1],
      payout: this.cashOutValue
    };
  }

  cashOut(isGoldenEgg = false) {
    if (!this.active || this.laneIndex === 0) return { ok: false, reason: 'NO_PROGRESS' };
    const mult = this.mults[this.laneIndex - 1];
    const payout = Number((this.stake * mult).toFixed(2));
    this.balance = Number((this.balance + payout).toFixed(2));
    this.active = false;
    this.lastEvent = 'win';
    this.emitDelta(payout);
    return { ok: true, phase: 'cashed_out', isGoldenEgg, mult, payout };
  }
}
