(() => {
  const STORAGE_KEY = 'betx_cricketx_state_v1';
  const canvas = document.getElementById('cxCanvas');
  const balanceEl = document.getElementById('cxBalance');
  const historyEl = document.getElementById('cxHistory');
  const multEl = document.getElementById('cxMult');
  const statusEl = document.getElementById('cxStatus');
  const dockGrid = document.getElementById('cxDockGrid');

  function makeSlot(id, defaultStake, defaultTarget) {
    return {
      id,
      mode: 'manual',
      stake: defaultStake,
      autoTarget: defaultTarget,
      autoCollect: true,
      queued: false,
      activeBet: 0,
      cashedOut: false,
      payout: 0
    };
  }

  const state = {
    balance: 0,
    phase: 'IDLE', // IDLE | IN_PLAY | BUSTED
    mult: 1.0,
    crashAt: 1.0,
    cashoutPoint: null,
    history: [1.42, 2.85, 1.15, 4.10, 1.64],
    slots: [
      makeSlot('A', 100, 1.8),
      makeSlot('B', 100, 3.0)
    ]
  };

  let rafId = null;
  let startTime = 0;
  let resetTimer = null;

  function loadSaved() {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (Array.isArray(saved.history) && saved.history.length) {
        state.history = saved.history.slice(0, 15);
      }
      if (Array.isArray(saved.slots) && saved.slots.length === 2) {
        saved.slots.forEach((s, idx) => {
          state.slots[idx].mode = s.mode === 'auto' ? 'auto' : 'manual';
          state.slots[idx].stake = Math.max(10, Number(s.stake) || 100);
          state.slots[idx].autoTarget = Math.max(1.1, Number(s.autoTarget) || 2.0);
          state.slots[idx].autoCollect = Boolean(s.autoCollect);
        });
      }
    } catch (_) {}
  }

  function savePrefs() {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
        history: state.history.slice(0, 15),
        slots: state.slots.map((s) => ({
          mode: s.mode,
          stake: s.stake,
          autoTarget: s.autoTarget,
          autoCollect: s.autoCollect
        }))
      }));
    } catch (_) {}
  }

  function fmtINR(n) {
    return '₹' + Number(n || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function sendDelta(delta, phase, slotId, bet, mult) {
    window.parent?.postMessage({
      type: 'BETX_WALLET_DELTA',
      game: 'BetX CricketX',
      slot: slotId,
      delta,
      bet,
      mult,
      phase,
      eventId: `cx_${slotId}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
    }, '*');
  }

  function sampleCrashPoint() {
    const r = Math.random();
    if (r < 0.03) return 1.0;
    return Math.min(25, Number((0.97 / (1 - r * 0.96)).toFixed(2)));
  }

  function drawCurve() {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(rect.width * dpr));
    const h = Math.max(1, Math.floor(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    const originX = w * 0.08;
    const originY = h * 0.86;
    const spanX = w * 0.82;
    const spanY = h * 0.68;

    // Subtle baseline grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 1 * dpr;
    for (let i = 1; i <= 4; i++) {
      const gy = originY - (spanY / 4) * i;
      ctx.beginPath();
      ctx.moveTo(originX, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    const progress = Math.min(1, Math.max(0, (state.mult - 1) / 5.5));
    const steps = 40;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * progress;
      pts.push({
        x: originX + t * spanX,
        y: originY - Math.pow(t, 0.72) * spanY
      });
    }

    const anyWin = state.slots.some((s) => s.cashedOut);
    const stroke = state.phase === 'BUSTED' ? '#ef4444' : (anyWin ? '#eab308' : '#22c55e');
    const fill = state.phase === 'BUSTED'
      ? 'rgba(239, 68, 68, 0.18)'
      : (anyWin ? 'rgba(234, 179, 8, 0.14)' : 'rgba(34, 197, 94, 0.18)');

    if (pts.length > 1) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, originY);
      for (const p of pts) ctx.lineTo(p.x, p.y);
      ctx.lineTo(pts[pts.length - 1].x, originY);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 4 * dpr;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    const tip = pts[pts.length - 1] || { x: originX, y: originY };
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, 9 * dpr, 0, Math.PI * 2);
    ctx.fillStyle = state.phase === 'BUSTED' ? '#ef4444' : '#dc2626';
    ctx.fill();
    ctx.lineWidth = 2.5 * dpr;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    if (state.cashoutPoint) {
      const tCash = Math.min(1, Math.max(0, (state.cashoutPoint.mult - 1) / 5.5));
      const cx = originX + tCash * spanX;
      const cy = originY - Math.pow(tCash, 0.72) * spanY;
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.roundRect(cx - 26 * dpr, cy - 26 * dpr, 52 * dpr, 18 * dpr, 6 * dpr);
      ctx.fill();
      ctx.fillStyle = '#140f02';
      ctx.font = `900 ${10 * dpr}px system-ui,sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${state.cashoutPoint.mult.toFixed(2)}x`, cx, cy - 17 * dpr);
    }
  }

  function renderHistory() {
    historyEl.innerHTML = state.history
      .slice(0, 12)
      .map((m) => `<span class="cx-pill ${m >= 2 ? 'hi' : ''}">${Number(m).toFixed(2)}x</span>`)
      .join('');
  }

  function buildDock() {
    dockGrid.innerHTML = state.slots.map((slot, idx) => `
      <div class="cx-card" data-slot="${idx}">
        <div class="cx-card-top">
          <div class="cx-tabs">
            <button type="button" class="${slot.mode === 'manual' ? 'active' : ''}" data-mode="manual">Manual</button>
            <button type="button" class="${slot.mode === 'auto' ? 'active' : ''}" data-mode="auto">Auto</button>
          </div>
          <label class="cx-auto-collect">
            <input type="checkbox" class="js-auto-collect" ${slot.autoCollect ? 'checked' : ''} />
            <span>Auto</span>
            <input type="number" class="js-target" min="1.1" max="50" step="0.1" value="${slot.autoTarget}" />
          </label>
        </div>
        <div class="cx-bet-row">
          <div class="cx-stake-col">
            <div class="cx-stake-box">
              <button type="button" data-op="half">½</button>
              <input type="number" class="js-stake" min="10" step="10" value="${slot.stake}" inputmode="numeric" />
              <button type="button" data-op="dbl">2×</button>
            </div>
            <div class="cx-chips">
              <button type="button" data-amt="100">100</button>
              <button type="button" data-amt="200">200</button>
              <button type="button" data-amt="500">500</button>
              <button type="button" data-amt="1000">1000</button>
            </div>
          </div>
          <button type="button" class="cx-cta bet js-cta">BET ${slot.id}</button>
        </div>
      </div>
    `).join('');

    dockGrid.querySelectorAll('.cx-card').forEach((card) => {
      const idx = Number(card.dataset.slot);
      const slot = state.slots[idx];
      const stakeInput = card.querySelector('.js-stake');
      const targetInput = card.querySelector('.js-target');
      const autoCb = card.querySelector('.js-auto-collect');
      const cta = card.querySelector('.js-cta');

      card.querySelectorAll('.cx-tabs button').forEach((btn) => {
        btn.onclick = () => {
          slot.mode = btn.dataset.mode;
          if (slot.mode === 'auto' && state.phase === 'IDLE' && !slot.queued && slot.activeBet === 0) {
            queueSlot(slot);
          }
          savePrefs();
          renderUI();
        };
      });

      stakeInput.onchange = () => {
        slot.stake = Math.max(10, Number(stakeInput.value) || 100);
        stakeInput.value = String(slot.stake);
        savePrefs();
      };

      targetInput.onchange = () => {
        slot.autoTarget = Math.min(50, Math.max(1.1, Number(targetInput.value) || 2.0));
        targetInput.value = String(slot.autoTarget);
        savePrefs();
      };

      autoCb.onchange = () => {
        slot.autoCollect = autoCb.checked;
        savePrefs();
      };

      card.querySelector('[data-op="half"]').onclick = () => {
        slot.stake = Math.max(10, Math.floor(slot.stake / 2));
        stakeInput.value = String(slot.stake);
        savePrefs();
      };

      card.querySelector('[data-op="dbl"]').onclick = () => {
        slot.stake = Math.max(10, slot.stake * 2);
        stakeInput.value = String(slot.stake);
        savePrefs();
      };

      card.querySelectorAll('.cx-chips button').forEach((chip) => {
        chip.onclick = () => {
          slot.stake = Number(chip.dataset.amt) || 100;
          stakeInput.value = String(slot.stake);
          savePrefs();
        };
      });

      cta.onclick = () => onSlotAction(slot);
    });
  }

  function queueSlot(slot) {
    if (slot.queued || slot.activeBet > 0) return;
    if (slot.stake > state.balance) {
      statusEl.textContent = `Insufficient balance for Bet ${slot.id}`;
      return;
    }
    slot.queued = true;
    state.balance = Number((state.balance - slot.stake).toFixed(2));
    sendDelta(-slot.stake, 'bet', slot.id, slot.stake, 1.0);
    if (state.phase === 'IDLE') {
      launchRound();
    } else {
      renderUI();
    }
  }

  function cancelSlot(slot) {
    if (!slot.queued || state.phase === 'IN_PLAY') return;
    slot.queued = false;
    state.balance = Number((state.balance + slot.stake).toFixed(2));
    sendDelta(slot.stake, 'refund', slot.id, slot.stake, 1.0);
    renderUI();
  }

  function cashOutSlot(slot) {
    if (state.phase !== 'IN_PLAY' || slot.activeBet <= 0 || slot.cashedOut) return;
    slot.cashedOut = true;
    slot.payout = Number((slot.activeBet * state.mult).toFixed(2));
    state.balance = Number((state.balance + slot.payout).toFixed(2));
    state.cashoutPoint = { mult: state.mult };
    sendDelta(slot.payout, 'cash_out', slot.id, slot.activeBet, state.mult);
    statusEl.textContent = `Bet ${slot.id} cashed out ${fmtINR(slot.payout)} @ ${state.mult.toFixed(2)}x`;
    renderUI();
  }

  function onSlotAction(slot) {
    if (state.phase === 'IN_PLAY' && slot.activeBet > 0 && !slot.cashedOut) {
      cashOutSlot(slot);
      return;
    }
    if (slot.queued && state.phase !== 'IN_PLAY') {
      cancelSlot(slot);
      return;
    }
    if (!slot.queued && slot.activeBet === 0) {
      queueSlot(slot);
    }
  }

  function launchRound() {
    if (!state.slots.some((s) => s.queued) || state.phase === 'IN_PLAY') return;
    clearTimeout(resetTimer);
    cancelAnimationFrame(rafId);

    state.slots.forEach((s) => {
      s.activeBet = s.queued ? s.stake : 0;
      s.queued = false;
      s.cashedOut = false;
      s.payout = 0;
    });

    state.phase = 'IN_PLAY';
    state.mult = 1.0;
    state.crashAt = sampleCrashPoint();
    state.cashoutPoint = null;
    startTime = performance.now();
    renderUI();
    rafId = requestAnimationFrame(tick);
  }

  function tick(now) {
    if (state.phase !== 'IN_PLAY') return;
    const elapsed = (now - startTime) / 1000;
    state.mult = Number((1 + Math.pow(elapsed * 0.55, 1.35)).toFixed(2));

    state.slots.forEach((slot) => {
      if (slot.activeBet > 0 && !slot.cashedOut && slot.autoCollect && state.mult >= slot.autoTarget) {
        cashOutSlot(slot);
      }
    });

    if (state.mult >= state.crashAt) {
      state.phase = 'BUSTED';
      state.mult = state.crashAt;
      state.history.unshift(state.crashAt);
      savePrefs();
      renderHistory();

      state.slots.forEach((slot) => {
        if (slot.activeBet > 0 && !slot.cashedOut) {
          sendDelta(0, 'burned', slot.id, slot.activeBet, 0);
        }
      });

      statusEl.textContent = `Ball burst at ${state.crashAt.toFixed(2)}x`;
      renderUI();

      resetTimer = setTimeout(() => {
        state.phase = 'IDLE';
        state.mult = 1.0;
        state.cashoutPoint = null;
        state.slots.forEach((slot) => {
          slot.activeBet = 0;
          slot.cashedOut = false;
          slot.payout = 0;
          if (slot.mode === 'auto' && slot.stake <= state.balance) {
            slot.queued = true;
            state.balance = Number((state.balance - slot.stake).toFixed(2));
            sendDelta(-slot.stake, 'bet', slot.id, slot.stake, 1.0);
          }
        });
        statusEl.textContent = 'Ready for next shot';
        renderUI();
        if (state.slots.some((s) => s.queued)) {
          launchRound();
        }
      }, 1700);
      return;
    }

    statusEl.textContent = 'Ball flying — cash out before burst!';
    renderUI();
    rafId = requestAnimationFrame(tick);
  }

  function renderUI() {
    balanceEl.textContent = fmtINR(state.balance);
    multEl.textContent = `${state.mult.toFixed(2)}x`;
    const anyWin = state.slots.some((s) => s.cashedOut);
    multEl.className = 'cx-mult' + (state.phase === 'BUSTED' ? ' bust' : (anyWin ? ' win' : ''));

    dockGrid.querySelectorAll('.cx-card').forEach((card) => {
      const idx = Number(card.dataset.slot);
      const slot = state.slots[idx];
      const cta = card.querySelector('.js-cta');

      cta.className = 'cx-cta js-cta';
      if (state.phase === 'IN_PLAY' && slot.activeBet > 0) {
        if (slot.cashedOut) {
          cta.classList.add('done');
          cta.disabled = true;
          cta.innerHTML = `<span>WON</span><small>${fmtINR(slot.payout)}</small>`;
        } else {
          cta.classList.add('cashout');
          cta.disabled = state.mult <= 1.02;
          cta.innerHTML = `<span>CASH OUT</span><small>${fmtINR(slot.activeBet * state.mult)}</small>`;
        }
      } else if (slot.queued) {
        cta.classList.add('queued');
        cta.disabled = state.phase === 'IN_PLAY';
        cta.innerHTML = `<span>CANCEL</span><small>${fmtINR(slot.stake)}</small>`;
      } else {
        cta.classList.add('bet');
        cta.disabled = false;
        cta.innerHTML = `<span>BET ${slot.id}</span><small>${fmtINR(slot.stake)}</small>`;
      }
    });

    drawCurve();
  }

  document.getElementById('cxCloseBtn').onclick = () => {
    if (typeof window.parent?.closeGameModal === 'function') window.parent.closeGameModal();
  };

  window.addEventListener('message', (e) => {
    const d = e.data || {};
    const anyPending = state.slots.some((s) => s.queued || s.activeBet > 0);
    if (d.type === 'BETX_WALLET_SYNC' && Number.isFinite(Number(d.balance)) && state.phase !== 'IN_PLAY' && !anyPending) {
      state.balance = Math.max(0, Number(d.balance));
      renderUI();
    }
  });

  window.addEventListener('resize', renderUI);
  loadSaved();
  renderHistory();
  buildDock();
  renderUI();
  window.parent?.postMessage({ type: 'BETX_REQUEST_WALLET_SYNC' }, '*');
})();
