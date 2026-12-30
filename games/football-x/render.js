(function () {
  const PLAYERS = [
    { name: "Striker", jersey: "#1d4ed8", shorts: "#1e3a8a", socks: "#dc2626", skin: "#4a2c1d", hair: "#111827" },
    { name: "Samba", jersey: "#facc15", shorts: "#2563eb", socks: "#facc15", skin: "#c68642", hair: "#451a03" },
    { name: "Blaze", jersey: "#f97316", shorts: "#f8fafc", socks: "#f97316", skin: "#d99b66", hair: "#29150b" },
    { name: "Pulse", jersey: "#2563eb", shorts: "#f8fafc", socks: "#2563eb", skin: "#f1c27d", hair: "#1f2937" },
    { name: "Spark", jersey: "#38bdf8", shorts: "#1d4ed8", socks: "#7dd3fc", skin: "#e0ac69", hair: "#b45309" }
  ];

  class FootballXRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.players = PLAYERS;
      this.resize();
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
      ctx.strokeStyle = "rgba(255,255,255,0.08)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.88, w * 0.44, h * 0.08, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    drawPlayer(ctx, x, y, scale, p, state) {
      const kicking = state.holding;
      const bounce = kicking ? Math.abs(Math.sin(state.kickPhase)) * -10 : 0;
      const legLift = kicking ? Math.max(0, Math.sin(state.kickPhase)) * 26 : 0;

      ctx.save();
      ctx.translate(x, y + bounce);
      ctx.scale(scale, scale);

      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.beginPath();
      ctx.ellipse(0, 8 - bounce, 42, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = p.skin;
      ctx.lineWidth = 11;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-14, -46);
      ctx.lineTo(-20, -6);
      ctx.stroke();

      ctx.strokeStyle = p.socks;
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(-19, -22);
      ctx.lineTo(-20, -6);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.ellipse(-26, -2, 14, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = p.skin;
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(14, -46);
      ctx.lineTo(24 + legLift * 0.3, -6 - legLift);
      ctx.stroke();
      ctx.strokeStyle = p.socks;
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(19 + legLift * 0.15, -22 - legLift * 0.5);
      ctx.lineTo(24 + legLift * 0.3, -6 - legLift);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.ellipse(30 + legLift * 0.3, -2 - legLift, 14, 6, -0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = p.shorts;
      ctx.beginPath();
      ctx.roundRect(-24, -66, 48, 28, 8);
      ctx.fill();

      ctx.fillStyle = p.jersey;
      ctx.beginPath();
      ctx.roundRect(-26, -118, 52, 56, 12);
      ctx.fill();

      ctx.strokeStyle = p.skin;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(-24, -104);
      ctx.lineTo(-42, -74 + (kicking ? -10 : 0));
      ctx.moveTo(24, -104);
      ctx.lineTo(42, -74 + (kicking ? -10 : 0));
      ctx.stroke();

      ctx.fillStyle = p.skin;
      ctx.beginPath();
      ctx.arc(0, -142, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = p.hair;
      ctx.beginPath();
      ctx.arc(0, -148, 23, Math.PI, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(-7, -142, 3.5, 0, Math.PI * 2);
      ctx.arc(7, -142, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#111";
      ctx.beginPath();
      ctx.arc(-7, -142, 1.8, 0, Math.PI * 2);
      ctx.arc(7, -142, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, -134, 7, 0.15, Math.PI - 0.15);
      ctx.stroke();

      ctx.restore();
    }

    drawBall(ctx, x, y, r, rot) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#1f2937";
      ctx.stroke();

      ctx.fillStyle = "#1f2937";
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, r * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawScene(state) {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      ctx.clearRect(0, 0, w, h);

      this.drawPitch(ctx, w, h);

      const p = this.players[state.playerIndex];
      const baseScale = Math.min(1.15, Math.max(0.75, h / 460));
      const px = w * 0.48;
      const py = h * 0.88;

      this.drawPlayer(ctx, px, py, baseScale, p, state);

      let bx = px - 2 * baseScale;
      let by = py - 8 * baseScale;
      let rot = 0;

      if (state.holding) {
        const arc = Math.abs(Math.sin(state.kickPhase));
        bx = px + 34 * baseScale;
        by = py - (42 + arc * 76) * baseScale;
        rot = state.time * 9;
      } else if (state.crashed) {
        bx = px + 56 * baseScale;
        by = py - 2 * baseScale;
        rot = 1.4;
      }

      this.drawBall(ctx, bx, by, 18 * baseScale, rot);
    }
  }

  window.FootballXRenderer = FootballXRenderer;
})();
