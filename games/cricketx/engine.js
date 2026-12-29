(() => {
  const canvas = document.getElementById('cxCanvas');
  const balanceEl = document.getElementById('cxBalance');
  const historyEl = document.getElementById('cxHistory');
  const multEl = document.getElementById('cxMult');
  const statusEl = document.getElementById('cxStatus');
  const betInput = document.getElementById('cxBetInput');
  const autoCheck = document.getElementById('cxAutoCashout');
  const autoTarget = document.getElementById('cxAutoTarget');
  const betBtn = document.getElementById('cxBetBtn');
  const cashoutBtn = document.getElementById('cxCashoutBtn');
  const muteBtn = document.getElementById('cxMuteBtn');

  const state = {
    balance: 0,
    phase: 'IDLE', // IDLE | IN_PLAY | BUSTED
    bet: 0,
    hasBet: false,
    cashedOut: false,
    cashoutPoint: null,
    mult: 1.0,
    crashAt: 1.0,
    history: [1.42, 2.85, 1.15, 4.10, 1.64]
  };

  let rafId = null;
  let idleRafId = null;
  let startTime = 0;

  function fmtINR(n) {
    return '₹' + Number(n || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function sendDelta(delta, phase, extra = {}) {
    window.parent?.postMessage({
      type: 'BETX_WALLET_DELTA',
      game: 'BetX CricketX',
      delta,
      bet: state.bet,
      mult: state.mult,
      phase,
      eventId: `cx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      ...extra
    }, '*');
  }

  function drawFrame(nowMs = performance.now()) {
    window.CX_RENDER?.renderCricketX(canvas, state, nowMs);
  }

  function renderHistory() {
    historyEl.innerHTML = state.history
      .slice(0, 10)
      .map((m) => `<span class="cx-pill ${m >= 2 ? 'hi' : ''}">${Number(m).toFixed(2)}x</span>`)
      .join('');
  }

  function renderUI() {
    balanceEl.textContent = fmtINR(state.balance);
    multEl.textContent = `${state.mult.toFixed(2)}x`;
    multEl.className = 'cx-mult' + (state.phase === 'BUSTED' ? ' bust' : (state.cashedOut ? ' win' : ''));

    betBtn.disabled = state.phase === 'IN_PLAY';
    const canCash = state.phase === 'IN_PLAY' && state.hasBet && !state.cashedOut && state.mult > 1.02;
    cashoutBtn.disabled = !canCash;
    cashoutBtn.textContent = canCash
      ? `CASH OUT ${fmtINR(state.bet * state.mult)}`
      : 'CASH OUT';

    drawFrame();
  }

  function sampleCrashPoint() {
    const r = Math.random();
    if (r < 0.03) return 1.0;
    return Math.min(25, Number((0.97 / (1 - r * 0.96)).toFixed(2)));
  }

  function cashOut() {
    if (state.phase !== 'IN_PLAY' || !state.hasBet || state.cashedOut) return;
    state.cashedOut = true;
    state.cashoutPoint = { mult: state.mult };
    const payout = Number((state.bet * state.mult).toFixed(2));
    state.balance = Number((state.balance + payout).toFixed(2));
    window.CX_AUDIO?.cashout();
    statusEl.textContent = `Cashed out ${fmtINR(payout)} at ${state.mult.toFixed(2)}x`;
    sendDelta(payout, 'cash_out', { bet: state.bet, mult: state.mult });
    renderUI();
  }

  function tick(now) {
    if (state.phase !== 'IN_PLAY') return;
    const elapsed = (now - startTime) / 1000;
    state.mult = Number((1 + Math.pow(elapsed * 0.55, 1.35)).toFixed(2));
    window.CX_AUDIO?.climb(state.mult);

    const target = Number(autoTarget.value || 0);
    if (autoCheck.checked && state.hasBet && !state.cashedOut && target >= 1.1 && state.mult >= target) {
      cashOut();
    }

    if (state.mult >= state.crashAt) {
      state.phase = 'BUSTED';
      state.mult = state.crashAt;
      state.history.unshift(state.crashAt);
      renderHistory();
      window.CX_AUDIO?.bust();
      statusEl.textContent = state.hasBet && !state.cashedOut
        ? `Ball burst at ${state.crashAt.toFixed(2)}x! Lost ${fmtINR(state.bet)}`
        : `Ball burst at ${state.crashAt.toFixed(2)}x`;
      if (state.hasBet && !state.cashedOut) {
        sendDelta(0, 'burned', { bet: state.bet, mult: 0 });
      }
      renderUI();
      startIdleLoop();
      setTimeout(() => {
        if (state.phase === 'BUSTED') {
          state.phase = 'IDLE';
          state.hasBet = false;
          state.cashedOut = false;
          state.cashoutPoint = null;
          state.bet = 0;
          state.mult = 1.0;
          statusEl.textContent = 'Ready for next shot';
          renderUI();
        }
      }, 1800);
      return;
    }

    statusEl.textContent = 'Ball flying — cash out before burst!';
    renderUI();
    rafId = requestAnimationFrame(tick);
  }

  function startIdleLoop() {
    cancelAnimationFrame(idleRafId);
    const loop = (now) => {
      if (state.phase === 'IN_PLAY') return;
      drawFrame(now);
      idleRafId = requestAnimationFrame(loop);
    };
    idleRafId = requestAnimationFrame(loop);
  }

  function startBetRound() {
    if (state.phase === 'IN_PLAY') return;
    const raw = Number(betInput.value || 0);
    const stake = Number.isFinite(raw) && raw >= 10 ? raw : 10;
    if (stake > state.balance) {
      statusEl.textContent = 'Insufficient balance';
      return;
    }
    cancelAnimationFrame(rafId);
    cancelAnimationFrame(idleRafId);
    state.bet = stake;
    state.hasBet = true;
    state.cashedOut = false;
    state.cashoutPoint = null;
    state.phase = 'IN_PLAY';
    state.mult = 1.0;
    state.crashAt = sampleCrashPoint();
    state.balance = Number((state.balance - stake).toFixed(2));
    window.CX_AUDIO?.bet();
    window.CX_AUDIO?.hit();
    sendDelta(-stake, 'bet');
    startTime = performance.now();
    renderUI();
    rafId = requestAnimationFrame(tick);
  }

  document.getElementById('cxMin').onclick = () => { betInput.value = '100'; };
  document.getElementById('cxMax').onclick = () => { betInput.value = String(Math.max(10, Math.floor(state.balance))); };
  document.querySelectorAll('#cxPresets button').forEach((b) => {
    b.onclick = () => { betInput.value = b.dataset.amt; };
  });

  if (muteBtn) {
    muteBtn.onclick = () => {
      const isMuted = window.CX_AUDIO?.toggleMute();
      muteBtn.textContent = isMuted ? '🔇' : '🔊';
    };
  }

  betBtn.onclick = startBetRound;
  cashoutBtn.onclick = cashOut;
  document.getElementById('cxCloseBtn').onclick = () => {
    if (typeof window.parent?.closeGameModal === 'function') window.parent.closeGameModal();
  };

  window.addEventListener('message', (e) => {
    const d = e.data || {};
    if (d.type === 'BETX_WALLET_SYNC' && Number.isFinite(Number(d.balance)) && state.phase !== 'IN_PLAY') {
      state.balance = Math.max(0, Number(d.balance));
      renderUI();
    }
  });

  window.addEventListener('resize', renderUI);
  renderHistory();
  renderUI();
  startIdleLoop();
  window.parent?.postMessage({ type: 'BETX_REQUEST_WALLET_SYNC' }, '*');
})();
