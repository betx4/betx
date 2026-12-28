export function formatINR(n) {
  return '₹' + Number(n || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

export class ChickenRenderer {
  constructor(refs) {
    this.trackEl = refs.trackEl;
    this.chickenEl = refs.chickenEl;
    this.spriteEl = refs.spriteEl || refs.chickenEl?.querySelector('img') || null;
    this.hudLaneEl = refs.hudLaneEl;
    this.hudMultEl = refs.hudMultEl;
    this.hudRiskEl = refs.hudRiskEl;
    this.hudRtpEl = refs.hudRtpEl;
    this.balPillEl = refs.balPillEl;
    this.cashBtnEl = refs.cashBtnEl;
    this.goBtnEl = refs.goBtnEl;
    this.stakeInputEl = refs.stakeInputEl;
    this._renderedCount = 0;
    this._poseTimer = null;
    this._poses = {
      idle: './chicken.png',
      hop: './chicken-hop.png',
      run: './chicken-run.png',
      burned: './chicken-burned.png',
      win: './chicken-win.png'
    };
  }

  setPose(pose, holdMs = 0) {
    window.clearTimeout(this._poseTimer);
    if (this.spriteEl && this._poses[pose]) {
      this.spriteEl.src = this._poses[pose];
    }
    if (holdMs > 0) {
      this._poseTimer = window.setTimeout(() => {
        if (this.spriteEl) this.spriteEl.src = this._poses.idle;
      }, holdMs);
    }
  }

  _ensureLanes(engine) {
    const count = engine.mults.length;
    if (this._renderedCount === count && this.trackEl.children.length === count) return;

    this.trackEl.innerHTML = '';
    for (let i = 0; i < count; i++) {
      const laneEl = document.createElement('div');
      laneEl.className = 'lane';
      laneEl.dataset.lane = String(i + 1);
      laneEl.innerHTML = `
        <div class="spotlight"></div>
        <div class="medallion">${engine.mults[i].toFixed(2)}x</div>
        <div class="grate"></div>
      `;
      this.trackEl.appendChild(laneEl);
    }
    this._renderedCount = count;
  }

  render(engine) {
    this._ensureLanes(engine);

    const total = engine.mults.length;
    this.hudLaneEl.textContent = `Lane: ${engine.lane} / ${total}`;
    this.hudMultEl.textContent = `Mult: ${engine.currentMult.toFixed(2)}x`;
    this.hudRiskEl.textContent = `Risk: ${engine.config.risk}`;
    this.hudRtpEl.textContent = engine.config.rtp;
    this.balPillEl.textContent = formatINR(engine.balance);

    if (document.activeElement !== this.stakeInputEl) {
      this.stakeInputEl.value = String(engine.stake);
    }
    this.stakeInputEl.disabled = engine.active;

    const canCash = engine.active && engine.lane > 0;
    this.cashBtnEl.disabled = !canCash;
    this.cashBtnEl.textContent = canCash
      ? `CASH OUT ${formatINR(engine.currentPayout)}`
      : 'CASH OUT';
    this.goBtnEl.textContent = engine.active ? 'HOP' : 'GO';

    const laneEls = Array.from(this.trackEl.children);
    laneEls.forEach((el, idx) => {
      const laneNum = idx + 1;
      const state = engine.laneStates[idx];
      el.classList.toggle('current', engine.active && engine.lane === laneNum);
      el.classList.toggle('cleared', state === 'safe' && engine.lane !== laneNum);
      el.classList.toggle('burned', state === 'burned');
      el.classList.toggle('golden', idx === total - 1);
    });

    this.positionChicken(engine);
  }

  positionChicken(engine) {
    const laneEls = this.trackEl.children;
    if (!laneEls.length) return;

    let targetX = 16;
    if (engine.lane > 0) {
      const idx = Math.min(engine.lane - 1, laneEls.length - 1);
      const targetLane = laneEls[idx];
      targetX = targetLane.offsetLeft - this.trackEl.scrollLeft + (targetLane.offsetWidth - 66) / 2;

      const desiredScroll = targetLane.offsetLeft - this.trackEl.clientWidth * 0.45;
      if (Math.abs(this.trackEl.scrollLeft - desiredScroll) > 24) {
        this.trackEl.scrollTo({ left: Math.max(0, desiredScroll), behavior: 'smooth' });
      }
    }

    this.chickenEl.style.setProperty('--x', `${Math.max(8, targetX)}px`);
  }

  playAnim(animName) {
    this.chickenEl.classList.remove('idle', 'hop', 'win', 'shake');
    void this.chickenEl.offsetWidth;
    this.chickenEl.classList.add(animName);
    if (animName !== 'idle') {
      window.setTimeout(() => {
        if (!this.chickenEl.classList.contains('win')) {
          this.chickenEl.classList.remove(animName);
          this.chickenEl.classList.add('idle');
        }
      }, 650);
    }
  }
}
