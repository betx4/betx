export function formatINR(n) {
  return '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export class ChickenRenderer {
  constructor({ trackEl, chickenEl, hudLaneEl, hudMultEl, hudRiskEl, hudRtpEl, balPillEl, cashBtnEl, goBtnEl, stakeInputEl }) {
    this.trackEl = trackEl;
    this.chickenEl = chickenEl;
    this.hudLaneEl = hudLaneEl;
    this.hudMultEl = hudMultEl;
    this.hudRiskEl = hudRiskEl;
    this.hudRtpEl = hudRtpEl;
    this.balPillEl = balPillEl;
    this.cashBtnEl = cashBtnEl;
    this.goBtnEl = goBtnEl;
    this.stakeInputEl = stakeInputEl;
    this.animTimer = null;
  }

  render(engine) {
    const mults = engine.mults;
    this.trackEl.innerHTML = mults.map((m, i) => {
      const isLast = i === mults.length - 1;
      const isCleared = engine.active && i < engine.laneIndex;
      const isCurrent = engine.active && i === engine.laneIndex;
      const isBurned = i === engine.burnedLane;
      const cls = [
        'lane',
        isLast ? 'golden' : '',
        isCleared ? 'cleared' : '',
        isCurrent ? 'current' : '',
        isBurned ? 'burned' : ''
      ].filter(Boolean).join(' ');

      const label = isLast ? 'EGG' : `${m.toFixed(2)}x`;
      return `
        <div class="${cls}" data-lane="${i}">
          <div class="spotlight"></div>
          <div class="medallion">${label}</div>
          <div class="grate"></div>
        </div>
      `;
    }).join('');

    this.balPillEl.textContent = formatINR(engine.balance);
    this.hudLaneEl.textContent = `Lane: ${engine.laneIndex} / ${mults.length}`;
    this.hudMultEl.textContent = `Mult: ${engine.currentMult.toFixed(2)}x`;
    this.hudRiskEl.textContent = `Risk: ${Math.round(engine.risk * 100)}%`;
    this.hudRtpEl.textContent = engine.rtpLabel;

    this.goBtnEl.textContent = engine.active ? 'HOP' : 'GO';
    this.cashBtnEl.disabled = !(engine.active && engine.laneIndex > 0);
    this.cashBtnEl.textContent = engine.active && engine.laneIndex > 0
      ? `CASH OUT ${formatINR(engine.cashOutValue)}`
      : 'CASH OUT';

    if (this.stakeInputEl && document.activeElement !== this.stakeInputEl) {
      this.stakeInputEl.value = engine.stake;
    }

    this.positionChicken(engine);
  }

  positionChicken(engine) {
    const lanes = this.trackEl.querySelectorAll('.lane');
    if (!lanes.length) return;
    const target = lanes[Math.min(engine.laneIndex, lanes.length - 1)];
    if (engine.active && engine.laneIndex > 0) {
      this.trackEl.scrollLeft = Math.max(0, target.offsetLeft - this.trackEl.clientWidth * 0.36);
    }
    const x = target.offsetLeft + target.offsetWidth / 2 - this.chickenEl.offsetWidth / 2 - this.trackEl.scrollLeft;
    this.chickenEl.style.setProperty('--x', `${x}px`);
    this.chickenEl.style.transform = `translateX(${x}px)`;
  }

  playAnim(name) {
    clearTimeout(this.animTimer);
    this.chickenEl.classList.remove('idle', 'hop', 'win', 'shake');
    void this.chickenEl.offsetWidth;
    this.chickenEl.classList.add(name);
    if (name !== 'idle') {
      this.animTimer = setTimeout(() => {
        this.chickenEl.classList.remove(name);
        this.chickenEl.classList.add('idle');
      }, 540);
    }
  }
}
