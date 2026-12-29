(() => {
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

  function resizeCanvas(canvas) {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(rect.width * dpr));
    const h = Math.max(1, Math.floor(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    return { ctx: canvas.getContext('2d'), w, h, dpr };
  }

  function drawStadiumBackdrop(ctx, w, h, dpr, timeSec, phase) {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    if (phase === 'BUSTED') {
      sky.addColorStop(0, '#2a0d16');
      sky.addColorStop(0.6, '#170d18');
      sky.addColorStop(1, '#0b0e14');
    } else {
      sky.addColorStop(0, '#09192f');
      sky.addColorStop(0.55, '#0f2744');
      sky.addColorStop(1, '#09101a');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    const lights = [0.18, 0.5, 0.82];
    for (const lx of lights) {
      const cx = w * lx;
      const grad = ctx.createRadialGradient(cx, h * 0.08, 4 * dpr, cx, h * 0.25, w * 0.34);
      grad.addColorStop(0, phase === 'BUSTED' ? 'rgba(239,68,68,0.16)' : 'rgba(125,211,252,0.16)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h * 0.75);
    }

    const originX = w * 0.08;
    const originY = h * 0.86;
    const spacing = 44 * dpr;
    const scroll = (timeSec * (phase === 'IN_PLAY' ? 55 : 14) * dpr) % spacing;

    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.11)';
    ctx.lineWidth = 1 * dpr;

    for (let x = originX + scroll; x < w; x += spacing) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, originY);
      ctx.stroke();
    }
    for (let y = originY - scroll; y > 0; y -= spacing) {
      ctx.beginPath();
      ctx.moveTo(originX, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.restore();

    const turfH = h * 0.14;
    const turf = ctx.createLinearGradient(0, originY, 0, h);
    turf.addColorStop(0, '#14532d');
    turf.addColorStop(1, '#071d12');
    ctx.fillStyle = turf;
    ctx.fillRect(0, originY, w, turfH);

    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2 * dpr;
    ctx.beginPath();
    ctx.moveTo(0, originY);
    ctx.lineTo(w, originY);
    ctx.stroke();
  }

  function drawCurveAndBall(ctx, w, h, dpr, state, timeSec) {
    const originX = w * 0.09;
    const originY = h * 0.86;
    const spanX = w * 0.8;
    const spanY = h * 0.66;

    const progress = Math.min(1, Math.max(0, (state.mult - 1) / 5.5));
    const steps = 48;
    const points = [];

    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * progress;
      const px = originX + t * spanX;
      const py = originY - Math.pow(t, 0.72) * spanY;
      points.push({ x: px, y: py });
    }

    const activeColor = state.phase === 'BUSTED' ? '#ef4444' : (state.cashedOut ? '#facc15' : '#22c55e');
    const fillColor = state.phase === 'BUSTED'
      ? 'rgba(239, 68, 68, 0.20)'
      : (state.cashedOut ? 'rgba(250, 204, 21, 0.16)' : 'rgba(34, 197, 94, 0.20)');

    if (points.length > 1) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(points[0].x, originY);
      for (const p of points) ctx.lineTo(p.x, p.y);
      ctx.lineTo(points[points.length - 1].x, originY);
      ctx.closePath();
      ctx.fillStyle = fillColor;
      ctx.fill();

      ctx.shadowColor = activeColor;
      ctx.shadowBlur = 16 * dpr;
      ctx.strokeStyle = activeColor;
      ctx.lineWidth = 4.5 * dpr;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
      ctx.stroke();
      ctx.restore();
    }

    const tip = points[points.length - 1] || { x: originX, y: originY };

    if (state.cashoutPoint) {
      const tCash = Math.min(1, Math.max(0, (state.cashoutPoint.mult - 1) / 5.5));
      const cx = originX + tCash * spanX;
      const cy = originY - Math.pow(tCash, 0.72) * spanY;
      const label = `${state.cashoutPoint.mult.toFixed(2)}x`;
      ctx.save();
      ctx.fillStyle = '#facc15';
      drawRoundedRect(ctx, cx - 28 * dpr, cy - 28 * dpr, 56 * dpr, 20 * dpr, 8 * dpr);
      ctx.fill();
      ctx.fillStyle = '#1a1302';
      ctx.font = `900 ${11 * dpr}px system-ui,sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, cy - 18 * dpr);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(tip.x, tip.y);

    if (state.phase === 'BUSTED') {
      const pulse = (Math.sin(timeSec * 14) + 1) * 0.5;
      ctx.strokeStyle = `rgba(239, 68, 68, ${0.85 - pulse * 0.5})`;
      ctx.lineWidth = 3 * dpr;
      ctx.beginPath();
      ctx.arc(0, 0, (18 + pulse * 16) * dpr, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.rotate(timeSec * (state.phase === 'IN_PLAY' ? 14 : 2));
    const r = 13 * dpr;
    ctx.shadowColor = activeColor;
    ctx.shadowBlur = 18 * dpr;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = state.phase === 'BUSTED' ? '#ef4444' : '#dc2626';
    ctx.fill();
    ctx.lineWidth = 2.5 * dpr;
    ctx.strokeStyle = '#fef2f2';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, -0.7, 0.7);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.6 * dpr;
    ctx.stroke();
    ctx.restore();
  }

  function renderCricketX(canvas, state, nowMs) {
    if (!canvas) return;
    const { ctx, w, h, dpr } = resizeCanvas(canvas);
    const timeSec = (nowMs || performance.now()) / 1000;
    drawStadiumBackdrop(ctx, w, h, dpr, timeSec, state.phase);
    drawCurveAndBall(ctx, w, h, dpr, state, timeSec);
  }

  window.CX_RENDER = { renderCricketX };
})();
