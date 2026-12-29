const API_BASE = 'https://betx-1aoe.onrender.com';

let walletBalance = 0;
let currentUser = 'Guest';
let serverState = { roundId: 0, phase: 'WAITING', multiplier: 1.0, countdown: 6, history: [], activeBets: [] };
let lastPhase = '';
let lastCountdown = -1;
let betsTab = 'all';
let animEnabled = true;
let musicEnabled = false;
const myBetHistory = [];
const AVATAR_COLORS = ['#d97706', '#2563eb', '#16a34a', '#9333ea', '#e11d48'];
let avatarIdx = 0;

const slots = [
  { queued: false, active: false, cashedOut: false, bet: 100, autoCash: 0, autoCashEnabled: false },
  { queued: false, active: false, cashedOut: false, bet: 100, autoCash: 0, autoCashEnabled: false }
];

function fmtINR(n) {
  return '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function updateWalletUI() {
  document.getElementById('balDisplay').textContent = fmtINR(walletBalance);
  document.getElementById('menuUsername').textContent = currentUser || 'Guest';
  const init = String(currentUser || 'GU').slice(0, 2).toUpperCase();
  document.getElementById('menuAvatar').textContent = init;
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
  if (phase === 'cash_out' || phase === 'burned') {
    myBetHistory.unshift({ round: serverState.roundId, bet, mult, win: phase === 'cash_out' ? delta : 0 });
  }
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

function toggleAviMenu() {
  document.getElementById('aviMenu').classList.toggle('open');
}
document.addEventListener('click', (e) => {
  if (!e.target.closest('#aviMenu') && !e.target.closest('#menuBtn')) {
    document.getElementById('aviMenu')?.classList.remove('open');
  }
});

function changeAvatar() {
  avatarIdx = (avatarIdx + 1) % AVATAR_COLORS.length;
  document.getElementById('menuAvatar').style.background = AVATAR_COLORS[avatarIdx];
}

function toggleMenuSwitch(kind) {
  if (kind === 'sound') {
    const on = AviatorAudio.toggle();
    document.getElementById('tglSound').classList.toggle('on', on);
  } else if (kind === 'music') {
    musicEnabled = !musicEnabled;
    document.getElementById('tglMusic').classList.toggle('on', musicEnabled);
  } else if (kind === 'anim') {
    animEnabled = !animEnabled;
    document.getElementById('tglAnim').classList.toggle('on', animEnabled);
  }
}

function toggleRoundDrawer(open) {
  document.getElementById('roundDrawer').classList.toggle('open', open);
}

function openInfoModal(kind) {
  document.getElementById('aviMenu').classList.remove('open');
  const title = document.getElementById('infoTitle');
  const body = document.getElementById('infoBody');
  if (kind === 'history') {
    title.textContent = 'My Bet History';
    body.innerHTML = myBetHistory.length
      ? myBetHistory.slice(0, 15).map(b => `<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #2b2d30;"><span>R#${b.round} · ${fmtINR(b.bet)}</span><span style="color:${b.win > 0 ? '#38e54d' : '#f87171'};">${b.win > 0 ? fmtINR(b.win) + ' (' + b.mult.toFixed(2) + 'x)' : 'Lost'}</span></div>`).join('')
      : '<p style="color:#9ca3af;">No bets placed yet.</p>';
  } else if (kind === 'limits') {
    title.textContent = 'Game Limits';
    body.innerHTML = '<p>Minimum Bet: <strong>₹1.00</strong></p><p>Maximum Bet: <strong>₹50,000.00</strong></p><p>Max Win per Bet: <strong>₹5,00,000.00</strong></p>';
  } else if (kind === 'how') {
    title.textContent = 'How To Play';
    body.innerHTML = '<p>1. Place a bet before the round starts.<br>2. Watch the multiplier climb.<br>3. Tap <strong>CASH OUT</strong> before the plane flies away to lock in your win.</p>';
  } else if (kind === 'rules') {
    title.textContent = 'Game Rules';
    body.innerHTML = '<p>If you do not cash out before the round crashes, the stake is forfeited. All rounds run automatically on the BetX live server.</p>';
  } else if (kind === 'fair') {
    title.textContent = 'Provably Fair Settings';
    body.innerHTML = `<p>Round outcomes are generated on the BetX server before takeoff.</p><p style="margin-top:6px;color:#9ca3af;">Current Round ID: <strong>R#${serverState.roundId}</strong></p>`;
  }
  document.getElementById('infoModal').classList.add('open');
}

function closeInfoModal() {
  document.getElementById('infoModal').classList.remove('open');
}

function goHome() {
  document.getElementById('aviMenu').classList.remove('open');
  if (window.parent && typeof window.parent.closeGameModal === 'function') {
    window.parent.closeGameModal();
  }
}

function stepStake(idx, delta) {
  const el = document.getElementById(`stake${idx}`);
  el.value = Math.max(1, Number(el.value || 100) + delta);
  updateSlotButton(idx);
}
function setStake(idx, amt) {
  document.getElementById(`stake${idx}`).value = amt;
  updateSlotButton(idx);
}

function applyAutoCashOutState(idx, enabled, multiplier) {
  const s = slots[idx];
  const val = Number(multiplier);
  if (!enabled || !Number.isFinite(val) || val <= 0) {
    s.autoCashEnabled = false;
    s.autoCash = 0;
    return;
  }
  s.autoCashEnabled = true;
  s.autoCash = Math.max(1.01, Number(val.toFixed(2)));
}

function toggleAuto(idx) {
  if (typeof window.setBetMode === 'function') {
    const nextMode = window.aviatorAutoState?.[idx]?.mode === 'auto' ? 'bet' : 'auto';
    window.setBetMode(idx, nextMode);
  }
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
    btn.classList.add('cashout');
    btn.innerHTML = `<span>CASH OUT</span><small>${fmtINR(s.bet * serverState.multiplier)}</small>`;
  } else if (s.queued || (s.active && serverState.phase === 'WAITING')) {
    btn.classList.add('waiting');
    btn.innerHTML = `<span>CANCEL</span><small>Waiting for round</small>`;
  } else {
    btn.innerHTML = `<span>BET</span><small>${fmtINR(stake)}</small>`;
  }
}

function triggerCashOut(idx, mult) {
  const s = slots[idx];
  if (!s.active || s.cashedOut || serverState.phase !== 'FLYING') return;
  const safeMult = Number(mult || serverState.multiplier || 1);
  const payout = Number((s.bet * safeMult).toFixed(2));
  s.cashedOut = true;
  s.active = false;
  AviatorAudio.cashout();
  notifyWallet(payout, 'cash_out', s.bet, safeMult);
  fetch(`${API_BASE}/api/aviator/cashout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user: currentUser })
  }).catch(() => {});
  updateSlotButton(idx);
}

async function handleSlotClick(idx) {
  AviatorAudio.click();
  const s = slots[idx];
  const stake = Math.max(1, Number(document.getElementById(`stake${idx}`).value || 100));

  if (s.active && !s.cashedOut && serverState.phase === 'FLYING') {
    triggerCashOut(idx, serverState.multiplier);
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
  const hist = serverState.history || [];
  const pillsHtml = hist.map(m => {
    const n = Number(m || 1);
    const cls = n >= 10 ? 'high' : (n >= 2 ? 'mid' : '');
    return `<span class="h-pill ${cls}">${n.toFixed(2)}x</span>`;
  }).join('');
  document.getElementById('historyBar').innerHTML = pillsHtml;
  document.getElementById('roundDrawerGrid').innerHTML = pillsHtml || '<span style="color:#9ca3af;font-size:12px;">No rounds yet.</span>';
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

    const waitBadge = document.getElementById('waitBadge');
    const liveWrap = document.getElementById('liveMultWrap');
    const multEl = document.getElementById('multDisplay');
    const subEl = document.getElementById('statusSub');
    multEl.classList.remove('crashed');

    if (serverState.phase === 'WAITING') {
      waitBadge.classList.add('show');
      liveWrap.style.display = 'none';
      document.getElementById('waitTimer').textContent = `Next round in ${serverState.countdown}s`;

      if (serverState.countdown !== lastCountdown && serverState.countdown > 0) {
        lastCountdown = serverState.countdown;
        AviatorAudio.countdown(serverState.countdown);
      }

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
      lastCountdown = -1;
      waitBadge.classList.remove('show');
      liveWrap.style.display = 'block';
      subEl.textContent = '';
      multEl.textContent = `${Number(serverState.multiplier).toFixed(2)}x`;
      if (lastPhase !== 'FLYING') AviatorAudio.takeoff();

      slots.forEach((s, idx) => {
        if (
          s.active &&
          !s.cashedOut &&
          s.autoCashEnabled &&
          s.autoCash >= 1.01 &&
          Number(serverState.multiplier) >= s.autoCash
        ) {
          triggerCashOut(idx, serverState.multiplier);
        }
      });
    } else if (serverState.phase === 'CRASHED') {
      lastCountdown = -1;
      waitBadge.classList.remove('show');
      liveWrap.style.display = 'block';
      subEl.textContent = 'FLEW AWAY!';
      multEl.textContent = `${Number(serverState.multiplier).toFixed(2)}x`;
      multEl.classList.add('crashed');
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
    AviatorRender.update(animEnabled ? serverState.phase : 'WAITING', serverState.multiplier);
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

updateWalletUI();
setTimeout(() => document.getElementById('loader').classList.add('hide'), 1500);
connectStream();
