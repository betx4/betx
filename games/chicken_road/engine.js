const DIFFICULTIES = {
  easy:     { lines: 24, risk: 0.045, base: 1.03, step: 0.06 },
  medium:   { lines: 22, risk: 0.12,  base: 1.11, step: 0.16 },
  hard:     { lines: 20, risk: 0.20,  base: 1.22, step: 0.30 },
  hardcore: { lines: 15, risk: 0.35,  base: 1.60, step: 0.72 }
};

let walletBalance = 0;
let diff = 'easy';
let spaceEnabled = true;
let inRound = false;
let stepIndex = 0;
let currentBet = 100;
let burnedAt = -1;
let multipliers = [];

function fmtINR(n) {
  return '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function updateWalletUI() {
  document.getElementById('balDisplay').textContent = fmtINR(walletBalance);
}

window.addEventListener('message', (e) => {
  if (e.data?.type === 'BETX_WALLET_SYNC') {
    walletBalance = Number(e.data.balance || 0);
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
    game: 'Chicken Road',
    delta,
    phase,
    bet,
    mult
  }, '*');
}

function buildMultipliers(mode) {
  const cfg = DIFFICULTIES[mode];
  const arr = [];
  let val = cfg.base;
  for (let i = 0; i < cfg.lines; i++) {
    arr.push(Number(val.toFixed(2)));
    val *= (1 + cfg.step);
  }
  return arr;
}

function renderRoad() {
  const track = document.getElementById('roadTrack');
  const cfg = DIFFICULTIES[diff];
  multipliers = buildMultipliers(diff);
  document.getElementById('diffLinesInfo').textContent = `${cfg.lines} lines`;

  let html = `<div class="lane start-lane" id="lane0">${stepIndex === 0 && burnedAt < 0 ? '<div class="chicken">🐔</div>' : ''}<div class="grate"></div></div>`;

  for (let i = 1; i <= cfg.lines; i++) {
    const cls = [];
    if (i < stepIndex) cls.push('cleared');
    if (i === stepIndex && burnedAt !== i) cls.push('active-lane');
    if (burnedAt === i) cls.push('burned');

    const chick = (i === stepIndex)
      ? `<div class="chicken ${burnedAt === i ? 'fried' : ''}">🐔</div>`
      : '';

    html += `
      <div class="lane ${cls.join(' ')}" id="lane${i}">
        <div class="disc">${multipliers[i - 1].toFixed(2)}x</div>
        ${chick}
        <div class="grate"><span class="flame">🔥</span></div>
      </div>
    `;
  }

  const maxMult = multipliers[multipliers.length - 1];
  html += `
    <div class="lane egg-lane" id="laneEnd">
      <div class="golden-egg">${maxMult.toFixed(0)}x</div>
      <div class="pedestal"></div>
    </div>
  `;

  track.innerHTML = html;
  const activeEl = document.getElementById(`lane${Math.max(0, stepIndex)}`);
  if (activeEl) {
    activeEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }
}

function showBanner(text, type) {
  const b = document.getElementById('stageBanner');
  b.textContent = text;
  b.className = `stage-banner show ${type}`;
}

function hideBanner() {
  document.getElementById('stageBanner').className = 'stage-banner';
}

function updateButtons() {
  const goBtn = document.getElementById('goBtn');
  const coBtn = document.getElementById('cashoutBtn');
  const coSub = document.getElementById('cashoutSub');

  if (!inRound) {
    goBtn.textContent = 'Play';
    coBtn.disabled = true;
    coSub.textContent = '₹0.00';
  } else {
    goBtn.textContent = 'GO';
    if (stepIndex > 0) {
      const win = currentBet * multipliers[stepIndex - 1];
      coBtn.disabled = false;
      coSub.textContent = fmtINR(win);
    } else {
      coBtn.disabled = true;
      coSub.textContent = fmtINR(currentBet);
    }
  }
}

function setStake(val) {
  if (inRound) return;
  document.getElementById('stakeInput').value = val;
}
function setMinStake() { setStake(10); }
function setMaxStake() { setStake(Math.max(10, Math.floor(walletBalance || 1000))); }

function setDifficulty(next) {
  if (inRound) return;
  diff = next;
  document.querySelectorAll('.diff-tab').forEach(b => b.classList.toggle('active', b.dataset.diff === next));
  stepIndex = 0;
  burnedAt = -1;
  hideBanner();
  renderRoad();
  updateButtons();
}

function handleGoOrPlay() {
  ChickenAudio.click();
  if (!inRound) {
    const stake = Math.max(1, Number(document.getElementById('stakeInput').value || 100));
    if (walletBalance < stake) {
      showBanner('Insufficient balance', 'lose');
      return;
    }
    currentBet = stake;
    inRound = true;
    stepIndex = 0;
    burnedAt = -1;
    hideBanner();
    notifyWallet(-currentBet, 'bet', currentBet, 0);
    renderRoad();
    updateButtons();
    return;
  }

  const cfg = DIFFICULTIES[diff];
  stepIndex++;
  const hitFlame = Math.random() < cfg.risk;

  if (hitFlame) {
    burnedAt = stepIndex;
    inRound = false;
    ChickenAudio.burn();
    showBanner(`FRIED! Lost ${fmtINR(currentBet)}`, 'lose');
    notifyWallet(0, 'burned', currentBet, 0);
    renderRoad();
    if (window.ChickenRender) ChickenRender.burned(stepIndex);
    updateButtons();
    return;
  }

  ChickenAudio.step();
  renderRoad();
  if (window.ChickenRender) ChickenRender.stepSafe(stepIndex, multipliers[stepIndex - 1]);

  if (stepIndex >= cfg.lines) {
    cashOut();
  } else {
    updateButtons();
  }
}

function cashOut() {
  if (!inRound || stepIndex <= 0) return;
  const mult = multipliers[stepIndex - 1];
  const payout = Number((currentBet * mult).toFixed(2));
  inRound = false;
  ChickenAudio.cashout();
  showBanner(`WON ${fmtINR(payout)} (${mult.toFixed(2)}x)`, 'win');
  if (window.ChickenRender) ChickenRender.cashout(stepIndex, fmtINR(payout));
  notifyWallet(payout, 'cash_out', currentBet, mult);
  updateButtons();
}

/* Menu & Modals */
function toggleMenu() { document.getElementById('crMenu').classList.toggle('open'); }
document.addEventListener('click', (e) => {
  if (!e.target.closest('#crMenu') && !e.target.closest('#menuBtn')) {
    document.getElementById('crMenu')?.classList.remove('open');
  }
});
function toggleSetting(kind) {
  if (kind === 'sound') {
    document.getElementById('tglSound').classList.toggle('on', ChickenAudio.toggle());
  } else if (kind === 'space') {
    spaceEnabled = !spaceEnabled;
    document.getElementById('tglSpace').classList.toggle('on', spaceEnabled);
  }
}
function openHowToPlay() {
  document.getElementById('crMenu').classList.remove('open');
  document.getElementById('howModal').classList.add('open');
}
function closeHowToPlay() { document.getElementById('howModal').classList.remove('open'); }
function goHome() {
  if (window.parent && typeof window.parent.closeGameModal === 'function') {
    window.parent.closeGameModal();
  }
}

document.addEventListener('keydown', (e) => {
  if (spaceEnabled && e.code === 'Space' && !document.getElementById('howModal').classList.contains('open')) {
    e.preventDefault();
    handleGoOrPlay();
  }
});

if (window.ChickenRender) ChickenRender.init();
renderRoad();
updateButtons();
updateWalletUI();
