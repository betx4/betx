/* BetX Mine Island — Game Engine & API Controller */
(() => {
  const API_BASE = "https://betx-1aoe.onrender.com/api/mine-island";
  const MULTIPLIERS = [1.1, 1.2, 1.5, 2, 3, 5, 10, 20, 50, 100];
  const BET_STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100];

  const el = {
    canvas: document.getElementById("gameCanvas"),
    clock: document.getElementById("liveClock"),
    onlineCount: document.getElementById("onlineCount"),
    idleControls: document.getElementById("idleControls"),
    activeControls: document.getElementById("activeControls"),
    betValue: document.getElementById("betValue"),
    betMinus: document.getElementById("betMinus"),
    betPlus: document.getElementById("betPlus"),
    presetToggle: document.getElementById("presetToggle"),
    presetsPopup: document.getElementById("presetsPopup"),
    autoBtn: document.getElementById("autoBtn"),
    turboBtn: document.getElementById("turboBtn"),
    playBtn: document.getElementById("playBtn"),
    jumpBtn: document.getElementById("jumpBtn"),
    collectBtn: document.getElementById("collectBtn"),
    collectHalfBtn: document.getElementById("collectHalfBtn"),
    collectValue: document.getElementById("collectValue"),
    collectHalfValue: document.getElementById("collectHalfValue"),
    halfBadge: document.getElementById("halfBadge"),
    balanceDisplay: document.getElementById("balanceDisplay"),
    activeBetDisplay: document.getElementById("activeBetDisplay"),
    toastBanner: document.getElementById("toastBanner"),
    menuBtn: document.getElementById("menuBtn"),
    soundBtn: document.getElementById("soundBtn"),
    rulesModal: document.getElementById("rulesModal"),
    closeRules: document.getElementById("closeRules"),
    modeStatus: document.getElementById("modeStatus"),
  };

  let state = {
    mode: "demo", // "live" when Render backend responds, else "demo"
    phase: "IDLE", // IDLE | ACTIVE | LOCKED
    balance: 20000.0,
    betIndex: 0,
    betAmount: 0.1,
    activeBet: 0.1,
    step: 0,
    halfCollected: false,
    autoPlay: false,
    turbo: false,
    roundId: null,
  };

  function showToast(msg, type = "win", ms = 1400) {
    el.toastBanner.textContent = msg;
    el.toastBanner.className = `toast ${type}`;
    el.toastBanner.classList.remove("hidden");
    setTimeout(() => el.toastBanner.classList.add("hidden"), ms);
  }

  function updateUI() {
    el.betValue.textContent = state.betAmount.toFixed(2);
    el.balanceDisplay.textContent = `${state.balance.toFixed(2)} DMO`;
    el.activeBetDisplay.textContent = `${(state.phase === "ACTIVE" ? state.activeBet : state.betAmount).toFixed(2)} DMO`;
    el.halfBadge.classList.toggle("hidden", !state.halfCollected);

    if (state.phase === "ACTIVE") {
      el.idleControls.classList.add("hidden");
      el.activeControls.classList.remove("hidden");
      const mult = state.step > 0 ? MULTIPLIERS[state.step - 1] : 1;
      const winAmt = state.activeBet * mult;
      el.collectValue.textContent = winAmt.toFixed(2);
      el.collectHalfValue.textContent = (winAmt / 2).toFixed(2);
      el.collectBtn.disabled = state.step === 0;
      el.collectHalfBtn.disabled = state.step === 0 || state.halfCollected;
    } else {
      el.idleControls.classList.remove("hidden");
      el.activeControls.classList.add("hidden");
    }

    el.modeStatus.textContent = state.mode === "live"
      ? "Live Backend (betx-1aoe.onrender.com)"
      : "Offline Demo Mode (GitHub Pages Fallback)";
  }

  async function apiPost(path, body) {
    try {
      const res = await fetch(`${API_BASE}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      state.mode = "live";
      return data;
    } catch {
      state.mode = "demo";
      return null;
    }
  }

  async function startRound() {
    if (state.phase !== "IDLE") return;
    if (state.balance < state.betAmount) {
      showToast("Insufficient Balance", "loss");
      return;
    }

    window.MineIslandAudio.click();
    window.MineIslandRenderer.resetToBeach();

    const uid = localStorage.getItem("betx_uid") || "demo_user";
    const remote = await apiPost("/bet", { uid, amount: state.betAmount });

    if (remote && remote.ok) {
      state.balance = remote.balance;
      state.roundId = remote.roundId;
    } else {
      state.balance -= state.betAmount;
      state.roundId = "demo_" + Date.now();
    }

    state.activeBet = state.betAmount;
    state.step = 0;
    state.halfCollected = false;
    state.phase = "ACTIVE";
    updateUI();
  }

  async function doJump() {
    if (state.phase !== "ACTIVE") return;
    state.phase = "LOCKED";
    window.MineIslandAudio.jump();

    const nextStep = state.step + 1;
    const uid = localStorage.getItem("betx_uid") || "demo_user";
    const remote = await apiPost("/jump", { uid, roundId: state.roundId, step: nextStep });

    let isSafe;
    if (remote && remote.ok) {
      isSafe = remote.safe;
    } else {
      // Demo RTP ~94% curve
      const prevMult = state.step === 0 ? 1 : MULTIPLIERS[state.step - 1];
      const nextMult = MULTIPLIERS[nextStep - 1];
      const winProb = Math.min(0.92, (prevMult / nextMult) * 0.96);
      isSafe = Math.random() < winProb;
    }

    window.MineIslandRenderer.hopTo(nextStep, isSafe, state.turbo);

    setTimeout(() => {
      if (isSafe) {
        window.MineIslandAudio.land();
        state.step = nextStep;
        if (state.step >= MULTIPLIERS.length) {
          doCollect(false);
          return;
        }
        state.phase = "ACTIVE";
        updateUI();
      } else {
        window.MineIslandAudio.splash();
        showToast("SPLASH! LOST", "loss", 1300);
        state.phase = "IDLE";
        state.activeBet = state.betAmount;
        state.halfCollected = false;
        updateUI();
        setTimeout(() => {
          window.MineIslandRenderer.resetToBeach();
          if (state.autoPlay) startRound();
        }, 1200);
      }
    }, state.turbo ? 160 : 420);
  }

  async function doCollect(isHalf) {
    if (state.phase !== "ACTIVE" || state.step === 0) return;
    const mult = MULTIPLIERS[state.step - 1];
    const totalWin = state.activeBet * mult;
    const payout = isHalf ? totalWin / 2 : totalWin;

    window.MineIslandAudio.collect();
    const uid = localStorage.getItem("betx_uid") || "demo_user";
    const remote = await apiPost("/collect", { uid, roundId: state.roundId, half: isHalf });

    if (remote && remote.ok) {
      state.balance = remote.balance;
    } else {
      state.balance += payout;
    }

    if (isHalf) {
      state.activeBet = state.activeBet / 2;
      state.halfCollected = true;
      showToast(`50% +${payout.toFixed(2)}`, "win", 1100);
      updateUI();
    } else {
      showToast(`WIN +${payout.toFixed(2)} (${mult}x)`, "win", 1400);
      state.phase = "IDLE";
      state.halfCollected = false;
      updateUI();
      setTimeout(() => {
        window.MineIslandRenderer.resetToBeach();
        if (state.autoPlay) startRound();
      }, 1100);
    }
  }

  // Wire events
  el.betMinus.onclick = () => {
    window.MineIslandAudio.click();
    state.betIndex = Math.max(0, state.betIndex - 1);
    state.betAmount = BET_STEPS[state.betIndex];
    updateUI();
  };
  el.betPlus.onclick = () => {
    window.MineIslandAudio.click();
    state.betIndex = Math.min(BET_STEPS.length - 1, state.betIndex + 1);
    state.betAmount = BET_STEPS[state.betIndex];
    updateUI();
  };
  el.presetToggle.onclick = () => el.presetsPopup.classList.toggle("hidden");
  el.presetsPopup.querySelectorAll("button").forEach((btn) => {
    btn.onclick = () => {
      state.betAmount = parseFloat(btn.dataset.bet);
      el.presetsPopup.classList.add("hidden");
      updateUI();
    };
  });
  el.autoBtn.onclick = () => {
    state.autoPlay = !state.autoPlay;
    el.autoBtn.classList.toggle("active", state.autoPlay);
  };
  el.turboBtn.onclick = () => {
    state.turbo = !state.turbo;
    el.turboBtn.classList.toggle("active", state.turbo);
  };
  el.playBtn.onclick = startRound;
  el.jumpBtn.onclick = doJump;
  el.collectBtn.onclick = () => doCollect(false);
  el.collectHalfBtn.onclick = () => doCollect(true);
  el.menuBtn.onclick = () => el.rulesModal.classList.remove("hidden");
  el.closeRules.onclick = () => el.rulesModal.classList.add("hidden");
  el.soundBtn.onclick = () => {
    const muted = window.MineIslandAudio.toggleMute();
    el.soundBtn.textContent = muted ? "🔇" : "🔊";
  };

  // Clock
  setInterval(() => {
    const d = new Date();
    el.clock.textContent = d.toTimeString().slice(0, 8);
  }, 1000);

  // Init
  window.MineIslandRenderer.init(el.canvas);
  updateUI();
})();
