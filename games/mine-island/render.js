/* BetX Mine Island — Canvas Renderer */
window.MineIslandRenderer = (() => {
  let canvas, ctx, width = 0, height = 0;
  let assets = {};
  let time = 0;
  let cameraY = 0;
  let targetCameraY = 0;

  let kang = { x: 0, y: 0, fromX: 0, fromY: 0, toX: 0, toY: 0, hopT: 1, falling: false, fallVy: 0 };
  let particles = [];
  let crackedStep = -1;

  const MULTIPLIERS = [1.1, 1.2, 1.5, 2, 3, 5, 10, 20, 50, 100];

  function getStonePos(stepIndex) {
    // 0 = beach start, 1..10 = diagonal climbing stones matching reference screenshot
    if (stepIndex === 0) {
      return { x: width * 0.28, y: height * 0.72, scale: 1 };
    }
    const i = stepIndex - 1;
    const progress = i / (MULTIPLIERS.length - 1);
    const x = width * (0.56 + Math.sin(progress * 1.45) * 0.14 - progress * 0.24);
    const y = height * 0.62 - i * (height * 0.068);
    const scale = 1 - progress * 0.42;
    return { x, y, scale };
  }

  function resize() {
    if (!canvas) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const p = getStonePos(stateStep);
    kang.x = p.x;
    kang.y = p.y;
  }

  let stateStep = 0;

  function spawnSplash(x, y, color = "#a8f0ff") {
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
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.42);
    skyGrad.addColorStop(0, "#24a9f0");
    skyGrad.addColorStop(1, "#72defa");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height * 0.44);

    // Distant tropical mountains
    ctx.fillStyle = "#5fb7bf";
    ctx.beginPath();
    ctx.moveTo(0, height * 0.36);
    ctx.quadraticCurveTo(width * 0.22, height * 0.19, width * 0.45, height * 0.34);
    ctx.quadraticCurveTo(width * 0.72, height * 0.22, width, height * 0.35);
    ctx.lineTo(width, height * 0.42);
    ctx.lineTo(0, height * 0.42);
    ctx.closePath();
    ctx.fill();

    // Ocean
    const seaGrad = ctx.createLinearGradient(0, height * 0.35, 0, height * 0.78);
    seaGrad.addColorStop(0, "#00b4e6");
    seaGrad.addColorStop(1, "#008cc7");
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, height * 0.35, width, height * 0.46);

    // Gentle ocean wave lines
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 2;
    for (let w = 0; w < 6; w++) {
      const wy = height * (0.40 + w * 0.06);
      const offset = Math.sin(time * 1.4 + w) * 14;
      ctx.beginPath();
      ctx.moveTo(offset - 20, wy);
      ctx.quadraticCurveTo(width * 0.5, wy + Math.cos(time + w) * 6, width + offset + 20, wy);
      ctx.stroke();
    }

    // Floating TNT barrels
    const barrels = [
      { x: width * 0.28, y: height * 0.54, s: 0.58, phase: 0 },
      { x: width * 0.50, y: height * 0.49, s: 0.44, phase: 1.8 },
      { x: width * 0.17, y: height * 0.44, s: 0.38, phase: 3.1 },
    ];
    for (const b of barrels) {
      const bob = Math.sin(time * 2.1 + b.phase) * 4;
      if (assets.barrel) {
        const bw = 72 * b.s;
        ctx.drawImage(assets.barrel, b.x - bw / 2, b.y + bob - bw / 2 + cameraY * 0.25, bw, bw);
      }
    }

    // Sandy beach foreground
    ctx.fillStyle = "#f7d574";
    ctx.beginPath();
    ctx.moveTo(0, height * 0.72);
    ctx.quadraticCurveTo(width * 0.38, height * 0.68, width, height * 0.76);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    // Surfboard + toucan on left beach
    if (assets.surfboard) {
      ctx.drawImage(assets.surfboard, width * 0.01, height * 0.48, 66, 148);
    }

    // Draw floating island stones (back to front)
    for (let i = MULTIPLIERS.length - 1; i >= 0; i--) {
      const stepNum = i + 1;
      const p = getStonePos(stepNum);
      const sy = p.y + cameraY;
      const sw = 128 * p.scale;
      const sh = 68 * p.scale;
      const bob = Math.sin(time * 2 + i * 0.8) * 2.5;
      const isCracked = stepNum === crackedStep;
      const img = isCracked ? assets.crackedStone : assets.stone;

      if (img) {
        ctx.drawImage(img, p.x - sw / 2, sy + bob - sh / 2, sw, sh);
      }

      // Multiplier label above stone
      ctx.save();
      ctx.font = `900 ${Math.round(28 * p.scale + 4)}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.lineWidth = 4;
      ctx.strokeStyle = stepNum <= currentStep ? "#0b7d3b" : "#0b5e94";
      ctx.strokeText(`${MULTIPLIERS[i]}x`, p.x, sy + bob - sh * 0.12);
      ctx.fillStyle = stepNum === currentStep ? "#a8ffcb" : "#ffffff";
      ctx.fillText(`${MULTIPLIERS[i]}x`, p.x, sy + bob - sh * 0.12);
      ctx.restore();
    }

    // Update kangaroo physics
    if (kang.falling) {
      kang.fallVy += 0.45;
      kang.y += kang.fallVy;
    } else if (kang.hopT < 1) {
      kang.hopT = Math.min(1, kang.hopT + 0.085);
      const t = kang.hopT;
      const arc = Math.sin(t * Math.PI) * 58;
      kang.x = kang.fromX + (kang.toX - kang.fromX) * t;
      kang.y = kang.fromY + (kang.toY - kang.fromY) * t - arc;
    }

    // Draw kangaroo
    if (assets.kangaroo) {
      const p = getStonePos(stateStep);
      const kw = 88 * (p.scale * 0.85 + 0.15);
      ctx.drawImage(assets.kangaroo, kang.x - kw / 2, kang.y + cameraY - kw * 0.82, kw, kw);
    }

    // Update & draw particles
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
      ctx = canvas.getContext("2d");
      assets = await window.MINE_ISLAND_ASSETS.loadAll();
      resize();
      window.addEventListener("resize", resize);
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
      targetCameraY = Math.max(0, (stepIndex - 3) * (height * 0.045));

      if (!isSafe) {
        crackedStep = stepIndex;
        setTimeout(() => {
          kang.falling = true;
          kang.fallVy = -3;
          spawnSplash(to.x, to.y, "#9beeff");
        }, turbo ? 90 : 280);
      } else {
        setTimeout(() => spawnSplash(to.x, to.y, "#ffe57f"), turbo ? 80 : 240);
      }
    },
    MULTIPLIERS,
  };
})();
