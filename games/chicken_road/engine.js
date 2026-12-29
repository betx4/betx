(() => {
  const canvas = document.getElementById('roadCanvas');
  const balancePill = document.getElementById('balancePill');
  const betInput = document.getElementById('betInput');
  const playBtn = document.getElementById('playBtn');
  const cashoutBtn = document.getElementById('cashoutBtn');
  const toastMsg = document.getElementById('toastMsg');
  const helpModal = document.getElementById('helpModal');

  const state = {
    balance: 0,
    difficulty: 'easy',
    active: false,
    bet: 100,
    step: 0,
    mult: 1.0
  };

  let toastTimer = null;

  function fmtINR(n) {
    return '₹' + Number(n || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function showToast(text) {
    if (!toastMsg) return;
    toastMsg.textContent = text;
    toastMsg.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastMsg.classList.remove('show'), 1800);
  }

  function renderUI() {
    balancePill.textContent = fmtINR(state.balance);
    playBtn.disabled = false;
    cashoutBtn.disabled = !state.active || state.step === 0;
    cashoutBtn.innerHTML = (state.active && state.step > 0)
      ? `<span>CASH OUT</span><small style="font-size:11px;font-weight:800;">${fmtINR(state.bet * state.mult)}</small>`
      : '<span>CASH OUT</span>';
    playBtn.innerHTML = state.active ? '<span>NEXT</span>' : '<span>GO</span>';
    window.CR_RENDER?.drawRoad(canvas, state);
  }

  function sendWalletDelta(delta, phase, extra = {}) {
    const eventId = `cr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    window.parent?.postMessage({
      type: 'BETX_WALLET_DELTA',
      game: 'Chicken Road',
      delta,
      bet: state.bet,
      mult: state.mult,
      phase,
      eventId,
      ...extra
    }, '*');
  }

  function startRound() {
    if (state.active) return;
    const raw = Number(betInput.value || 0);
    const stake = Number.isFinite(raw) && raw >= 10 ? raw : 10;
    if (stake > state.balance) {
      showToast('Insufficient balance');
      return;
    }
    state.bet = stake;
    state.active = true;
    state.step = 0;
    state.mult = 1.0;
    state.balance = Math.max(0, Number((state.balance - stake).toFixed(2)));
    sendWalletDelta(-stake, 'bet');
    renderUI();
  }

  function advanceLane() {
    if (!state.active) return;
    const steps = window.CR_RENDER?.DIFF_STEPS[state.difficulty] || [1.07, 1.12, 1.19, 1.27, 1.36];
    const burnChance = { easy: 0.14, medium: 0.24, hard: 0.36, hardcore: 0.48 }[state.difficulty] ?? 0.2;

    if (Math.random() < burnChance) {
      window.CR_AUDIO?.burn();
      const lostStake = state.bet;
      state.active = false;
      state.step = 0;
      state.mult = 0;
      sendWalletDelta(0, 'burned', { bet: lostStake, mult: 0 });
      showToast(`Burned! Lost ${fmtINR(lostStake)}`);
      renderUI();
      return;
    }

    state.step += 1;
    state.mult = steps[Math.min(state.step - 1, steps.length - 1)];
    window.CR_AUDIO?.step();
    renderUI();
  }

  function cashOut() {
    if (!state.active || state.step === 0) return;
    const payout = Number((state.bet * state.mult).toFixed(2));
    state.active = false;
    state.balance = Number((state.balance + payout).toFixed(2));
    window.CR_AUDIO?.cashout();
    sendWalletDelta(payout, 'cash_out', { bet: state.bet, mult: state.mult });
    showToast(`Cashed out ${fmtINR(payout)} (${state.mult.toFixed(2)}x)`);
    state.step = 0;
    state.mult = 1.0;
    renderUI();
  }

  document.getElementById('minBtn').onclick = () => { betInput.value = '100'; };
  document.getElementById('maxBtn').onclick = () => { betInput.value = String(Math.max(10, Math.floor(state.balance))); };

  document.querySelectorAll('#presetRow button').forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll('#presetRow button').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      betInput.value = btn.dataset.amt;
    };
  });

  document.querySelectorAll('#diffRow button').forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll('#diffRow button').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.difficulty = btn.dataset.diff;
      renderUI();
    };
  });

  playBtn.onclick = () => (state.active ? advanceLane() : startRound());
  cashoutBtn.onclick = cashOut;
  canvas.onclick = advanceLane;

  document.getElementById('howToPlayBtn').onclick = () => helpModal.classList.add('open');
  document.getElementById('closeHelpBtn').onclick = () => helpModal.classList.remove('open');
  helpModal.onclick = (e) => { if (e.target === helpModal) helpModal.classList.remove('open'); };

  document.getElementById('menuBtn').onclick = () => {
    if (typeof window.parent?.closeGameModal === 'function') {
      window.parent.closeGameModal();
    }
  };

  window.addEventListener('message', (e) => {
    const d = e.data || {};
    if (d.type === 'BETX_WALLET_SYNC' && Number.isFinite(Number(d.balance)) && !state.active) {
      state.balance = Math.max(0, Number(d.balance));
      renderUI();
    }
  });

  window.addEventListener('resize', renderUI);

  function requestSync() {
    window.parent?.postMessage({ type: 'BETX_REQUEST_WALLET_SYNC' }, '*');
  }
  requestSync();
  setTimeout(requestSync, 200);
  setTimeout(requestSync, 700);
  renderUI();
})();
