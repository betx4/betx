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
    ctx.fillStyle = '#121722';
    ctx.beginPath();
    ctx.arc(cx, bottomY - h * 0.45, w * 0.46, Math.PI, 0);
    ctx.lineTo(cx + w * 0.46, bottomY);
    ctx.lineTo(cx - w * 0.46, bottomY);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#2c374b';
    ctx.lineWidth = Math.max(2, w * 0.06);
    for (let i = -2; i <= 2; i++) {
      const bx = cx + i * (w * 0.14);
      ctx.beginPath();
      ctx.moveTo(bx, bottomY - h * 0.72);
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
    bgGrad.addColorStop(0, '#161c28');
    bgGrad.addColorStop(0.55, '#202838');
    bgGrad.addColorStop(1, '#141923');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    const laneCount = 3;
    const startW = w * 0.16;
    const laneW = (w - startW) / laneCount;
    const mults = DIFF_STEPS[state.difficulty] || DIFF_STEPS.easy;

    ctx.fillStyle = '#1b2230';
    ctx.fillRect(0, 0, startW, h);

    for (let i = 0; i < laneCount; i++) {
      const x = startW + i * laneW;
      const isActiveLane = state.active && i === state.step;
      const isCleared = state.active && i < state.step;

      ctx.fillStyle = isActiveLane
        ? 'rgba(34, 197, 94, 0.14)'
        : (isCleared ? 'rgba(59, 130, 246, 0.10)' : 'rgba(255, 255, 255, 0.02)');
      ctx.fillRect(x, 0, laneW, h);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = 2 * dpr;
      ctx.setLineDash([10 * dpr, 10 * dpr]);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
      ctx.setLineDash([]);

      const panelW = laneW * 0.56;
      const panelH = h * 0.11;
      const panelX = x + (laneW - panelW) / 2;
      ctx.fillStyle = 'rgba(12, 16, 24, 0.55)';
      drawRoundedRect(ctx, panelX, h * 0.08, panelW, panelH, 10 * dpr);
      ctx.fill();
      drawRoundedRect(ctx, panelX, h * 0.23, panelW, panelH, 10 * dpr);
      ctx.fill();

      drawGrate(ctx, x + laneW / 2, h * 0.94, laneW * 0.68, h * 0.21);

      const mult = mults[Math.min(i + (state.active ? Math.max(0, state.step - 1) : 0), mults.length - 1)] ?? 1.07;
      const cy = h * 0.54;
      const radius = Math.min(laneW * 0.36, 48 * dpr);

      if (isActiveLane) {
        ctx.save();
        ctx.shadowColor = 'rgba(34, 197, 94, 0.55)';
        ctx.shadowBlur = 22 * dpr;
        ctx.beginPath();
        ctx.arc(x + laneW / 2, cy, radius, 0, Math.PI * 2);
        ctx.fillStyle = '#1f4d32';
        ctx.fill();
        ctx.lineWidth = 4 * dpr;
        ctx.strokeStyle = '#22c55e';
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(x + laneW / 2, cy, radius, 0, Math.PI * 2);
        ctx.fillStyle = '#273144';
        ctx.fill();
        ctx.lineWidth = 3 * dpr;
        ctx.strokeStyle = '#475569';
        ctx.stroke();
      }

      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${Math.max(14, Math.round(18 * dpr))}px system-ui,sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${mult.toFixed(2)}x`, x + laneW / 2, cy);
    }

    const sprite = document.getElementById('chickenSprite');
    if (sprite) {
      const cssW = rect.width;
      const cssH = rect.height;
      const startCssW = cssW * 0.16;
      const laneCssW = (cssW - startCssW) / laneCount;
      const laneIndex = state.active ? Math.min(state.step, laneCount - 1) : 0;
      const targetX = state.active
        ? startCssW + (laneIndex + 0.5) * laneCssW
        : startCssW * 0.55;
      sprite.style.left = `${targetX}px`;
      sprite.style.top = `${cssH * 0.77}px`;
    }
  }

  window.CR_RENDER = { DIFF_STEPS, drawRoad };
})();
