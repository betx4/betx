const AviatorRender = (() => {
  const planeImg = new Image();
  planeImg.src = 'plane.png';

  function drawScene(ctx, canvas, state) {
    const w = canvas.width;
    const h = canvas.height;
    const padL = 56;
    const padB = 46;
    const graphW = w - padL - 28;
    const graphH = h - padB - 30;

    ctx.clearRect(0, 0, w, h);

    // Subtle radial background glow
    const grad = ctx.createRadialGradient(padL, h - padB, 10, padL, h - padB, w * 0.85);
    grad.addColorStop(0, state.phase === 'crashed' ? 'rgba(239,68,68,0.18)' : 'rgba(225,29,72,0.16)');
    grad.addColorStop(1, 'rgba(20,20,31,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Grid axes
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, 20);
    ctx.lineTo(padL, h - padB);
    ctx.lineTo(w - 20, h - padB);
    ctx.stroke();

    // Curve progress (0..1)
    const elapsedSec = state.elapsed / 1000;
    const t = Math.min(elapsedSec / 8, 1);

    if (state.phase === 'flying' || state.phase === 'crashed') {
      const endX = padL + t * graphW;
      const curveY = Math.pow(t, 1.85) * graphH;
      const endY = h - padB - curveY;

      // Translucent red fill under curve
      ctx.beginPath();
      ctx.moveTo(padL, h - padB);
      ctx.quadraticCurveTo(padL + t * graphW * 0.55, h - padB, endX, endY);
      ctx.lineTo(endX, h - padB);
      ctx.closePath();
      ctx.fillStyle = state.phase === 'crashed' ? 'rgba(239,68,68,0.18)' : 'rgba(225,29,72,0.28)';
      ctx.fill();

      // Glowing red flight line
      ctx.beginPath();
      ctx.moveTo(padL, h - padB);
      ctx.quadraticCurveTo(padL + t * graphW * 0.55, h - padB, endX, endY);
      ctx.strokeStyle = state.phase === 'crashed' ? '#ef4444' : '#f43f5e';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Draw plane sprite
      if (state.phase === 'flying' && planeImg.complete && planeImg.naturalWidth > 0) {
        const bob = Math.sin(state.elapsed * 0.01) * 4;
        ctx.drawImage(planeImg, endX - 28, endY - 58 + bob, 92, 92);
      }
    }

    // Center Multiplier Text
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (state.phase === 'idle') {
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '800 32px system-ui, sans-serif';
      ctx.fillText('PLACE YOUR BET', w / 2, h / 2 - 10);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 15px system-ui, sans-serif';
      ctx.fillText('Press BET to take off', w / 2, h / 2 + 26);
    } else if (state.phase === 'crashed') {
      ctx.fillStyle = '#f87171';
      ctx.font = '800 28px system-ui, sans-serif';
      ctx.fillText('FLEW AWAY!', w / 2, h / 2 - 42);
      ctx.font = '900 68px system-ui, sans-serif';
      ctx.fillText(`${state.multiplier.toFixed(2)}x`, w / 2, h / 2 + 16);
    } else {
      ctx.fillStyle = state.cashedOut ? '#4ade80' : '#ffffff';
      ctx.font = '900 72px system-ui, sans-serif';
      ctx.fillText(`${state.multiplier.toFixed(2)}x`, w / 2, h / 2);
      if (state.cashedOut) {
        ctx.font = '700 20px system-ui, sans-serif';
        ctx.fillText(`Cashed out $${state.lastPayout.toFixed(2)}`, w / 2, h / 2 + 52);
      }
    }
  }

  return { drawScene };
})();
