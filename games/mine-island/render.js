/* BetX Mine Island — Canvas Renderer (v2.1.1 Reference Curve) */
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
    if (stepIndex === 0) {
      return { x: width * 0.34, y: height * 0.76, scale: 1.0 };
    }
    const i = stepIndex - 1;
    const t = i / (MULTIPLIERS.length - 1);
    // Perspective S-curve rising from lower-right toward upper-left
    const curveX = 0.64 - Math.pow(t, 0.85) * 0.32 + Math.sin(t * Math.PI * 1.15) * 0.05;
    const startY = height * 0.59;
    const endY = height * 0.18;
    const y = startY - (startY - endY) * Math.pow(t, 0.86);
    const scale = Math.pow(0.32, t) * 1.0;
    return { x: width * curveX, y, scale };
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

  function spawnSplash(x, y, color = '#c9f6ff') {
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

    // Sky + sun rays
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.42);
    skyGrad.addColorStop(0, '#5bc5f8');
    skyGrad.addColorStop(1, '#d7f4ff');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height * 0.45);

    // Horizon islands
    ctx.fillStyle = '#3f7d99';
    ctx.beginPath();
    ctx.moveTo(0, height * 0.36);
    ctx.quadraticCurveTo(width * 0.16, height * 0.25, width * 0.34, height * 0.36);
    ctx.lineTo(width * 0.65, height * 0.37);
    ctx.quadraticCurveTo(width * 0.85, height * 0.29, width, height * 0.36);
    ctx.lineTo(width, height * 0.42);
    ctx.lineTo(0, height * 0.42);
    ctx.closePath();
    ctx.fill();

    // Turquoise ocean
    const seaGrad = ctx.createLinearGradient(0, height * 0.36, 0, height * 0.78);
    seaGrad.addColorStop(0, '#14b7ea');
    seaGrad.addColorStop(0.55, '#19c4e6');
    seaGrad.addColorStop(1, '#6ce5e8');
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, height * 0.36, width, height * 0.44);

    // Subtle wave highlights
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    for (let r = 0; r < 6; r++) {
      const wy = height * (0.42 + r * 0.055) + Math.sin(time * 1.4 + r) * 3;
      ctx.beginPath();
      ctx.moveTo(width * (0.08 + (r % 2) * 0.45), wy);
      ctx.quadraticCurveTo(width * (0.22 + (r % 2) * 0.45), wy - 4, width * (0.36 + (r % 2) * 0.45), wy);
      ctx.stroke();
    }

    // Perspective TNT barrels in open water away from multiplier labels
    const barrels = [
      { x: width * 0.84, y: height * 0.48, s: 0.85, phase: 0 },
      { x: width * 0.76, y: height * 0.38, s: 0.62, phase: 1.4 },
      { x: width * 0.14, y: height * 0.34, s: 0.50, phase: 2.3 },
      { x: width * 0.68, y: height * 0.29, s: 0.36, phase: 3.2 },
    ];
    for (const b of barrels) {
      const bob = Math.sin(time * 2.0 + b.phase) * 3.5;
      const bw = Math.min(92, width * 0.22) * b.s;
      drawImageFit(assets.barrel, b.x - bw / 2, b.y + bob - bw / 2, bw, bw);
    }

    // Sandy beach
    const sandGrad = ctx.createLinearGradient(0, height * 0.64, 0, height);
    sandGrad.addColorStop(0, '#f3df9e');
    sandGrad.addColorStop(1, '#e0b75e');
    ctx.fillStyle = sandGrad;
    ctx.beginPath();
    ctx.moveTo(0, height * 0.68);
    ctx.quadraticCurveTo(width * 0.48, height * 0.61, width, height * 0.72);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    // Surfboard + toucan on left shore
    const sbW = Math.min(108, width * 0.25);
    const sbH = sbW * 2.18;
    drawImageFit(assets.surfboard, width * 0.01, height * 0.72 - sbH * 0.66, sbW, sbH);

    // Draw 10 stones from top (100x) down to bottom (1.1x)
    for (let i = MULTIPLIERS.length - 1; i >= 0; i--) {
      const stepNum = i + 1;
      const p = getStonePos(stepNum);
      const sy = p.y + cameraY;
      const sw = Math.min(195, width * 0.44) * p.scale;
      const sh = sw * 0.40;
      const bob = Math.sin(time * 2.1 + i * 0.65) * (1.5 + p.scale * 2);
      const isCracked = stepNum === crackedStep;
      const img = isCracked ? assets.crackedStone : assets.stone;

      // Water ripple shadow
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.ellipse(p.x, sy + bob + sh * 0.36, sw * 0.56, sh * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();

      drawImageFit(img, p.x - sw / 2, sy + bob - sh / 2, sw, sh);

      // Multiplier label cleanly to the left of each stone
      const fontSize = Math.max(11, Math.round(32 * p.scale + 4));
      const lx = p.x - sw * 0.56;
      const ly = sy + bob - sh * 0.14;
      ctx.save();
      ctx.font = `900 ${fontSize}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = Math.max(2.5, fontSize * 0.2);
      ctx.strokeStyle = stepNum <= currentStep ? '#0d6b38' : '#084c78';
      ctx.strokeText(`${MULTIPLIERS[i]}x`, lx, ly);
      ctx.fillStyle = stepNum === currentStep ? '#b9ffcf' : '#ffffff';
      ctx.fillText(`${MULTIPLIERS[i]}x`, lx, ly);
      ctx.restore();
    }

    // Kangaroo hop physics
    if (kang.falling) {
      kang.fallVy += 0.45;
      kang.y += kang.fallVy;
    } else if (kang.hopT < 1) {
      kang.hopT = Math.min(1, kang.hopT + 0.085);
      const t = kang.hopT;
      const arc = Math.sin(t * Math.PI) * 52;
      kang.x = kang.fromX + (kang.toX - kang.fromX) * t;
      kang.y = kang.fromY + (kang.toY - kang.fromY) * t - arc;
    }

    const p = getStonePos(stateStep);
    const kw = Math.min(138, width * 0.31) * (stateStep === 0 ? 1 : (p.scale * 0.72 + 0.28));
    drawImageFit(assets.kangaroo, kang.x - kw * 0.56, kang.y + cameraY - kw * 0.88, kw, kw);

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
      targetCameraY = Math.max(0, (stepIndex - 6) * (height * 0.025));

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
