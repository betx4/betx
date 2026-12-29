const express = require('express');
const http = require('http');
const path = require('path');
const cors = require('cors');
const crypto = require('crypto');
const { Server } = require('socket.io');
const admin = require('firebase-admin');

const app = express();
app.use(cors({ origin: '*' }));
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

// Initialize Firebase Admin (Set these in Render Environment Variables)
const DB_URL =
  process.env.FIREBASE_DATABASE_URL ||
  'https://betx-3bf7e-default-rtdb.asia-southeast1.firebasedatabase.app';
const ADMIN_SECRET = process.env.ADMIN_SECRET || 'betx-admin-secret-change-me';

let db = null;
const memoryBalances = new Map();

if (process.env.FIREBASE_SERVICE_ACCOUNT) {
  try {
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      databaseURL: DB_URL,
    });
    db = admin.database();
    console.log('✅ Firebase Admin connected to', DB_URL);
  } catch (err) {
    console.error('❌ Firebase Admin init error:', err.message);
  }
} else {
  console.warn('⚠️ FIREBASE_SERVICE_ACCOUNT not set — running in memory mode.');
}

// Live Game Config (Controlled by Admin Panel)
let config = {
  autoRun: true,
  houseEdge: 0.03,
  bettingWindowMs: 5000,
  forcedCrashPoint: null,
};

// Live Crash / Aviator State
let roundId = 1001;
let state = {
  phase: 'WAITING', // WAITING | RUNNING | CRASHED | PAUSED
  multiplier: 1.0,
  crashPoint: 1.0,
  roundId,
  countdown: 5,
  history: [],
};

const activeBets = new Map();
let loopTimer = null;

function generateCrashPoint() {
  if (config.forcedCrashPoint && config.forcedCrashPoint >= 1.0) {
    const forced = parseFloat(config.forcedCrashPoint);
    config.forcedCrashPoint = null;
    return forced;
  }
  const r = crypto.randomBytes(4).readUInt32BE(0) / 0xffffffff;
  if (r < config.houseEdge) return 1.0;
  const raw = (1 - config.houseEdge) / (1 - r);
  return Math.max(1.0, Math.min(500.0, parseFloat(raw.toFixed(2))));
}

async function getBalance(uid) {
  if (!db) {
    if (!memoryBalances.has(uid)) memoryBalances.set(uid, 1000.0);
    return memoryBalances.get(uid);
  }
  const snap = await db.ref(`users/${uid}/balance`).once('value');
  return parseFloat((snap.val() || 0).toFixed(2));
}

async function updateBalance(uid, delta) {
  if (!db) {
    const curr = await getBalance(uid);
    const next = parseFloat((curr + delta).toFixed(2));
    if (next < 0) return null;
    memoryBalances.set(uid, next);
    return next;
  }
  const ref = db.ref(`users/${uid}/balance`);
  const tx = await ref.transaction((curr) => {
    const next = parseFloat(((curr || 0) + delta).toFixed(2));
    return next < 0 ? undefined : next;
  });
  return tx.committed ? tx.snapshot.val() : null;
}

function startWaitingPhase() {
  if (!config.autoRun) {
    state.phase = 'PAUSED';
    io.emit('gameState', state);
    return;
  }

  roundId += 1;
  activeBets.clear();
  state.phase = 'WAITING';
  state.multiplier = 1.0;
  state.roundId = roundId;
  state.countdown = Math.round(config.bettingWindowMs / 1000);
  io.emit('gameState', state);

  const countInterval = setInterval(() => {
    state.countdown = Math.max(0, state.countdown - 1);
    io.emit('countdown', { countdown: state.countdown });
    if (state.countdown <= 0) clearInterval(countInterval);
  }, 1000);

  loopTimer = setTimeout(startRunningPhase, config.bettingWindowMs);
}

function startRunningPhase() {
  state.phase = 'RUNNING';
  state.crashPoint = generateCrashPoint();
  io.emit('gameState', { ...state, crashPoint: undefined });

  const startTime = Date.now();
  const tickInterval = setInterval(async () => {
    const elapsedSec = (Date.now() - startTime) / 1000;
    const mult = parseFloat(Math.exp(0.11 * elapsedSec).toFixed(2));
    state.multiplier = mult;

    for (const [uid, bet] of activeBets.entries()) {
      if (
        !bet.cashedOut &&
        bet.autoCashout &&
        mult >= bet.autoCashout &&
        mult < state.crashPoint
      ) {
        bet.cashedOut = true;
        bet.payout = parseFloat((bet.amount * bet.autoCashout).toFixed(2));
        await updateBalance(uid, bet.payout);
        io.emit('betCashedOut', { uid, mult: bet.autoCashout, payout: bet.payout });
      }
    }

    io.emit('tick', { multiplier: state.multiplier, roundId: state.roundId });

    if (mult >= state.crashPoint) {
      clearInterval(tickInterval);
      state.phase = 'CRASHED';
      state.multiplier = state.crashPoint;
      state.history.unshift(state.crashPoint);
      if (state.history.length > 15) state.history.pop();
      io.emit('crashed', {
        roundId: state.roundId,
        crashPoint: state.crashPoint,
        history: state.history,
      });
      loopTimer = setTimeout(startWaitingPhase, 3500);
    }
  }, 100);
}

// Health check for Render & UptimeRobot
app.get('/health', (req, res) => {
  res.json({ ok: true, phase: state.phase, roundId: state.roundId, autoRun: config.autoRun });
});

// Balance Sync endpoint
app.get('/api/balance/:uid', async (req, res) => {
  const balance = await getBalance(req.params.uid);
  res.json({ ok: true, balance });
});

// Place Crash / Aviator bet
app.post('/api/crash/bet', async (req, res) => {
  const { uid, amount, autoCashout } = req.body;
  const stake = parseFloat(amount);
  if (!uid || !Number.isFinite(stake) || stake <= 0) {
    return res.status(400).json({ error: 'Invalid bet' });
  }
  if (state.phase !== 'WAITING') {
    return res.status(400).json({ error: 'Betting closed for this round' });
  }
  if (activeBets.has(uid)) {
    return res.status(400).json({ error: 'Already bet this round' });
  }

  const newBal = await updateBalance(uid, -stake);
  if (newBal === null) return res.status(400).json({ error: 'Insufficient balance' });

  activeBets.set(uid, {
    amount: stake,
    autoCashout: autoCashout ? parseFloat(autoCashout) : null,
    cashedOut: false,
    payout: 0,
  });
  io.emit('newBet', { uid: uid.slice(0, 6), amount: stake });
  res.json({ ok: true, balance: newBal });
});

// Manual Crash / Aviator cashout
app.post('/api/crash/cashout', async (req, res) => {
  const { uid } = req.body;
  const bet = activeBets.get(uid);
  if (state.phase !== 'RUNNING') return res.status(400).json({ error: 'Round not running' });
  if (!bet || bet.cashedOut) return res.status(400).json({ error: 'No active bet' });

  bet.cashedOut = true;
  bet.payout = parseFloat((bet.amount * state.multiplier).toFixed(2));
  const newBal = await updateBalance(uid, bet.payout);
  io.emit('betCashedOut', { uid: uid.slice(0, 6), mult: state.multiplier, payout: bet.payout });
  res.json({ ok: true, mult: state.multiplier, payout: bet.payout, balance: newBal });
});

// Instant Dice Endpoint
app.post('/api/dice/roll', async (req, res) => {
  const { uid, amount, target = 50, direction = 'over' } = req.body;
  const stake = parseFloat(amount);
  if (!uid || !Number.isFinite(stake) || stake <= 0) {
    return res.status(400).json({ error: 'Invalid bet' });
  }
  const newBal = await updateBalance(uid, -stake);
  if (newBal === null) return res.status(400).json({ error: 'Insufficient balance' });

  const roll = parseFloat(((crypto.randomBytes(4).readUInt32BE(0) / 0xffffffff) * 100).toFixed(2));
  const win = direction === 'over' ? roll > target : roll < target;
  const winChance = direction === 'over' ? 100 - target : target;
  const mult = parseFloat(((100 - config.houseEdge * 100) / Math.max(1, winChance)).toFixed(2));
  const payout = win ? parseFloat((stake * mult).toFixed(2)) : 0;

  let finalBal = newBal;
  if (win) finalBal = await updateBalance(uid, payout);
  res.json({ ok: true, roll, win, mult, payout, balance: finalBal });
});

// Chicken Road Endpoints
const chickenRounds = new Map();
const CHICKEN_MULTIPLIERS = [1.2, 1.45, 1.8, 2.3, 3.0, 4.1, 6.0];
const CHICKEN_BURN_CHANCE = 0.28;

app.post('/api/chicken/start', async (req, res) => {
  const { uid, amount } = req.body;
  const stake = parseFloat(amount);
  if (!uid || !Number.isFinite(stake) || stake <= 0) {
    return res.status(400).json({ error: 'Invalid bet' });
  }
  if (chickenRounds.has(uid)) {
    return res.status(409).json({ error: 'Round already active' });
  }

  const newBal = await updateBalance(uid, -stake);
  if (newBal === null) return res.status(400).json({ error: 'Insufficient balance' });

  chickenRounds.set(uid, { bet: stake, lane: 0, multiplier: 1.0 });
  res.json({ ok: true, balance: newBal, lane: 0, multiplier: 1.0 });
});

app.post('/api/chicken/step', async (req, res) => {
  const { uid } = req.body;
  const round = chickenRounds.get(uid);
  if (!round) return res.status(400).json({ error: 'No active round' });

  const nextLane = round.lane + 1;
  const r = crypto.randomBytes(4).readUInt32BE(0) / 0xffffffff;
  if (r < CHICKEN_BURN_CHANCE) {
    chickenRounds.delete(uid);
    return res.json({ outcome: 'burned', lane: nextLane, payout: 0 });
  }

  round.lane = nextLane;
  round.multiplier = CHICKEN_MULTIPLIERS[nextLane - 1];

  if (nextLane >= CHICKEN_MULTIPLIERS.length) {
    const payout = parseFloat((round.bet * round.multiplier).toFixed(2));
    const newBal = await updateBalance(uid, payout);
    chickenRounds.delete(uid);
    return res.json({ outcome: 'win', lane: nextLane, multiplier: round.multiplier, payout, balance: newBal });
  }

  res.json({
    outcome: 'safe',
    lane: nextLane,
    multiplier: round.multiplier,
    potentialPayout: parseFloat((round.bet * round.multiplier).toFixed(2)),
  });
});

app.post('/api/chicken/cashout', async (req, res) => {
  const { uid } = req.body;
  const round = chickenRounds.get(uid);
  if (!round || round.lane === 0) {
    return res.status(400).json({ error: 'Nothing to cash out' });
  }

  const payout = parseFloat((round.bet * round.multiplier).toFixed(2));
  const newBal = await updateBalance(uid, payout);
  chickenRounds.delete(uid);
  res.json({ outcome: 'win', lane: round.lane, multiplier: round.multiplier, payout, balance: newBal });
});

// Admin Auth Middleware
function requireAdmin(req, res, next) {
  if (req.headers['x-admin-secret'] !== ADMIN_SECRET) {
    return res.status(403).json({ error: 'Invalid admin secret' });
  }
  next();
}

app.get('/api/admin/config', requireAdmin, (req, res) => {
  res.json({ config, state: { phase: state.phase, roundId: state.roundId, multiplier: state.multiplier } });
});

app.post('/api/admin/config', requireAdmin, (req, res) => {
  const { autoRun, houseEdge, bettingWindowMs, forcedCrashPoint } = req.body;
  if (typeof autoRun === 'boolean') {
    const wasPaused = !config.autoRun && autoRun;
    config.autoRun = autoRun;
    if (wasPaused) startWaitingPhase();
  }
  if (houseEdge !== undefined) config.houseEdge = Math.max(0.01, Math.min(0.2, parseFloat(houseEdge)));
  if (bettingWindowMs !== undefined) config.bettingWindowMs = Math.max(2000, parseInt(bettingWindowMs, 10));
  if (forcedCrashPoint) config.forcedCrashPoint = parseFloat(forcedCrashPoint);
  res.json({ ok: true, config });
});

app.post('/api/admin/balance', requireAdmin, async (req, res) => {
  const { uid, delta } = req.body;
  if (!uid || delta === undefined) return res.status(400).json({ error: 'Missing uid or delta' });
  const bal = await updateBalance(uid, parseFloat(delta));
  res.json({ ok: true, balance: bal });
});

// Serve games under /games/
app.use('/aviator', express.static(path.join(__dirname, 'games/aviator')));
app.use('/chicken_road', express.static(path.join(__dirname, 'games/chicken_road')));

// Serve root panels
app.use(express.static(__dirname));
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'admin.html')));

// Friendly 404 JSON fallback
app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
});

io.on('connection', (socket) => {
  socket.emit('gameState', { ...state, crashPoint: undefined });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 BetX Auto-Run Server listening on port ${PORT}`);
  startWaitingPhase();
});
