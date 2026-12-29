window.CricketRender = (() => {
  const canvas = document.getElementById('cricketCanvas');
  const ctx = canvas.getContext('2d');

  const playerImg = new Image();
  let playerReady = false;
  playerImg.onload = () => { playerReady = true; };
  playerImg.src = './player.png';

  const sparks = [];
  const crowd = Array.from({ length: 90 }, (_, i) => ({
    x: (i * 29) % 100,
    y: 26 + ((i * 17) % 24),
    hue: i % 3 === 0 ? '#fde047' : i % 2 === 0 ? '#93c5fd' : '#fca5a5',
    ph: i * 0.6
  }));

  let ballAngle = 0;
  let swingProgress = 0;
  let lastPhase = 'WAITING';
  let currentPhase = 'WAITING';
  let currentMult = 1.0;

  function resize() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, r.width * dpr);
    canvas.height = Math.max(1, r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  function drawFloodlight(x, y, dir, pulse) {
    ctx.save();
    const beam = ctx.createLinearGradient(x, y, x + dir * 130, y + 170);
    beam.addColorStop(0, `rgba(224,242,254,${0.28 + pulse * 0.1})`);
    beam.addColorStop(1, 'rgba(224,242,254,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dir * 185, y + 190);
    ctx.lineTo(x - dir * 20, y + 190);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x - 16, y - 8, 32, 16);
    ctx.fillStyle = '#f8fafc';
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.fillRect(x - 13 + c * 7, y - 5 + r * 6, 5, 4);
      }
    }
    ctx.restore();
  }

  function drawStumps(x, y, h) {
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.2;
    [-4, 0, 4].forEach(dx => {
      ctx.beginPath();
      ctx.moveTo(x + dx, y);
      ctx.lineTo(x + dx, y - h);
      ctx.stroke();
    });
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 5, y - h);
    ctx.lineTo(x + 5, y - h);
    ctx.stroke();
  }

  function drawBatsmanFallback(x, y, swing) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = '#f1f5f9';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, -18);
    ctx.lineTo(-9, 0);
    ctx.moveTo(4, -18);
    ctx.lineTo(8, 0);
    ctx.stroke();
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.roundRect(-9, -36, 18, 20, 5);
    ctx.fill();
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.arc(0, -44, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(6, -28);
    ctx.rotate(-1.25 + swing * 2.1);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-2, -32, 6, 30);
    ctx.restore();
    ctx.restore();
  }

  function drawBatsmanSprite(x, y, swing, phase, t) {
    if (!playerReady) {
      drawBatsmanFallback(x + 12, y - 6, swing);
      return;
    }
    const h = Math.min(138, canvas.clientHeight * 0.58);
    const w = h * (playerImg.width / playerImg.height || 1);
    const bob = phase === 'FLYING' ? Math.sin(t * 0.014) * 3 : 0;
    const tilt = -0.06 + swing * 0.28;

    ctx.save();
    ctx.translate(x, y + bob);
    ctx.rotate(tilt);
    ctx.drawImage(playerImg, -w * 0.45, -h * 0.88, w, h);
    ctx.restore();
  }

  function update(phase, mult) {
    if (phase === 'FLYING' && lastPhase !== 'FLYING') {
      swingProgress = 1;
    }
    if (phase === 'CRASHED' && lastPhase !== 'CRASHED') {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const bx = w * 0.82;
      const by = h * 0.28;
      for (let i = 0; i < 26; i++) {
        const a = (Math.PI * 2 * i) / 26;
        sparks.push({
          x: bx,
          y: by,
          vx: Math.cos(a) * (2.2 + Math.random() * 3.4),
          vy: Math.sin(a) * (2.2 + Math.random() * 3.4),
          life: 1
        });
      }
    }
    lastPhase = phase;
    currentPhase = phase;
    currentMult = Number(mult || 1);
  }

  function draw(t) {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    swingProgress = Math.max(0, swingProgress - 0.045);

    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#050a18');
    sky.addColorStop(0.58, '#0f1f36');
    sky.addColorStop(1, '#092416');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Stadium bowl & crowd
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.62, w * 0.64, h * 0.34, 0, Math.PI, 0);
    ctx.fill();

    crowd.forEach(d => {
      const a = 0.25 + 0.55 * Math.abs(Math.sin(t * 0.004 + d.ph));
      ctx.globalAlpha = a;
      ctx.fillStyle = d.hue;
      ctx.fillRect((d.x / 100) * w, (d.y / 100) * h, 2.5, 2.5);
    });
    ctx.globalAlpha = 1;

    const pulse = Math.sin(t * 0.004);
    drawFloodlight(w * 0.14, h * 0.2, 1, pulse);
    drawFloodlight(w * 0.86, h * 0.2, -1, pulse);

    // Turf & pitch
    const turf = ctx.createLinearGradient(0, h * 0.58, 0, h);
    turf.addColorStop(0, '#15803d');
    turf.addColorStop(1, '#09381c');
    ctx.fillStyle = turf;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 1.06, w * 0.72, h * 0.45, 0, Math.PI, 0);
    ctx.fill();

    ctx.fillStyle = '#c8aa72';
    ctx.beginPath();
    ctx.moveTo(w * 0.42, h * 0.72);
    ctx.lineTo(w * 0.58, h * 0.72);
    ctx.lineTo(w * 0.68, h);
    ctx.lineTo(w * 0.32, h);
    ctx.closePath();
    ctx.fill();

    drawStumps(w * 0.16, h * 0.86, 18);
    drawStumps(w * 0.82, h * 0.82, 16);
    drawBatsmanSprite(w * 0.24, h * 0.94, swingProgress, currentPhase, t);

    // Ball trajectory
    const prog =
      currentPhase === 'FLYING'
        ? Math.min(1, (currentMult - 1) / 4.5)
        : currentPhase === 'CRASHED'
          ? 1
          : 0.12;
    const sx = w * 0.36;
    const sy = h * 0.72;
    const bx = w * (0.36 + prog * 0.48);
    const by = h * (0.72 - Math.pow(prog, 0.72) * 0.52) + (currentPhase === 'FLYING' ? Math.sin(t * 0.012) * 5 : 0);

    if (currentPhase !== 'WAITING') {
      const trailGrad = ctx.createLinearGradient(sx, sy, bx, by);
      trailGrad.addColorStop(0, 'rgba(249,115,22,0.08)');
      trailGrad.addColorStop(1, currentPhase === 'CRASHED' ? '#ef4444' : '#fbbf24');
      ctx.strokeStyle = trailGrad;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(w * 0.56, h * 0.18, bx, by);
      ctx.stroke();

      if (currentPhase === 'FLYING' && Math.random() < 0.75) {
        sparks.push({ x: bx, y: by, vx: -1.8 - Math.random() * 2.2, vy: (Math.random() - 0.5) * 2.4, life: 1 });
      }
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.04;
      if (p.life <= 0) { sparks.splice(i, 1); continue; }
      ctx.fillStyle = `rgba(251,191,36,${p.life})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3 * p.life + 1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Spinning cricket ball
    ballAngle += currentPhase === 'FLYING' ? 0.28 : 0.05;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(ballAngle);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 10, -0.7, 0.7);
    ctx.stroke();
    ctx.restore();

    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);

  return { update };
})();
