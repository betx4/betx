(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  const elBalance = document.getElementById('balance');
  const elBetInput = document.getElementById('betInput');
  const elHistory = document.getElementById('history');
  const elStatus = document.getElementById('status');

  const btnBet = document.getElementById('btnBet');
  const btnCashout = document.getElementById('btnCashout');
  const btnMute = document.getElementById('btnMute');

  const USER_ID = 'player_1'; // Replace with your auth session user ID

  const state = {
    balance: 0,
    bet: 10,
    phase: 'idle', // idle | flying | crashed
    multiplier: 1.0,
    crashPoint: 1.0,
    elapsed: 0,
    startTime: 0,
    cashedOut: false,
    lastPayout: 0,
    history: []
  };

  function renderHistory() {
    elHistory.innerHTML = '';
    state.history.slice(0, 12).forEach((m) => {
      const span = document.createElement('span');
      span.className = 'pill ' + (m < 2 ? 'low' : m < 5 ? 'mid' : 'high');
      span.textContent = `${m.toFixed(2)}x`;
      elHistory.appendChild(span);
    });
  }

  function updateHUD() {
    elBalance.textContent = `$${state.balance.toFixed(2)}`;
    elBetInput.disabled = state.phase === 'flying';
    btnBet.disabled = state.phase === 'flying';
    btnCashout.disabled = state.phase !== 'flying' || state.cashedOut;
    if (state.phase === 'flying' && !state.cashedOut) {
      btnCashout.textContent = `CASH OUT $${(state.bet * state.multiplier).toFixed(2)}`;
    } else {
      btnCashout.textContent = 'CASH OUT';
    }
  }

  async function syncBalance() {
    try {
      const res = await fetch(`/api/balance/${USER_ID}`);
      const data = await res.json();
      state.balance = Number(data.balance || 0);
      elStatus.textContent = 'Connected. Set your bet and hit BET!';
      updateHUD();
    } catch {
      elStatus.textContent = 'Could not connect to server. Check server.js.';
    }
  }

  async function startRound() {
    const bet = Number(elBetInput.value);
    if (!Number.isFinite(bet) || bet <= 0) {
      elStatus.textContent = 'Enter a valid bet amount.';
      return;
    }

    const res = await fetch('/api/aviator/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: USER_ID, bet })
    });
    const data = await res.json();
    if (!res.ok) {
      elStatus.textContent = data.error || 'Could not place bet.';
      return;
    }

    state.balance = data.balance;
    state.bet = bet;
    state.crashPoint = data.crashPoint; // Demo: keep hidden on server in production!
    state.multiplier = 1.0;
    state.elapsed = 0;
    state.startTime = performance.now();
    state.cashedOut = false;
    state.lastPayout = 0;
    state.phase = 'flying';

    AviatorAudio.playTakeoff();
    elStatus.textContent = 'Flying! Cash out before the plane flies away.';
    updateHUD();
  }

  async function cashOut() {
    if (state.phase !== 'flying' || state.cashedOut) return;

    const res = await fetch('/api/aviator/cashout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: USER_ID, multiplier: Number(state.multiplier.toFixed(2)) })
    });
    const data = await res.json();
    if (!res.ok) {
      elStatus.textContent = data.error || 'Too late!';
      return;
    }

    state.cashedOut = true;
    state.lastPayout = data.payout;
    state.balance = data.balance;
    AviatorAudio.playCashout();
    elStatus.textContent = `Cashed out $${data.payout.toFixed(2)} at ${data.multiplier.toFixed(2)}x!`;
    updateHUD();
  }

  btnBet.addEventListener('click', startRound);
  btnCashout.addEventListener('click', cashOut);
  btnMute.addEventListener('click', () => {
    btnMute.textContent = AviatorAudio.toggleMute() ? 'Sound: OFF' : 'Sound: ON';
  });

  function loop(now) {
    if (state.phase === 'flying') {
      state.elapsed = now - state.startTime;
      const sec = state.elapsed / 1000;
      state.multiplier = Number(Math.pow(Math.E, 0.14 * sec).toFixed(2));

      if (state.multiplier >= state.crashPoint) {
        state.multiplier = state.crashPoint;
        state.phase = 'crashed';
        state.history.unshift(state.crashPoint);
        renderHistory();
        AviatorAudio.playCrash();
        if (!state.cashedOut) {
          elStatus.textContent = `Flew away at ${state.crashPoint.toFixed(2)}x!`;
        }
      }
      updateHUD();
    }

    AviatorRender.drawScene(ctx, canvas, state);
    requestAnimationFrame(loop);
  }

  syncBalance();
  requestAnimationFrame(loop);
})();
