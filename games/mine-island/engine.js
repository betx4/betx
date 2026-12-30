import { MineIslandRenderer } from './render.js';
import { MineIslandAudio } from './audio.js';

const MULTIPLIERS = [1.1, 1.2, 1.5, 2, 3, 5, 10, 20, 50, 100];
const STAKES = [10, 25, 50, 100, 250, 500, 1000];

export class MineIslandEngine {
  constructor() {
    this.renderer = new MineIslandRenderer(document.getElementById('stage'));
    this.audio = new MineIslandAudio();
    this.wallet = { balance: 0, currency: 'INR', user: 'Guest' };
    this.stakeIdx = 3; // ₹100
    this.round = null;
    this.turbo = false;
    this.autoPlay = false;
    this.autoTimer = null;
  }

  async boot() {
    await this.renderer.init(MULTIPLIERS);
    this.buildLadder();
    this.bindUI();
    this.syncHud();

    window.addEventListener('message', (e) => {
      const d = e.data || {};
      if (d.type === 'BETX_WALLET_SYNC') {
        this.wallet = {
          balance: Number(d.balance || 0),
          currency: d.currency || 'INR',
          user: d.user || 'Guest'
        };
        this.syncHud();
      }
    });

    window.parent?.postMessage({ type: 'GAME_READY', game: 'Mine Island' }, '*');
  }

  buildLadder() {
    const el = document.getElementById('ladder');
    if (!el) return;
    el.innerHTML = MULTIPLIERS.map((m, i) => `<div class="ladder-step" data-step="${i}">${m}x</div>`).join('');
  }

  toast(msg, color = '#00e701') {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.style.color = color;
    el.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.remove('show'), 1500);
  }

  emitDelta(delta, phase, bet, mult) {
    window.parent?.postMessage({
      type: 'BETX_WALLET_DELTA',
      eventId: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random())),
      game: 'Mine Island',
      mode: 'demo',
      phase,
      bet,
      mult,
      delta
    }, '*');
  }

  getStake() { return STAKES[this.stakeIdx]; }

  bindUI() {
    document.getElementById('stakeMinus').addEventListener('click', () => {
      if (this.round) return;
      this.stakeIdx = Math.max(0, this.stakeIdx - 1);
      this.syncHud();
    });
    document.getElementById('stakePlus').addEventListener('click', () => {
      if (this.round) return;
      this.stakeIdx = Math.min(STAKES.length - 1, this.stakeIdx + 1);
      this.syncHud();
    });
    document.getElementById('btnAction').addEventListener('click', () => this.onAction());
    document.getElementById('btnHalf').addEventListener('click', () => this.onHalfCollect());
    document.getElementById('btnCollect').addEventListener('click', () => this.onCollect());

    document.getElementById('btnMute').addEventListener('click', (e) => {
      this.audio.muted = !this.audio.muted;
      e.currentTarget.classList.toggle('on', !this.audio.muted);
      e.currentTarget.textContent = this.audio.muted ? '🔇' : '🔊';
    });
    document.getElementById('btnTurbo').addEventListener('click', (e) => {
      this.turbo = !this.turbo;
      e.currentTarget.classList.toggle('on', this.turbo);
    });
    document.getElementById('btnAuto').addEventListener('click', (e) => {
      this.autoPlay = !this.autoPlay;
      e.currentTarget.classList.toggle('on', this.autoPlay);
      if (this.autoPlay) this.scheduleAuto();
      else clearTimeout(this.autoTimer);
    });
  }

  scheduleAuto() {
    clearTimeout(this.autoTimer);
    if (!this.autoPlay) return;
    const delay = this.turbo ? 320 : 750;
    this.autoTimer = setTimeout(() => {
      this.onAction();
      this.scheduleAuto();
    }, delay);
  }

  onAction() {
    const stake = this.getStake();
    if (!this.round) {
      if (this.wallet.balance < stake) {
        this.toast('Low balance — use Demo/Wallet', '#f5b942');
        return;
      }
      this.round = { stake, remainingStake: stake, step: 0, halfUsed: false, prize: stake };
      this.renderer.resetRound();
      this.emitDelta(-stake, 'start', stake, 1);
      this.audio.jump(0);
      this.syncHud();
      return;
    }

    const bustChance = Math.min(0.45, 0.08 + this.round.step * 0.04);
    if (Math.random() < bustChance) {
      const lost = this.round.remainingStake;
      this.renderer.crackTile(this.round.step);
      this.audio.bust();
      this.toast(`BUSTED at ${MULTIPLIERS[this.round.step]}x`, '#fb7185');
      this.round = null;
      this.emitDelta(0, 'burned', lost, 0);
      this.syncHud();
      return;
    }

    this.round.step = Math.min(this.round.step + 1, MULTIPLIERS.length - 1);
    this.renderer.setStep(this.round.step);
    this.audio.jump(this.round.step);
    this.syncHud();
  }

  onHalfCollect() {
    if (!this.round || this.round.halfUsed || this.round.step === 0) return;
    const mult = MULTIPLIERS[this.round.step];
    const prize = Number((this.round.remainingStake * mult).toFixed(2));
    const half = Number((prize * 0.5).toFixed(2));
    this.round.halfUsed = true;
    this.round.remainingStake = Number((this.round.remainingStake * 0.5).toFixed(2));
    this.audio.collect();
    this.toast(`50% Banked +₹${half.toFixed(2)}`);
    this.emitDelta(half, 'cash_out', this.round.remainingStake, mult);
    this.syncHud();
  }

  onCollect() {
    if (!this.round || this.round.step === 0) return;
    const mult = MULTIPLIERS[this.round.step];
    const payout = Number((this.round.remainingStake * mult).toFixed(2));
    const stake = this.round.remainingStake;
    this.audio.collect();
    this.toast(`Collected ₹${payout.toFixed(2)} (${mult}x)`);
    this.round = null;
    this.renderer.resetRound();
    this.emitDelta(payout, 'cash_out', stake, mult);
    this.syncHud();
  }

  syncHud() {
    const stake = this.getStake();
    document.getElementById('balVal').textContent = `₹${this.wallet.balance.toFixed(2)}`;
    document.getElementById('stakeVal').textContent = `₹${stake}`;

    const steps = document.querySelectorAll('.ladder-step');
    steps.forEach((el, idx) => el.classList.toggle('active', Boolean(this.round && idx === this.round.step)));

    const btnAction = document.getElementById('btnAction');
    const btnHalf = document.getElementById('btnHalf');
    const btnCollect = document.getElementById('btnCollect');
    const prizeEl = document.getElementById('prizeVal');

    if (!this.round) {
      prizeEl.textContent = '1.0x';
      btnAction.textContent = `PLAY (₹${stake})`;
      btnHalf.disabled = true;
      btnCollect.disabled = true;
      return;
    }

    const mult = MULTIPLIERS[this.round.step];
    const prize = Number((this.round.remainingStake * mult).toFixed(2));
    prizeEl.textContent = `${mult}x · ₹${prize.toFixed(2)}`;
    btnAction.textContent = `JUMP (${mult}x)`;
    btnHalf.disabled = this.round.halfUsed || this.round.step === 0;
    btnCollect.disabled = this.round.step === 0;
  }
}
