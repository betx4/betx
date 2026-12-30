import { ASSET_VERSION, MULTIPLIERS, assetCandidates } from './assets-manifest.js';

export class GameRenderer {
  constructor(canvas, version = ASSET_VERSION) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    this.version = version;
    this.images = {};
    this.loaded = {};
    this.cameraStep = 0;
    this.w = 360;
    this.h = 640;
    this.dpr = 1;
    this.loadAll();
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    if (this.canvas.width !== w * dpr || this.canvas.height !== h * dpr) {
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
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

  draw(state, t = 0) {
    const ctx = this.ctx;
    if (!ctx) return;
    this.resize();

    const w = this.w;
    const h = this.h;
    const targetCam = state.phase === 'idle' ? 0 : Math.max(0, state.step - 1);
    this.cameraStep += (targetCam - this.cameraStep) * 0.12;

    const spacingY = Math.max(54, h * 0.082);
    const baseY = h * 0.68;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. Parallax background
    if (this.loaded.bg && this.images.bg) {
      const img = this.images.bg;
      const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      const parallaxY = Math.min(28, this.cameraStep * 3.5);
      ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2 + parallaxY, dw, dh);
    } else {
      ctx.fillStyle = '#1496d6';
      ctx.fillRect(0, 0, w, h);
    }

    // 2. Surfboard + floating TNT barrels
    const surfY = h * 0.48 + this.cameraStep * 14;
    if (this.loaded.surfboard && this.images.surfboard && surfY < h + 140) {
      ctx.drawImage(this.images.surfboard, w * 0.03, surfY, 58, 124);
    }

    if (this.loaded.barrel && this.images.barrel) {
      const barrels = [
        { x: w * 0.16, y: h * 0.56 + Math.sin(t * 2.1) * 5, s: 48 },
        { x: w * 0.46, y: h * 0.46 + Math.sin(t * 2.4 + 1.1) * 4, s: 42 },
        { x: w * 0.11, y: h * 0.34 + Math.sin(t * 1.9 + 2.2) * 4, s: 38 },
      ];
      barrels.forEach((b) => {
        const by = b.y + this.cameraStep * 12;
        if (by > -60 && by < h + 60) ctx.drawImage(this.images.barrel, b.x, by, b.s, b.s);
      });
    }

    // 3. Stepping stones (index 0 = 1.1x .. last = 100x)
    const stones = [];
    for (let i = 0; i < MULTIPLIERS.length; i++) {
      const depth = i - this.cameraStep;
      const y = baseY - depth * spacingY;
      const curve = Math.sin(i * 0.55) * (w * 0.14) - Math.min(i, 6) * (w * 0.028);
      const x = w * 0.56 + curve;
      const sw = Math.max(66, 112 - i * 4.5);
      const sh = Math.max(26, 44 - i * 1.6);
      stones.push({ x, y, sw, sh });

      if (y < -60 || y > h + 80) continue;

      const isBroken = state.brokenSteps?.includes(i);
      const isPassed = i < state.step && state.phase === 'playing';
      const key = (isBroken || isPassed) && this.loaded.crackedStone ? 'crackedStone' : 'stone';

      ctx.save();
      if (isPassed) ctx.globalAlpha = 0.55;
      if (this.loaded[key] && this.images[key]) {
        ctx.drawImage(this.images[key], x - sw / 2, y - sh / 2, sw, sh);
      } else {
        ctx.fillStyle = isBroken ? '#c0392b' : '#c69c6d';
        ctx.beginPath();
        ctx.ellipse(x, y, sw / 2, sh / 2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${Math.max(13, 20 - i * 0.6)}px Fredoka, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 3;
      const label = `${MULTIPLIERS[i]}x`;
      ctx.strokeText(label, x, y - sh * 0.65);
      ctx.fillText(label, x, y - sh * 0.65);
    }

    // 4. Kangaroo + jump arc + fall drop
    const idx = Math.max(0, Math.min(stones.length - 1, state.step));
    const target = stones[idx] || { x: w * 0.5, y: baseY };
    const jumpArc = state.jumpAnim > 0 ? Math.sin(state.jumpAnim * Math.PI) * 52 : 0;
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
      const kw = 92;
      const kh = 106;
      ctx.drawImage(this.images[kKey], kx - kw / 2, ky - kh + 14, kw, kh);
    } else {
      ctx.font = '44px serif';
      ctx.textAlign = 'center';
      ctx.fillText('🦘', kx, ky - 8);
    }

    // 5. Splash on bust
    if (state.splashAlpha > 0 && this.loaded.splash && this.images.splash) {
      ctx.globalAlpha = state.splashAlpha;
      ctx.drawImage(this.images.splash, kx - 58, ky - 34, 116, 72);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }
}
