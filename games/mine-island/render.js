/* BetX Mine Island — Canvas Renderer (Reference Diagonal Curve) */
window.MineIslandRenderer = (() => {
  let canvas, ctx, width = 0, height = 0;
  let assets = {};
  let time = 0;
  let cameraY = 0;
  let targetCameraY = 0;
  let stateStep = 0;

  let kang = { x: 0, y: 0, fromX: 0, fromY: 0, toX: 0, toY: 0, hopT: 1, falling: false, fallVy: 0 };
  let particles = [];
  let crackedStep = -1;

  const MULTIPLIERS = [1.1, 1.2, 1.5, 2, 3, 5, 10, 20, 50, 100];

  function drawImageFit(img, dx, dy, dw, dh) {
    if (!img) return;
    const iw = img.naturalWidth || img.width || dw;
    const ih = img.naturalHeight || img.height || dh;
    if (!iw || !ih) {
      ctx.drawImage(img, dx, dy, dw, dh);
      return;
    }
    const scale = Math.min(dw / iw, dh / ih);
    const w = iw * scale;
    const h = ih * scale;
    ctx.drawImage(img, dx + (dw - w) / 2, dy + (dh - h) / 2, w, h);
  }

  function getStonePos(stepIndex) {
    // 0 = beach start, 1..10 = curving right-to-upper-left arc like reference
    if (stepIndex === 0) {
      return { x: width * 0.34, y: height * 0.77, scale: 1 };
    }
    const i = stepIndex - 1;
    const t = i / (MULTIPLIERS.length - 1);
    // Slight outward bulge around 1.1x-1.5x, then curving smoothly up-left to 100x
    const arcX = 0.64 - Math.pow(t, 1.15) * 0.34 + Math.sin(t * Math.PI) * 0.08;
    const startY = height * 0.66;
    const endY = height * 0.24;
    const y = startY - (startY - endY) * Math.pow(t, 0.88);
    const scale = 1.02 - t * 0.64;
    return { x: width * arcX, y, scale };
  }

  function resize() {
    if (!canvas) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(320, rect.width);
    height = Math.max(460, rect.height);
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const p = getStonePos(stateStep);
    kang.x = p.x;
    kang.y = p.y;
    targetCameraY = 0;
    cameraY = 0;
  }

  function spawnSplash(x, y, color = '#a8f0ff') {
    for (let i = 0; i < 16; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.5 + Math.random() * 4.5;
      particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 2.5,
        life: 1,
        r: 3 + Math.random() * 4,
        color,
      });
    }
  }

  function drawScene(currentStep, safe) {
    if (!ctx) return;
    time += 0.016;
    cameraY += (targetCameraY - cameraY) * 0.08;

    ctx.clearRect(0, 0, width, height);

    // Sky
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.45);
    skyGrad.addColorStop(0, '#49b8f5');
    skyGrad.addColorStop(1, '#bcecff');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height * 0.48);

    // Distant tropical hills
    ctx.fillStyle = '#4c8fa6';
    ctx.beginPath();
    ctx.moveTo(0, height * 0.40);
    ctx.quadraticCurveTo(width * 0.22, height * 0.26, width * 0.45, height * 0.39);
    ctx.quadraticCurveTo(width * 0.72, height * 0.30, width, height * 0.41);
    ctx.lineTo(width, height * 0.46);
    ctx.lineTo(0, height * 0.46);
    ctx.closePath();
    ctx.fill();

    // Ocean
    const seaGrad = ctx.createLinearGradient(0, height * 0.39, 0, height * 0.80);
    seaGrad.addColorStop(0, '#18b6ea');
    seaGrad.addColorStop(1, '#0c88c4');
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, height * 0.39, width, height * 0.42);

    // Floating TNT barrels along left/mid sea (not blocking the upper stone arc)
    const barrels = [
      { x: width * 0.34, y: height * 0.56, s: 1.05, phase: 0 },
      { x: width * 0.16, y: height * 0.48, s: 0.72, phase: 1.7 },
      { x: width * 0.47, y: height * 0.47, s: 0.62, phase: 2.9 },
      { x: width * 0.33, y: height * 0.41, s: 0.42, phase: 3.8 },
    ];
    for (const b of barrels) {
      const bob = Math.sin(time * 2.1 + b.phase) * 4;
      const bw = Math.min(82, width * 0.2) * b.s;
      drawImageFit(assets.barrel, b.x - bw / 2, b.y + bob - bw / 2, bw, bw);
    }

    // Sandy beach foreground
    ctx.fillStyle = '#f4d37a';
    ctx.beginPath();
    ctx.moveTo(0, height * 0.73);
    ctx.quadraticCurveTo(width * 0.45, height * 0.69, width, height * 0.77);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    // Surfboard on left beach
    const sbW = Math.min(72, width * 0.17);
    const sbH = sbW * 2.5;
    drawImageFit(assets.surfboard, width * 0.01, height * 0.77 - sbH * 0.72, sbW, sbH);

    // Draw stones from top (100x) down to bottom (1.1x)
    for (let i = MULTIPLIERS.length - 1; i >= 0; i--) {
      const stepNum = i + 1;
      const p = getStonePos(stepNum);
      const sy = p.y + cameraY;
      const sw = Math.min(168, width * 0.39) * p.scale;
      const sh = sw * 0.56;
      const bob = Math.sin(time * 2 + i * 0.75) * 2.2;
      const isCracked = stepNum === crackedStep;
      const img = isCracked ? assets.crackedStone : assets.stone;

      drawImageFit(img, p.x - sw / 2, sy + bob - sh / 2, sw, sh);

      // Multiplier label positioned up-left / beside each stone like reference
      const fontSize = Math.max(12, Math.round(30 * p.scale + 4));
      const lx = p.x - sw * 0.12;
      const ly = sy + bob - sh * 0.52;
      ctx.save();
      ctx.font = `900 ${fontSize}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.lineWidth = Math.max(3, fontSize * 0.18);
      ctx.strokeStyle = stepNum <= currentStep ? '#0d6b38' : '#0a4f7a';
      ctx.strokeText(`${MULTIPLIERS[i]}x`, lx, ly);
      ctx.fillStyle = stepNum === currentStep ? '#b9ffcf' : '#ffffff';
      ctx.fillText(`${MULTIPLIERS[i]}x`, lx, ly);
      ctx.restore();
    }

    // Kangaroo physics
    if (kang.falling) {
      kang.fallVy += 0.45;
      kang.y += kang.fallVy;
    } else if (kang.hopT < 1) {
      kang.hopT = Math.min(1, kang.hopT + 0.085);
      const t = kang.hopT;
      const arc = Math.sin(t * Math.PI) * 46;
      kang.x = kang.fromX + (kang.toX - kang.fromX) * t;
      kang.y = kang.fromY + (kang.toY - kang.fromY) * t - arc;
    }

    // Kangaroo sprite
    const p = getStonePos(stateStep);
    const kw = Math.min(110, width * 0.25) * (stateStep === 0 ? 1 : (p.scale * 0.72 + 0.28));
    drawImageFit(assets.kangaroo, kang.x - kw / 2, kang.y + cameraY - kw * 0.92, kw, kw);

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vy += 0.18;
      pt.life -= 0.03;
      if (pt.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = pt.life;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y + cameraY, pt.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    requestAnimationFrame(() => drawScene(stateStep, safe));
  }

  return {
    async init(canvasEl) {
      canvas = canvasEl;
      ctx = canvas.getContext('2d');
      assets = await window.MINE_ISLAND_ASSETS.loadAll();
      resize();
      window.addEventListener('resize', resize);
      requestAnimationFrame(() => drawScene(0, true));
    },
    resetToBeach() {
      stateStep = 0;
      crackedStep = -1;
      kang.falling = false;
      kang.fallVy = 0;
      kang.hopT = 1;
      const p = getStonePos(0);
      kang.x = p.x;
      kang.y = p.y;
      targetCameraY = 0;
    },
    hopTo(stepIndex, isSafe, turbo = false) {
      const from = getStonePos(stateStep);
      stateStep = stepIndex;
      const to = getStonePos(stepIndex);
      kang.fromX = from.x;
      kang.fromY = from.y;
      kang.toX = to.x;
      kang.toY = to.y;
      kang.hopT = turbo ? 0.65 : 0;
      targetCameraY = Math.max(0, (stepIndex - 6) * (height * 0.03));

      if (!isSafe) {
        crackedStep = stepIndex;
        setTimeout(() => {
          kang.falling = true;
          kang.fallVy = -3;
          spawnSplash(to.x, to.y, '#9beeff');
        }, turbo ? 90 : 280);
      } else {
        setTimeout(() => spawnSplash(to.x, to.y, '#ffe57f'), turbo ? 80 : 240);
      }
    },
    MULTIPLIERS,
  };
})();
