const express = require('express');
const cors = require('cors');
const createMineIslandRouter = require('./routes/mineIsland');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;
const RTDB_BASE = 'https://betx-3bf7e-default-rtdb.asia-southeast1.firebasedatabase.app';
const RTDB_SECRET = process.env.FIREBASE_DB_SECRET || '';
const ADMIN_SECRET = process.env.BETX_ADMIN_SECRET || '';

function normalizeAccountKey(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[.#$[\]%]/g, '_');
}

function roundMoney(value) {
  return Number(Number(value || 0).toFixed(2));
}

function withRtdbAuth(url) {
  if (!RTDB_SECRET) return url;
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}auth=${encodeURIComponent(RTDB_SECRET)}`;
}

// --- Firebase RTDB REST adapter for createMineIslandRouter(db) ---
const db = {
  ref(path) {
    const cleanPath = String(path || '').replace(/^\/+|\/+$/g, '');
    const baseUrl = `${RTDB_BASE}/${cleanPath}.json`;

    return {
      async once() {
        const res = await fetch(withRtdbAuth(baseUrl));
        if (!res.ok) {
          throw new Error(`RTDB GET ${cleanPath} failed with ${res.status}`);
        }
        const val = await res.json();
        return { val: () => val };
      },
      async set(data) {
        const res = await fetch(withRtdbAuth(baseUrl), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        if (!res.ok) {
          throw new Error(`RTDB PUT ${cleanPath} failed with ${res.status}`);
        }
      },
      async update(data) {
        const res = await fetch(withRtdbAuth(baseUrl), {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        if (!res.ok) {
          throw new Error(`RTDB PATCH ${cleanPath} failed with ${res.status}`);
        }
      },
      async transaction(updater) {
        const curRes = await fetch(withRtdbAuth(baseUrl));
        if (!curRes.ok) {
          throw new Error(`RTDB TX GET ${cleanPath} failed with ${curRes.status}`);
        }
        const current = await curRes.json();
        const next = updater(current);
        if (next === undefined) {
          return { committed: false, snapshot: { val: () => current } };
        }
        const putRes = await fetch(withRtdbAuth(baseUrl), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(next),
        });
        if (!putRes.ok) {
          throw new Error(`RTDB TX PUT ${cleanPath} failed with ${putRes.status}`);
        }
        return { committed: true, snapshot: { val: () => next } };
      },
    };
  },
};

async function adjustAccountBalance(userKey, delta) {
  const balRef = db.ref(`betx/accounts/${userKey}/balance`);
  const tx = await balRef.transaction((current) => {
    if (current === null || current === undefined) return undefined;
    const bal = Number(current);
    if (!Number.isFinite(bal)) return undefined;
    const next = roundMoney(bal + delta);
    if (next < 0) return undefined;
    return next;
  });
  return tx;
}

// --- Automatic Multiplayer Crash Engine (Aviator / CricketX) ---
const crashState = {
  roundId: 1001,
  phase: 'WAITING', // 'WAITING' | 'FLYING' | 'CRASHED'
  multiplier: 1.00,
  crashPoint: 2.00,
  countdown: 6,
  history: [],
  bets: new Map(),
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
    activeBets: Array.from(crashState.bets.values()),
  })}\n\n`;

  for (const client of sseClients) {
    try {
      client.write(payload);
    } catch (_) {
      sseClients.delete(client);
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
  res.json({
    ok: true,
    roundId: crashState.roundId,
    phase: crashState.phase,
    rtdbAuthConfigured: Boolean(RTDB_SECRET),
  });
});

app.get('/api/balance/:user', async (req, res) => {
  try {
    const userKey = normalizeAccountKey(req.params.user);
    if (!userKey) return res.status(400).json({ error: 'Invalid user' });

    const rtdbRes = await fetch(withRtdbAuth(`${RTDB_BASE}/betx/accounts/${userKey}.json`));
    if (!rtdbRes.ok) {
      return res.status(rtdbRes.status).json({ error: 'RTDB balance read rejected' });
    }
    const data = await rtdbRes.json();
    if (!data || !Number.isFinite(Number(data.balance))) {
      return res.status(404).json({ error: 'Account balance not found' });
    }

    res.json({
      user: req.params.user,
      balance: roundMoney(data.balance),
      vault: roundMoney(data.vault || 0),
      wagered: roundMoney(data.wagered || 0),
      required: roundMoney(data.required || 0),
      updatedAt: Number(data.updatedAt || 0),
    });
  } catch (err) {
    console.error('GET /api/balance error:', err);
    res.status(500).json({ error: 'Failed to fetch balance' });
  }
});

app.post('/api/balance/sync', async (req, res) => {
  try {
    if (ADMIN_SECRET && req.headers['x-admin-secret'] !== ADMIN_SECRET) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { user, balance, vault, wagered, required, updatedAt } = req.body || {};
    const userKey = normalizeAccountKey(user);
    if (!userKey || !Number.isFinite(Number(balance))) {
      return res.status(400).json({ error: 'Invalid user or balance' });
    }

    const payload = {
      balance: Math.max(0, roundMoney(balance)),
      vault: Math.max(0, roundMoney(vault || 0)),
      wagered: Math.max(0, roundMoney(wagered || 0)),
      required: Math.max(0, roundMoney(required || 0)),
      updatedAt: Number(updatedAt) || Date.now(),
    };

    const rtdbRes = await fetch(withRtdbAuth(`${RTDB_BASE}/betx/accounts/${userKey}.json`), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!rtdbRes.ok) {
      return res.status(rtdbRes.status).json({ error: 'RTDB account write failed' });
    }

    res.json({ ok: true, user: userKey, ...payload });
  } catch (err) {
    console.error('POST /api/balance/sync error:', err);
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

app.post('/api/aviator/bet', async (req, res) => {
  try {
    const { user, bet } = req.body || {};
    const userKey = normalizeAccountKey(user);
    const stake = roundMoney(bet);

    if (crashState.phase !== 'WAITING') {
      return res.status(400).json({ error: 'Wait for next round to place bet.' });
    }
    if (!userKey || !Number.isFinite(stake) || stake <= 0) {
      return res.status(400).json({ error: 'Invalid user or stake.' });
    }
    if (crashState.bets.has(userKey)) {
      return res.status(409).json({ error: 'Bet already placed for this round.' });
    }

    const debitTx = await adjustAccountBalance(userKey, -stake);
    if (!debitTx.committed) {
      return res.status(400).json({ error: 'Insufficient balance or account not found.' });
    }

    crashState.bets.set(userKey, {
      user: userKey,
      bet: stake,
      cashedOut: false,
      cashoutMult: 0,
      payout: 0,
    });

    broadcastCrashState();
    res.json({
      ok: true,
      roundId: crashState.roundId,
      balance: debitTx.snapshot.val(),
    });
  } catch (err) {
    console.error('POST /api/aviator/bet error:', err);
    res.status(500).json({ error: 'Failed to place Aviator bet.' });
  }
});

app.post('/api/aviator/cashout', async (req, res) => {
  try {
    const { user } = req.body || {};
    const userKey = normalizeAccountKey(user);
    const entry = crashState.bets.get(userKey);

    if (crashState.phase !== 'FLYING' || !entry || entry.cashedOut || entry.locking) {
      return res.status(400).json({ error: 'Cannot cash out right now.' });
    }

    entry.locking = true;
    const mult = crashState.multiplier;
    const payout = roundMoney(entry.bet * mult);

    const creditTx = await adjustAccountBalance(userKey, payout);
    entry.locking = false;

    if (!creditTx.committed) {
      return res.status(500).json({ error: 'Failed to credit cashout.' });
    }

    entry.cashedOut = true;
    entry.cashoutMult = mult;
    entry.payout = payout;

    broadcastCrashState();
    res.json({
      ok: true,
      payout,
      mult,
      balance: creditTx.snapshot.val(),
    });
  } catch (err) {
    console.error('POST /api/aviator/cashout error:', err);
    res.status(500).json({ error: 'Failed to cash out Aviator bet.' });
  }
});

// --- Mine Island Routes ---
app.use('/api/mine-island', createMineIslandRouter(db));

app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`BetX server running on port ${PORT}`);
});
