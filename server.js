// --- Automatic Multiplayer Crash Engine (Aviator / CricketX) ---
const crashState = {
  roundId: 1001,
  phase: 'WAITING', // 'WAITING' | 'FLYING' | 'CRASHED'
  multiplier: 1.00,
  crashPoint: 2.00,
  countdown: 6,
  history: [],
  bets: new Map() // user -> { user, bet, cashedOut, cashoutMult, payout }
};

const sseClients = new Set();

function generateCrashPoint() {
  // ~3% instant crash at 1.00x, standard house-edge curve
  const r = Math.random();
  if (r < 0.03) return 1.00;
  return Math.max(1.01, Number((0.97 / (1 - r)).toFixed(2)));
}

function broadcastCrashState() {
  const payload = `data: ${JSON.stringify({
    roundId: crashState.roundId,
    phase: crashState.phase,
    multiplier: crashState.multiplier,
    countdown: crashState.countdown,
    history: crashState.history.slice(0, 12),
    activeBets: Array.from(crashState.bets.values())
  })}\n\n`;
  for (const res of sseClients) {
    res.write(payload);
  }
}

// Start a new round automatically
function startWaitingPhase() {
  crashState.roundId += 1;
  crashState.phase = 'WAITING';
  crashState.multiplier = 1.00;
  crashState.crashPoint = generateCrashPoint();
  crashState.countdown = 6;
  crashState.bets.clear();
  broadcastCrashState();

  const waitTimer = setInterval(() => {
    crashState.countdown -= 1;
    broadcastCrashState();
    if (crashState.countdown <= 0) {
      clearInterval(waitTimer);
      startFlyingPhase();
    }
  }, 1000);
}

function startFlyingPhase() {
  crashState.phase = 'FLYING';
  const startTime = Date.now();

  const flyTimer = setInterval(() => {
    const elapsedSec = (Date.now() - startTime) / 1000;
    // Exponential multiplier curve
    crashState.multiplier = Number(Math.pow(Math.E, 0.065 * elapsedSec).toFixed(2));

    if (crashState.multiplier >= crashState.crashPoint) {
      clearInterval(flyTimer);
      crashState.multiplier = crashState.crashPoint;
      crashState.phase = 'CRASHED';
      crashState.history.unshift(crashState.crashPoint);
      if (crashState.history.length > 20) crashState.history.pop();
      broadcastCrashState();

      // Automatically restart next round after 3 seconds
      setTimeout(startWaitingPhase, 3000);
      return;
    }

    broadcastCrashState();
  }, 100); // 10 updates per second
}

// Kick off the endless automatic loop on server boot
startWaitingPhase();

// --- Endpoints for Aviator / Games ---
app.get('/health', (req, res) => {
  res.json({ ok: true, roundId: crashState.roundId, phase: crashState.phase });
});

app.get('/api/aviator/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  sseClients.add(res);
  broadcastCrashState();

  req.on('close', () => {
    sseClients.delete(res);
  });
});

app.post('/api/aviator/bet', (req, res) => {
  const { user, bet } = req.body || {};
  const stake = Number(bet || 0);
  if (crashState.phase !== 'WAITING') {
    return res.status(400).json({ error: 'Wait for next round to place bet.' });
  }
  if (!user || stake <= 0) {
    return res.status(400).json({ error: 'Invalid user or stake.' });
  }
  crashState.bets.set(user, { user, bet: stake, cashedOut: false, cashoutMult: 0, payout: 0 });
  broadcastCrashState();
  res.json({ ok: true, roundId: crashState.roundId });
});

app.post('/api/aviator/cashout', (req, res) => {
  const { user } = req.body || {};
  const entry = crashState.bets.get(user);
  if (crashState.phase !== 'FLYING' || !entry || entry.cashedOut) {
    return res.status(400).json({ error: 'Cannot cash out right now.' });
  }
  entry.cashedOut = true;
  entry.cashoutMult = crashState.multiplier;
  entry.payout = Number((entry.bet * crashState.multiplier).toFixed(2));
  broadcastCrashState();
  res.json({ ok: true, payout: entry.payout, mult: entry.cashoutMult });
});
