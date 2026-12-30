(function () {
  const manifest = window.MINE_ISLAND_ASSETS;
  const audio = window.gameAudio;
  const canvas = document.getElementById("game-canvas");
  const renderer = new window.GameRenderer(canvas, manifest);

  const el = {
    betBar: document.getElementById("bet-bar"),
    betAmount: document.getElementById("bet-amount"),
    activeBetValue: document.getElementById("active-bet-value"),
    balanceValue: document.getElementById("balance-value"),
    btnMinus: document.getElementById("btn-bet-minus"),
    btnPlus: document.getElementById("btn-bet-plus"),
    btnPlay: document.getElementById("btn-play"),
    activeActions: document.getElementById("active-actions"),
    btnJump: document.getElementById("btn-jump"),
    btnCollect: document.getElementById("btn-collect"),
    collectAmount: document.getElementById("collect-amount"),
    btnCollectHalf: document.getElementById("btn-collect-half"),
    prizeLevel: document.getElementById("prize-level"),
    prizeValue: document.getElementById("prize-value"),
    btnMute: document.getElementById("btn-mute"),
    btnHistory: document.getElementById("btn-history"),
    btnCloseHistory: document.getElementById("btn-close-history"),
    historyModal: document.getElementById("history-modal"),
    historyList: document.getElementById("history-list"),
    toast: document.getElementById("toast-banner")
  };

  const state = {
    balance: manifest.startingBalance,
    betIndex: 0,
    activeBet: manifest.betSteps[0],
    playing: false,
    step: -1,
    crackedStep: -1,
    halfUsed: false,
    time: 0,
    animating: false,
    animStart: 0,
    animDuration: 320,
    animProgress: 0,
    animFrom: null,
    animTo: null,
    pendingStep: 0,
    history: []
  };

  function showToast(msg, type = "") {
    el.toast.textContent = msg;
    el.toast.className = `toast ${type}`;
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      el.toast.classList.add("hidden");
    }, 2000);
  }

  function updateUI() {
    const betVal = manifest.betSteps[state.betIndex];
    el.betAmount.textContent = betVal.toFixed(2);
    el.activeBetValue.textContent = (state.playing ? state.activeBet : betVal).toFixed(2);
    el.balanceValue.textContent = state.balance.toFixed(2);

    el.betBar.classList.toggle("hidden", state.playing);
    el.btnPlay.classList.toggle("hidden", state.playing);
    el.activeActions.classList.toggle("hidden", !state.playing);

    if (state.playing) {
      const canCollect = state.step >= 0 && !state.animating;
      const mult = state.step >= 0 ? manifest.multipliers[state.step] : 1;
      const prize = state.step >= 0 ? state.activeBet * mult : 0;

      el.prizeLevel.classList.toggle("hidden", state.step < 0);
      el.prizeValue.textContent = prize.toFixed(2);
      el.collectAmount.textContent = canCollect ? `${prize.toFixed(2)} DMO` : "0.00 DMO";

      el.btnCollect.disabled = !canCollect;
      el.btnCollectHalf.disabled = !canCollect || state.halfUsed;
      el.btnJump.disabled = state.animating || state.step >= manifest.multipliers.length - 1;
    } else {
      el.prizeLevel.classList.add("hidden");
    }
  }

  function addHistory(result, multiplier, payout) {
    state.history.unshift({
      result,
      multiplier,
      payout,
      time: new Date().toLocaleTimeString()
    });
    if (state.history.length > 20) state.history.pop();
    renderHistory();
  }

  function renderHistory() {
    if (!state.history.length) {
      el.historyList.innerHTML = `<li class="empty">No rounds played yet.</li>`;
      return;
    }
    el.historyList.innerHTML = state.history
      .map(
        (h) => `
      <li class="${h.result}">
        <span>${h.time} • ${h.multiplier}x</span>
        <strong>${h.result === "win" ? "+" : ""}${h.payout.toFixed(2)} DMO</strong>
      </li>`
      )
      .join("");
  }

  function startRound() {
    const bet = manifest.betSteps[state.betIndex];
    if (state.balance < bet) {
      showToast("Insufficient balance!", "loss");
      return;
    }
    state.balance -= bet;
    state.activeBet = bet;
    state.playing = true;
    state.step = -1;
    state.crackedStep = -1;
    state.halfUsed = false;
    if (typeof renderer.resetCamera === "function") {
      renderer.resetCamera();
    }
    updateUI();
    jumpNext();
  }

  function jumpNext() {
    if (!state.playing || state.animating) return;
    const nextStep = state.step + 1;
    if (nextStep >= manifest.multipliers.length) return;

    const fromPos =
      state.step < 0
        ? { x: renderer.width * 0.28, worldY: renderer.height * 0.82, scale: 1 }
        : renderer.getStonePosition(state.step);
    const toPos = renderer.getStonePosition(nextStep);

    state.animating = true;
    state.animStart = performance.now();
    state.animFrom = fromPos;
    state.animTo = { x: toPos.x, worldY: toPos.worldY - 16 * toPos.scale, scale: toPos.scale };
    state.pendingStep = nextStep;
    audio.playJump();
    updateUI();
  }

  function resolveStep(stepIndex) {
    const currentMult = manifest.multipliers[stepIndex];
    const prevMult = stepIndex === 0 ? 1 : manifest.multipliers[stepIndex - 1];
    const survivalChance = Math.min(0.92, (prevMult / currentMult) * 0.94);
    const survived = Math.random() < survivalChance;

    state.step = stepIndex;

    if (survived) {
      audio.playLand();
      if (stepIndex === manifest.multipliers.length - 1) {
        collect(false);
        return;
      }
      showToast(`Safe! ${currentMult}x`, "win");
    } else {
      state.crackedStep = stepIndex;
      state.playing = false;
      audio.playFail();
      addHistory("loss", currentMult, -state.activeBet);
      showToast(`Boom at ${currentMult}x!`, "loss");
    }
    updateUI();
  }

  function collect(halfOnly) {
    if (!state.playing || state.step < 0 || state.animating) return;
    const mult = manifest.multipliers[state.step];

    if (halfOnly) {
      if (state.halfUsed) return;
      const halfBet = state.activeBet * 0.5;
      const payout = halfBet * mult;
      state.balance += payout;
      state.activeBet -= halfBet;
      state.halfUsed = true;
      audio.playCashout();
      showToast(`50% Collected: +${payout.toFixed(2)}`, "win");
      updateUI();
      return;
    }

    const payout = state.activeBet * mult;
    state.balance += payout;
    state.playing = false;
    audio.playCashout();
    addHistory("win", mult, payout);
    showToast(`Won +${payout.toFixed(2)} DMO!`, "win");
    updateUI();
  }

  function loop(now) {
    state.time = now / 1000;
    if (state.animating) {
      state.animProgress = Math.min(1, (now - state.animStart) / state.animDuration);
      if (state.animProgress >= 1) {
        state.animating = false;
        resolveStep(state.pendingStep);
      }
    }
    renderer.drawScene(state);
    requestAnimationFrame(loop);
  }

  el.btnMinus.addEventListener("click", () => {
    state.betIndex = Math.max(0, state.betIndex - 1);
    updateUI();
  });
  el.btnPlus.addEventListener("click", () => {
    state.betIndex = Math.min(manifest.betSteps.length - 1, state.betIndex + 1);
    updateUI();
  });
  el.btnPlay.addEventListener("click", startRound);
  el.btnJump.addEventListener("click", jumpNext);
  el.btnCollect.addEventListener("click", () => collect(false));
  el.btnCollectHalf.addEventListener("click", () => collect(true));
  el.btnMute.addEventListener("click", () => {
    const muted = audio.toggleMute();
    el.btnMute.textContent = muted ? "🔇" : "🔊";
  });
  el.btnHistory.addEventListener("click", () => el.historyModal.classList.remove("hidden"));
  el.btnCloseHistory.addEventListener("click", () => el.historyModal.classList.add("hidden"));
  window.addEventListener("resize", () => renderer.resize());

  updateUI();
  requestAnimationFrame(loop);
})();
