import express from 'express';
import crypto from 'crypto';
import { MULTIPLIERS } from '../games/mine-island/assets-manifest.js';

const router = express.Router();
const rounds = new Map();
const idempotencyCache = new Map();

function getIdem(req, res, next) {
  const key = req.header('X-Idempotency-Key');
  if (!key) return next();
  if (idempotencyCache.has(key)) {
    return res.json(idempotencyCache.get(key));
  }
  const origJson = res.json.bind(res);
  res.json = (payload) => {
    idempotencyCache.set(key, payload);
    return origJson(payload);
  };
  next();
}

router.post('/start', getIdem, async (req, res) => {
  const bet = Number(req.body?.bet);
  if (!Number.isFinite(bet) || bet <= 0) {
    return res.status(400).json({ error: 'INVALID_BET' });
  }
  const roundId = crypto.randomUUID();
  rounds.set(roundId, {
    stake: bet,
    step: 0,
    halfUsed: false,
    status: 'playing',
  });
  return res.json({ roundId, stake: bet });
});

router.post('/jump', getIdem, async (req, res) => {
  const round = rounds.get(req.body?.roundId);
  if (!round || round.status !== 'playing') {
    return res.status(400).json({ error: 'ROUND_NOT_ACTIVE' });
  }
  const nextIdx = round.step;
  const prevMult = nextIdx === 0 ? 1 : MULTIPLIERS[nextIdx - 1];
  const nextMult = MULTIPLIERS[Math.min(MULTIPLIERS.length - 1, nextIdx)];
  const survived = Math.random() < Math.min(0.98, 0.96 * (prevMult / nextMult));

  if (survived) {
    round.step += 1;
    return res.json({ survived: true, step: round.step, mult: MULTIPLIERS[round.step - 1] });
  }
  round.status = 'busted';
  return res.json({ survived: false, step: round.step });
});

router.post('/collect', getIdem, async (req, res) => {
  const round = rounds.get(req.body?.roundId);
  const ratio = Number(req.body?.ratio) === 0.5 ? 0.5 : 1;
  if (!round || round.status !== 'playing' || round.step === 0) {
    return res.status(400).json({ error: 'NOTHING_TO_COLLECT' });
  }
  if (ratio === 0.5 && round.halfUsed) {
    return res.status(409).json({ error: 'HALF_ALREADY_USED' });
  }

  const mult = MULTIPLIERS[round.step - 1];
  const gross = round.stake * mult;
  const credited = Number((gross * ratio).toFixed(2));

  if (ratio === 0.5) {
    round.halfUsed = true;
    round.stake = Number((round.stake * 0.5).toFixed(2));
  } else {
    round.status = 'collected';
  }
  return res.json({ credited, ratio, remainingStake: round.stake });
});

export default router;
