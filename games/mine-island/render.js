import { ASSET_VERSION, MULTIPLIERS, assetUrl } from './assets-manifest.js';

export class GameRenderer {
  constructor(canvas, version = ASSET_VERSION) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.version = version;
    this.images = {};
    this.loaded = {};
    this.loadAll();
  }

  loadAll() {
    Object.keys({
      bg: 1, kangarooIdle: 1, kangarooJump: 1, kangarooFall: 1,
      stone: 1, crackedStone: 1, barrel: 1, splash: 1,
      surfboard: 1, logo: 1, leaves: 1,
    }).forEach((key) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        this.loaded[key] = true;
        if (key === 'logo') {
          const el = document.getElementById('mi-logo-img');
          if (el) el.src = img.src;
        }
        if (key === 'leaves') {
          const el = document.getElementById('mi-leaves-img');
          if (el) el.src = img.src;
        }
      };
      img.src = assetUrl(key, this.version);
      this.images[key] = img;
    });
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width * dpr));
    const h = Math.max(1, Math.floor(rect.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    return { w: this.canvas.width, h: this.canvas.height, dpr };
  }

  getStonePoints(w, h, time) {
    // Steep perspective S-curve matching the studio reference
    const curve = [
      { x: 0.56, y: 0.62, s: 1.05 },
      { x: 0.62, y: 0.55, s: 0.86 },
      { x: 0.67, y: 0.49, s: 0.70 },
      { x: 0.69, y: 0.435, s: 0.58 },
      { x: 0.66, y: 0.388, s: 0.48 },
      { x: 0.59, y: 0.348, s: 0.40 },
      { x: 0.52, y: 0.314, s: 0.33 },
      { x: 0.46, y: 0.285, s: 0.28 },
      { x: 0.41, y: 0.260, s: 0.23 },
      { x: 0.36, y: 0.238, s: 0.19 },
    ];
    return curve.map((pt, i) => ({
      index: i,
      mult: MULTIPLIERS[i],
      x: w * pt.x,
      y: h * pt.y + Math.sin(time * 2.1 + i * 0.7) * (2.5 * pt.s),
      scale: pt.s,
    }));
  }

  draw(state, timeSec) {
    const { w, h, dpr } = this.resize();
    const ctx = this.ctx;
    ctx.clearRect(0, 0, w, h);

    // 1. Background cover
    if (this.loaded.bg) {
      const bg = this.images.bg;
      const scale = Math.max(w / bg.naturalWidth, h / bg.naturalHeight);
      const dw = bg.naturalWidth * scale;
      const dh = bg.naturalHeight * scale;
      ctx.drawImage(bg, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#2ea4f2');
      grad.addColorStop(0.62, '#1896d6');
      grad.addColorStop(0.63, '#f3ca6b');
      grad.addColorStop(1, '#e1a838');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    // 2. Parallax TNT barrels (clamped away from the kangaroo)
    const barrels = [
      { x: 0.39, y: 0.42, s: 0.24, alpha: 0.65, phase: 0.4 },
      { x: 0.49, y: 0.47, s: 0.36, alpha: 0.85, phase: 1.8 },
      { x: 0.16, y: 0.45, s: 0.42, alpha: 0.90, phase: 2.9 },
      { x: 0.29, y: 0.62, s: 0.56, alpha: 1.00, phase: 1.1 },
    ];
    for (const b of barrels) {
      const bx = w * b.x;
      const by = h * b.y + Math.sin(timeSec * 2.2 + b.phase) * 5 * dpr;
      const size = Math.min(w, h) * 0.22 * b.s;
      ctx.save();
      ctx.globalAlpha = b.alpha;
      if (this.loaded.barrel) {
        ctx.drawImage(this.images.barrel, bx - size * 0.5, by - size * 0.5, size, size);
      }
      ctx.restore();
    }

    // 3. Surfboard + Toucan
    if (this.loaded.surfboard) {
      const sbW = w * 0.22;
      const sbH = sbW * 1.45;
      ctx.drawImage(this.images.surfboard, w * 0.04, h * 0.45, sbW, sbH);
    }

    // 4. Stones + Multiplier Labels
    const stones = this.getStonePoints(w, h, timeSec);
    for (const s of stones) {
      const broken = state.brokenSteps.includes(s.index);
      const imgKey = broken ? 'crackedStone' : 'stone';
      const sw = w * 0.31 * s.scale;
      const sh = sw;

      if (this.loaded[imgKey]) {
        ctx.drawImage(this.images[imgKey], s.x - sw * 0.5, s.y - sh * 0.45, sw, sh);
      }

      const fontPx = Math.max(11, Math.round(30 * s.scale * dpr * 0.65));
      ctx.save();
      ctx.font = `700 ${fontPx}px Fredoka, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.lineWidth = Math.max(2, fontPx * 0.16);
      ctx.strokeStyle = 'rgba(11, 56, 94, 0.72)';
      ctx.fillStyle = state.step > s.index ? '#ffe566' : '#ffffff';
      const labelY = s.y - sh * 0.26;
      ctx.strokeText(`${s.mult}x`, s.x, labelY);
      ctx.fillText(`${s.mult}x`, s.x, labelY);
      ctx.restore();
    }

    // 5. Kangaroo Position & Sprite
    let kx = w * 0.29;
    let ky = h * 0.67;
    let kScale = 0.34;
    let spriteKey = 'kangarooIdle';

    if (state.phase === 'falling') {
      spriteKey = 'kangarooFall';
      const targetStone = stones[Math.max(0, Math.min(stones.length - 1, state.step))];
      kx = targetStone ? targetStone.x : w * 0.45;
      ky = (targetStone ? targetStone.y : h * 0.55) + state.fallOffset * dpr;
      kScale = targetStone ? Math.max(0.20, 0.34 * targetStone.scale) : 0.28;
    } else if (state.step > 0 && state.step <= stones.length) {
      const cur = stones[state.step - 1];
      kx = cur.x;
      ky = cur.y - 12 * dpr;
      kScale = Math.max(0.18, 0.34 * cur.scale);
    }

    if (state.jumpAnim > 0) {
      spriteKey = 'kangarooJump';
      const prev = state.step > 1 ? stones[state.step - 2] : { x: w * 0.29, y: h * 0.67, scale: 1 };
      const next = stones[Math.min(stones.length - 1, Math.max(0, state.step - 1))];
      const t = 1 - state.jumpAnim;
      kx = prev.x + (next.x - prev.x) * t;
      ky = prev.y + (next.y - prev.y) * t - Math.sin(t * Math.PI) * 58 * dpr;
      kScale = Math.max(0.18, 0.34 * (prev.scale + (next.scale - prev.scale) * t));
    }

    const kSize = w * kScale;
    if (this.loaded[spriteKey]) {
      ctx.drawImage(this.images[spriteKey], kx - kSize * 0.5, ky - kSize * 0.72, kSize, kSize);
    }

    // 6. Splash FX on loss
    if (state.splashAlpha > 0 && this.loaded.splash) {
      const spSize = kSize * 1.15;
      ctx.save();
      ctx.globalAlpha = Math.min(1, state.splashAlpha);
      ctx.drawImage(this.images.splash, kx - spSize * 0.5, ky - spSize * 0.35, spSize, spSize);
      ctx.restore();
    }
  }
}
