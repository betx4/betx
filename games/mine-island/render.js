import { ASSET_VERSION, MULTIPLIERS, assetCandidates } from './assets-manifest.js';

export class GameRenderer {
  constructor(canvas, version = ASSET_VERSION) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    this.version = version;
    this.images = {};
    this.loaded = {};
    this.loadAll();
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
}
