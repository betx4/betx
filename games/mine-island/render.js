import { ASSET_VERSION, MULTIPLIERS, assetCandidates } from './assets-manifest.js';

export class GameRenderer {
  constructor(canvas, version = ASSET_VERSION) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d', { alpha: false }) : null;
    this.version = version;
    this.images = {};
    this.loaded = {};
    this.cameraStep = 0;
    this.shakeTime = 0;
    this.w = 360;
    this.h = 640;
    this.dpr = 1;
    this.loadAll();
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);

    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
    this.w = w;
    this.h = h;
    this.dpr = dpr;
  }

  loadAll() {
    const keys = [
      'bg', 'kangarooIdle', 'kangarooJump', 'kangarooFall',
      'stone', 'crackedStone', 'barrel', 'splash',
      'surfboard', 'logo', 'leaves',
    ];

    keys.forEach((key) => {
      this.loaded[key] = false;
      const urls = assetCandidates(key, this.version) || [];
      const img = new Image();
      img.decoding = 'async';
      let attempt = 0;

      const tryNext = () => {
        if (attempt >= urls.length) {
          if (key === 'logo') {
            const el = document.getElementById('mi-logo-img');
            if (el) el.style.display = 'none';
          }
          return;
        }
        img.src = urls[attempt++];
      };

      img.onload = () => {
        this.loaded[key] = true;
        if (key === 'logo') {
          const el = document.getElementById('mi-logo-img');
          if (el) { el.src = img.src; el.style.display = 'block'; }
        }
        if (key === 'leaves') {
          const el = document.getElementById('mi-leaves-img');
          if (el) { el.src = img.src; el.style.display = 'block'; }
        }
      };

      img.onerror = tryNext;
      tryNext();
      this.images[key] = img;
    });
  }

  drawBadge(ctx, text, x, y, active = false) {
    ctx.save();
    ctx.font = '700 13px Fredoka, system-ui, sans-serif';
    const padX = 8;
    const tw = ctx.measureText(text).width;
    const bw = tw + padX * 2;
    const bh = 22;

    ctx.fillStyle = active ? 'rgba(255, 214, 58, 0.96)' : 'rgba(7, 37, 58, 0.78)';
    ctx.strokeStyle = active ? '#fff8cc' : 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.roundRect(x - bw / 2, y - bh / 2, bw, bh, 999);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = active ? '#132636' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
  }

  draw(state, t = 0) {
    const ctx = this.ctx;
    if (!ctx) return;
    this.resize();

    const w = this.w;
    const h = this.h;

    // Camera tracks current step + jump apex so the kangaroo stays framed
    const jumpLead = state.jumpAnim > 0 ? Math.sin(state.jumpAnim * Math.PI) * 0.65 : 0;
    const targetCam =
      state.phase === 'idle'
        ? 0
        : Math.max(0, Math.min(MULTIPLIERS.length - 2.2, state.step - 0.6 + jumpLead));

    const lerpSpeed = state.phase === 'idle' ? 0.09 : 0.16;
    this.cameraStep += (targetCam - this.cameraStep) * lerpSpeed;

    if (state.phase === 'falling' && state.splashAlpha > 0.85) {
      this.shakeTime = 0.28;
    }
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - 1 / 60);
    }

    const shakeX = this.shakeTime > 0 ? Math.sin(t * 65) * 6 * (this.shakeTime / 0.28) : 0;
    const shakeY = this.shakeTime > 0 ? Math.cos(t * 58) * 5 * (this.shakeTime / 0.28) : 0;

    const spacingY = Math.max(58, h * 0.088);
    const baseY = h * 0.66;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.translate(shakeX, shakeY);

    // 1. High-res background with subtle vertical camera parallax
    if (this.loaded.bg && this.images.bg) {
      const img = this.images.bg;
      const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight) * 1.08;
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      const parallaxY = Math.min(48, this.cameraStep * 9);
      ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2 - 24 + parallaxY, dw, dh);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#5ec4f2');
      grad.addColorStop(0.55, '#1496d6');
      grad.addColorStop(0.76, '#0b7bb8');
      grad.addColorStop(0.77, '#f4d28a');
      grad.addColorStop(1, '#e5b762');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    // 2. Beach props & floating TNT barrels (parallaxed with camera)
    const camShiftPx = this.cameraStep * spacingY * 0.55;
    const surfY = h * 0.49 + camShiftPx;
    if (this.loaded.surfboard && this.images.surfboard && surfY < h + 140) {
      ctx.drawImage(this.images.surfboard, w * 0.03, surfY, 64, 134);
    }

    if (this.loaded.barrel && this.images.barrel) {
      const barrels = [
        { x: w * 0.16, y: h * 0.56 + Math.sin(t * 2.1) * 5, s: 52 },
        { x: w * 0.46, y: h * 0.46 + Math.sin(t * 2.4 + 1.1) * 4, s: 46 },
        { x: w * 0.11, y: h * 0.34 + Math.sin(t * 1.9 + 2.2) * 4, s: 40 },
      ];
      barrels.forEach((b) => {
        const by = b.y + camShiftPx * 0.8;
        if (by > -70 && by < h + 70) {
          ctx.drawImage(this.images.barrel, b.x, by, b.s, b.s);
        }
      });
    }

    // 3. Stepping stones
    const stones = [];
    for (let i = 0; i < MULTIPLIERS.length; i++) {
      const depth = i - this.cameraStep;
      const y = baseY - depth * spacingY;
      const curve = Math.sin(i * 0.55) * (w * 0.14) - Math.min(i, 6) * (w * 0.028);
      const x = w * 0.56 + curve;
      const sw = Math.max(70, 114 - i * 4.2);
      const sh = Math.max(28, 45 - i * 1.5);
      stones.push({ x, y, sw, sh });

      if (y < -70 || y > h + 90) continue;

      const isBroken = state.phase !== 'idle' && state.brokenSteps?.includes(i);
      const isCurrent = state.phase === 'playing' && i === state.step;
      const key = isBroken && this.loaded.crackedStone ? 'crackedStone' : 'stone';

      // Soft contact shadow
      ctx.save();
      ctx.fillStyle = 'rgba(3, 24, 41, 0.28)';
      ctx.beginPath();
      ctx.ellipse(x, y + sh * 0.36, sw * 0.44, sh * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();

      if (isCurrent) {
        ctx.strokeStyle = 'rgba(255, 233, 110, 0.85)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(x, y, sw * 0.55, sh * 0.62, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (this.loaded[key] && this.images[key]) {
        ctx.drawImage(this.images[key], x - sw / 2, y - sh / 2, sw, sh);
      } else {
        ctx.fillStyle = isBroken ? '#c0392b' : '#c69c6d';
        ctx.beginPath();
        ctx.ellipse(x, y, sw / 2, sh / 2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      this.drawBadge(ctx, `${MULTIPLIERS[i]}x`, x, y - sh * 0.92, isCurrent);
    }

    // 4. Kangaroo with jump arc & fall drop
    const idx = Math.max(0, Math.min(stones.length - 1, state.step));
    const target = stones[idx] || { x: w * 0.5, y: baseY };
    const jumpArc = state.jumpAnim > 0 ? Math.sin(state.jumpAnim * Math.PI) * 58 : 0;
    const fallDrop = state.phase === 'falling' ? state.fallOffset : 0;
    const kx = target.x;
    const ky = target.y - jumpArc + fallDrop;

    const kKey =
      state.phase === 'falling' && this.loaded.kangarooFall
        ? 'kangarooFall'
        : state.jumpAnim > 0 && this.loaded.kangarooJump
          ? 'kangarooJump'
          : 'kangarooIdle';

    if (this.loaded[kKey] && this.images[kKey]) {
      const kw = 96;
      const kh = 110;
      ctx.drawImage(this.images[kKey], kx - kw / 2, ky - kh + 14, kw, kh);
    } else {
      ctx.font = '46px serif';
      ctx.textAlign = 'center';
      ctx.fillText('🦘', kx, ky - 8);
    }

    // 5. Splash anchored to the stone on collapse
    if (state.splashAlpha > 0 && this.loaded.splash && this.images.splash) {
      ctx.save();
      ctx.globalAlpha = state.splashAlpha;
      ctx.drawImage(this.images.splash, target.x - 62, target.y - 44, 124, 76);
      ctx.restore();
    }

    ctx.restore();
  }
}
