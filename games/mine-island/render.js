import { ASSET_VERSION, MULTIPLIERS, assetCandidates } from './assets-manifest.js';

export class GameRenderer {
  constructor(canvas, version = ASSET_VERSION) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    this.version = version;
    this.images = {};
    this.loaded = {};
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
          if (el) {
            el.src = img.src;
            el.style.display = 'block';
          }
        }
        if (key === 'leaves') {
          const el = document.getElementById('mi-leaves-img');
          if (el) {
            el.src = img.src;
            el.style.display = 'block';
          }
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
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. Background
    if (this.loaded.bg && this.images.bg) {
      const img = this.images.bg;
      const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#5ec4f2');
      g.addColorStop(0.55, '#1496d6');
      g.addColorStop(0.76, '#0b7bb8');
      g.addColorStop(0.77, '#f4d28a');
      g.addColorStop(1, '#e5b762');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    // 2. Surfboard on left beach
    if (this.loaded.surfboard && this.images.surfboard) {
      ctx.drawImage(this.images.surfboard, w * 0.02, h * 0.44, 62, 130);
    }

    // 3. Floating TNT barrels
    if (this.loaded.barrel && this.images.barrel) {
      const barrels = [
        { x: w * 0.2, y: h * 0.51 + Math.sin(t * 2.2) * 5, s: 52 },
        { x: w * 0.47, y: h * 0.43 + Math.sin(t * 2.5 + 1.1) * 4, s: 44 },
        { x: w * 0.12, y: h * 0.40 + Math.sin(t * 2.0 + 2.2) * 4, s: 38 },
      ];
      barrels.forEach((b) => ctx.drawImage(this.images.barrel, b.x, b.y, b.s, b.s));
    }

    // 4. Stepping stone path
    const count = MULTIPLIERS.length;
    const startY = h * 0.62;
    const endY = h * 0.22;
    const stones = [];

    for (let i = 0; i < count; i++) {
      const p = i / Math.max(1, count - 1);
      const y = startY + (endY - startY) * p;
      const x = w * 0.54 + Math.sin(i * 0.55) * (w * 0.16) - p * (w * 0.18);
      const sw = 108 - p * 44;
      const sh = 42 - p * 18;
      stones.push({ x, y, sw, sh, mult: MULTIPLIERS[i], idx: i });

      const isBroken = state.brokenSteps && state.brokenSteps.includes(i);
      const key = isBroken && this.loaded.crackedStone ? 'crackedStone' : 'stone';

      if (this.loaded[key] && this.images[key]) {
        ctx.drawImage(this.images[key], x - sw / 2, y - sh / 2, sw, sh);
      } else {
        ctx.fillStyle = isBroken ? '#c0392b' : '#c69c6d';
        ctx.beginPath();
        ctx.ellipse(x, y, sw / 2, sh / 2, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${Math.max(12, 20 - p * 7)}px Fredoka, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.lineWidth = 3;
      const label = `${MULTIPLIERS[i]}x`;
      ctx.strokeText(label, x, y - sh * 0.65);
      ctx.fillText(label, x, y - sh * 0.65);
    }

    // 5. Kangaroo position
    const targetIdx = Math.max(0, Math.min(count - 1, state.step));
    const activeStone = stones[targetIdx] || { x: w * 0.5, y: startY };
    const jumpLift = state.jumpAnim > 0 ? Math.sin(state.jumpAnim * Math.PI) * 46 : 0;
    const fallDrop = state.phase === 'falling' ? state.fallOffset : 0;

    const kx = state.step === 0 && state.phase === 'idle' ? w * 0.5 : activeStone.x;
    const ky = (state.step === 0 && state.phase === 'idle' ? startY + 28 : activeStone.y) - jumpLift + fallDrop;

    const kKey =
      state.phase === 'falling' && this.loaded.kangarooFall
        ? 'kangarooFall'
        : state.jumpAnim > 0 && this.loaded.kangarooJump
          ? 'kangarooJump'
          : 'kangarooIdle';

    if (this.loaded[kKey] && this.images[kKey]) {
      const kw = 90;
      const kh = 104;
      ctx.drawImage(this.images[kKey], kx - kw / 2, ky - kh + 12, kw, kh);
    } else {
      ctx.font = '44px serif';
      ctx.textAlign = 'center';
      ctx.fillText('🦘', kx, ky - 8);
    }

    // 6. Splash effect on fall
    if (state.splashAlpha > 0 && this.loaded.splash && this.images.splash) {
      ctx.globalAlpha = state.splashAlpha;
      ctx.drawImage(this.images.splash, kx - 55, ky - 35, 110, 70);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }
}
