const ChickenRender = (() => {
  let canvas = null;
  let ctx = null;
  let particles = [];
  let floatTexts = [];
  let rafId = null;

  function ensureCanvas() {
    if (canvas) return true;
    const stage = document.querySelector('.stage-wrap');
    if (!stage) return false;

    canvas = document.createElement('canvas');
    canvas.id = 'crFxCanvas';
    canvas.style.position = 'absolute';
    canvas.style.inset = '0';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.pointerEvents = 'none';
    canvas.style.zIndex = '20';
    stage.appendChild(canvas);
    ctx = canvas.getContext('2d');
    resize();
    window.addEventListener('resize', resize);
    loop();
    return true;
  }

  function resize() {
    if (!canvas || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function getLaneCenter(laneIndex) {
    if (!ensureCanvas()) return { x: 160, y: 160 };
    const stageRect = canvas.getBoundingClientRect();
    const lane = document.getElementById(`lane${laneIndex}`);
    if (!lane) return { x: stageRect.width / 2, y: stageRect.height / 2 };
    const lr = lane.getBoundingClientRect();
    return {
      x: lr.left - stageRect.left + lr.width / 2,
      y: lr.top - stageRect.top + lr.height * 0.55
    };
  }

  function spawnBurst(x, y, colors, count = 18, speed = 3.6, gravity = 0.14) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = (0.4 + Math.random() * 0.8) * speed;
      particles.push({
        x, y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 1.2,
        size: 3 + Math.random() * 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 1,
        decay: 0.02 + Math.random() * 0.02,
        gravity
      });
    }
  }

  function spawnText(x, y, text, color = '#4ade80') {
    floatTexts.push({ x, y, text, color, vy: -1.1, life: 1 });
  }

  function loop() {
    if (!canvas || !ctx) return;
    const w = canvas.getBoundingClientRect().width;
    const h = canvas.getBoundingClientRect().height;
    ctx.clearRect(0, 0, w, h);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.life -= p.decay;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.textAlign = 'center';
    ctx.font = '900 18px system-ui, -apple-system, sans-serif';
    for (let i = floatTexts.length - 1; i >= 0; i--) {
      const t = floatTexts[i];
      t.y += t.vy;
      t.life -= 0.018;
      if (t.life <= 0) { floatTexts.splice(i, 1); continue; }
      ctx.globalAlpha = Math.max(0, t.life);
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }

    ctx.globalAlpha = 1;
    rafId = requestAnimationFrame(loop);
  }

  return {
    init() { ensureCanvas(); },
    stepSafe(laneIndex, mult) {
      const { x, y } = getLaneCenter(laneIndex);
      spawnBurst(x, y, ['#4ade80', '#fde047', '#ffffff'], 16, 3.2, 0.1);
      if (mult) spawnText(x, y - 28, `${Number(mult).toFixed(2)}x`, '#fde047');
    },
    burned(laneIndex) {
      const { x, y } = getLaneCenter(laneIndex);
      spawnBurst(x, y + 18, ['#ef4444', '#f97316', '#facc15'], 28, 4.4, 0.06);
      spawnText(x, y - 24, 'FRIED!', '#f87171');
    },
    cashout(laneIndex, payoutText) {
      const { x, y } = getLaneCenter(laneIndex);
      spawnBurst(x, y - 10, ['#fde047', '#4ade80', '#22c55e', '#ffffff'], 34, 4.8, 0.12);
      spawnText(x, y - 34, `+${payoutText}`, '#4ade80');
    }
  };
})();
