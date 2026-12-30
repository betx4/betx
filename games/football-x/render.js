(function () {
  const FX_VER = "20261230_fx2";

  const PLAYERS = [
    { name: "Striker", tint: "none" },
    { name: "Samba", tint: "hue-rotate(-140deg) saturate(1.2)" },
    { name: "Blaze", tint: "hue-rotate(-175deg) saturate(1.25)" },
    { name: "Pulse", tint: "hue-rotate(15deg) saturate(1.1)" },
    { name: "Spark", tint: "hue-rotate(30deg) brightness(1.05)" }
  ];

  class FootballXRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.players = PLAYERS;
      this.sprites = {
        idle: this.loadImg(`./assets/player-idle.png?v=${FX_VER}`),
        juggle: this.loadImg(`./assets/player-juggle.png?v=${FX_VER}`)
      };
      this.resize();
    }

    loadImg(src) {
      const img = new Image();
      img.src = src;
      return img;
    }

    resize() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = Math.max(280, rect.width);
      this.height = Math.max(260, rect.height);
      this.canvas.width = Math.round(this.width * dpr);
      this.canvas.height = Math.round(this.height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    drawPitch(ctx, w, h) {
      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.04)";
      const stripeCount = 6;
      const baseH = h * 0.34;
      for (let i = 0; i < stripeCount; i += 2) {
        const y = h - baseH + (i / stripeCount) * baseH;
        ctx.fillRect(0, y, w, baseH / stripeCount);
      }
      ctx.strokeStyle = "rgba(255,255,255,0.1)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.88, w * 0.44, h * 0.08, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    drawScene(state) {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      ctx.clearRect(0, 0, w, h);

      this.drawPitch(ctx, w, h);

      const size = Math.min(w * 0.82, h * 0.74);
      const px = w * 0.5;
      const py = h * 0.91;

      if (state.crashed) {
        ctx.save();
        ctx.translate(px, py - 18);
        ctx.fillStyle = "rgba(0,0,0,0.28)";
        ctx.beginPath();
        ctx.ellipse(0, 18, 68, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        if (this.sprites.idle.complete && this.sprites.idle.naturalWidth > 0) {
          ctx.filter = this.players[state.playerIndex]?.tint || "none";
          ctx.globalAlpha = 0.92;
          ctx.drawImage(this.sprites.idle, -size * 0.45, -size * 0.58, size * 0.9, size * 0.72);
        }
        ctx.restore();
        return;
      }

      const sprite = state.holding ? this.sprites.juggle : this.sprites.idle;
      const bounce = state.holding ? Math.abs(Math.sin(state.kickPhase)) * -10 : 0;

      ctx.fillStyle = "rgba(0,0,0,0.24)";
      ctx.beginPath();
      ctx.ellipse(px, py - 4, size * 0.24, size * 0.045, 0, 0, Math.PI * 2);
      ctx.fill();

      if (sprite.complete && sprite.naturalWidth > 0) {
        ctx.save();
        ctx.filter = this.players[state.playerIndex]?.tint || "none";
        ctx.drawImage(sprite, px - size / 2, py - size + bounce, size, size);
        ctx.restore();
      }
    }
  }

  window.FootballXRenderer = FootballXRenderer;
})();
