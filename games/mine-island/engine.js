import { ASSET_VERSION, MULTIPLIERS } from './assets-manifest.js';
import { SoundEngine } from './audio.js';
import { GameRenderer } from './render.js';

const API_BASE = 'https://betx-1aoe.onrender.com';
const BET_STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 25, 50, 100];

const state = {
  balance: 20000.0,
  currency: 'DMO',
  bet: 0.1,
  phase: 'idle', // idle | playing | falling
  step: 0,
  currentMult: 1,
  brokenSteps: [],
  jumpAnim: 0,
  fallOffset: 0,
  splashAlpha: 0,
  autoplay: false,
  turbo: false,
  muted: false,
  roundId: null,
  backendOnline: false,
  inFlight: false,
};

const canvas = document.getElementById('mi-canvas');
const sound = new SoundEngine();
const renderer = new GameRenderer(canvas, ASSET_VERSION);

const el = {
  betAmount: document.getElementById('mi-bet-amount'),
  metaBet: document.getElementById('mi-meta-bet-value'),
  balance: document.getElementById('mi-balance-value'),
  currency: document.getElementById('mi-currency-label'),
  prizePill: document.getElementById('mi-prize-pill'),
  prizeVal: document.getElementById('mi-prize-value'),
  toast: document.getElementById('mi-toast'),
  idleActions: document.getElementById('mi-idle-actions'),
  activeActions: document.getElementById('mi-active-actions'),
  presetPop: document.getElementById('mi-preset-popover'),
  sheet: document.getElementById('mi-sheet'),
  modeLabel: document.getElementById('mi-mode-label'),
  verLabel: document.getElementById('mi-ver-label'),
  autoBtn: document.getElementById('mi-auto-btn'),
  turboBtn: document.getElementById('mi-turbo-btn'),
  soundBtn: document.getElementById('mi-sound-btn'),
};

function setSheetOpen(open) {
  if (!el.sheet) return;
  el.sheet.hidden = !open;
  el.sheet.style.display = open ? 'flex' : 'none';
}

function idempotencyKey(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function showToast(msg, ms = 1800) {
  if (!el.toast) return;
  el.toast.textContent = msg;
  el.toast.hidden = false;
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => { el.toast.hidden = true; }, ms);
}

function syncHud() {
  if (el.betAmount) el.betAmount.textContent = state.bet.toFixed(2);
  if (el.currency) el.currency.textContent = state.currency;
  if (el.metaBet) el.metaBet.textContent = `${state.bet.toFixed(2)}${state.currency}`;
  if (el.balance) el.balance.textContent = `${state.balance.toFixed(2)}${state.currency}`;
  if (el.modeLabel) el.modeLabel.textContent = state.backendOnline ? 'Live Backend' : 'Demo (Offline Fallback)';
  if (el.verLabel) el.verLabel.textContent = ASSET_VERSION;

  const isPlaying = state.phase === 'playing';
  if (el.idleActions) el.idleActions.hidden = isPlaying;
  if (el.activeActions) el.activeActions.hidden = !isPlaying;
  if (el.prizePill) el.prizePill.hidden = !isPlaying;

  if (isPlaying && el.prizeVal) {
    const payout = state.bet * state.currentMult;
    el.prizeVal.textContent = `${payout.toFixed(2)} ${state.currency} (${state.currentMult}x)`;
  }
}

async function apiPost(path, body, keyPrefix) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Idempotency-Key': idempotencyKey(keyPrefix),
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function startRound() {
  if (state.phase !== 'idle' || state.inFlight) return;
  if (state.balance < state.bet) {
    showToast('Insufficient balance');
    return;
  }
  state.inFlight = true;
  sound.unlock();
  if (el.presetPop) el.presetPop.hidden = true;

  try {
    const data = await apiPost('/api/mine-island/start', { bet: state.bet }, 'mi_start');
    state.backendOnline = true;
    state.roundId = data.roundId || null;
    if (typeof data.balance === 'number') state.balance = data.balance;
    else state.balance -= state.bet;
  } catch {
    state.backendOnline = false;
    state.balance -= state.bet;
  }

  state.phase = 'playing';
  state.step = 0;
  state.currentMult = 1;
  state.brokenSteps = [];
  state.fallOffset = 0;
  state.splashAlpha = 0;
  state.inFlight = false;
  syncHud();
}

async function stepJump() {
  if (state.phase !== 'playing' || state.inFlight) return;
  state.inFlight = true;
  sound.playJump();
  state.jumpAnim = 1;

  const nextIdx = state.step;
  let survived = Math.random() > Math.min(0.48, 0.14 + nextIdx * 0.045);
  let serverBalance = null;

  if (state.backendOnline && state.roundId) {
    try {
      const data = await apiPost('/api/mine-island/jump', { roundId: state.roundId }, 'mi_jump');
      survived = Boolean(data.survived);
      if (typeof data.balance === 'number') serverBalance = data.balance;
    } catch {
      // Keep local fallback if transient network error occurs
    }
  }

  setTimeout(() => {
    state.inFlight = false;
    if (state.phase !== 'playing') return;
    if (survived) {
      state.step += 1;
      state.currentMult = MULTIPLIERS[Math.min(MULTIPLIERS.length - 1, state.step - 1)];
      sound.playLand(state.step);
      syncHud();

      if (state.step >= MULTIPLIERS.length) {
        collectPayout(1);
      } else if (state.autoplay) {
        setTimeout(stepJump, state.turbo ? 180 : 480);
      }
    } else {
      state.brokenSteps.push(nextIdx);
      state.phase = 'falling';
      state.fallOffset = 0;
      state.splashAlpha = 1;
      if (serverBalance !== null) state.balance = serverBalance;
      sound.playCrash();
      showToast('Stone collapsed!');
      syncHud();

      setTimeout(() => {
        state.phase = 'idle';
        state.step = 0;
        state.currentMult = 1;
        syncHud();
        if (state.autoplay) setTimeout(startRound, state.turbo ? 350 : 900);
      }, state.turbo ? 750 : 1350);
    }
  }, state.turbo ? 140 : 280);
}

async function collectPayout(ratio = 1) {
  if (state.phase !== 'playing' || state.step === 0 || state.inFlight) return;
  state.inFlight = true;
  const gross = state.bet * state.currentMult;
  let credited = gross * ratio;

  if (state.backendOnline && state.roundId) {
    try {
      const data = await apiPost(
        '/api/mine-island/collect',
        { roundId: state.roundId, ratio },
        ratio < 1 ? 'mi_half' : 'mi_collect'
      );
      if (typeof data.balance === 'number') state.balance = data.balance;
      if (typeof data.credited === 'number') credited = data.credited;
    } catch {
      state.balance += credited;
    }
  } else {
    state.balance += credited;
  }

  sound.playCollect(ratio < 1);
  showToast(`Collected ${credited.toFixed(2)} ${state.currency}!`);

  if (ratio < 1) {
    state.bet = Math.max(0.1, Number((state.bet * 0.5).toFixed(2)));
  } else {
    state.phase = 'idle';
    state.step = 0;
    state.currentMult = 1;
  }
  state.inFlight = false;
  syncHud();
}

function bindEvents() {
  document.getElementById('mi-bet-minus')?.addEventListener('click', () => {
    const idx = BET_STEPS.findIndex((v) => v >= state.bet);
    state.bet = BET_STEPS[Math.max(0, (idx === -1 ? BET_STEPS.length - 1 : idx) - 1)];
    syncHud();
  });

  document.getElementById('mi-bet-plus')?.addEventListener('click', () => {
    const idx = BET_STEPS.findIndex((v) => v > state.bet);
    state.bet = BET_STEPS[idx === -1 ? BET_STEPS.length - 1 : idx];
    syncHud();
  });

  document.getElementById('mi-bet-presets-btn')?.addEventListener('click', () => {
    if (el.presetPop) el.presetPop.hidden = !el.presetPop.hidden;
  });

  el.presetPop?.querySelectorAll('button[data-bet]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.bet = Number(btn.dataset.bet);
      el.presetPop.hidden = true;
      syncHud();
    });
  });

  document.getElementById('mi-play-btn')?.addEventListener('click', startRound);
  document.getElementById('mi-jump-btn')?.addEventListener('click', stepJump);
  document.getElementById('mi-collect-half-btn')?.addEventListener('click', () => collectPayout(0.5));
  document.getElementById('mi-collect-btn')?.addEventListener('click', () => collectPayout(1));

  el.autoBtn?.addEventListener('click', () => {
    state.autoplay = !state.autoplay;
    el.autoBtn.classList.toggle('is-active', state.autoplay);
    if (state.autoplay && state.phase === 'idle') startRound();
  });

  el.turboBtn?.addEventListener('click', () => {
    state.turbo = !state.turbo;
    el.turboBtn.classList.toggle('is-active', state.turbo);
  });

  el.soundBtn?.addEventListener('click', () => {
    state.muted = !state.muted;
    sound.setMuted(state.muted);
    el.soundBtn.textContent = state.muted ? '🔇' : '🔊';
  });

  document.getElementById('mi-menu-btn')?.addEventListener('click', () => setSheetOpen(true));
  document.getElementById('mi-sheet-close')?.addEventListener('click', () => setSheetOpen(false));
  el.sheet?.addEventListener('click', (e) => {
    if (e.target === el.sheet) setSheetOpen(false);
  });

  document.getElementById('mi-reset-demo-btn')?.addEventListener('click', () => {
    state.balance = 20000;
    state.phase = 'idle';
    state.step = 0;
    state.inFlight = false;
    setSheetOpen(false);
    syncHud();
  });
}

let lastMs = performance.now();
function loop(nowMs) {
  const dt = Math.min(0.05, (nowMs - lastMs) / 1000);
  lastMs = nowMs;

  if (state.jumpAnim > 0) {
    state.jumpAnim = Math.max(0, state.jumpAnim - dt / (state.turbo ? 0.14 : 0.28));
  }
  if (state.phase === 'falling') {
    state.fallOffset += dt * 190;
    state.splashAlpha = Math.max(0, state.splashAlpha - dt * 0.9);
  }

  renderer.draw(state, nowMs / 1000);
  requestAnimationFrame(loop);
}

setSheetOpen(false);
try { bindEvents(); } catch (err) { console.error('MI bindEvents:', err); }
try { syncHud(); } catch (err) { console.error('MI syncHud:', err); }
requestAnimationFrame(loop);
