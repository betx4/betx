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

  const sparks = [];
  const callouts = [];
  const trail = [];
  const firedMilestones = new Set();

  let ballAngle = 0;
  let swingProgress = 0;
  let shake = 0;
  let flashAlpha = 0;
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

  function spawnBurst(x, y, color, count = 26, speed = 4.2) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
      const v = 1.4 + Math.random() * speed;
      sparks.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        size: 2 + Math.random() * 3.5,
        color,
        life: 1
      });
    }
  }

  function addCallout(text, color, yRatio = 0.3) {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    callouts.push({ text, color, x: w * 0.5, y: h * yRatio, life: 1 });
  }

  function getAuraColor(mult, phase) {
    if (phase === 'CRASHED') return '#ef4444';
    if (mult >= 10) return '#e879f9';
    if (mult >= 5) return '#fbbf24';
    if (mult >= 2) return '#4ade80';
    return '#38bdf8';
  }

  function update(phase, mult) {
    const m = Number(mult || 1);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;

    if (phase === 'FLYING' && lastPhase !== 'FLYING') {
      swingProgress = 1;
      shake = 8;
      flashAlpha = 0.42;
      trail.length = 0;
      firedMilestones.clear();
      spawnBurst(w * 0.34, h * 0.72, '#fde047', 22, 4.0);
      addCallout('CRACK!', '#fef08a', 0.52);
    }

    if (phase === 'FLYING') {
      if (m >= 4 && !firedMilestones.has(4)) {
        firedMilestones.add(4);
        shake = Math.max(shake, 5);
        addCallout('FOUR! 4.00x', '#4ade80', 0.28);
      }
      if (m >= 6 && !firedMilestones.has(6)) {
        firedMilestones.add(6);
        shake = Math.max(shake, 8);
        flashAlpha = 0.28;
        addCallout('SIX! 6.00x', '#fbbf24', 0.25);
      }
      if (m >= 10 && !firedMilestones.has(10)) {
        firedMilestones.add(10);
        shake = Math.max(shake, 10);
        flashAlpha = 0.35;
        addCallout('MEGA 10.00x!', '#e879f9', 0.24);
      }
    }

    if (phase === 'CRASHED' && lastPhase !== 'CRASHED') {
      shake = 14;
      flashAlpha = 0.52;
      const last = trail[trail.length - 1] || { x: w * 0.82, y: h * 0.26 };
      spawnBurst(last.x, last.y, '#ef4444', 36, 5.2);
      spawnBurst(last.x, last.y, '#fbbf24', 20, 3.4);
      addCallout('OUT!', '#f87171', 0.26);
    }

    lastPhase = phase;
    currentPhase = phase;
    currentMult = m;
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

  function drawBatsmanSprite(x, y, swing, phase, t) {
    if (!playerReady) return;
    const h = Math.min(148, canvas.clientHeight * 0.62);
    const w = h * (playerImg.width / playerImg.height || 1);
    const bob = phase === 'FLYING' ? Math.sin(t * 0.015) * 3 : Math.sin(t * 0.004) * 1.5;
    const tilt = -0.05 + swing * 0.34;

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.ellipse(x + 8, y - 4, 34, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(x, y + bob);
    ctx.rotate(tilt);
    ctx.drawImage(playerImg, -w * 0.45, -h * 0.9, w, h);
    ctx.restore();
  }

  function drawBowlerSprite(x, y, phase, t) {
    if (!bowlerReady) return;
    const h = Math.min(134, canvas.clientHeight * 0.55);
    const w = h * (bowlerImg.width / bowlerImg.height || 1);
    const runShift =
      phase === 'WAITING' ? Math.sin(t * 0.008) * 14 :
      phase === 'FLYING' ? 16 : -8;
    const strideBob = phase === 'WAITING' ? Math.abs(Math.sin(t * 0.014)) * 5 : 0;

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(x + runShift, y - 4, 24, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(x + runShift, y - strideBob);
    ctx.drawImage(bowlerImg, -w * 0.5, -h * 0.9, w, h);
    ctx.restore();
  }

  function draw(t) {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const aura = getAuraColor(currentMult, currentPhase);

    swingProgress = Math.max(0, swingProgress - 0.04);
    shake = Math.max(0, shake * 0.88 - 0.15);
    flashAlpha = Math.max(0, flashAlpha - 0.03);

    const sxOff = (Math.random() - 0.5) * shake * 2;
    const syOff = (Math.random() - 0.5) * shake * 2;

    ctx.save();
    ctx.translate(sxOff, syOff);

    if (stadiumReady) {
      const ir = stadiumImg.width / stadiumImg.height;
      const cr = w / h;
      let dw = w, dh = h, dx = 0, dy = 0;
      if (ir > cr) { dh = h; dw = h * ir; dx = (w - dw) * 0.5; }
      else { dw = w; dh = w / ir; dy = (h - dh) * 0.5; }
      ctx.drawImage(stadiumImg, dx, dy, dw, dh);
      const vig = ctx.createRadialGradient(w * 0.5, h * 0.45, h * 0.15, w * 0.5, h * 0.5, w * 0.72);
      vig.addColorStop(0, 'rgba(0,0,0,0.08)');
      vig.addColorStop(1, 'rgba(2,6,23,0.58)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
    } else {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#050a18');
      sky.addColorStop(0.6, '#0f1f36');
      sky.addColorStop(1, '#092416');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
    }

    const centerGlow = ctx.createRadialGradient(w * 0.5, h * 0.44, 6, w * 0.5, h * 0.44, h * 0.42);
    centerGlow.addColorStop(0, aura + '33');
    centerGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = centerGlow;
    ctx.fillRect(0, 0, w, h);

    drawStumps(w * 0.14, h * 0.88, 20);
    drawStumps(w * 0.86, h * 0.84, 18);
    drawBowlerSprite(w * 0.72, h * 0.92, currentPhase, t);
    drawBatsmanSprite(w * 0.24, h * 0.96, swingProgress, currentPhase, t);

    const prog =
      currentPhase === 'FLYING' ? Math.min(1, (currentMult - 1) / 5) :
      currentPhase === 'CRASHED' ? 1 : 0.12;
    const startX = w * 0.35;
    const startY = h * 0.72;
    const bx = w * (0.35 + prog * 0.49);
    const by = h * (0.72 - Math.pow(prog, 0.72) * 0.52) + (currentPhase === 'FLYING' ? Math.sin(t * 0.013) * 5 : 0);

    if (currentPhase === 'FLYING') {
      trail.push({ x: bx, y: by });
      if (trail.length > 36) trail.shift();
      if (Math.random() < 0.85) {
        sparks.push({
          x: bx, y: by,
          vx: -1.8 - Math.random() * 2.4,
          vy: (Math.random() - 0.5) * 2.2,
          size: 1.8 + Math.random() * 2.5,
          color: Math.random() < 0.5 ? '#fde047' : aura,
          life: 1
        });
      }
    }

    if (currentPhase !== 'WAITING') {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = aura + '44';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.quadraticCurveTo(w * 0.56, h * 0.18, bx, by);
      ctx.stroke();

      ctx.strokeStyle = aura;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.quadraticCurveTo(w * 0.56, h * 0.18, bx, by);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255,255,255,0.88)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.quadraticCurveTo(w * 0.56, h * 0.18, bx, by);
      ctx.stroke();
      ctx.restore();
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.038;
      if (p.life <= 0) { sparks.splice(i, 1); continue; }
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ballAngle += currentPhase === 'FLYING' ? 0.3 : 0.05;
    ctx.save();
    ctx.translate(bx, by);
    const bh = ctx.createRadialGradient(0, 0, 6, 0, 0, 26);
    bh.addColorStop(0, aura + 'aa');
    bh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bh;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(ballAngle);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(0, 0, 13.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 10, -0.75, 0.75);
    ctx.stroke();
    ctx.restore();

    for (let i = callouts.length - 1; i >= 0; i--) {
      const c = callouts[i];
      c.y -= 0.75;
      c.life -= 0.018;
      if (c.life <= 0) { callouts.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = c.life;
      ctx.font = '900 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000';
      ctx.fillText(c.text, c.x + 2, c.y + 2);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y);
      ctx.restore();
    }

    if (flashAlpha > 0) {
      ctx.fillStyle = currentPhase === 'CRASHED'
        ? `rgba(239,68,68,${flashAlpha})`
        : `rgba(255,255,255,${flashAlpha})`;
      ctx.fillRect(-20, -20, w + 40, h + 40);
    }

    ctx.restore();
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);

  return { update };
})();
