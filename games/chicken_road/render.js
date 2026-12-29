(() => {
  const DIFF_STEPS = {
    easy: [1.07, 1.12, 1.19, 1.27, 1.36, 1.46, 1.58, 1.72, 1.90, 2.15],
    medium: [1.15, 1.31, 1.50, 1.74, 2.04, 2.42, 2.90, 3.55, 4.45, 5.70],
    hard: [1.28, 1.62, 2.08, 2.70, 3.55, 4.75, 6.50, 9.10, 13.2, 20.0],
    hardcore: [1.48, 2.22, 3.40, 5.35, 8.60, 14.2, 24.5, 44.0, 82.0, 160.0]
  };

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function drawGrate(ctx, cx, bottomY, w, h) {
    ctx.save();
    const r = Math.min(w * 0.44, h * 0.85);
    ctx.fillStyle = '#181e2c';
    ctx.strokeStyle = '#364156';
    ctx.lineWidth = Math.max(2, w * 0.04);

    ctx.beginPath();
    ctx.arc(cx, bottomY, r, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#0f131d';
    ctx.lineWidth = Math.max(2, w * 0.045);
    for (let i = -2; i <= 2; i++) {
      const bx = cx + i * (r * 0.34);
      ctx.beginPath();
      ctx.moveTo(bx, bottomY - r * 0.86);
      ctx.lineTo(bx, bottomY);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawRoad(canvas, state) {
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

    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, '#2a3142');
    bgGrad.addColorStop(0.55, '#353e54');
    bgGrad.addColorStop(1, '#232938');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    const visibleCols = 3;
    const laneW = w / visibleCols;
    const mults = DIFF_STEPS[state.difficulty] || DIFF_STEPS.easy;

    // Scroll window only after passing the first 2 visible columns
    const windowStart = state.active ? Math.max(0, state.step - 1) : 0;
    const activeCol = state.active ? Math.min(state.step, visibleCols - 1) : 0;

    for (let i = 0; i < visibleCols; i++) {
      const x = i * laneW;
      const laneIdx = windowStart + i;
      const isCurrent = state.active && i === activeCol;

      if (isCurrent) {
        const activeGrad = ctx.createLinearGradient(0, 0, 0, h);
        activeGrad.addColorStop(0, 'rgba(34, 197, 94, 0.24)');
        activeGrad.addColorStop(1, 'rgba(20, 83, 45, 0.34)');
        ctx.fillStyle = activeGrad;
        ctx.fillRect(x, 0, laneW, h);
      }

      if (i > 0) {
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
        ctx.lineWidth = 2.5 * dpr;
        ctx.setLineDash([14 * dpr, 14 * dpr]);
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      const blockW = laneW * 0.42;
      const blockH = h * 0.085;
      ctx.fillStyle = 'rgba(22, 27, 38, 0.55)';
      drawRoundedRect(ctx, x + laneW * 0.08, h * 0.07, blockW, blockH, 8 * dpr);
      ctx.fill();
      drawRoundedRect(ctx, x + laneW * 0.52, h * 0.21, blockW * 0.85, blockH, 8 * dpr);
      ctx.fill();

      const mult = mults[Math.min(laneIdx, mults.length - 1)] ?? 1.07;
      const cy = h * 0.44;
      const radius = Math.min(laneW * 0.33, 54 * dpr);

      ctx.save();
      if (isCurrent) {
        ctx.shadowColor = 'rgba(74, 222, 128, 0.65)';
        ctx.shadowBlur = 22 * dpr;
        ctx.beginPath();
        ctx.arc(x + laneW / 2, cy, radius, 0, Math.PI * 2);
        ctx.fillStyle = '#15803d';
        ctx.fill();
        ctx.lineWidth = 4.5 * dpr;
        ctx.strokeStyle = '#4ade80';
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(x + laneW / 2, cy, radius, 0, Math.PI * 2);
        ctx.fillStyle = '#475569';
        ctx.fill();
        ctx.lineWidth = 3.5 * dpr;
        ctx.strokeStyle = '#64748b';
        ctx.stroke();
      }
      ctx.restore();

      ctx.fillStyle = '#f8fafc';
      ctx.font = `900 ${Math.max(15, Math.round(20 * dpr))}px system-ui,sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${mult.toFixed(2)}x`, x + laneW / 2, cy);

      drawGrate(ctx, x + laneW / 2, h * 0.96, laneW * 0.72, h * 0.17);
    }

    ctx.fillStyle = '#181d29';
    ctx.fillRect(0, h * 0.955, w, h * 0.045);

    const sprite = document.getElementById('chickenSprite');
    if (sprite) {
      const cssW = rect.width;
      const cssH = rect.height;
      const cssLaneW = cssW / visibleCols;
      const size = Math.min(92, Math.max(66, cssLaneW * 0.56));
      sprite.style.width = `${size}px`;
      sprite.style.height = `${size}px`;
      sprite.style.left = `${(activeCol + 0.5) * cssLaneW}px`;
      sprite.style.top = `${cssH * 0.76}px`;
    }
  }

  window.CR_RENDER = { DIFF_STEPS, drawRoad };
})();
