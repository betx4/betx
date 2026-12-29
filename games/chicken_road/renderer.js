const DEFAULT_POSES = {
  idle: './chicken.png',
  hop: './chicken-hop.png',
  run: './chicken-run.png',
  burned: './chicken-burned.png',
  win: './chicken-win.png'
};

export class ChickenRenderer {
  constructor(refs, { fmt, poses = DEFAULT_POSES } = {}) {
    this.refs = refs;
    this.fmt = fmt || ((n) => `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
    this.poses = { ...DEFAULT_POSES, ...poses };
    this.loadedPoses = new Set(['idle']);
    this.renderedDiff = '';
    this._animTimer = null;

    Object.entries(this.poses).forEach(([key, src]) => {
      const img = new Image();
      img.onload = () => this.loadedPoses.add(key);
      img.src = src;
    });
  }

  setPose(pose) {
    const { spriteEl } = this.refs;
    if (!spriteEl) return;
    const target = this.loadedPoses.has(pose) ? this.poses[pose] : this.poses.idle;
    spriteEl.onerror = () => {
      spriteEl.onerror = null;
      spriteEl.src = this.poses.idle;
    };
    spriteEl.src = target;
  }

  animateChicken(name) {
    const { chickenEl } = this.refs;
    if (!chickenEl) return;
    chickenEl.classList.remove('hop', 'win');
    void chickenEl.offsetWidth;
    chickenEl.classList.add(name);
    clearTimeout(this._animTimer);
    this._animTimer = setTimeout(() => chickenEl.classList.remove(name), 600);
  }

  buildTrack(engine) {
    const { trackEl } = this.refs;
    const mults = engine.mults || [];
    const total = mults.length;

    trackEl.innerHTML = `
      <div class="start-bay"><div class="tunnel-arch"></div></div>
      ${mults.map((m, i) => `
        <div class="lane${i === total - 1 ? ' golden' : ''}" data-lane="${i + 1}">
          <div class="medallion">${Number(m).toFixed(2)}x</div>
          <div class="grate"></div>
        </div>
      `).join('')}
    `;
    this.renderedDiff = engine.diff;
  }

  render(engine, ui) {
    const {
      trackEl, chickenEl, hudLaneEl, hudMultEl, hudRiskEl, balPillEl,
      stakeInputEl, diffSelectEl, ctaRowEl, resetBtnEl, cashBtnEl, goBtnEl
    } = this.refs;

    if (this.renderedDiff !== engine.diff) this.buildTrack(engine);

    const total = (engine.mults || []).length;
    const lane = (ui.active || ui.burned) ? ui.lane : Number(engine.lane || 0);
    const mult = (lane <= 0 || ui.burned) ? 1 : Number(ui.active ? ui.mult : engine.currentMult);
    const payout = Number(ui.active ? ui.payout : engine.currentPayout);
    const active = Boolean(ui.active || engine.active);

    const states = (ui.laneStates && ui.laneStates.length) ? ui.laneStates : (engine.laneStates || []);
    trackEl.querySelectorAll('.lane').forEach((el, i) => {
      const num = i + 1;
      const st = states[i];
      el.classList.toggle('current', active && lane === num);
      el.classList.toggle('cleared', st === 'safe' && lane !== num);
      el.classList.toggle('burned', st === 'burned');
    });

    hudLaneEl.textContent = `Lane: ${lane} / ${total}`;
    hudMultEl.textContent = `Mult: ${mult.toFixed(2)}x`;
    hudRiskEl.textContent = `Risk: ${engine.config?.risk || '4%'}`;
    balPillEl.textContent = this.fmt(engine.balance);

    if (document.activeElement !== stakeInputEl) stakeInputEl.value = String(engine.stake);
    stakeInputEl.disabled = active;
    diffSelectEl.disabled = active;
    diffSelectEl.value = engine.diff;

    if (active) {
      ctaRowEl.classList.remove('single');
      resetBtnEl.style.display = 'none';
      cashBtnEl.style.display = 'block';
      cashBtnEl.disabled = lane <= 0;
      cashBtnEl.textContent = lane > 0 ? `CASH OUT ${this.fmt(payout)}` : 'CASH OUT';
      goBtnEl.className = 'btn btn-go';
      goBtnEl.textContent = 'GO';
    } else if (ui.burned) {
      ctaRowEl.classList.add('single');
      resetBtnEl.style.display = 'grid';
      cashBtnEl.style.display = 'none';
      goBtnEl.className = 'btn btn-retry';
      goBtnEl.textContent = 'TRY AGAIN';
    } else {
      ctaRowEl.classList.add('single');
      resetBtnEl.style.display = 'grid';
      cashBtnEl.style.display = 'none';
      goBtnEl.className = 'btn btn-go';
      goBtnEl.textContent = 'Play';
    }

    let targetX = 21;
    if (lane > 0) {
      const laneEl = trackEl.querySelector(`.lane[data-lane="${lane}"]`);
      if (laneEl) {
        const desiredScroll = Math.max(0, laneEl.offsetLeft - trackEl.clientWidth * 0.35);
        trackEl.scrollTo({ left: desiredScroll, behavior: 'smooth' });
        targetX = (laneEl.offsetLeft - desiredScroll) + (laneEl.offsetWidth - 70) / 2;
      }
    } else {
      trackEl.scrollTo({ left: 0, behavior: 'smooth' });
    }

    chickenEl.style.setProperty('--x', `${Math.max(12, targetX)}px`);
    chickenEl.classList.toggle('burned-lift', Boolean(ui.burned));
  }

  showWinResult({ title, amt, meta, balance }) {
    const { overlayEl, artEl, titleEl, amtEl, metaEl, resultBalEl } = this.refs;
    titleEl.textContent = title;
    amtEl.textContent = amt;
    metaEl.textContent = meta;
    resultBalEl.textContent = `Wallet: ${this.fmt(balance)}`;
    artEl.classList.remove('visible');
    artEl.onload = () => artEl.classList.add('visible');
    artEl.onerror = () => artEl.classList.remove('visible');
    artEl.src = this.poses.win;
    overlayEl.classList.add('open');
  }

  hideWinResult() {
    this.refs.overlayEl.classList.remove('open');
  }
}
