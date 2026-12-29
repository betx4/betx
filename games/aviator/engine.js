const API_BASE = 'https://betx-1aoe.onrender.com';

let walletBalance = 0;
let currentUser = 'Guest';
let serverState = { roundId: 0, phase: 'WAITING', multiplier: 1.0, countdown: 6, history: [], activeBets: [] };
let lastPhase = '';
let betsTab = 'all';

const slots = [
  { queued: false, active: false, cashedOut: false, bet: 100, autoCash: 0 },
  { queued: false, active: false, cashedOut: false, bet: 100, autoCash: 0 }
];

function fmtINR(n) {
  return '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function updateWalletUI() {
  document.getElementById('balDisplay').textContent = fmtINR(walletBalance);
}

window.addEventListener('message', (e) => {
  if (e.data?.type === 'BETX_WALLET_SYNC') {
    walletBalance = Number(e.data.balance || 0);
    currentUser = e.data.user || 'Guest';
    updateWalletUI();
  }
});
window.parent.postMessage({ type: 'BETX_REQUEST_WALLET_SYNC' }, '*');

function notifyWallet(delta, phase, bet, mult) {
  walletBalance = Math.max(0, walletBalance + delta);
  updateWalletUI();
  window.parent.postMessage({
    type: 'BETX_WALLET_DELTA',
    eventId: `${Date.now()}_${Math.random()}`,
    game: 'Aviator',
    delta,
    phase,
    bet,
    mult
  }, '*');
}

function toggleSound() {
  const on = AviatorAudio.toggle();
  document.getElementById('soundBtn').textContent = on ? '🔊' : '🔇';
}

function stepStake(idx, delta) {
  const el = document.getElementById(`stake${idx}`);
  const next = Math.max(1, Number(el.value || 100) + delta);
  el.value = next;
  updateSlotButton(idx);
}

function setStake(idx, amt) {
  document.getElementById(`stake${idx}`).value = amt;
  updateSlotButton(idx);
}

function toggleAuto(idx) {
  const val = prompt('Auto cash-out multiplier (0 to disable):', slots[idx].autoCash || '2.00');
  if (val === null) return;
  slots[idx].autoCash = Math.max(0, Number(val || 0));
}

function setBetsTab(tab) {
  betsTab = tab;
  document.getElementById('btAll').classList.toggle('active', tab === 'all');
  document.getElementById('btPrev').classList.toggle('active', tab === 'prev');
  document.getElementById('btTop').classList.toggle('active', tab === 'top');
  renderBetsTable();
}

function updateSlotButton(idx) {
  const s = slots[idx];
  const btn = document.getElementById(`btn${idx}`);
  const stake = Math.max(1, Number(document.getElementById(`stake${idx}`).value || 100));

  btn.classList.remove('waiting', 'cashout');
  if (s.active && !s.cashedOut && serverState.phase === 'FLYING') {
    const win = s.bet * serverState.multiplier;
    btn.classList.add('cashout');
    btn.innerHTML = `<span>CASH OUT</span><small>${fmtINR(win)}</small>`;
  } else if (s.queued || (s.active && serverState.phase === 'WAITING')) {
    btn.classList.add('waiting');
    btn.innerHTML = `<span>CANCEL</span><small>Waiting for round</small>`;
  } else {
    btn.innerHTML = `<span>BET</span><small>${fmtINR(stake)}</small>`;
  }
}

async function handleSlotClick(idx) {
  AviatorAudio.click();
  const s = slots[idx];
  const stake = Math.max(1, Number(document.getElementById(`stake${idx}`).value || 100));

  if (s.active && !s.cashedOut && serverState.phase === 'FLYING') {
    const mult = Number(serverState.multiplier || 1);
    const payout = Number((s.bet * mult).toFixed(2));
    s.cashedOut = true;
    s.active = false;
    AviatorAudio.cashout();
    notifyWallet(payout, 'cash_out', s.bet, mult);
    fetch(`${API_BASE}/api/aviator/cashout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user: currentUser })
    }).catch(() => {});
    updateSlotButton(idx);
    return;
  }

  if (s.queued) {
    s.queued = false;
    updateSlotButton(idx);
    return;
  }

  if (walletBalance < stake) {
    alert('Insufficient balance.');
    return;
  }

  s.bet = stake;
  if (serverState.phase === 'WAITING') {
    s.active = true;
    s.cashedOut = false;
    notifyWallet(-stake, 'bet', stake, 0);
    fetch(`${API_BASE}/api/aviator/bet`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user: currentUser, bet: stake })
    }).catch(() => {});
  } else {
    s.queued = true;
  }
  updateSlotButton(idx);
}

function renderHistory() {
  const bar = document.getElementById('historyBar');
  const hist = serverState.history || [];
  bar.innerHTML = hist.map(m => {
    const n = Number(m || 1);
    const cls = n >= 10 ? 'high' : (n >= 2 ? 'mid' : '');
    return `<span class="h-pill ${cls}">${n.toFixed(2)}x</span>`;
  }).join('');
}

function renderBetsTable() {
  const body = document.getElementById('betsBody');
  const rows = serverState.activeBets || [];
  if (!rows.length) {
    body.innerHTML = `<tr><td colspan="4" style="text-align:center;color:var(--muted);padding:12px;">Waiting for player bets...</td></tr>`;
    return;
  }
  body.innerHTML = rows.slice(0, 12).map(b => `
    <tr>
      <td>${b.user}</td>
      <td class="r">${Number(b.bet || 0).toFixed(2)}</td>
      <td class="r">${b.cashedOut ? Number(b.cashoutMult).toFixed(2) + 'x' : '—'}</td>
      <td class="r ${b.cashedOut ? 'win' : ''}">${b.cashedOut ? fmtINR(b.payout) : '—'}</td>
    </tr>
  `).join('');
}

function connectStream() {
  const es = new EventSource(`${API_BASE}/api/aviator/stream`);
  const loader = document.getElementById('loader');
  const connStatus = document.getElementById('connStatus');

  es.onopen = () => {
    loader.classList.add('hide');
    connStatus.textContent = '● Live Sync Connected';
    connStatus.style.color = '#38e54d';
  };

  es.onmessage = (ev) => {
    serverState = JSON.parse(ev.data);
    document.getElementById('roundBadge').textContent = `R#${serverState.roundId}`;

    const multEl = document.getElementById('multDisplay');
    const subEl = document.getElementById('statusSub');
    multEl.classList.remove('crashed');
    subEl.classList.remove('flew');

    if (serverState.phase === 'WAITING') {
      multEl.textContent = `${serverState.countdown}s`;
      subEl.textContent = 'Waiting for next round';
      if (lastPhase !== 'WAITING') {
        slots.forEach(s => {
          s.active = false;
          s.cashedOut = false;
          if (s.queued && walletBalance >= s.bet) {
            s.queued = false;
            s.active = true;
            notifyWallet(-s.bet, 'bet', s.bet, 0);
            fetch(`${API_BASE}/api/aviator/bet`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ user: currentUser, bet: s.bet })
            }).catch(() => {});
          }
        });
      }
    } else if (serverState.phase === 'FLYING') {
      multEl.textContent = `${Number(serverState.multiplier).toFixed(2)}x`;
      subEl.textContent = 'Flying';
      if (lastPhase !== 'FLYING') AviatorAudio.takeoff();

      slots.forEach((s, idx) => {
        if (s.active && !s.cashedOut && s.autoCash > 1 && serverState.multiplier >= s.autoCash) {
          handleSlotClick(idx);
        }
      });
    } else if (serverState.phase === 'CRASHED') {
      multEl.textContent = `${Number(serverState.multiplier).toFixed(2)}x`;
      multEl.classList.add('crashed');
      subEl.textContent = 'Flew Away!';
      subEl.classList.add('flew');
      if (lastPhase !== 'CRASHED') {
        AviatorAudio.crash();
        slots.forEach(s => {
          if (s.active && !s.cashedOut) {
            notifyWallet(0, 'burned', s.bet, 0);
            s.active = false;
          }
        });
      }
    }

    lastPhase = serverState.phase;
    AviatorRender.update(serverState.phase, serverState.multiplier);
    renderHistory();
    renderBetsTable();
    updateSlotButton(0);
    updateSlotButton(1);
  };

  es.onerror = () => {
    connStatus.textContent = 'Reconnecting to server...';
    connStatus.style.color = '#fbbf24';
  };
}

['stake0', 'stake1'].forEach((id, i) => {
  document.getElementById(id).addEventListener('input', () => updateSlotButton(i));
});

setTimeout(() => document.getElementById('loader').classList.add('hide'), 1500);
connectStream();
