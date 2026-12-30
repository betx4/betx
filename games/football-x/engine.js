(function () {
  const BET_STEPS = [0.1, 0.2, 0.5, 1.0, 2.0, 5.0, 10.0, 25.0, 50.0, 100.0];
  const API_BASE = window.FOOTBALL_X_API || "https://betx-1aoe.onrender.com/api/football-x";
  const USE_BACKEND = true;
  const MAX_MULT = 100;

  const canvas = document.getElementById("game-canvas");
  const renderer = new window.FootballXRenderer(canvas);
  const audio = window.gameAudio;

  const el = {
    modePill: document.getElementById("mode-pill"),
    betAmount: document.getElementById("bet-amount"),
    activeBetValue: document.getElementById("active-bet-value"),
    balanceValue: document.getElementById("balance-value"),
    btnMinus: document.getElementById("btn-bet-minus"),
    btnPlus: document.getElementById("btn-bet-plus"),
    btnPrev: document.getElementById("btn-prev-player"),
    btnNext: document.getElementById("btn-next-player"),
    btnHold: document.getElementById("btn-hold"),
    holdLabel: document.getElementById("hold-label"),
    btnAuto: document.getElementById("btn-auto"),
    btnHistory: document.getElementById("btn-history"),
    btnCloseHistory: document.getElementById("btn-close-history"),
    historyModal: document.getElementById("history-modal"),
    historyList: document.getElementById("history-list"),
    helpModal: document.getElementById("help-modal"),
    btnHelp: document.getElementById("btn-help"),
    btnCloseHelp: document.getElementById("btn-close-help"),
    btnExit: document.getElementById("btn-exit"),
    fxLogo: document.querySelector(".fx-logo"),
    liveWinBox: document.getElementById("live-win-box"),
    liveWinAmount: document.getElementById("live-win-amount"),
    winOverlay: document.getElementById("win-overlay"),
    winCardMult: document.getElementById("win-card-mult"),
    multBadge: document.getElementById("live-mult-badge"),
    meterFill: document.getElementById("meter-fill"),
    meterBall: document.getElementById("meter-ball"),
    meterPill: document.getElementById("meter-pill"),
    toast: document.getElementById("toast-banner"),
    btnMenu: document.getElementById("btn-menu"),
    sideDrawer: document.getElementById("side-drawer"),
    btnCloseDrawer: document.getElementById("btn-close-drawer"),
    btnMute: document.getElementById("btn-mute"),
    btnDrawerMute: document.getElementById("btn-drawer-mute"),
    btnFullscreen: document.getElementById("btn-fullscreen")
  };

  const state = {
    balance: 20000,
    betIndex: 3,
    activeBet: 1.0,
    playerIndex: 0,
    roundId: null,
    demoMode: false,
    holding: false,
    settling: false,
    roundActive: false,
    crashed: false,
    won: false,
    crashAt: 2.0,
    mult: 1.0,
    startTime: 0,
    kickPhase: 0,
    lastKickBeat: -1,
    time: 0,
    autoPlay: false,
    history: []
  };

  async function apiPost(path, body = {}) {
    if (!USE_BACKEND) throw new Error("DEMO_MODE");
    const res = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    if (!res.ok) throw new Error(`HTTP_${res.status}`);
    return res.json();
  }

  function showToast(msg, type = "") {
    el.toast.textContent = msg;
    el.toast.className = `toast ${type}`;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.toast.classList.add("hidden"), 2000);
  }

  function showWinOverlay(payout) {
    el.winCardMult.textContent = payout.toFixed(2);
    el.winOverlay.classList.remove("hidden");
    clearTimeout(showWinOverlay._t);
    showWinOverlay._t = setTimeout(() => el.winOverlay.classList.add("hidden"), 1300);
  }

  function generateDemoCrash() {
    const r = Math.random();
    if (r < 0.04) return 1.0;
    return Math.min(MAX_MULT, Math.max(1.01, +(0.96 / (1 - r)).toFixed(2)));
  }

  function updateUI() {
    const bet = BET_STEPS[state.betIndex];
    el.betAmount.textContent = bet.toFixed(2);
    el.activeBetValue.textContent = `${(state.holding ? state.activeBet : bet).toFixed(2)} DMO`;
    el.balanceValue.textContent = `${state.balance.toFixed(2)} DMO`;

    el.modePill.textContent = state.demoMode ? "DEMO" : "LIVE";
    el.modePill.classList.toggle("demo", state.demoMode);

    el.btnHold.classList.toggle("holding", state.holding);
    el.holdLabel.textContent = state.holding ? `${state.mult.toFixed(2)}x` : "HOLD";

    const showMultiplier = state.holding || state.crashed;
    el.fxLogo.classList.toggle("hidden", showMultiplier);
    el.multBadge.classList.toggle("hidden", !showMultiplier);
    el.multBadge.classList.toggle("crash", state.crashed);
    el.multBadge.textContent = `${state.mult.toFixed(2)}x`;

    const liveWin = state.activeBet * state.mult;
    el.liveWinBox.classList.toggle("hidden", !state.holding);
    el.liveWinAmount.textContent = `${liveWin.toFixed(2)} DMO`;

    const pct = Math.min(100, (Math.log(Math.max(1, state.mult)) / Math.log(MAX_MULT)) * 100);
    el.meterFill.style.height = `${pct}%`;
    el.meterBall.style.bottom = `${pct}%`;
    el.meterPill.style.bottom = `${pct}%`;
    el.meterPill.textContent = `${state.mult.toFixed(2)}x`;
    el.meterPill.classList.toggle("hidden", !state.holding);
  }

  function addHistory(result, mult, payout) {
    state.history.unshift({
      result,
      mult,
      payout,
      time: new Date().toLocaleTimeString()
    });
    if (state.history.length > 20) state.history.pop();
    el.historyList.innerHTML = state.history
      .map(
        (h) => `
      <li class="${h.result}">
        <span>${h.time} • ${h.mult.toFixed(2)}x</span>
        <strong>${h.result === "win" ? "+" : ""}${h.payout.toFixed(2)} DMO</strong>
      </li>`
      )
      .join("");
  }

  async function startHold(e) {
    if (e) e.preventDefault();
    if (state.holding || state.settling || state.roundActive) return;

    const bet = BET_STEPS[state.betIndex];
    if (state.balance < bet) {
      showToast("Insufficient balance!", "loss");
      return;
    }

    state.roundActive = true;
    state.crashed = false;
    state.won = false;
    state.activeBet = bet;
    state.mult = 1.0;
    state.startTime = performance.now();
    state.kickPhase = 0;
    state.lastKickBeat = -1;
    state.holding = true;
    updateUI();

    try {
      const data = await apiPost("/bet", { amount: bet, playerIndex: state.playerIndex });
      state.roundId = data.roundId || null;
      state.balance = typeof data.balance === "number" ? data.balance : state.balance - bet;
      state.crashAt = typeof data.crashAt === "number" ? data.crashAt : generateDemoCrash();
      state.demoMode = false;
    } catch {
      state.roundId = `demo-${Date.now()}`;
      state.balance -= bet;
      state.crashAt = generateDemoCrash();
      state.demoMode = true;
    }
    updateUI();
  }

  async function releaseHold(e) {
    if (e) e.preventDefault();
    if (!state.holding || state.settling) return;

    state.settling = true;
    state.holding = false;

    const activeRoundId = state.roundId;
    const cashMult = Math.max(1.0, state.mult);
    state.roundId = null;

    let payout = +(state.activeBet * cashMult).toFixed(2);

    if (!state.demoMode && activeRoundId) {
      try {
        const data = await apiPost("/cashout", { roundId: activeRoundId, multiplier: cashMult });
        if (typeof data.payout === "number") payout = data.payout;
        state.balance = typeof data.balance === "number" ? data.balance : state.balance + payout;
      } catch {
        state.balance += payout;
      }
    } else {
      state.balance += payout;
    }

    state.won = true;
    state.roundActive = false;
    audio.playCashout();
    addHistory("win", cashMult, payout);
    showWinOverlay(payout);
    showToast(`Cashed out ${cashMult.toFixed(2)}x • +${payout.toFixed(2)} DMO`, "win");
    updateUI();
    state.settling = false;
  }

  function triggerCrash() {
    state.holding = false;
    state.roundActive = false;
    state.roundId = null;
    state.crashed = true;
    audio.playDrop();
    addHistory("loss", state.crashAt, -state.activeBet);
    showToast(`Dropped at ${state.crashAt.toFixed(2)}x!`, "loss");
    updateUI();
  }

  function loop(now) {
    state.time = now / 1000;
    if (state.holding) {
      const elapsed = (now - state.startTime) / 1000;
      state.mult = Math.min(MAX_MULT, +(Math.exp(elapsed * 0.24)).toFixed(2));
      state.kickPhase = elapsed * 7.2;

      const beat = Math.floor(elapsed * 2.3);
      if (beat > state.lastKickBeat) {
        state.lastKickBeat = beat;
        audio.playKick(state.mult);
      }

      if (state.mult >= state.crashAt) {
        state.mult = state.crashAt;
        triggerCrash();
      } else {
        updateUI();
      }
    }
    renderer.drawScene(state);
    requestAnimationFrame(loop);
  }

  el.btnHold.addEventListener("pointerdown", startHold);
  window.addEventListener("pointerup", releaseHold);
  window.addEventListener("pointercancel", releaseHold);
  window.addEventListener("keydown", (e) => {
    if (e.code === "Space" && !e.repeat) startHold(e);
  });
  window.addEventListener("keyup", (e) => {
    if (e.code === "Space") releaseHold(e);
  });

  el.btnMinus.addEventListener("click", () => {
    if (state.holding || state.roundActive) return;
    state.betIndex = Math.max(0, state.betIndex - 1);
    updateUI();
  });
  el.btnPlus.addEventListener("click", () => {
    if (state.holding || state.roundActive) return;
    state.betIndex = Math.min(BET_STEPS.length - 1, state.betIndex + 1);
    updateUI();
  });
  el.btnPrev.addEventListener("click", () => {
    if (state.holding || state.roundActive) return;
    state.playerIndex = (state.playerIndex + renderer.players.length - 1) % renderer.players.length;
  });
  el.btnNext.addEventListener("click", () => {
    if (state.holding || state.roundActive) return;
    state.playerIndex = (state.playerIndex + 1) % renderer.players.length;
  });

  el.btnAuto.addEventListener("click", () => {
    state.autoPlay = !state.autoPlay;
    el.btnAuto.classList.toggle("active", state.autoPlay);
    showToast(state.autoPlay ? "Auto Play ON (2.00x)" : "Auto Play OFF");
  });

  el.btnMenu.addEventListener("click", () => el.sideDrawer.classList.toggle("hidden"));
  el.btnCloseDrawer.addEventListener("click", () => el.sideDrawer.classList.add("hidden"));
  el.btnHelp.addEventListener("click", () => {
    el.sideDrawer.classList.add("hidden");
    el.helpModal.classList.remove("hidden");
  });
  el.btnCloseHelp.addEventListener("click", () => el.helpModal.classList.add("hidden"));
  el.btnExit.addEventListener("click", () => {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: "BETX_CLOSE_GAME" }, "*");
    } else {
      window.history.back();
    }
  });

  const toggleMute = () => {
    const m = audio.toggleMute();
    el.btnMute.textContent = m ? "🔇" : "🔊";
    el.btnDrawerMute.textContent = m ? "🔇" : "🔊";
  };
  el.btnMute.addEventListener("click", toggleMute);
  el.btnDrawerMute.addEventListener("click", toggleMute);
  el.btnFullscreen.addEventListener("click", () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  });
  el.btnHistory.addEventListener("click", () => el.historyModal.classList.remove("hidden"));
  el.btnCloseHistory.addEventListener("click", () => el.historyModal.classList.add("hidden"));
  window.addEventListener("resize", () => renderer.resize());

  updateUI();
  requestAnimationFrame(loop);
})();
