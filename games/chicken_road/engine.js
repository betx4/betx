export const DIFFICULTY_CONFIG = {
  easy: {
    label: 'Easy',
    lanes: 24,
    riskPct: 4,
    risk: '4%',
    rtp: '98% RTP',
    mults: [
      1.03, 1.07, 1.12, 1.17, 1.23, 1.29, 1.36, 1.44,
      1.53, 1.63, 1.75, 1.88, 2.04, 2.22, 2.45, 2.72,
      3.06, 3.50, 4.08, 4.90, 6.13, 6.61, 8.95, 12.40
    ]
  },
  medium: {
    label: 'Medium',
    lanes: 22,
    riskPct: 12,
    risk: '12%',
    rtp: '97% RTP',
    mults: [
      1.11, 1.25, 1.41, 1.60, 1.83, 2.11, 2.45, 2.88,
      3.42, 4.10, 4.98, 6.13, 7.66, 9.75, 12.68, 16.90,
      23.24, 33.20, 49.80, 79.68, 139.44, 278.88
    ]
  },
  hard: {
    label: 'Hard',
    lanes: 20,
    riskPct: 20,
    risk: '20%',
    rtp: '96.5% RTP',
    mults: [
      1.21, 1.50, 1.88, 2.38, 3.04, 3.92, 5.12, 6.78,
      9.12, 12.48, 17.47, 25.00, 36.75, 55.80, 88.20, 147.00,
      260.00, 495.00, 1020.00, 2400.00
    ]
  },
  hardcore: {
    label: 'Hardcore',
    lanes: 15,
    riskPct: 35,
    risk: '35%',
    rtp: '96% RTP',
    mults: [
      1.48, 2.28, 3.58, 5.75, 9.48, 16.10, 28.40, 52.10,
      99.80, 200.00, 425.00, 960.00, 2350.00, 6400.00, 19500.00
    ]
  }
};

export class ChickenEngine {
  constructor({ balance = 1000, embedded = false, onWalletDelta = null } = {}) {
    this.balance = Number(balance || 0);
    this.embedded = Boolean(embedded);
    this.onWalletDelta = typeof onWalletDelta === 'function' ? onWalletDelta : () => {};
    this.diff = 'easy';
    this.stake = 100;
    this.active = false;
    this.lane = 0;
    this.laneStates = [];
    this.burnLane = -1;
  }

  get config() {
    return DIFFICULTY_CONFIG[this.diff] || DIFFICULTY_CONFIG.easy;
  }

  get mults() {
    return this.config.mults;
  }

  get totalLanes() {
    return this.config.mults.length;
  }

  get currentMult() {
    if (this.lane <= 0) return 1.0;
    return this.mults[Math.min(this.lane - 1, this.mults.length - 1)] || 1.0;
  }

  get currentPayout() {
    return Number((this.stake * this.currentMult).toFixed(2));
  }

  syncBalance(nextBalance) {
    if (Number.isFinite(Number(nextBalance))) {
      this.balance = Math.max(0, Number(nextBalance));
    }
  }

  setStake(amount) {
    if (this.active) return false;
    const clean = Math.max(10, Math.round(Number(amount || 10)));
    this.stake = clean;
    return true;
  }

  setDiff(nextDiff) {
    if (this.active || !DIFFICULTY_CONFIG[nextDiff]) return false;
    this.diff = nextDiff;
    this.lane = 0;
    this.laneStates = [];
    this.burnLane = -1;
    return true;
  }

  _emitDelta(delta, phase, extra = {}) {
    this.balance = Math.max(0, Number((this.balance + delta).toFixed(2)));
    this.onWalletDelta({
      game: 'Chicken Road',
      delta: Number(delta.toFixed(2)),
      phase,
      bet: this.stake,
      ...extra
    });
  }

  stepOrStart() {
    if (!this.active) {
      if (this.balance < this.stake) return { ok: false, reason: 'insufficient_balance' };
      this.active = true;
      this.lane = 0;
      this.laneStates = [];
      this.burnLane = -1;
      this._emitDelta(-this.stake, 'start', { lane: 0, mult: 1.0 });
      return { ok: true, phase: 'started', lane: 0, mult: 1.0, payout: 0, bet: this.stake };
    }

    const nextLane = this.lane + 1;
    const hitFire = Math.random() * 100 < this.config.riskPct;

    if (hitFire) {
      this.lane = nextLane;
      this.laneStates[nextLane - 1] = 'burned';
      this.burnLane = nextLane;
      this.active = false;
      return {
        ok: true,
        phase: 'burned',
        lane: nextLane,
        mult: 0,
        payout: 0,
        bet: this.stake
      };
    }

    this.lane = nextLane;
    this.laneStates[nextLane - 1] = 'safe';
    const mult = this.currentMult;
    const payout = this.currentPayout;

    if (nextLane >= this.totalLanes) {
      this.active = false;
      this._emitDelta(payout, 'golden_egg', { lane: nextLane, mult });
      return { ok: true, phase: 'cashed_out', lane: nextLane, mult, payout, bet: this.stake };
    }

    return { ok: true, phase: 'hop', lane: nextLane, mult, payout, bet: this.stake };
  }

  cashOut() {
    if (!this.active || this.lane <= 0) return { ok: false };
    const mult = this.currentMult;
    const payout = this.currentPayout;
    const lane = this.lane;
    this.active = false;
    this._emitDelta(payout, 'cash_out', { lane, mult });
    return { ok: true, phase: 'cashed_out', lane, mult, payout, bet: this.stake };
  }
}
