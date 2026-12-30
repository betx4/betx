class GameRenderer {
  constructor(canvas, manifest) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.manifest = manifest;
    this.images = {};
    this.cameraOffset = 0;
    this.loadImages();
    this.resize();
  }

  loadImages() {
    Object.entries(this.manifest.sprites).forEach(([key, src]) => {
      const img = new Image();
      img.src = src;
      img.onload = () => {
        this.images[key] = img;
      };
    });
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(300, rect.width);
    this.height = Math.max(360, rect.height);
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  getStonePosition(index) {
    const total = this.manifest.multipliers.length;
    const progress = index / (total - 1);
    const startX = this.width * 0.58;
    const endX = this.width * 0.36;
    const sway = Math.sin(progress * Math.PI * 1.6) * (this.width * 0.16);
    const x = startX + (endX - startX) * progress + sway * (1 - progress * 0.4);

    const startY = this.height * 0.78;
    const totalClimb = this.height * 1.35;
    const worldY = startY - progress * totalClimb;
    const scale = Math.max(0.68, 1 - progress * 0.25);
    return { x, worldY, scale };
  }

  updateCamera(state) {
    const targetStep = state.animating ? state.pendingStep : Math.max(0, state.step);
    if (state.step < 0 && !state.animating) {
      this.cameraOffset += (0 - this.cameraOffset) * 0.14;
      return;
    }
    const pos = this.getStonePosition(targetStep);
    const desiredOffset = Math.max(0, this.height * 0.62 - pos.worldY);
    this.cameraOffset += (desiredOffset - this.cameraOffset) * 0.12;
  }

  drawScene(state) {
    this.updateCamera(state);

    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const t = state.time;
    const cam = this.cameraOffset;

    ctx.clearRect(0, 0, w, h);

    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.45);
    sky.addColorStop(0, "#4ec3ff");
    sky.addColorStop(1, "#c8f2ff");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    const parallaxY = cam * 0.22;
    ctx.fillStyle = "#4d9cb5";
    ctx.beginPath();
    ctx.moveTo(0, h * 0.33 + parallaxY);
    ctx.quadraticCurveTo(w * 0.25, h * 0.2 + parallaxY, w * 0.52, h * 0.32 + parallaxY);
    ctx.quadraticCurveTo(w * 0.8, h * 0.22 + parallaxY, w, h * 0.33 + parallaxY);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    const oceanTop = Math.max(0, h * 0.32 + parallaxY);
    const ocean = ctx.createLinearGradient(0, oceanTop, 0, h);
    ocean.addColorStop(0, "#24b5db");
    ocean.addColorStop(0.6, "#1197c9");
    ocean.addColorStop(1, "#0b6f9c");
    ctx.fillStyle = ocean;
    ctx.fillRect(0, oceanTop, w, h - oceanTop);

    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const y = oceanTop + 24 + i * (h * 0.09);
      ctx.beginPath();
      for (let x = 0; x <= w; x += 24) {
        const wy = y + Math.sin(x * 0.025 + t * 2 + i) * 3;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }

    const beachY = h * 0.8 + cam * 0.85;
    if (beachY < h + 120) {
      ctx.fillStyle = "#f4d38a";
      ctx.beginPath();
      ctx.moveTo(0, beachY);
      ctx.quadraticCurveTo(w * 0.38, beachY - 26, w, beachY + 55);
      ctx.lineTo(w, h + 160);
      ctx.lineTo(0, h + 160);
      ctx.closePath();
      ctx.fill();

      this.drawSurfboard(w * 0.1, beachY - 35);
    }

    const barrels = [
      { x: w * 0.22, worldY: h * 0.54, s: 0.9 },
      { x: w * 0.82, worldY: h * 0.44, s: 0.78 },
      { x: w * 0.26, worldY: h * 0.08, s: 0.82 },
      { x: w * 0.78, worldY: -h * 0.25, s: 0.76 }
    ];
    barrels.forEach((b, i) => {
      const screenY = b.worldY + cam + Math.sin(t * 2.2 + i) * 4;
      if (screenY > -80 && screenY < h + 80) {
        this.drawBarrel(b.x, screenY, b.s);
      }
    });

    const mults = this.manifest.multipliers;
    for (let i = mults.length - 1; i >= 0; i--) {
      const pos = this.getStonePosition(i);
      const screenY = pos.worldY + cam;
      if (screenY < -90 || screenY > h + 90) continue;

      const isCurrent = i === state.step;
      const isCracked = state.crackedStep === i;
      const isPassed = i < state.step;
      this.drawStone(pos.x, screenY, pos.scale, `${mults[i]}x`, isCurrent, isCracked, isPassed);
    }

    const kPos = this.getKangarooPosition(state);
    this.drawKangaroo(kPos.x, kPos.y, kPos.scale, kPos.jumping);
  }

  getKangarooPosition(state) {
    const cam = this.cameraOffset;
    if (state.step < 0 && !state.animating) {
      return {
        x: this.width * 0.28,
        y: this.height * 0.82 + cam * 0.85,
        scale: 1,
        jumping: false
      };
    }

    if (state.animating && state.animFrom && state.animTo) {
      const p = state.animProgress;
      const x = state.animFrom.x + (state.animTo.x - state.animFrom.x) * p;
      const fromScreenY = state.animFrom.worldY + cam;
      const toScreenY = state.animTo.worldY + cam;
      const linearY = fromScreenY + (toScreenY - fromScreenY) * p;
      const arc = Math.sin(p * Math.PI) * 68;
      const scale = state.animFrom.scale + (state.animTo.scale - state.animFrom.scale) * p;
      return { x, y: linearY - arc, scale, jumping: true };
    }

    const target = this.getStonePosition(Math.max(0, state.step));
    return {
      x: target.x,
      y: target.worldY + cam - 16 * target.scale,
      scale: target.scale,
      jumping: false
    };
  }

  drawStone(x, y, scale, label, isCurrent, isCracked, isPassed) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    if (isCracked && this.images.crackedStone) {
      ctx.drawImage(this.images.crackedStone, -58, -28, 116, 56);
    } else if (this.images.stone) {
      ctx.drawImage(this.images.stone, -58, -28, 116, 56);
    } else {
      ctx.fillStyle = isCracked ? "#7b4338" : isCurrent ? "#ffe082" : isPassed ? "#b0e8c2" : "#d8bc8c";
      ctx.strokeStyle = isCracked ? "#ff5c5c" : isCurrent ? "#ffffff" : "#7d5b2d";
      ctx.lineWidth = isCurrent ? 4 : 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 4, 52, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.font = "900 22px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#083e63";
    ctx.strokeText(label, 0, -2);
    ctx.fillStyle = isCracked ? "#ff7a7a" : "#ffffff";
    ctx.fillText(label, 0, -2);
    ctx.restore();
  }

  drawBarrel(x, y, scale) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    if (this.images.barrel) {
      ctx.drawImage(this.images.barrel, -24, -28, 48, 56);
    } else {
      ctx.fillStyle = "#8d4925";
      ctx.strokeStyle = "#3c1c0b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-20, -24, 40, 48, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#d93829";
      ctx.font = "900 11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("TNT", 0, 4);
    }
    ctx.restore();
  }

  drawSurfboard(x, y) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    if (this.images.surfboard) {
      ctx.drawImage(this.images.surfboard, -24, -68, 48, 110);
    } else {
      ctx.fillStyle = "#f9d448";
      ctx.strokeStyle = "#118596";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, -14, 18, 56, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  drawKangaroo(x, y, scale, jumping) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    if (this.images.kangaroo) {
      ctx.drawImage(this.images.kangaroo, -34, -64, 68, 72);
    } else {
      ctx.fillStyle = "#d27d2d";
      ctx.beginPath();
      ctx.ellipse(0, -22, 18, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#5ee05c";
      ctx.fillRect(-13, -32, 26, 18);
      ctx.fillStyle = "#d27d2d";
      ctx.beginPath();
      ctx.arc(8, -46, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(3, -62, 4, 10, -0.2, 0, Math.PI * 2);
      ctx.ellipse(11, -61, 4, 10, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#b8641c";
      ctx.lineWidth = 7;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-14, -10);
      ctx.quadraticCurveTo(-34, jumping ? -2 : 4, -40, jumping ? 10 : 6);
      ctx.stroke();
    }
    ctx.restore();
  }
}

window.GameRenderer = GameRenderer;
