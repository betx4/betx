  loadAll() {
    const keys = [
      'bg', 'kangarooIdle', 'kangarooJump', 'kangarooFall',
      'stone', 'crackedStone', 'barrel', 'splash',
      'surfboard', 'logo', 'leaves',
    ];
    keys.forEach((key) => {
      const primaryUrl = assetUrl(key, this.version);
      const pngFallbackUrl = primaryUrl.replace(/\.webp(\?|$)/i, '.png$1');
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
      img.onerror = () => {
        if (!img.dataset.retriedPng && pngFallbackUrl !== primaryUrl) {
          img.dataset.retriedPng = '1';
          img.src = pngFallbackUrl;
        }
      };
      img.src = primaryUrl;
      this.images[key] = img;
    });
  }
