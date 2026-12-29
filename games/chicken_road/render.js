(() => {
  const DIFF_STEPS = {
    easy: [1.03, 1.09, 1.16, 1.24, 1.33, 1.43, 1.55, 1.70, 1.90, 2.20],
    medium: [1.12, 1.27, 1.45, 1.68, 1.96, 2.32, 2.80, 3.45, 4.40, 5.80],
    hard: [1.25, 1.56, 1.98, 2.55, 3.35, 4.50, 6.20, 8.80, 13.0, 20.0],
    hardcore: [1.45, 2.15, 3.25, 5.05, 8.10, 13.5, 23.0, 42.0, 80.0, 160.0]
  };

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

    const laneCount = 5;
    const startColWidth = w * 0.22;
    const laneWidth = (w - startColWidth) / laneCount;

    // Start zone
    ctx.fillStyle = '#1b222c';
    ctx.fillRect(0, 0, startColWidth, h);

    const mults = DIFF_STEPS[state.difficulty] || DIFF_STEPS.easy;

    for (let i = 0; i < laneCount; i++) {
      const x = startColWidth + i * laneWidth;
      const isCleared = state.active && i < state.step;
      const isCurrent = state.active && i === state.step;

      ctx.fillStyle = isCleared ? '#182b22' : (isCurrent ? '#253142' : '#202630');
      ctx.fillRect(x, 0, laneWidth, h);

      // Dashed divider
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.setLineDash([8 * dpr, 8 * dpr]);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
      ctx.setLineDash([]);

      // Multiplier medallion
      const mult = mults[i] ?? 2.0;
      const cy = h * 0.56;
      const r = Math.min(laneWidth * 0.34, 34 * dpr);

      ctx.beginPath();
      ctx.arc(x + laneWidth / 2, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = isCleared ? '#00e701' : (isCurrent ? '#2563eb' : '#2d3748');
      ctx.fill();

      ctx.fillStyle = isCleared ? '#062006' : '#ffffff';
      ctx.font = `900 ${Math.max(11, Math.round(13 * dpr))}px system-ui,sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${mult.toFixed(2)}x`, x + laneWidth / 2, cy);
    }

    // Position chicken sprite over canvas
    const sprite = document.getElementById('chickenSprite');
    if (sprite) {
      const cssW = rect.width;
      const cssH = rect.height;
      const startCssW = cssW * 0.22;
      const laneCssW = (cssW - startCssW) / laneCount;
      const targetX = state.active
        ? startCssW + (Math.min(state.step, laneCount - 1) + 0.5) * laneCssW
        : startCssW * 0.5;
      sprite.style.left = `${targetX}px`;
      sprite.style.top = `${cssH * 0.78}px`;
    }
  }

  window.CR_RENDER = { DIFF_STEPS, drawRoad };
})();
