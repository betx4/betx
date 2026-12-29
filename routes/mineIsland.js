/* BetX Backend — Mine Island Express Routes (RTDB Accounts Wallet) */
const express = require('express');
const crypto = require('crypto');
const { MULTIPLIERS, generateRoundSeeds, evaluateJump } = require('../games/mineIslandRng');

function normalizeUserKey(uid) {
  return encodeURIComponent(String(uid || '').trim().toLowerCase());
}

module.exports = function createMineIslandRouter(db) {
  const router = express.Router();

  // POST /api/mine-island/bet
  router.post('/bet', async (req, res) => {
    try {
      const { uid, amount, clientSeed = 'betx-default' } = req.body || {};
      const userKey = normalizeUserKey(uid);
      const betAmount = Number(amount);

      if (!userKey || !Number.isFinite(betAmount) || betAmount <= 0) {
        return res.status(400).json({ ok: false, error: 'Invalid uid or amount' });
      }

      const balRef = db.ref(`betx/accounts/${userKey}/balance`);
      const tx = await balRef.transaction((current) => {
        const bal = Number(current || 0);
        if (bal < betAmount) return undefined;
        return Number((bal - betAmount).toFixed(2));
      });

      if (!tx.committed) {
        return res.status(400).json({ ok: false, error: 'Insufficient balance' });
      }

      const roundId = 'mi_' + crypto.randomUUID();
      const { serverSeed, serverSeedHash } = generateRoundSeeds();
      const roundData = {
        roundId,
        uid: userKey,
        amount: betAmount,
        activeBet: betAmount,
        step: 0,
        halfCollected: false,
        status: 'ACTIVE',
        serverSeed,
        serverSeedHash,
        clientSeed,
        nonce: Date.now(),
        createdAt: Date.now(),
      };

      await db.ref(`mineIsland/rounds/${roundId}`).set(roundData);

      return res.json({
        ok: true,
        roundId,
        balance: tx.snapshot.val(),
        serverSeedHash,
      });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message });
    }
  });

  // POST /api/mine-island/jump
  router.post('/jump', async (req, res) => {
    try {
      const { uid, roundId, step } = req.body || {};
      const userKey = normalizeUserKey(uid);
      const roundRef = db.ref(`mineIsland/rounds/${roundId}`);
      const snap = await roundRef.once('value');
      const round = snap.val();

      if (!round || round.uid !== userKey || round.status !== 'ACTIVE') {
        return res.status(400).json({ ok: false, error: 'Active round not found' });
      }

      const targetStep = Number(step);
      if (targetStep !== round.step + 1) {
        return res.status(400).json({ ok: false, error: 'Out-of-order step' });
      }

      const result = evaluateJump(round.serverSeed, round.clientSeed, round.nonce, targetStep);
      if (result.safe) {
        await roundRef.update({ step: targetStep, multiplier: result.multiplier });
        return res.json({ ok: true, safe: true, step: targetStep, multiplier: result.multiplier });
      }

      await roundRef.update({ status: 'LOST', endedAt: Date.now() });
      return res.json({
        ok: true,
        safe: false,
        step: targetStep,
        serverSeed: round.serverSeed,
      });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message });
    }
  });

  // POST /api/mine-island/collect
  router.post('/collect', async (req, res) => {
    try {
      const { uid, roundId, half = false } = req.body || {};
      const userKey = normalizeUserKey(uid);
      const roundRef = db.ref(`mineIsland/rounds/${roundId}`);
      const snap = await roundRef.once('value');
      const round = snap.val();

      if (!round || round.uid !== userKey || round.status !== 'ACTIVE' || round.step === 0) {
        return res.status(400).json({ ok: false, error: 'Nothing to collect' });
      }
      if (half && round.halfCollected) {
        return res.status(400).json({ ok: false, error: '50% already collected' });
      }

      const mult = MULTIPLIERS[round.step - 1];
      const totalWin = round.activeBet * mult;
      const payout = Number((half ? totalWin / 2 : totalWin).toFixed(2));

      const balRef = db.ref(`betx/accounts/${userKey}/balance`);
      const tx = await balRef.transaction((current) =>
        Number((Number(current || 0) + payout).toFixed(2))
      );

      if (half) {
        await roundRef.update({
          halfCollected: true,
          activeBet: Number((round.activeBet / 2).toFixed(2)),
        });
      } else {
        await roundRef.update({
          status: 'CASHED_OUT',
          payout,
          endedAt: Date.now(),
        });
      }

      return res.json({
        ok: true,
        payout,
        balance: tx.snapshot.val(),
        halfCollected: Boolean(half || round.halfCollected),
      });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message });
    }
  });

  // GET /api/mine-island/state?roundId=...
  router.get('/state', async (req, res) => {
    try {
      const { roundId } = req.query;
      if (!roundId) return res.status(400).json({ ok: false, error: 'Missing roundId' });
      const snap = await db.ref(`mineIsland/rounds/${roundId}`).once('value');
      const round = snap.val();
      if (!round) return res.status(404).json({ ok: false, error: 'Round not found' });
      return res.json({
        ok: true,
        roundId: round.roundId,
        step: round.step,
        status: round.status,
        activeBet: round.activeBet,
        halfCollected: round.halfCollected,
      });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message });
    }
  });

  return router;
};
