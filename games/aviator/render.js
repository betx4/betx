const AviatorRender = (() => {
  const canvas = document.getElementById('aviatorCanvas');
  const ctx = canvas.getContext('2d');
  const planeImg = new Image();
  planeImg.src = './plane.png';

  let angle = 0;
  let progress = 0;
  let currentPhase = 'WAITING';
  let currentMult = 1.0;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  function drawRays(w, h) {
    ctx.save();
    ctx.translate(0, h);
    ctx.rotate(angle);
    const rays = 18;
    const step = (Math.PI * 2) / rays;
    const radius = Math.hypot(w, h) * 1.25;
    for (let i = 0; i < rays; i++) {
      if (i % 2 === 0) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, radius, i * step, (i + 1) * step);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255,255,255,0.035)';
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawFrame() {
    const w = canvas.getBoundingClientRect().width;
    const h = canvas.getBoundingClientRect().height;
    ctx.clearRect(0, 0, w, h);

    const bg = ctx.createRadialGradient(w * 0.45, h * 0.55, 10, w * 0.45, h * 0.55, Math.max(w, h) * 0.7);
    bg.addColorStop(0, currentPhase === 'CRASHED' ? '#2c0810' : '#0e1f33');
    bg.addColorStop(1, '#050608');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    drawRays(w, h);
    if (currentPhase === 'FLYING') angle += 0.004;

    if (currentPhase === 'FLYING' || currentPhase === 'CRASHED') {
      const target = Math.min(1, (Math.log(Math.max(1, currentMult)) / 2.2));
      progress += (target - progress) * 0.12;

      const startX = 16;
      const startY = h - 18;
      const endX = startX + (w - 92) * Math.max(0.08, progress);
      const endY = startY - (h - 76) * Math.pow(Math.max(0.08, progress), 0.72);
      const ctrlX = startX + (endX - startX) * 0.58;
      const ctrlY = startY - (startY - endY) * 0.18;

      // Red gradient fill under curve
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
      ctx.lineTo(endX, h);
      ctx.lineTo(startX, h);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, endY, 0, h);
      grad.addColorStop(0, 'rgba(229, 5, 57, 0.55)');
      grad.addColorStop(1, 'rgba(229, 5, 57, 0.04)');
      ctx.fillStyle = grad;
      ctx.fill();

      // Glowing curve line
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
      ctx.strokeStyle = '#e50539';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Plane sprite
      const px = currentPhase === 'CRASHED' ? endX + 90 : endX;
      const py = currentPhase === 'CRASHED' ? endY - 70 : endY;
      if (planeImg.complete && planeImg.naturalWidth > 0) {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-0.18);
        ctx.drawImage(planeImg, -26, -24, 68, 44);
        ctx.restore();
      } else {
        ctx.fillStyle = '#e50539';
        ctx.beginPath();
        ctx.arc(px, py, 9, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      progress = 0;
    }

    requestAnimationFrame(drawFrame);
  }

  requestAnimationFrame(drawFrame);

  return {
    update(phase, mult) {
      currentPhase = phase;
      currentMult = Number(mult || 1);
    }
  };
})();
