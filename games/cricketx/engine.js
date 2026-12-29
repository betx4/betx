const API_BASE = 'https://betx-1aoe.onrender.com';
const STORAGE_KEY = 'betx_cricketx_bal_v1';

let balance = Number(localStorage.getItem(STORAGE_KEY) || 9600);
let currentUser = 'Guest';
let useLiveStream = false;
let feedTab = 'all';
let eventSource = null;
let lastCountdown = -1;

const state = {
  roundId: 1001,
  phase: 'FLYING',
  multiplier: 1.63,
  countdown: 5,
  crashAt: 3.4,
  history: [1.69, 3.11, 9.83, 1.14, 2.45, 1.02, 4.88, 12.4, 1.55],
  myBets: [],
  liveBets: []
};

const slots = [
  { id: 0, mode: 'bet', stake: 100, autoCash: false, target: 2.0, queued: false, active: true, cashed: false, winMult: 0 },
  { id: 1, mode: 'auto', stake: 200, autoCash: true, target: 2.0, queued: false, active: false, cashed: false, winMult: 0 }
];

const BOT_NAMES = ['virat_45', 'crick_fan', 'rahul_99', 'bet_king', 'rohit_hit', 'sky_360'];

function fmtINR(n) {
  return '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove('show'), 1800);
}

function syncBalanceUI() {
  localStorage.setItem(STORAGE_KEY, String(balance.toFixed(2)));
  document.getElementById('balPill').textContent = fmtINR(balance);
}

function syncCanvasTargets() {
  if (window.CricketRender?.setTargets) {
    CricketRender.setTargets(slots.map(s => (s.autoCash ? s.target : 0)));
  }
}

function pushDelta(delta, phase, stake, mult) {
  balance = Math.max(0, Number((balance + delta).toFixed(2)));
  syncBalanceUI();
  window.parent.postMessage({
    type: 'BETX_WALLET_DELTA',
    eventId: `cx_${Date.now()}_${Math.random()}`,
    game: 'CricketX',
    delta,
    phase,
    bet: stake,
    mult
  }, '*');
}

window.addEventListener('message', (e) => {
  if (e.data?.type === 'BETX_WALLET_SYNC') {
    balance = Number(e.data.balance ?? balance);
    currentUser = e.data.user || 'Guest';
    syncBalanceUI();
  }
});
window.parent.postMessage({ type: 'BETX_REQUEST_WALLET_SYNC' }, '*');

function ctaClass(s) {
  if (s.active && !s.cashed && state.phase === 'FLYING') return 'cashout';
  if (s.queued || (s.active && state.phase === 'WAITING')) return 'queued';
  return '';
}

function ctaLabel(s) {
  if (s.active && !s.cashed && state.phase === 'FLYING') {
    return `<span>CASH OUT</span><small>${fmtINR(s.stake * state.multiplier)}</small>`;
  }
  if (s.queued || (s.active && state.phase === 'WAITING')) {
    return `<span>CANCEL</span><small>Queued for ${fmtINR(s.stake)}</small>`;
  }
  return `<span>BET</span><small>${state.phase === 'FLYING' ? 'Next Round' : fmtINR(s.stake)}</small>`;
}

function renderPanels() {
  document.getElementById('panels').innerHTML = slots.map((s) => `
    <div class="bet-card">
      <div class="tabs">
        <button class="tab-btn ${s.mode === 'bet' ? 'active' : ''}" onclick="setMode(${s.id}, 'bet')">BET</button>
        <button class="tab-btn ${s.mode === 'auto' ? 'active' : ''}" onclick="setMode(${s.id}, 'auto')">AUTO</button>
      </div>
      <div class="auto-row ${s.mode === 'auto' ? 'show' : ''}">
        <label style="display:flex;align-items:center;gap:6px;cursor:pointer;">
          <input type="checkbox" ${s.autoCash ? 'checked' : ''} onchange="toggleAutoCash(${s.id}, this.checked)" />
          <span>Auto Cash Out</span>
        </label>
        <div class="auto-ctrl">
          <input class="auto-num" type="number" step="0.01" min="1.01" value="${(s.target || 2).toFixed(2)}" ${s.autoCash ? '' : 'disabled'} onchange="setTarget(${s.id}, this.value)" />
          <button class="preset" style="padding:4px 8px;" onclick="toggleAutoCash(${s.id}, false)">Off</button>
        </div>
      </div>
      <div class="bet-grid">
        <div class="stake-col">
          <div class="stepper">
            <button onclick="stepStake(${s.id}, -10)">-</button>
            <input type="number" min="1" value="${s.stake}" onchange="setStake(${s.id}, this.value)" />
            <button onclick="stepStake(${s.id}, 10)">+</button>
          </div>
          <div class="presets">
            ${[100, 200, 500, 1000].map(v => `<button class="preset" onclick="setStake(${s.id}, ${v})">${v}</button>`).join('')}
          </div>
        </div>
        <button class="cta ${ctaClass(s)}" onclick="onSlotAction(${s.id})">${ctaLabel(s)}</button>
      </div>
    </div>
  `).join('');
  syncCanvasTargets();
}

function setMode(id, mode) { CricketAudio.click(); slots[id].mode = mode; renderPanels(); }
function stepStake(id, d) { CricketAudio.click(); slots[id].stake = Math.max(1, slots[id].stake + d); renderPanels(); }
function setStake(id, v) { slots[id].stake = Math.max(1, Number(v) || 100); renderPanels(); }
function toggleAutoCash(id, on) {
  CricketAudio.click();
  slots[id].autoCash = Boolean(on);
  slots[id].target = on ? Math.max(1.01, slots[id].target || 2.0) : 0;
  renderPanels();
}
function setTarget(id, v) {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) { slots[id].autoCash = false; slots[id].target = 0; }
  else { slots[id].autoCash = true; slots[id].target = Math.max(1.01, Number(n.toFixed(2))); }
  renderPanels();
}

function cashOutSlot(id, mult) {
  const s = slots[id];
  if (!s.active || s.cashed || state.phase !== 'FLYING') return;
  const win = Number((s.stake * mult).toFixed(2));
  s.cashed = true;
  s.active = false;
  s.winMult = mult;
  CricketAudio.cashout();
  pushDelta(win, 'cash_out', s.stake, mult);
  state.myBets.unshift({ user: currentUser, bet: s.stake, mult, win });
  showToast(`Cashed out ${fmtINR(win)} @ ${mult.toFixed(2)}x`);
  renderFeed();
  renderPanels();
}

function onSlotAction(id) {
  CricketAudio.click();
  const s = slots[id];
  if (s.active && !s.cashed && state.phase === 'FLYING') { cashOutSlot(id, state.multiplier); return; }
  if (s.queued) { s.queued = false; renderPanels(); return; }
  if (s.active && state.phase === 'WAITING') { s.active = false; pushDelta(s.stake, 'refund', s.stake, 0); renderPanels(); return; }
  if (balance < s.stake) { showToast('Insufficient balance'); return; }
  if (state.phase === 'WAITING') {
    s.active = true;
    s.cashed = false;
    s.winMult = 0;
    pushDelta(-s.stake, 'bet', s.stake, 0);
    showToast(`Bet placed: ${fmtINR(s.stake)}`);
  } else {
    s.queued = true;
    showToast('Queued for next round');
  }
  renderPanels();
}

function seedLiveBets() {
  const stakes = [500, 200, 1000, 150, 100, 300];
  state.liveBets = BOT_NAMES.map((user, i) => {
    const cashedNow = i !== 2 && (state.phase === 'CRASHED' || Math.random() < 0.65);
    const mult = cashedNow ? Number((1.2 + Math.min(state.multiplier, 1.4 + i * 0.35)).toFixed(2)) : null;
    return { user, bet: stakes[i], mult, win: mult ? Number((stakes[i] * mult).toFixed(2)) : 0 };
  });
}

function renderHistory() {
  document.getElementById('histBar').innerHTML = state.history.slice(0, 18).map(m => {
    const cls = m >= 10 ? 'high' : (m >= 2 ? 'mid' : '');
    return `<span class="h-pill ${cls}">${Number(m).toFixed(2)}x</span>`;
  }).join('');
}

function renderFeed() {
  const rows = feedTab === 'mine' ? state.myBets
    : feedTab === 'top' ? [...state.liveBets].sort((a, b) => (b.win || 0) - (a.win || 0))
    : state.liveBets;
  document.getElementById('feedBody').innerHTML = rows.length
    ? rows.slice(0, 6).map(r => `
        <tr>
          <td>${r.user}</td>
          <td class="r">${fmtINR(r.bet)}</td>
          <td class="r">${r.mult ? r.mult.toFixed(2) + 'x' : '<span class="live-tag">IN PLAY</span>'}</td>
          <td class="r ${r.win > 0 ? 'win' : ''}">${r.win > 0 ? fmtINR(r.win) : '--'}</td>
        </tr>
      `).join('')
    : '<tr><td colspan="4" class="r" style="text-align:center;color:var(--muted);">No records yet</td></tr>';
}

function switchFeed(tab) {
  feedTab = tab;
  document.querySelectorAll('.feed-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  renderFeed();
}

function syncHud() {
  document.getElementById('roundBadge').textContent = `R#${state.roundId}`;
  const phaseEl = document.getElementById('phaseBadge');
  const multEl = document.getElementById('multVal');
  const lblEl = document.getElementById('multLbl');
  phaseEl.className = 'badge ' + (state.phase === 'FLYING' ? 'live' : state.phase === 'CRASHED' ? 'boom' : '');
  phaseEl.textContent = state.phase === 'FLYING' ? 'IN PLAY' : state.phase === 'CRASHED' ? 'BOUNDARY HIT' : 'WAITING';
  multEl.className = 'mult-val' + (state.phase === 'CRASHED' ? ' boom' : '');
  multEl.textContent = `${Number(state.multiplier).toFixed(2)}x`;
  lblEl.textContent = state.phase === 'WAITING' ? `NEXT INNINGS IN ${state.countdown}S` : state.phase === 'CRASHED' ? 'WICKET / OUT' : 'CURRENT MULTIPLIER';
}

function startSimLoop() {
  let phaseStart = performance.now() - 2600;
  seedLiveBets();
  setInterval(() => {
    if (useLiveStream) return;
    const now = performance.now();
    if (state.phase === 'WAITING') {
      const left = Math.max(0, 5 - Math.floor((now - phaseStart) / 1000));
      state.countdown = left;
      if (left !== lastCountdown && left > 0) {
        lastCountdown = left;
        CricketAudio.countdown(left);
      }
      if (left === 0) {
        state.phase = 'FLYING';
        phaseStart = now;
        state.multiplier = 1.0;
        state.crashAt = Number((1.35 + Math.pow(Math.random(), 2.2) * 8.5).toFixed(2));
        CricketAudio.takeoff();
        seedLiveBets();
        slots.forEach(s => {
          s.cashed = false;
          s.winMult = 0;
          if (s.queued && balance >= s.stake) {
            s.queued = false;
            s.active = true;
            pushDelta(-s.stake, 'bet', s.stake, 0);
          }
        });
      }
    } else if (state.phase === 'FLYING') {
      state.multiplier = Number(Math.pow(1.13, ((now - phaseStart) / 1000) * 1.65).toFixed(2));
      slots.forEach(s => {
        if (s.active && !s.cashed && s.autoCash && s.target >= 1.01 && state.multiplier >= s.target) {
          cashOutSlot(s.id, s.target);
        }
      });
      if (state.multiplier >= state.crashAt) {
        state.multiplier = state.crashAt;
        state.phase = 'CRASHED';
        phaseStart = now;
        CricketAudio.crash();
        state.history.unshift(state.crashAt);
        seedLiveBets();
        slots.forEach(s => {
          if (s.active && !s.cashed) {
            state.myBets.unshift({ user: currentUser, bet: s.stake, mult: 0, win: 0 });
            s.active = false;
          }
        });
        renderHistory();
      }
    } else if (now - phaseStart > 2400) {
      state.phase = 'WAITING';
      state.roundId += 1;
      phaseStart = now;
      state.multiplier = 1.0;
      lastCountdown = -1;
    }
    CricketRender.update(state.phase, state.multiplier);
    syncCanvasTargets();
    renderFeed();
    syncHud();
    renderPanels();
  }, 120);
}

function toggleSimMode() {
  useLiveStream = !useLiveStream;
  document.getElementById('modeBadge').textContent = useLiveStream ? 'LIVE SSE' : 'DEMO LOOP';
  if (eventSource) { eventSource.close(); eventSource = null; }
  if (useLiveStream) {
    eventSource = new EventSource(`${API_BASE}/api/cricketx/stream`);
    eventSource.onmessage = (ev) => {
      Object.assign(state, JSON.parse(ev.data));
      CricketRender.update(state.phase, state.multiplier);
      syncCanvasTargets();
      slots.forEach(s => {
        if (state.phase === 'FLYING' && s.active && !s.cashed && s.autoCash && state.multiplier >= s.target) {
          cashOutSlot(s.id, s.target);
        }
      });
      syncHud();
      renderHistory();
      renderFeed();
      renderPanels();
    };
    eventSource.onerror = () => {
      useLiveStream = false;
      document.getElementById('modeBadge').textContent = 'DEMO LOOP';
      showToast('Stream offline — using local demo loop');
    };
  }
}

syncBalanceUI();
renderHistory();
seedLiveBets();
renderFeed();
renderPanels();
syncHud();
CricketRender.update(state.phase, state.multiplier);
startSimLoop();
