const express = require('express');
const cors = require('cors');
const createMineIslandRouter = require('./routes/mineIsland');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;
const RTDB_BASE = 'https://betx-3bf7e-default-rtdb.asia-southeast1.firebasedatabase.app';
const ADMIN_SECRET = process.env.BETX_ADMIN_SECRET || '';

// --- Lightweight Firebase REST adapter for createMineIslandRouter(db) ---
// Lets routes/mineIsland.js call db.ref(...).once/set/update/transaction
// using your existing RTDB_BASE URL (no firebase-admin SDK needed).
const db = {
  ref(path) {
    const cleanPath = String(path || '').replace(/^\/+|\/+$/g, '');
    const url = `${RTDB_BASE}/${cleanPath}.json`;
    return {
      async once() {
        const r = await fetch(url);
        const val = r.ok ? await r.json() : null;
        return { val: () => val };
      },
      async set(data) {
        const r = await fetch(url, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data)
        });
        if (!r.ok) throw new Error(`RTDB PUT failed: ${r.status}`);
      },
      async update(data) {
        const r = await fetch(url, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data)
        });
        if (!r.ok) throw new Error(`RTDB PATCH failed: ${r.status}`);
      },
      async transaction(updater) {
        const curRes = await fetch(url);
        const current = curRes.ok ? await curRes.json() : null;
        const next = updater(current);
        if (next === undefined) {
          return { committed: false, snapshot: { val: () => current } };
        }
        const putRes = await fetch(url, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(next)
        });
        if (!putRes.ok) throw new Error(`RTDB transaction PUT failed: ${putRes.status}`);
        return { committed: true, snapshot: { val: () => next } };
      }
    };
  }
};

// --- Automatic Multiplayer Crash Engine (Aviator / CricketX) ---
const crashState = {
  roundId: 1001,
  phase: 'WAITING', // 'WAITING' | 'FLYING' | 'CRASHED'
  multiplier: 1.00,
  crashPoint: 2.00,
  countdown: 6,
  history: [],
  bets: new Map()
};

const sseClients = new Set();
let waitTimer = null;
let flyTimer = null;

function generateCrashPoint() {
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
    try {
      res.write(payload);
    } catch (_) {
      sseClients.delete(res);
    }
  }
}

function startWaitingPhase() {
  clearInterval(waitTimer);
  clearInterval(flyTimer);

  crashState.roundId += 1;
  crashState.phase = 'WAITING';
  crashState.multiplier = 1.00;
  crashState.crashPoint = generateCrashPoint();
  crashState.countdown = 6;
  crashState.bets.clear();
  broadcastCrashState();

  waitTimer = setInterval(() => {
    crashState.countdown -= 1;
    broadcastCrashState();
    if (crashState.countdown <= 0) {
      clearInterval(waitTimer);
      startFlyingPhase();
    }
  }, 1000);
}

function startFlyingPhase() {
  clearInterval(flyTimer);
  crashState.phase = 'FLYING';
  const startTime = Date.now();

  flyTimer = setInterval(() => {
    const elapsedSec = (Date.now() - startTime) / 1000;
    crashState.multiplier = Number(Math.pow(Math.E, 0.065 * elapsedSec).toFixed(2));

    if (crashState.multiplier >= crashState.crashPoint) {
      clearInterval(flyTimer);
      crashState.multiplier = crashState.crashPoint;
      crashState.phase = 'CRASHED';
      crashState.history.unshift(crashState.crashPoint);
      if (crashState.history.length > 20) crashState.history.pop();
      broadcastCrashState();

      setTimeout(startWaitingPhase, 3000);
      return;
    }

    broadcastCrashState();
  }, 100);
}

startWaitingPhase();

// --- Routes ---
app.get('/', (req, res) => {
  res.send('BetX Live Server is running.');
});

app.get('/health', (req, res) => {
  res.json({ ok: true, roundId: crashState.roundId, phase: crashState.phase });
});

app.get('/api/balance/:user', async (req, res) => {
  try {
    const userKey = encodeURIComponent(String(req.params.user || '').trim().toLowerCase());
    if (!userKey) return res.status(400).json({ error: 'Invalid user' });

    const rtdbRes = await fetch(`${RTDB_BASE}/betx/accounts/${userKey}.json`);
    if (!rtdbRes.ok) {
      return res.status(rtdbRes.status).json({ error: 'RTDB balance read rejected' });
    }
    const data = await rtdbRes.json();
    if (!data || !Number.isFinite(Number(data.balance))) {
      return res.status(404).json({ error: 'Account balance not found' });
    }

    res.json({
      user: req.params.user,
      balance: Number(data.balance),
      vault: Number(data.vault || 0),
      wagered: Number(data.wagered || 0),
      required: Number(data.required || 0),
      updatedAt: Number(data.updatedAt || 0)
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch balance' });
  }
});

app.post('/api/balance/sync', async (req, res) => {
  try {
    if (ADMIN_SECRET && req.headers['x-admin-secret'] !== ADMIN_SECRET) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { user, balance, vault, wagered, required, updatedAt } = req.body || {};
    const userKey = encodeURIComponent(String(user || '').trim().toLowerCase());
    if (!userKey || !Number.isFinite(Number(balance))) {
      return res.status(400).json({ error: 'Invalid user or balance' });
    }

    const payload = {
      balance: Math.max(0, Number(balance)),
      vault: Math.max(0, Number(vault || 0)),
      wagered: Math.max(0, Number(wagered || 0)),
      required: Math.max(0, Number(required || 0)),
      updatedAt: Number(updatedAt) || Date.now()
    };

    const rtdbRes = await fetch(`${RTDB_BASE}/betx/accounts/${userKey}.json`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!rtdbRes.ok) {
      return res.status(rtdbRes.status).json({ error: 'RTDB account write failed' });
    }

    res.json({ ok: true, user: userKey, ...payload });
  } catch (err) {
    res.status(500).json({ error: 'Failed to sync balance' });
  }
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

// --- Mine Island Routes ---
app.use('/api/mine-island', createMineIslandRouter(db));

app.listen(PORT, () => {
  console.log(`BetX server running on port ${PORT}`);
});
