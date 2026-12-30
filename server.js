require('dotenv').config();
const express = require('express');
const cors = require('cors');
const admin = require('firebase-admin');
const createMineIslandRouter = require('./routes/mineIsland');

const app = express();
const PORT = process.env.PORT || 3000;

const ALLOWED_ORIGINS = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, cb) {
      if (!origin || !ALLOWED_ORIGINS.length || ALLOWED_ORIGINS.includes(origin)) {
        return cb(null, true);
      }
      return cb(new Error('Origin not allowed by CORS'));
    },
  })
);
app.use(express.json());

const RTDB_BASE = (
  process.env.FIREBASE_DATABASE_URL ||
  'https://betx-3bf7e-default-rtdb.asia-southeast1.firebasedatabase.app'
).replace(/\/+$/, '');
const RTDB_SECRET = process.env.FIREBASE_DB_SECRET || '';
const ADMIN_SECRET = process.env.BETX_ADMIN_SECRET || '';
const ADMIN_EMAIL = (process.env.BETX_ADMIN_EMAIL || 'shadowmonster636@gmail.com').toLowerCase();

if (!process.env.MINE_ISLAND_HMAC_SECRET) {
  console.warn('[WARN] MINE_ISLAND_HMAC_SECRET is not set; Mine Island RNG will fail in production.');
}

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

// --- Firebase Admin SDK (preferred for atomic real-money transactions) ---
let adminReady = false;
function initFirebaseAdmin() {
  if (admin.apps.length) {
    adminReady = true;
    return admin.database();
  }
  const rawSvc = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!rawSvc) return null;

  try {
    const serviceAccount = JSON.parse(rawSvc);
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      databaseURL: RTDB_BASE,
    });
    adminReady = true;
    return admin.database();
  } catch (err) {
    console.error('Failed to initialize Firebase Admin SDK:', err.message);
    return null;
  }
}

const adminDb = initFirebaseAdmin();

// --- REST fallback adapter (demo/dev only when Admin SDK is not configured) ---
const restDb = {
  ref(path) {
    const cleanPath = String(path || '').replace(/^\/+|\/+$/g, '');
    const baseUrl = `${RTDB_BASE}/${cleanPath}.json`;

    return {
      async once() {
        const res = await fetch(withRtdbAuth(baseUrl));
        if (!res.ok) throw new Error(`RTDB GET ${cleanPath} failed with ${res.status}`);
        const val = await res.json();
        return { val: () => val };
      },
      async set(data) {
        const res = await fetch(withRtdbAuth(baseUrl), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        if (!res.ok) throw new Error(`RTDB PUT ${cleanPath} failed with ${res.status}`);
      },
      async update(data) {
        const res = await fetch(withRtdbAuth(baseUrl), {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        if (!res.ok) throw new Error(`RTDB PATCH ${cleanPath} failed with ${res.status}`);
      },
      async transaction(updater) {
        const curRes = await fetch(withRtdbAuth(baseUrl));
        if (!curRes.ok) throw new Error(`RTDB TX GET ${cleanPath} failed with ${curRes.status}`);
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
        if (!putRes.ok) throw new Error(`RTDB TX PUT ${cleanPath} failed with ${putRes.status}`);
        return { committed: true, snapshot: { val: () => next } };
      },
    };
  },
};

const db = adminDb || restDb;

// --- Auth & Admin Helpers ---
async function verifyBearerUser(req) {
  const header = req.headers.authorization || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match || !adminReady) return null;
  try {
    return await admin.auth().verifyIdToken(match[1]);
  } catch (_) {
    return null;
  }
}

async function isAuthorizedAdmin(req) {
  if (ADMIN_SECRET && req.headers['x-admin-secret'] === ADMIN_SECRET) {
    return true;
  }
  const decoded = await verifyBearerUser(req);
  if (!decoded) return false;
  if ((decoded.email || '').toLowerCase() === ADMIN_EMAIL) return true;
  try {
    const snap = await db.ref(`betx/admins/${decoded.uid}`).once('value');
    return snap.val() === true;
  } catch (_) {
    return false;
  }
}

async function adjustAccountBalance(userKey, delta, wagerDelta = 0) {
  const acctRef = db.ref(`betx/accounts/${userKey}`);
  const tx = await acctRef.transaction((current) => {
    if (!current || typeof current !== 'object') return undefined;
    const bal = Number(current.balance);
    if (!Number.isFinite(bal)) return undefined;
    const nextBal = roundMoney(bal + delta);
    if (nextBal < 0) return undefined;
    return {
      ...current,
      balance: nextBal,
      wagered: roundMoney(Number(current.wagered || 0) + Math.max(0, Number(wagerDelta || 0))),
      updatedAt: Date.now(),
    };
  });

  const finalVal = tx?.snapshot?.val?.();
  return {
    committed: Boolean(tx?.committed),
    snapshot: { val: () => (finalVal && typeof finalVal === 'object' ? finalVal.balance : finalVal) },
  };
}

// --- Automatic Multiplayer Crash Engine (Aviator / CricketX) ---
const crashState = {
  roundId: 1001,
  phase: 'WAITING', // 'WAITING' | 'FLYING' | 'CRASHED'
  multiplier: 1.0,
  crashPoint: 2.0,
  countdown: 6,
  history: [],
  bets: new Map(),
};

const sseClients = new Set();
let waitTimer = null;
let flyTimer = null;
let roundRestartTimer = null;

function generateCrashPoint() {
  const r = Math.random();
  if (r < 0.03) return 1.0;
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
  clearTimeout(roundRestartTimer);

  crashState.roundId += 1;
  crashState.phase = 'WAITING';
  crashState.multiplier = 1.0;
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

      roundRestartTimer = setTimeout(startWaitingPhase, 3000);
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
    firebaseAdminReady: adminReady,
    rtdbAuthConfigured: Boolean(RTDB_SECRET),
    hmacConfigured: Boolean(process.env.MINE_ISLAND_HMAC_SECRET),
  });
});

app.get('/api/balance/:user', async (req, res) => {
  try {
    const userKey = normalizeAccountKey(req.params.user);
    if (!userKey) return res.status(400).json({ error: 'Invalid user' });

    if (adminReady) {
      const decoded = await verifyBearerUser(req);
      if (!decoded) return res.status(401).json({ error: 'Unauthorized' });
      const isAdmin =
        (decoded.email || '').toLowerCase() === ADMIN_EMAIL ||
        (await db.ref(`betx/admins/${decoded.uid}`).once('value')).val() === true;
      if (!isAdmin && decoded.uid !== req.params.user && normalizeAccountKey(decoded.uid) !== userKey) {
        return res.status(403).json({ error: 'Forbidden' });
      }
    }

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
    if (!(await isAuthorizedAdmin(req))) {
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

    await db.ref(`betx/accounts/${userKey}`).update(payload);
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

  const heartbeat = setInterval(() => {
    try {
      res.write(': keepalive\n\n');
    } catch (_) {
      clearInterval(heartbeat);
      sseClients.delete(res);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    sseClients.delete(res);
  });
});

app.post('/api/aviator/bet', async (req, res) => {
  try {
    const decoded = adminReady ? await verifyBearerUser(req) : null;
    if (adminReady && !decoded) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const rawUser = decoded ? decoded.uid : req.body?.user;
    const userKey = normalizeAccountKey(rawUser);
    const stake = roundMoney(req.body?.bet);

    if (crashState.phase !== 'WAITING') {
      return res.status(400).json({ error: 'Wait for next round to place bet.' });
    }
    if (!userKey || !Number.isFinite(stake) || stake <= 0) {
      return res.status(400).json({ error: 'Invalid user or stake.' });
    }
    if (crashState.bets.has(userKey)) {
      return res.status(409).json({ error: 'Bet already placed for this round.' });
    }

    const debitTx = await adjustAccountBalance(userKey, -stake, stake);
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
    const decoded = adminReady ? await verifyBearerUser(req) : null;
    if (adminReady && !decoded) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const rawUser = decoded ? decoded.uid : req.body?.user;
    const userKey = normalizeAccountKey(rawUser);
    const entry = crashState.bets.get(userKey);

    if (crashState.phase !== 'FLYING' || !entry || entry.cashedOut || entry.locking) {
      return res.status(400).json({ error: 'Cannot cash out right now.' });
    }

    entry.locking = true;
    const mult = crashState.multiplier;
    const payout = roundMoney(entry.bet * mult);

    const creditTx = await adjustAccountBalance(userKey, payout, 0);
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

app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`BetX server running on port ${PORT} (adminReady=${adminReady})`);
});
