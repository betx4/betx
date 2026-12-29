window.CricketRender = (() => {
  const canvas = document.getElementById('cricketCanvas');
  const ctx = canvas.getContext('2d');

  const stadiumImg = new Image();
  let stadiumReady = false;
  stadiumImg.onload = () => { stadiumReady = true; };
  stadiumImg.src = './stadium.png';

  const playerImg = new Image();
  let playerReady = false;
  playerImg.onload = () => { playerReady = true; };
  playerImg.src = './player.png';

  const bowlerImg = new Image();
  let bowlerReady = false;
  bowlerImg.onload = () => { bowlerReady = true; };
  bowlerImg.src = './bowler.png';

  const particles = [];
  const shockwaves = [];
  const callouts = [];
  const trailPoints = [];
  const firedMilestones = new Set();

  let targetMults = [0, 0];
  let currentPhase = 'WAITING';
  let lastPhase = 'WAITING';
  let currentMult = 1.0;
  let phaseElapsed = 0;
  let lastFrame = performance.now();

  let swingTimer = 0;
  let shake = 0;
  let flash = 0;
  let camZoom = 1;
  let ballAngle = 0;
  const hitAnchor = { x: 0.34, y: 0.72 };

  function resize() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, r.width * dpr);
    canvas.height = Math.max(1, r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  function setTargets(arr) {
    targetMults = Array.isArray(arr) ? [Number(arr[0] || 0), Number(arr[1] || 0)] : [0, 0];
  }

  function spawnParticles(x, y, count, palette, speedMin, speedMax, lifeDecay = 0.028) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      particles.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 0.8,
        gravity: 0.09,
        size: 2 + Math.random() * 4,
        color: palette[i % palette.length],
        life: 1,
        decay: lifeDecay + Math.random() * 0.015
      });
    }
  }

  function addCallout(text, color, sub = '') {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    callouts.push({ text, sub, color, x: w * 0.5, y: h * 0.3, life: 1, scale: 0.5 });
  }

  function getTheme(mult, phase) {
    if (phase === 'CRASHED') return { main: '#ef4444', glow: 'rgba(239,68,68,0.45)', core: '#fecaca' };
    if (mult >= 10) return { main: '#e879f9', glow: 'rgba(232,121,249,0.42)', core: '#fae8ff' };
    if (mult >= 5) return { main: '#f59e0b', glow: 'rgba(245,158,11,0.42)', core: '#fef3c7' };
    if (mult >= 2) return { main: '#22c55e', glow: 'rgba(34,197,94,0.38)', core: '#dcfce7' };
    return { main: '#38bdf8', glow: 'rgba(56,189,248,0.38)', core: '#e0f2fe' };
  }

  function cubicBezier(p0, p1, p2, p3, t) {
    const u = 1 - t;
    return (
      u * u * u * p0 +
      3 * u * u * t * p1 +
      3 * u * t * t * p2 +
      t * t * t * p3
    );
  }

  function update(phase, mult) {
    const m = Number(mult || 1);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;

    if (phase !== lastPhase) {
      phaseElapsed = 0;
      if (phase === 'FLYING') {
        swingTimer = 1;
        shake = 10;
        flash = 0.45;
        trailPoints.length = 0;
        firedMilestones.clear();
        shockwaves.push({ x: w * hitAnchor.x, y: h * hitAnchor.y, r: 8, maxR: 95, color: '#fde047', life: 1 });
        spawnParticles(w * hitAnchor.x, h * hitAnchor.y, 28, ['#ffffff', '#fde047', '#fb923c'], 1.8, 6.2, 0.032);
        addCallout('SWEET SPOT!', '#fde047', 'LAUNCHED');
      } else if (phase === 'CRASHED') {
        shake = 16;
        flash = 0.55;
        const last = trailPoints[trailPoints.length - 1] || { x: w * 0.82, y: h * 0.28 };
        shockwaves.push({ x: last.x, y: last.y, r: 10, maxR: 150, color: '#ef4444', life: 1 });
        spawnParticles(last.x, last.y, 46, ['#ef4444', '#f97316', '#fde047', '#ffffff'], 2.2, 7.8, 0.022);
        addCallout(m >= 5 ? 'MONSTER HIT!' : 'OUT!', '#f87171', `${m.toFixed(2)}x`);
      }
    }

    if (phase === 'FLYING') {
      const milestones = [
        [2, '2x', '#4ade80', 'ON FIRE'],
        [4, 'FOUR!', '#38bdf8', 'BOUNDARY'],
        [6, 'SIX!', '#fbbf24', 'MAX POWER'],
        [10, '10x MEGA!', '#e879f9', 'UNSTOPPABLE']
      ];
      for (const [val, label, col, sub] of milestones) {
        if (m >= val && !firedMilestones.has(val)) {
          firedMilestones.add(val);
          shake = Math.max(shake, val >= 6 ? 11 : 6);
          flash = Math.max(flash, val >= 6 ? 0.3 : 0.16);
          addCallout(label, col, sub);
        }
      }
    }

    lastPhase = phase;
    currentPhase = phase;
    currentMult = m;
  }

  function drawStadium(w, h, t) {
    if (stadiumReady) {
      const ir = stadiumImg.width / stadiumImg.height;
      const cr = w / h;
      let dw = w, dh = h, dx = 0, dy = 0;
      if (ir > cr) { dh = h; dw = h * ir; dx = (w - dw) * 0.5; }
      else { dw = w; dh = w / ir; dy = (h - dh) * 0.5; }
      ctx.drawImage(stadiumImg, dx, dy, dw, dh);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#050914');
      g.addColorStop(0.6, '#0d1b2e');
      g.addColorStop(1, '#082616');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    const sweepX = ((t * 0.00035) % 1) * w;
    const sweep = ctx.createLinearGradient(sweepX - 110, 0, sweepX + 110, h);
    sweep.addColorStop(0, 'rgba(255,255,255,0)');
    sweep.addColorStop(0.5, 'rgba(224,242,254,0.06)');
    sweep.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sweep;
    ctx.fillRect(0, 0, w, h);
  }

  function drawSpeedLines(w, h, intensity, color) {
    if (intensity <= 0.05) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = Math.min(0.28, intensity * 0.25);
    ctx.lineWidth = 1.6;
    const cx = w * 0.55;
    const cy = h * 0.42;
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2 + (performance.now() * 0.0004);
      const r1 = Math.max(w, h) * (0.36 + ((i * 19) % 10) * 0.02);
      const r2 = Math.max(w, h) * 0.85;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
      ctx.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBowler(w, h, t) {
    if (!bowlerReady) return;
    const bh = Math.min(132, h * 0.54);
    const bw = bh * (bowlerImg.width / bowlerImg.height || 1);
    let x = w * 0.78;
    let y = h * 0.88;
    let tilt = 0;

    if (currentPhase === 'WAITING') {
      const runT = (phaseElapsed % 1.4) / 1.4;
      x = w * (0.88 - runT * 0.16);
      y = h * 0.88 - Math.abs(Math.sin(t * 0.016)) * 6;
      tilt = -0.08;
    } else if (currentPhase === 'FLYING') {
      x = w * 0.74;
      y = h * 0.9 - Math.min(1, phaseElapsed * 2) * 4;
      tilt = 0.08;
    }

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(x, y - 2, 22, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.drawImage(bowlerImg, -bw * 0.5, -bh * 0.9, bw, bh);
    ctx.restore();
  }

  function drawBatsman(w, h, t) {
    if (!playerReady) return;
    const ph = Math.min(148, h * 0.62);
    const pw = ph * (playerImg.width / playerImg.height || 1);
    const x = w * 0.22;
    const y = h * 0.96;

    const swingEase = swingTimer > 0 ? Math.sin((1 - swingTimer) * Math.PI) : 0;
    const tilt =
      currentPhase === 'WAITING'
        ? -0.08 + Math.sin(t * 0.005) * 0.03
        : 0.22 - swingEase * 0.42;
    const bob = currentPhase === 'FLYING' ? Math.sin(t * 0.018) * 2.5 : 0;

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.ellipse(x + 8, y - 4, 34, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(x, y + bob);
    ctx.rotate(tilt);
    ctx.drawImage(playerImg, -pw * 0.45, -ph * 0.9, pw, ph);
    ctx.restore();
  }

  function drawTargetMarkers(w, h, theme) {
    const activeTargets = targetMults.filter(v => v >= 1.01);
    if (!activeTargets.length || currentPhase !== 'FLYING') return;
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.4;
    activeTargets.forEach((tgt, i) => {
      const ratio = Math.min(0.85, Math.max(0.15, (tgt - 1) / Math.max(currentMult * 1.35, 3)));
      const y = h * (0.76 - ratio * 0.56);
      ctx.strokeStyle = i === 0 ? 'rgba(74,222,128,0.55)' : 'rgba(251,191,36,0.55)';
      ctx.beginPath();
      ctx.moveTo(w * 0.12, y);
      ctx.lineTo(w * 0.92, y);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.fillStyle = theme.core;
      ctx.font = '800 10px system-ui, sans-serif';
      ctx.fillText(`AUTO ${tgt.toFixed(2)}x`, w * 0.78, y - 4);
      ctx.setLineDash([6, 6]);
    });
    ctx.restore();
  }

  function draw(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    phaseElapsed += dt;

    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const theme = getTheme(currentMult, currentPhase);

    swingTimer = Math.max(0, swingTimer - dt * 3.1);
    shake = Math.max(0, shake - dt * 28);
    flash = Math.max(0, flash - dt * 1.4);

    const targetZoom = currentPhase === 'FLYING' ? 1 + Math.min(0.08, (currentMult - 1) * 0.015) : 1;
    camZoom += (targetZoom - camZoom) * 0.08;

    ctx.save();
    ctx.translate(w * 0.5 + (Math.random() - 0.5) * shake * 1.6, h * 0.5 + (Math.random() - 0.5) * shake * 1.6);
    ctx.scale(camZoom, camZoom);
    ctx.translate(-w * 0.5, -h * 0.5);

    drawStadium(w, h, now);

    const speedIntensity = currentPhase === 'FLYING' ? Math.min(1, (currentMult - 1.5) / 6) : 0;
    drawSpeedLines(w, h, speedIntensity, theme.main);
    drawTargetMarkers(w, h, theme);

    drawBowler(w, h, now);
    drawBatsman(w, h, now);

    const p0x = w * 0.34, p0y = h * 0.72;
    const p1x = w * 0.48, p1y = h * 0.14;
    const p2x = w * 0.74, p2y = h * 0.08;
    const p3x = w * 0.88, p3y = h * 0.24;

    let progress = 0.05;
    if (currentPhase === 'WAITING') {
      const bowlT = (phaseElapsed % 1.4) / 1.4;
      progress = 0.02 + bowlT * 0.08;
    } else if (currentPhase === 'FLYING') {
      progress = Math.min(1, 0.08 + Math.log10(Math.max(1, currentMult)) * 0.92);
    } else {
      progress = 1;
    }

    const bx = cubicBezier(p0x, p1x, p2x, p3x, progress);
    const by = cubicBezier(p0y, p1y, p2y, p3y, progress) + (currentPhase === 'FLYING' ? Math.sin(now * 0.016) * 4 : 0);

    if (currentPhase === 'FLYING') {
      trailPoints.push({ x: bx, y: by });
      if (trailPoints.length > 42) trailPoints.shift();
      if (Math.random() < 0.8) {
        spawnParticles(bx, by, 1, [theme.core, theme.main, '#fde047'], 0.6, 2.2, 0.045);
      }
    }

    if (trailPoints.length > 1 && currentPhase !== 'WAITING') {
      for (let i = 1; i < trailPoints.length; i++) {
        const ratio = i / trailPoints.length;
        ctx.strokeStyle = theme.main;
        ctx.globalAlpha = ratio * 0.85;
        ctx.lineWidth = Math.max(2, ratio * 12);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(trailPoints[i - 1].x, trailPoints[i - 1].y);
        ctx.lineTo(trailPoints[i].x, trailPoints[i].y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.r += (sw.maxR - sw.r) * 0.14;
      sw.life -= 0.04;
      if (sw.life <= 0) { shockwaves.splice(i, 1); continue; }
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = sw.life * 0.8;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.life -= p.decay;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ballAngle += currentPhase === 'FLYING' ? 0.36 : 0.08;
    ctx.save();
    ctx.translate(bx, by);
    const halo = ctx.createRadialGradient(0, 0, 5, 0, 0, 32);
    halo.addColorStop(0, theme.glow);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(ballAngle);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 10, -0.75, 0.75);
    ctx.stroke();
    ctx.restore();

    for (let i = callouts.length - 1; i >= 0; i--) {
      const c = callouts[i];
      c.y -= 0.65;
      c.scale += (1 - c.scale) * 0.25;
      c.life -= 0.017;
      if (c.life <= 0) { callouts.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.max(0, c.life);
      ctx.translate(c.x, c.y);
      ctx.scale(c.scale, c.scale);
      ctx.font = '900 26px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#020617';
      ctx.fillText(c.text, 2, 2);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, 0, 0);
      if (c.sub) {
        ctx.font = '800 11px system-ui, sans-serif';
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(c.sub, 0, 16);
      }
      ctx.restore();
    }

    if (flash > 0) {
      ctx.fillStyle = currentPhase === 'CRASHED'
        ? `rgba(239,68,68,${flash})`
        : `rgba(255,255,255,${flash})`;
      ctx.fillRect(-40, -40, w + 80, h + 80);
    }

    ctx.restore();
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);

  return { update, setTargets };
})();
